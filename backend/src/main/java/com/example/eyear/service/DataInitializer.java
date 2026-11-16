package com.example.eyear.service;

import com.example.eyear.entity.AppUser;
import com.example.eyear.entity.Device;
import com.example.eyear.entity.DeviceType;
import com.example.eyear.entity.DeviceUsage;
import com.example.eyear.entity.Home;
import com.example.eyear.entity.Room;
import com.example.eyear.entity.Routine;
import com.example.eyear.entity.RoutineAction;
import com.example.eyear.repository.Repositories.AppUserRepository;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.DeviceUsageRepository;
import com.example.eyear.repository.Repositories.HomeRepository;
import com.example.eyear.repository.Repositories.RoomRepository;
import com.example.eyear.repository.Repositories.RoutineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Random;

/** 개발용 데모 계정(demo@example.com / demo1234)과 샘플 데이터를 넣는다. 운영에서는 끈다. */
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
public class DataInitializer implements ApplicationRunner {
    private final AuthService authService;
    private final NotificationService notifications;
    private final AppUserRepository users;
    private final HomeRepository homes;
    private final RoomRepository rooms;
    private final DeviceRepository devices;
    private final DeviceUsageRepository usages;
    private final RoutineRepository routines;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (users.count() > 0) {
            return;
        }
        AppUser user = users.save(new AppUser("demo@example.com", "데모 사용자", authService.hashPassword("demo1234")));
        Home home = homes.save(new Home("우리 집", user));
        Room living = rooms.save(new Room("거실", home));
        Room kitchen = rooms.save(new Room("주방", home));
        Room bedroom = rooms.save(new Room("안방", home));
        Room utility = rooms.save(new Room("다용도실", home));

        Device ac = device(home, living, DeviceType.AIR_CONDITIONER, "거실 에어컨", true);
        Device purifier = device(home, living, DeviceType.AIR_PURIFIER, "거실 공기청정기", true);
        Device tv = device(home, living, DeviceType.TV, "거실 TV", false);
        Device vacuum = device(home, living, DeviceType.ROBOT_VACUUM, "로봇청소기", false);
        device(home, kitchen, DeviceType.REFRIGERATOR, "냉장고", true);
        device(home, kitchen, DeviceType.DISHWASHER, "식기세척기", false);
        device(home, utility, DeviceType.WASHER, "세탁기", true);
        device(home, utility, DeviceType.DRYER, "건조기", false);
        Device light = device(home, bedroom, DeviceType.LIGHT, "안방 조명", false);
        Device hallLight = device(home, null, DeviceType.LIGHT, "복도 조명", false);
        hallLight.setOnline(false);

        seedUsage();

        Routine away = new Routine(home, "외출 모드");
        away.getActions().add(new RoutineAction(away, ac, Map.of("power", false)));
        away.getActions().add(new RoutineAction(away, tv, Map.of("power", false)));
        away.getActions().add(new RoutineAction(away, light, Map.of("power", false)));
        away.getActions().add(new RoutineAction(away, vacuum, Map.of("running", true)));
        routines.save(away);

        Routine sleep = new Routine(home, "취침 모드");
        sleep.setTriggerType(Routine.Trigger.TIME);
        sleep.setTriggerTime(LocalTime.of(23, 0));
        sleep.setTriggerDays(String.join(",", List.of(DayOfWeek.values()).stream().map(DayOfWeek::name).toList()));
        sleep.getActions().add(new RoutineAction(sleep, light, Map.of("power", false)));
        sleep.getActions().add(new RoutineAction(sleep, tv, Map.of("power", false)));
        sleep.getActions().add(new RoutineAction(sleep, purifier, Map.of("power", true, "mode", "sleep")));
        routines.save(sleep);

        notifications.notify(user, "환영합니다", "모든 기기는 시뮬레이션입니다. 자유롭게 제어해 보세요.", null);
    }

    private Device device(Home home, Room room, DeviceType type, String name, boolean favorite) {
        Device device = new Device(home, room, type, name);
        device.setFavorite(favorite);
        return devices.save(device);
    }

    /** 리포트 화면에서 볼 수 있도록 지난 30일 사용량을 고정 시드 난수로 만든다. */
    private void seedUsage() {
        Random random = new Random(42);
        Map<DeviceType, Double> dailyKwh = Map.of(
                DeviceType.AIR_CONDITIONER, 3.2, DeviceType.REFRIGERATOR, 1.1, DeviceType.WASHER, 0.5,
                DeviceType.DRYER, 0.9, DeviceType.TV, 0.4, DeviceType.AIR_PURIFIER, 0.3,
                DeviceType.DISHWASHER, 0.6, DeviceType.ROBOT_VACUUM, 0.05, DeviceType.LIGHT, 0.1);
        LocalDate today = LocalDate.now();
        for (Device device : devices.findAll()) {
            if (!device.isOnline()) {
                continue;
            }
            for (int back = 30; back >= 1; back--) {
                double kwh = dailyKwh.get(device.getType()) * (0.6 + random.nextDouble() * 0.8);
                usages.save(new DeviceUsage(device, today.minusDays(back), kwh));
            }
        }
    }
}
