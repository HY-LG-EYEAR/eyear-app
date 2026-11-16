package com.example.eyear.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 등록된 기기. 시뮬레이터와 사용자 제어가 동시에 상태를 바꾸므로
 * @Version 낙관적 락으로 한쪽 변경이 덮어써지는 일을 막는다.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class Device {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Version
    private Long version;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(nullable = false)
    private Home home;

    @ManyToOne(fetch = FetchType.LAZY)
    private Room room;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DeviceType type;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private boolean online = true;

    @Column(nullable = false)
    private boolean favorite;

    @Convert(converter = JsonMapConverter.class)
    @Column(nullable = false, length = 4000)
    private Map<String, Object> state = new LinkedHashMap<>();

    public Device(Home home, Room room, DeviceType type, String name) {
        this.home = home;
        this.room = room;
        this.type = type;
        this.name = name;
        this.state = new LinkedHashMap<>(type.getDefaultState());
    }

    /** 전력을 소비하며 작동 중인지 여부. 전원 개념이 없는 냉장고는 항상 작동 중이다. */
    public boolean isActive() {
        if (!online) {
            return false;
        }
        if (type.has("running")) {
            return Boolean.TRUE.equals(state.get("running"));
        }
        if (type.has("power")) {
            return Boolean.TRUE.equals(state.get("power"));
        }
        return true;
    }
}
