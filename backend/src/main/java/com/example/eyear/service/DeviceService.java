package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.CapabilityDto;
import com.example.eyear.dto.ApiDtos.CreateDeviceRequest;
import com.example.eyear.dto.ApiDtos.DeviceDto;
import com.example.eyear.dto.ApiDtos.DeviceTypeDto;
import com.example.eyear.dto.ApiDtos.DiagnosisCheck;
import com.example.eyear.dto.ApiDtos.DiagnosisDto;
import com.example.eyear.dto.ApiDtos.UpdateDeviceRequest;
import com.example.eyear.entity.Device;
import com.example.eyear.entity.DeviceType;
import com.example.eyear.entity.Home;
import com.example.eyear.entity.Room;
import com.example.eyear.entity.RoutineAction;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.DeviceUsageRepository;
import com.example.eyear.repository.Repositories.NotificationRepository;
import com.example.eyear.repository.Repositories.RoomRepository;
import com.example.eyear.repository.Repositories.RoutineActionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DeviceService {
    private final HomeService homeService;
    private final DeviceCommandService commands;
    private final DeviceRepository devices;
    private final RoomRepository rooms;
    private final DeviceUsageRepository usages;
    private final RoutineActionRepository routineActions;
    private final NotificationRepository notifications;

    public List<DeviceTypeDto> catalog() {
        return Arrays.stream(DeviceType.values()).map(type -> new DeviceTypeDto(
                type.name(), type.getLabel(), type.getCategory(),
                type.getCapabilities().stream().map(c -> new CapabilityDto(
                        c.key(), c.label(), c.kind().name(), c.min(), c.max(), c.step(),
                        c.unit(), c.options(), c.isWritable())).toList())).toList();
    }

    public Device requireDevice(Long userId, Long deviceId) {
        return devices.findByIdAndHome_Owner_Id(deviceId, userId).orElseThrow(() -> ApiException.notFound("기기"));
    }

    @Transactional(readOnly = true)
    public List<DeviceDto> list(Long userId, Long homeId) {
        homeService.requireHome(userId, homeId);
        return devices.findByHome_IdOrderById(homeId).stream().map(DeviceService::toDto).toList();
    }

    @Transactional(readOnly = true)
    public DeviceDto get(Long userId, Long deviceId) {
        return toDto(requireDevice(userId, deviceId));
    }

    @Transactional
    public DeviceDto create(Long userId, Long homeId, CreateDeviceRequest req) {
        Home home = homeService.requireHome(userId, homeId);
        DeviceType type;
        try {
            type = DeviceType.valueOf(String.valueOf(req.type()));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("지원하지 않는 기기 종류입니다.");
        }
        String name = Validation.requireName(req.name(), "기기 이름");
        Room room = req.roomId() == null ? null : requireRoomInHome(userId, req.roomId(), homeId);
        return toDto(devices.save(new Device(home, room, type, name)));
    }

    @Transactional
    public DeviceDto update(Long userId, Long deviceId, UpdateDeviceRequest req) {
        Device device = requireDevice(userId, deviceId);
        if (req.name() != null) {
            device.setName(Validation.requireName(req.name(), "기기 이름"));
        }
        if (Boolean.TRUE.equals(req.clearRoom())) {
            device.setRoom(null);
        } else if (req.roomId() != null) {
            device.setRoom(requireRoomInHome(userId, req.roomId(), device.getHome().getId()));
        }
        if (req.favorite() != null) {
            device.setFavorite(req.favorite());
        }
        return toDto(device);
    }

    @Transactional
    public DeviceDto control(Long userId, Long deviceId, Map<String, Object> command) {
        Device device = requireDevice(userId, deviceId);
        commands.apply(device, command);
        return toDto(device);
    }

    /** 사용량을 지우고, 이 기기만 쓰던 루틴 동작을 제거한 뒤 기기를 삭제한다. */
    @Transactional
    public void delete(Long userId, Long deviceId) {
        Device device = requireDevice(userId, deviceId);
        usages.deleteByDevice_Id(deviceId);
        for (RoutineAction action : routineActions.findByDevice_Id(deviceId)) {
            action.getRoutine().getActions().remove(action);
        }
        notifications.clearDevice(deviceId);
        devices.delete(device);
    }

    /** 현재 상태를 규칙으로 점검한 스마트 진단 결과. */
    @Transactional(readOnly = true)
    public DiagnosisDto diagnose(Long userId, Long deviceId) {
        Device device = requireDevice(userId, deviceId);
        List<DiagnosisCheck> checks = new ArrayList<>();
        checks.add(device.isOnline()
                ? new DiagnosisCheck("네트워크 연결", "OK", "기기가 정상적으로 연결되어 있습니다.")
                : new DiagnosisCheck("네트워크 연결", "WARN", "기기가 오프라인입니다. 전원과 Wi-Fi를 확인해 주세요."));
        if (device.isOnline()) {
            checks.add(checkState(device));
        }
        boolean warned = checks.stream().anyMatch(c -> c.status().equals("WARN"));
        return new DiagnosisDto(device.getId(), device.getName(), warned ? "WARN" : "OK", checks);
    }

    private DiagnosisCheck checkState(Device device) {
        Map<String, Object> s = device.getState();
        String warning = switch (device.getType()) {
            case AIR_CONDITIONER -> Boolean.TRUE.equals(s.get("power"))
                    && Math.abs(number(s, "currentTemp") - number(s, "targetTemp")) >= 6
                    ? "희망 온도와 현재 온도의 차이가 큽니다. 창문과 필터를 확인해 주세요." : null;
            case AIR_PURIFIER -> number(s, "pm25") > 35 ? "초미세먼지 농도가 높습니다. 필터 상태를 확인해 주세요." : null;
            case REFRIGERATOR -> number(s, "fridgeTemp") > 5 ? "냉장실 온도가 높게 설정되어 있습니다." : null;
            case ROBOT_VACUUM -> number(s, "battery") < 20 ? "배터리가 부족합니다. 충전대에 올려 주세요." : null;
            default -> null;
        };
        return warning == null
                ? new DiagnosisCheck("작동 상태", "OK", "이상 징후가 발견되지 않았습니다.")
                : new DiagnosisCheck("작동 상태", "WARN", warning);
    }

    private static double number(Map<String, Object> state, String key) {
        return ((Number) state.get(key)).doubleValue();
    }

    private Room requireRoomInHome(Long userId, Long roomId, Long homeId) {
        return rooms.findByIdAndHome_Owner_Id(roomId, userId)
                .filter(room -> room.getHome().getId().equals(homeId))
                .orElseThrow(() -> ApiException.notFound("공간"));
    }

    static DeviceDto toDto(Device d) {
        Room room = d.getRoom();
        return new DeviceDto(d.getId(), d.getHome().getId(), room == null ? null : room.getId(),
                room == null ? null : room.getName(), d.getType().name(), d.getType().getLabel(),
                d.getType().getCategory(), d.getName(), d.isOnline(), d.isFavorite(), d.isActive(), d.getState());
    }
}
