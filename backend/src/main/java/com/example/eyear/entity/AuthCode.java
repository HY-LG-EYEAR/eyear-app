package com.example.eyear.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity                                   // "이 클래스는 DB 테이블이야"
@Getter                                   // getUser(), getExpiresAt() 등 자동 생성
@NoArgsConstructor(access = AccessLevel.PROTECTED)   // JPA가 내부적으로 쓰는 빈 생성자
public class AuthCode {
    @Id                                   // 기본키 = 코드의 해시값
    private String codeHash;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)   // 유저 한 명이 코드 여러 개 가질 수 있음
    private AppUser user;

    @Column(nullable = false)
    private Instant expiresAt;            // 만료 시각

    public AuthCode(String codeHash, AppUser user, Instant expiresAt) {
        this.codeHash = codeHash;
        this.user = user;
        this.expiresAt = expiresAt;
    }
}