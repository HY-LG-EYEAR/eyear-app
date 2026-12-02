package com.example.eyear.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * 집에 사는 가족 한 명.
 * identity(MEMBER_1 등)는 Node와 World Model이 사람을 부르는 이름표라서 한 번 정하면 바꾸지 않는다.
 * 얼굴·목소리 원본은 Node 안에만 있고, 여기에는 등록했는지 여부만 저장한다.
 */
@Entity
@Getter
@NoArgsConstructor
@Table(name = "family_member",
        uniqueConstraints = @UniqueConstraint(columnNames = {"home_id", "identity"}))
public class FamilyMember {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "home_id", nullable = false)
    private Home home;

    /** 이 집에서 몇 번째로 등록한 가족인지. identity 번호로 쓴다. */
    @Column(nullable = false)
    private int memberNo;

    @Column(nullable = false, length = 32)
    private String identity;

    @Column(nullable = false)
    private String displayName;

    /** 좋아하는 온도. 없으면 null */
    private Double preferredTempC;

    private boolean faceEnrolled;

    private boolean voiceEnrolled;

    @Column(nullable = false)
    private Instant updatedAt;

    /** World Model이 이 사람을 마지막으로 방과 함께 본 곳 (room1 등). 기록을 쌓지 않고 마지막 하나만 */
    @Column(length = 32)
    private String lastSeenRoomId;

    /** 위 위치를 본 시각 */
    private Instant lastSeenAt;

    public FamilyMember(Home home, int memberNo, String displayName, Double preferredTempC) {
        this.home = home;
        this.memberNo = memberNo;
        this.identity = "MEMBER_" + memberNo;
        this.displayName = displayName;
        this.preferredTempC = preferredTempC;
        this.updatedAt = Instant.now();
    }

    public void updateProfile(String displayName, Double preferredTempC) {
        this.displayName = displayName;
        this.preferredTempC = preferredTempC;
        this.updatedAt = Instant.now();
    }

    public void updateEnrollment(Boolean faceEnrolled, Boolean voiceEnrolled) {
        if (faceEnrolled != null) this.faceEnrolled = faceEnrolled;
        if (voiceEnrolled != null) this.voiceEnrolled = voiceEnrolled;
        this.updatedAt = Instant.now();
    }

    /** World Model 스냅샷에서 방과 함께 보였을 때. 프로필 수정 시각(updatedAt)은 건드리지 않는다 */
    public void markSeen(String roomId, Instant at) {
        this.lastSeenRoomId = roomId;
        this.lastSeenAt = at;
    }
}
