package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.dto.ApiDtos.AuthResponse;
import com.example.eyear.dto.ApiDtos.LoginRequest;
import com.example.eyear.dto.ApiDtos.SignupRequest;
import com.example.eyear.dto.ApiDtos.UserDto;
import com.example.eyear.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;

    @PostMapping("/auth/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse signup(@RequestBody SignupRequest req) {
        return authService.signup(req);
    }

    @PostMapping("/auth/login")
    public AuthResponse login(@RequestBody LoginRequest req) {
        return authService.login(req);
    }

    // ↓ 추가
    @PostMapping("/auth/token")                 // POST /api/auth/token 요청이 오면
    public AuthResponse token(@RequestBody Map<String, String> body) {
        // 요청 본문 {"code": "abc123"} 을 Map으로 받음
        return authService.exchangeCode(body.get("code"));   // "code" 값을 꺼내서 토큰으로 교환
    }

    @PostMapping("/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestAttribute(AuthInterceptor.RAW_TOKEN) String token) {
        authService.logout(token);
    }

    @GetMapping("/me")
    public UserDto me(@RequestAttribute(AuthInterceptor.USER_ID) Long userId) {
        return authService.me(userId);
    }
}
