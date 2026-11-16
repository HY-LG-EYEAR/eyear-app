package com.example.eyear.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

import java.io.IOException;
import java.util.Base64;
import java.util.Map;

/**
 * 로그인/가입 페이지의 소셜 버튼 이미지를 HTML 안에 직접 넣는다(base64).
 * ngrok 무료 버전은 이미지 요청에 경고 페이지를 끼워 넣어서, 별도 요청 없이 보이게 한다.
 */
@ControllerAdvice(assignableTypes = AuthPageController.class)   // 로그인 페이지 컨트롤러에만 적용
public class LoginPageImages {
    private final Map<String, String> images;

    public LoginPageImages() throws IOException {
        images = Map.of(
                "kakao", dataUri("kakao_login.svg"),
                "naver", dataUri("naver_login.png"),
                "google", dataUri("google_login.svg")
        );
    }

    /** 페이지에서 ${btn.kakao}처럼 꺼내 쓸 수 있게 넘겨준다 */
    @ModelAttribute("btn")
    public Map<String, String> btn() {
        return images;
    }

    private static String dataUri(String fileName) throws IOException {
        byte[] bytes = new ClassPathResource("static/images/" + fileName).getContentAsByteArray();
        String type = fileName.endsWith(".svg") ? "image/svg+xml" : "image/png";
        return "data:" + type + ";base64," + Base64.getEncoder().encodeToString(bytes);
    }
}
