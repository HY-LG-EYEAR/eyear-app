package com.example.eyear.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** 사용자에게 보여 주는 알림(작동 완료, 루틴 실행 결과 등). */
@Entity
@Getter
@NoArgsConstructor
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private AppUser user;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, length = 1000)
    private String body;

    /** 연결된 기기 ID. 기기 삭제 시 null로 비운다. */
    @Setter
    private Long deviceId;

    @Setter
    @Column(nullable = false)
    private boolean readFlag;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public Notification(AppUser user, String title, String body, Long deviceId) {
        this.user = user;
        this.title = title;
        this.body = body;
        this.deviceId = deviceId;
    }
}
