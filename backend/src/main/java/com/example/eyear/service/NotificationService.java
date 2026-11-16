package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.NotificationDto;
import com.example.eyear.entity.AppUser;
import com.example.eyear.entity.Notification;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.NotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private final NotificationRepository notifications;

    public void notify(AppUser user, String title, String body, Long deviceId) {
        notifications.save(new Notification(user, title, body, deviceId));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> list(Long userId) {
        return notifications.findTop50ByUser_IdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(NotificationService::toDto).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notifications.countByUser_IdAndReadFlagFalse(userId);
    }

    @Transactional
    public void markRead(Long userId, Long id) {
        notifications.findByIdAndUser_Id(id, userId)
                .orElseThrow(() -> ApiException.notFound("알림"))
                .setReadFlag(true);
    }

    @Transactional
    public void markAllRead(Long userId) {
        notifications.markAllRead(userId);
    }

    private static NotificationDto toDto(Notification n) {
        return new NotificationDto(n.getId(), n.getTitle(), n.getBody(), n.getDeviceId(), n.isReadFlag(), n.getCreatedAt());
    }
}
