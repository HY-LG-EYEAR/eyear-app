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

/** 사용자가 소유한 집. 공간(Room), 기기(Device), 루틴(Routine)의 상위 단위다. */
@Entity
@Getter
@NoArgsConstructor
public class Home {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private AppUser owner;

    public Home(String name, AppUser owner) {
        this.name = name;
        this.owner = owner;
    }

    /** 집 이름 바꾸기 (검사는 HomeService에서) */
    public void rename(String name) {
        this.name = name;
    }
}
