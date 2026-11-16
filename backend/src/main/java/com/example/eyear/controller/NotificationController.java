package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.dto.ApiDtos.NotificationDto;
import com.example.eyear.dto.ApiDtos.UnreadCount;
import com.example.eyear.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationService notificationService;

    @GetMapping
    public List<NotificationDto> list(@RequestAttribute(AuthInterceptor.USER_ID) Long userId) {
        return notificationService.list(userId);
    }

    @GetMapping("/unread-count")
    public UnreadCount unreadCount(@RequestAttribute(AuthInterceptor.USER_ID) Long userId) {
        return new UnreadCount(notificationService.unreadCount(userId));
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        notificationService.markRead(userId, id);
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead(@RequestAttribute(AuthInterceptor.USER_ID) Long userId) {
        notificationService.markAllRead(userId);
    }
}
