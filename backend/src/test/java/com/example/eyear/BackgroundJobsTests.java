package com.example.eyear;

import com.example.eyear.entity.AppUser;
import com.example.eyear.entity.Device;
import com.example.eyear.entity.DeviceType;
import com.example.eyear.entity.Home;
import com.example.eyear.entity.Routine;
import com.example.eyear.entity.RoutineAction;
import com.example.eyear.repository.Repositories.AppUserRepository;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.DeviceUsageRepository;
import com.example.eyear.repository.Repositories.HomeRepository;
import com.example.eyear.repository.Repositories.RoutineRepository;
import com.example.eyear.service.DeviceSimulator;
import com.example.eyear.service.NotificationService;
import com.example.eyear.service.RoutineService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.PlatformTransactionManager;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** 스케줄러로 도는 예약 루틴과 시뮬레이터의 동작을 시간을 기다리지 않고 직접 호출해 검증한다. */
@SpringBootTest(properties = {
        "app.seed.enabled=false",
        "app.simulator.enabled=false",
        "spring.datasource.url=jdbc:h2:mem:jobstest",
})
class BackgroundJobsTests {
    @Autowired AppUserRepository users;
    @Autowired HomeRepository homes;
    @Autowired DeviceRepository devices;
    @Autowired DeviceUsageRepository usages;
    @Autowired RoutineRepository routines;
    @Autowired RoutineService routineService;
    @Autowired NotificationService notifications;
    @Autowired PlatformTransactionManager txManager;

    private AppUser user;
    private Home home;

    private Device newDevice(DeviceType type, Map<String, Object> overrides) {
        user = users.save(new AppUser(UUID.randomUUID() + "@test.com", "테스터", "unused"));
        home = homes.save(new Home("집", user));
        Device device = new Device(home, null, type, "테스트 기기");
        Map<String, Object> state = new LinkedHashMap<>(device.getState());
        state.putAll(overrides);
        device.setState(state);
        return devices.save(device);
    }

    private boolean power(Device device) {
        return Boolean.TRUE.equals(devices.findById(device.getId()).orElseThrow().getState().get("power"));
    }

    @Test
    void timeRoutineRunsOnlyAtMatchingMinuteAndDay() {
        Device light = newDevice(DeviceType.LIGHT, Map.of());
        Routine routine = new Routine(home, "기상");
        routine.setTriggerType(Routine.Trigger.TIME);
        routine.setTriggerTime(LocalTime.of(7, 0));
        routine.setTriggerDays("MONDAY");
        routine.getActions().add(new RoutineAction(routine, light, Map.of("power", true)));
        routines.save(routine);

        // 2026-11-02는 월요일, 11-03은 화요일이다.
        routineService.runDue(LocalDateTime.of(2026, 11, 2, 7, 1));
        assertThat(power(light)).as("다른 시각").isFalse();
        routineService.runDue(LocalDateTime.of(2026, 11, 3, 7, 0));
        assertThat(power(light)).as("다른 요일").isFalse();

        routine.setEnabled(false);
        routines.save(routine);
        routineService.runDue(LocalDateTime.of(2026, 11, 2, 7, 0));
        assertThat(power(light)).as("사용 안 함").isFalse();

        Routine enabled = routines.findById(routine.getId()).orElseThrow();
        enabled.setEnabled(true);
        routines.save(enabled);
        routineService.runDue(LocalDateTime.of(2026, 11, 2, 7, 0, 30));
        assertThat(power(light)).as("일치").isTrue();
        assertThat(notifications.unreadCount(user.getId())).isEqualTo(1);
    }

    @Test
    void simulatorFinishesCycleNotifiesAndRecordsEnergy() {
        Device washer = newDevice(DeviceType.WASHER, Map.of("power", true, "running", true, "remainingMinutes", 1));
        new DeviceSimulator(devices, usages, notifications, txManager).tick();

        Map<String, Object> state = devices.findById(washer.getId()).orElseThrow().getState();
        assertThat(state.get("running")).isEqualTo(false);
        assertThat(state.get("remainingMinutes")).isEqualTo(0);
        assertThat(notifications.list(user.getId())).singleElement()
                .satisfies(n -> assertThat(n.body()).contains("완료"));
        assertThat(usages.findByDevice_IdAndUsageDate(washer.getId(), LocalDate.now())).isPresent();
    }

    @Test
    void simulatorStopsVacuumOnLowBattery() {
        Device vacuum = newDevice(DeviceType.ROBOT_VACUUM, Map.of("running", true, "battery", 16));
        new DeviceSimulator(devices, usages, notifications, txManager).tick();

        Map<String, Object> state = devices.findById(vacuum.getId()).orElseThrow().getState();
        assertThat(state.get("running")).isEqualTo(false);
        assertThat(state.get("battery")).isEqualTo(15);
        assertThat(notifications.unreadCount(user.getId())).isEqualTo(1);
    }
}
