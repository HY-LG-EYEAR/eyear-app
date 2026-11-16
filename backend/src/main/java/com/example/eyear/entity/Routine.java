package com.example.eyear.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** 스마트 루틴: 수동 또는 지정 시각에 여러 기기를 한 번에 제어한다. */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class Routine {
    public enum Trigger {MANUAL, TIME}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private Home home;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Trigger triggerType = Trigger.MANUAL;

    private LocalTime triggerTime;

    /** 쉼표로 구분한 DayOfWeek 이름. 예: MONDAY,FRIDAY */
    private String triggerDays;

    @Column(nullable = false)
    private boolean enabled = true;

    private Instant lastRunAt;

    @OneToMany(mappedBy = "routine", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<RoutineAction> actions = new ArrayList<>();

    public Routine(Home home, String name) {
        this.home = home;
        this.name = name;
    }

    public List<DayOfWeek> days() {
        if (triggerDays == null || triggerDays.isBlank()) {
            return List.of();
        }
        return Arrays.stream(triggerDays.split(",")).map(DayOfWeek::valueOf).toList();
    }
}
