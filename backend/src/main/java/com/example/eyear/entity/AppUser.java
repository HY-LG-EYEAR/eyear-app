package com.example.eyear.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 앱 사용자 계정. "user"는 H2 예약어이므로 테이블명을 app_user로 둔다. */
@Entity
@Table(name = "app_user",uniqueConstraints = @UniqueConstraint(columnNames = {"provider", "providerId"}))
@Getter
@NoArgsConstructor
public class AppUser {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true)
    private String email;

    @Column(nullable = false)
    private String name;

    @Column(nullable = true)
    private String passwordHash;

    @Column
    private String provider;

    @Column
    private String providerId;

    /** 이메일 가입용 */
    public AppUser(String email, String name, String passwordHash) {
        this.email = email;
        this.name = name;
        this.passwordHash = passwordHash;
    }

    /** 소셜 가입용 */
    public static AppUser social(String provider, String providerId, String name) {
        AppUser user = new AppUser();
        user.provider = provider;
        user.providerId = providerId;
        user.name = name;
        return user;
    }
}
