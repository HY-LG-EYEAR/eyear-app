package com.example.eyear.service;

import com.example.eyear.entity.Device;
import com.example.eyear.entity.DeviceUsage;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.DeviceUsageRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 실제 가전 대신 기기 상태를 변화시키는 시뮬레이터.
 * 데모에서 변화를 바로 볼 수 있도록 5초(1틱)를 1분으로 계산한다.
 */
@Component
@Slf4j
@ConditionalOnProperty(name = "app.simulator.enabled", havingValue = "true", matchIfMissing = true)
public class DeviceSimulator {
    private static final int LOW_BATTERY = 15;

    private final DeviceRepository devices;
    private final DeviceUsageRepository usages;
    private final NotificationService notifications;
    private final TransactionTemplate tx;

    public DeviceSimulator(DeviceRepository devices, DeviceUsageRepository usages,
                           NotificationService notifications, PlatformTransactionManager txManager) {
        this.devices = devices;
        this.usages = usages;
        this.notifications = notifications;
        this.tx = new TransactionTemplate(txManager);
    }

    @Scheduled(fixedDelay = 5000)
    public void tick() {
        try {
            tx.executeWithoutResult(status -> devices.findAll().stream().filter(Device::isOnline).forEach(this::step));
        } catch (OptimisticLockingFailureException e) {
            // 같은 순간 사용자가 기기를 제어한 경우다. 사용자 변경을 살리고 다음 틱에 다시 계산한다.
            log.debug("시뮬레이션 틱 건너뜀: {}", e.getMessage());
        }
    }

    private void step(Device device) {
        boolean active = device.isActive();
        if (active) {
            addEnergy(device);
        }
        Map<String, Object> s = new LinkedHashMap<>(device.getState());
        switch (device.getType()) {
            case AIR_CONDITIONER -> {
                if (active) {
                    double current = number(s, "currentTemp");
                    double target = number(s, "targetTemp");
                    if (current != target) {
                        s.put("currentTemp", current + Math.signum(target - current) * 0.5);
                    }
                }
            }
            case AIR_PURIFIER -> {
                int pm25 = (int) number(s, "pm25");
                s.put("pm25", active ? Math.max(5, pm25 - 1) : Math.min(40, pm25 + 1));
            }
            case WASHER, DRYER, DISHWASHER -> {
                if (active) {
                    int remaining = (int) number(s, "remainingMinutes") - 1;
                    s.put("remainingMinutes", Math.max(0, remaining));
                    if (remaining <= 0) {
                        s.put("running", false);
                        notifyDone(device, device.getType().getLabel() + " 작동이 완료되었습니다.");
                    }
                }
            }
            case ROBOT_VACUUM -> {
                int battery = (int) number(s, "battery");
                if (active) {
                    s.put("battery", battery - 1);
                    if (battery - 1 <= LOW_BATTERY) {
                        s.put("running", false);
                        notifyDone(device, "배터리가 부족해 청소를 중단하고 충전대로 돌아갑니다.");
                    }
                } else if (battery < 100) {
                    s.put("battery", battery + 1);
                }
            }
            default -> {
            }
        }
        device.setState(s);
    }

    private void notifyDone(Device device, String message) {
        notifications.notify(device.getHome().getOwner(), device.getName(), message, device.getId());
    }

    private void addEnergy(Device device) {
        LocalDate today = LocalDate.now();
        double kwhPerMinute = device.getType().getActiveKw() / 60;
        DeviceUsage usage = usages.findByDevice_IdAndUsageDate(device.getId(), today)
                .orElseGet(() -> usages.save(new DeviceUsage(device, today, 0)));
        usage.setEnergyKwh(usage.getEnergyKwh() + kwhPerMinute);
    }

    private static double number(Map<String, Object> state, String key) {
        return ((Number) state.get(key)).doubleValue();
    }
}
