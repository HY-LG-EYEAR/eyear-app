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
import lombok.Setter;

import java.time.LocalDate;

/** 기기별 일일 전력 사용량. */
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"device_id", "usage_date"}))
@Getter
@NoArgsConstructor
public class DeviceUsage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "device_id", nullable = false)
    private Device device;

    @Column(name = "usage_date", nullable = false)
    private LocalDate usageDate;

    @Setter
    @Column(nullable = false)
    private double energyKwh;

    public DeviceUsage(Device device, LocalDate usageDate, double energyKwh) {
        this.device = device;
        this.usageDate = usageDate;
        this.energyKwh = energyKwh;
    }
}
