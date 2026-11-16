package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.EnabledRequest;
import com.example.eyear.dto.ApiDtos.RoutineActionDto;
import com.example.eyear.dto.ApiDtos.RoutineActionRequest;
import com.example.eyear.dto.ApiDtos.RoutineDto;
import com.example.eyear.dto.ApiDtos.RoutineRequest;
import com.example.eyear.dto.ApiDtos.RoutineRunResult;
import com.example.eyear.entity.Device;
import com.example.eyear.entity.Home;
import com.example.eyear.entity.Routine;
import com.example.eyear.entity.RoutineAction;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.RoutineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoutineService {
    private final HomeService homeService;
    private final DeviceService deviceService;
    private final DeviceCommandService commands;
    private final NotificationService notifications;
    private final RoutineRepository routines;
    private final DeviceRepository devices;

    @Transactional(readOnly = true)
    public List<RoutineDto> list(Long userId, Long homeId) {
        homeService.requireHome(userId, homeId);
        return routines.findByHome_IdOrderById(homeId).stream().map(RoutineService::toDto).toList();
    }

    @Transactional(readOnly = true)
    public RoutineDto get(Long userId, Long routineId) {
        return toDto(requireRoutine(userId, routineId));
    }

    @Transactional
    public RoutineDto create(Long userId, Long homeId, RoutineRequest req) {
        Home home = homeService.requireHome(userId, homeId);
        Routine routine = new Routine(home, Validation.requireName(req.name(), "루틴 이름"));
        applyRequest(userId, routine, req);
        return toDto(routines.save(routine));
    }

    @Transactional
    public RoutineDto update(Long userId, Long routineId, RoutineRequest req) {
        Routine routine = requireRoutine(userId, routineId);
        routine.setName(Validation.requireName(req.name(), "루틴 이름"));
        applyRequest(userId, routine, req);
        routines.flush();
        return toDto(routine);
    }

    @Transactional
    public RoutineDto setEnabled(Long userId, Long routineId, EnabledRequest req) {
        if (req.enabled() == null) {
            throw ApiException.badRequest("enabled 값이 필요합니다.");
        }
        Routine routine = requireRoutine(userId, routineId);
        routine.setEnabled(req.enabled());
        return toDto(routine);
    }

    @Transactional
    public void delete(Long userId, Long routineId) {
        routines.delete(requireRoutine(userId, routineId));
    }

    @Transactional
    public RoutineRunResult run(Long userId, Long routineId) {
        return execute(requireRoutine(userId, routineId));
    }

    /** 지금 시각과 요일에 맞는 시간 예약 루틴을 실행한다. 스케줄러가 1분마다 호출한다. */
    @Transactional
    public int runDue(LocalDateTime now) {
        LocalTime minute = now.toLocalTime().truncatedTo(ChronoUnit.MINUTES);
        DayOfWeek today = now.getDayOfWeek();
        int count = 0;
        for (Routine routine : routines.findByEnabledTrueAndTriggerType(Routine.Trigger.TIME)) {
            if (minute.equals(routine.getTriggerTime()) && routine.days().contains(today)) {
                execute(routine);
                count++;
            }
        }
        return count;
    }

    /** 한 기기가 실패해도 나머지 기기는 계속 실행하고, 결과를 알림으로 남긴다. */
    private RoutineRunResult execute(Routine routine) {
        int succeeded = 0;
        List<String> failures = new ArrayList<>();
        for (RoutineAction action : routine.getActions()) {
            try {
                commands.apply(action.getDevice(), action.getCommand());
                succeeded++;
            } catch (ApiException e) {
                failures.add(e.getMessage());
            }
        }
        routine.setLastRunAt(Instant.now());
        String body = failures.isEmpty()
                ? succeeded + "개 기기에 적용했습니다."
                : succeeded + "개 성공, " + failures.size() + "개 실패 — " + String.join(" / ", failures);
        notifications.notify(routine.getHome().getOwner(), "루틴 실행: " + routine.getName(), body, null);
        return new RoutineRunResult(succeeded, failures);
    }

    private void applyRequest(Long userId, Routine routine, RoutineRequest req) {
        Routine.Trigger trigger;
        try {
            trigger = Routine.Trigger.valueOf(String.valueOf(req.trigger()));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("실행 조건이 올바르지 않습니다.");
        }
        routine.setTriggerType(trigger);
        if (trigger == Routine.Trigger.TIME) {
            routine.setTriggerTime(parseTime(req.time()));
            routine.setTriggerDays(parseDays(req.days()));
        } else {
            routine.setTriggerTime(null);
            routine.setTriggerDays(null);
        }
        if (req.enabled() != null) {
            routine.setEnabled(req.enabled());
        }
        if (req.actions() == null || req.actions().isEmpty()) {
            throw ApiException.badRequest("실행할 기기를 하나 이상 선택해 주세요.");
        }
        List<RoutineAction> next = new ArrayList<>();
        for (RoutineActionRequest action : req.actions()) {
            if (action.deviceId() == null) {
                throw ApiException.badRequest("기기를 선택해 주세요.");
            }
            Device device = deviceService.requireDevice(userId, action.deviceId());
            if (!device.getHome().getId().equals(routine.getHome().getId())) {
                throw ApiException.notFound("기기");
            }
            Map<String, Object> command = commands.validate(device.getType(), action.command());
            next.add(new RoutineAction(routine, device, command));
        }
        routine.getActions().clear();
        routine.getActions().addAll(next);
    }

    private static LocalTime parseTime(String time) {
        try {
            return LocalTime.parse(String.valueOf(time)).truncatedTo(ChronoUnit.MINUTES);
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("시간은 HH:mm 형식이어야 합니다.");
        }
    }

    private static String parseDays(List<String> days) {
        if (days == null || days.isEmpty()) {
            throw ApiException.badRequest("반복 요일을 하나 이상 선택해 주세요.");
        }
        try {
            return days.stream().map(DayOfWeek::valueOf).distinct().map(DayOfWeek::name)
                    .collect(Collectors.joining(","));
        } catch (IllegalArgumentException | NullPointerException e) {
            throw ApiException.badRequest("요일 값이 올바르지 않습니다.");
        }
    }

    private Routine requireRoutine(Long userId, Long routineId) {
        return routines.findByIdAndHome_Owner_Id(routineId, userId).orElseThrow(() -> ApiException.notFound("루틴"));
    }

    private static RoutineDto toDto(Routine r) {
        return new RoutineDto(r.getId(), r.getName(), r.getTriggerType().name(),
                r.getTriggerTime() == null ? null : r.getTriggerTime().toString(),
                r.days().stream().map(DayOfWeek::name).toList(), r.isEnabled(), r.getLastRunAt(),
                r.getActions().stream().map(a -> new RoutineActionDto(
                        a.getDevice().getId(), a.getDevice().getName(), a.getCommand())).toList());
    }
}
