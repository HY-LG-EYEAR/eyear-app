package com.example.eyear.controller;

import com.example.eyear.service.AuthService;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Controller;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

/** 카카오, 네이버, 구글 로그인을 한 곳에서 처리한다. 주소의 {provider}로 회사를 구분한다. */
@Controller
@RequestMapping("/auth/oauth/{provider}")
@RequiredArgsConstructor
public class SocialLoginController {

    /** 회사마다 다른 부분: 로그인 페이지, 토큰 받는 곳, 사용자 정보 주소, 요청 범위 */
    private record Provider(String authorizeUrl, String tokenUrl, String userInfoUrl, String scope) {}

    private static final Map<String, Provider> PROVIDERS = Map.of(
            "kakao", new Provider(
                    "https://kauth.kakao.com/oauth/authorize",
                    "https://kauth.kakao.com/oauth/token",
                    "https://kapi.kakao.com/v2/user/me",
                    null),
            "naver", new Provider(
                    "https://nid.naver.com/oauth2.0/authorize",
                    "https://nid.naver.com/oauth2.0/token",
                    "https://openapi.naver.com/v1/nid/me",
                    null),
            "google", new Provider(
                    "https://accounts.google.com/o/oauth2/v2/auth",
                    "https://oauth2.googleapis.com/token",
                    "https://openidconnect.googleapis.com/v1/userinfo",
                    "openid profile")
    );

    private final AuthService authService;
    private final Environment env;                       // secret.properties 값을 이름으로 꺼냄
    private final RestClient http = RestClient.create();

    @Value("${app.public-url}") private String publicUrl;

    /** [OO로 로그인] 클릭 → 그 회사 로그인 페이지로 */
    @GetMapping
    public String start(@PathVariable String provider,
                        @RequestParam("redirect_uri") String appRedirect,
                        HttpSession session) {
        Provider p = find(provider);
        checkAppRedirect(appRedirect);
        String state = UUID.randomUUID().toString();
        session.setAttribute("oauth_state", state);
        session.setAttribute("oauth_provider", provider);
        session.setAttribute("app_redirect", appRedirect);

        UriComponentsBuilder url = UriComponentsBuilder.fromUriString(p.authorizeUrl())
                .queryParam("client_id", clientId(provider))
                .queryParam("redirect_uri", callbackUrl(provider))
                .queryParam("response_type", "code")
                .queryParam("state", state);
        if (p.scope() != null) url.queryParam("scope", p.scope());
        return "redirect:" + url.encode().build().toUriString();
    }

    /** 그 회사가 로그인 끝나고 돌려보내는 곳 */
    @GetMapping("/callback")
    public String callback(@PathVariable String provider,
                           @RequestParam(required = false) String code,
                           @RequestParam(required = false) String state,
                           @RequestParam(required = false) String error,
                           HttpSession session) {
        Provider p = find(provider);
        String appRedirect = (String) session.getAttribute("app_redirect");
        Object savedState = session.getAttribute("oauth_state");
        Object savedProvider = session.getAttribute("oauth_provider");
        session.removeAttribute("oauth_state");
        session.removeAttribute("oauth_provider");
        session.removeAttribute("app_redirect");

        if (appRedirect == null || !provider.equals(savedProvider)
                || savedState == null || !savedState.equals(state)) {
            return "redirect:/auth/login/expired";              // 세션 끊김 → 처음부터 다시
        }
        if (error != null || code == null) {                    // 사용자가 취소 → 로그인 페이지로
            return "redirect:/auth/login?redirect_uri=" + URLEncoder.encode(appRedirect, StandardCharsets.UTF_8);
        }

        // 1) 교환권(code) → 그 회사 토큰
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("client_id", clientId(provider));
        form.add("client_secret", env.getRequiredProperty(provider + ".client-secret"));
        form.add("redirect_uri", callbackUrl(provider));
        form.add("code", code);
        if ("naver".equals(provider)) form.add("state", state);   // 네이버는 state도 요구
        Map<?, ?> token = http.post().uri(p.tokenUrl())
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form).retrieve().body(Map.class);

        // 2) 토큰으로 "이 사람 누구야?"
        Map<?, ?> me = http.get().uri(p.userInfoUrl())
                .header("Authorization", "Bearer " + token.get("access_token"))
                .retrieve().body(Map.class);
        String[] profile = readProfile(provider, me);        // [회원번호, 이름]

        // 3) 우리 회원 찾기/가입 → 우리 교환권 → 앱으로
        String appCode = authService.socialLoginAndIssueCode(provider, profile[0], profile[1]);
        return "redirect:" + appRedirect + "?code=" + appCode;
    }

    /** 회사마다 응답 모양이 달라서 회원번호와 이름 꺼내는 위치가 다르다 */
    private static String[] readProfile(String provider, Map<?, ?> me) {
        return switch (provider) {
            case "kakao" -> new String[]{
                    String.valueOf(me.get("id")),
                    me.get("properties") instanceof Map<?, ?> props ? (String) props.get("nickname") : null};
            case "naver" -> {
                Map<?, ?> r = (Map<?, ?>) me.get("response");
                yield new String[]{String.valueOf(r.get("id")), (String) r.get("name")};
            }
            default -> new String[]{String.valueOf(me.get("sub")), (String) me.get("name")};   // google
        };
    }

    private Provider find(String provider) {
        Provider p = PROVIDERS.get(provider);
        if (p == null) throw new IllegalArgumentException("지원하지 않는 로그인 방식입니다.");
        return p;
    }

    private String clientId(String provider) {
        return env.getRequiredProperty(provider + ".client-id");   // 예: "naver.client-id"
    }

    private String callbackUrl(String provider) {
        return publicUrl + "/auth/oauth/" + provider + "/callback";
    }

    private void checkAppRedirect(String uri) {
        if (uri == null || !(uri.startsWith("eyear://") || uri.startsWith("exp://")|| uri.startsWith("exps://"))) {
            throw new IllegalArgumentException("허용되지 않은 redirect_uri 입니다.");
        }
    }
}