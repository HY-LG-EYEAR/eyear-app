package com.example.eyear.config;

import com.example.eyear.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/** Bearer 토큰을 확인해 요청 속성 userId에 사용자 ID를 넣는다. */
@Component
@RequiredArgsConstructor
public class AuthInterceptor implements HandlerInterceptor {
    public static final String USER_ID = "userId";
    public static final String RAW_TOKEN = "rawToken";
    private static final String BEARER = "Bearer ";

    private final AuthService authService;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER)) {
            String raw = header.substring(BEARER.length()).trim();
            Optional<Long> userId = authService.authenticate(raw);
            if (userId.isPresent()) {
                request.setAttribute(USER_ID, userId.get());
                request.setAttribute(RAW_TOKEN, raw);
                return true;
            }
        }
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"message\":\"로그인이 필요합니다.\"}");
        return false;
    }
}
