package com.example.eyear.controller;

import com.example.eyear.dto.ApiDtos.LoginRequest;
import com.example.eyear.dto.ApiDtos.SignupRequest;
import com.example.eyear.exception.ApiException;
import com.example.eyear.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.Set;

@Controller                      // @RestController가 아님! JSON 대신 HTML 페이지 이름을 반환
@RequestMapping("/auth")         // /api가 안 붙어서 경비원(인터셉터) 검사도 안 받음
@RequiredArgsConstructor
public class AuthPageController {
    // 로그인 후 돌아갈 수 있는 주소 목록. 여기 없는 주소로는 절대 안 보냄
    private static final Set<String> ALLOWED_REDIRECTS = Set.of(
            "eyear://auth",                          // 실제 앱
            "exp://192.168.0.10:8081/--/auth"        // Expo Go (내 노트북 IP로 바꾸기!)
    );

    private final AuthService authService;

    // GET /auth/login → 로그인 페이지 보여주기
    @GetMapping("/login")
    public String loginPage(@RequestParam("redirect_uri") String redirectUri, Model model) {
        checkRedirect(redirectUri);
        model.addAttribute("redirectUri", redirectUri);   // HTML 안에서 ${redirectUri}로 쓸 수 있게 넘김
        return "login";                                    // templates/login.html 을 보여줌
    }

    // POST /auth/login → 로그인 버튼 눌렀을 때
    @PostMapping("/login")
    public String login(@ModelAttribute LoginRequest req,                     // 폼의 email, password 칸을 객체로
                        @RequestParam("redirect_uri") String redirectUri, Model model) {
        checkRedirect(redirectUri);
        try {
            String code = authService.loginAndIssueCode(req);
            return "redirect:" + redirectUri + "?code=" + code;              // 앱으로 돌아감 (eyear://auth?code=...)
        } catch (ApiException e) {
            model.addAttribute("error", e.getMessage());                     // 실패하면 에러 메시지와 함께
            model.addAttribute("redirectUri", redirectUri);
            return "login";                                                   // 같은 페이지 다시 보여줌
        }
    }

    // GET /auth/signup → 가입 페이지 보여주기
    @GetMapping("/signup")
    public String signupPage(@RequestParam("redirect_uri") String redirectUri, Model model) {
        checkRedirect(redirectUri);
        model.addAttribute("redirectUri", redirectUri);
        return "signup";
    }

    // POST /auth/signup → 가입 버튼 눌렀을 때
    @PostMapping("/signup")
    public String signup(@ModelAttribute SignupRequest req,
                         @RequestParam("redirect_uri") String redirectUri, Model model) {
        checkRedirect(redirectUri);
        try {
            String code = authService.signupAndIssueCode(req);
            return "redirect:" + redirectUri + "?code=" + code;
        } catch (ApiException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("redirectUri", redirectUri);
            return "signup";
        }
    }

    private void checkRedirect(String uri) {
        // 우리 앱(eyear://) 또는 개발 중 Expo Go(exp://)로만 돌려보냄
        if (uri == null || !(uri.startsWith("eyear://") || uri.startsWith("exp://")|| uri.startsWith("exps://"))) {
            throw ApiException.badRequest("허용되지 않은 redirect_uri 입니다.");
        }
    }
}