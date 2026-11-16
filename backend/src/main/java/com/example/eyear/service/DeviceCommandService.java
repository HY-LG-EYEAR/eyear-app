package com.example.eyear.service;

import com.example.eyear.entity.Capability;
import com.example.eyear.entity.Device;
import com.example.eyear.entity.DeviceType;
import com.example.eyear.exception.ApiException;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 제어 명령의 검증과 적용을 맡는다.
 * 루틴이 기기별 실패를 잡아 계속 진행할 수 있도록 일부러 @Transactional을 붙이지 않았다.
 * 붙이면 예외가 전체 트랜잭션을 롤백 대상으로 표시한다.
 * 실제 기기를 연동한다면 apply의 상태 반영 지점을 제조사 API 호출로 바꾸면 된다.
 */
@Service
public class DeviceCommandService {

    /** 기능 명세에 맞는 명령인지 검사하고, 정규화한 명령을 돌려준다. */
    public Map<String, Object> validate(DeviceType type, Map<String, Object> command) {
        if (command == null || command.isEmpty()) {
            throw ApiException.badRequest("변경할 항목이 없습니다.");
        }
        Map<String, Object> normalized = new LinkedHashMap<>();
        command.forEach((key, value) -> {
            Capability cap = type.capability(key)
                    .filter(Capability::isWritable)
                    .orElseThrow(() -> ApiException.badRequest("제어할 수 없는 항목입니다: " + key));
            normalized.put(key, normalize(cap, value));
        });
        return normalized;
    }

    /** 명령을 검증해 기기 상태에 반영한다. 실패하면 상태는 전혀 바뀌지 않는다. */
    public void apply(Device device, Map<String, Object> rawCommand) {
        DeviceType type = device.getType();
        Map<String, Object> command = validate(type, rawCommand);
        if (!device.isOnline()) {
            throw ApiException.conflict(device.getName() + ": 기기가 연결되어 있지 않습니다.");
        }

        Map<String, Object> current = device.getState();
        Map<String, Object> next = new LinkedHashMap<>(current);
        next.putAll(command);

        if (type.has("power") && !Boolean.TRUE.equals(next.get("power"))) {
            boolean onlyPower = command.size() == 1 && command.containsKey("power");
            if (!onlyPower) {
                throw ApiException.conflict(device.getName() + ": 전원을 먼저 켜 주세요.");
            }
            if (type.has("running")) {
                next.put("running", false);
            }
        }
        applyCycleRules(device, command, current, next);
        device.setState(next);
    }

    private void applyCycleRules(Device device, Map<String, Object> command,
                                 Map<String, Object> current, Map<String, Object> next) {
        DeviceType type = device.getType();
        boolean wasRunning = Boolean.TRUE.equals(current.get("running"));
        boolean willRun = Boolean.TRUE.equals(next.get("running"));

        if (type == DeviceType.ROBOT_VACUUM && willRun && !wasRunning
                && ((Number) current.get("battery")).intValue() <= 15) {
            throw ApiException.conflict(device.getName() + ": 배터리가 부족해 청소를 시작할 수 없습니다.");
        }
        if (!type.isCycleDevice()) {
            return;
        }
        if (wasRunning && willRun && command.containsKey("course")) {
            throw ApiException.conflict(device.getName() + ": 작동 중에는 코스를 바꿀 수 없습니다.");
        }
        if (willRun && !wasRunning) {
            next.put("remainingMinutes", type.cycleMinutes((String) next.get("course")));
        } else if (!willRun) {
            next.put("remainingMinutes", 0);
        }
    }

    private Object normalize(Capability cap, Object value) {
        switch (cap.kind()) {
            case TOGGLE -> {
                if (value instanceof Boolean) {
                    return value;
                }
                throw ApiException.badRequest(cap.label() + " 값이 올바르지 않습니다.");
            }
            case SELECT -> {
                boolean known = cap.options().stream().anyMatch(o -> o.value().equals(value));
                if (known) {
                    return value;
                }
                throw ApiException.badRequest(cap.label() + " 값이 올바르지 않습니다.");
            }
            case RANGE -> {
                if (!(value instanceof Number number) || number.doubleValue() != Math.rint(number.doubleValue())) {
                    throw ApiException.badRequest(cap.label() + " 값은 정수여야 합니다.");
                }
                int n = number.intValue();
                if (n < cap.min() || n > cap.max() || (n - cap.min()) % cap.step() != 0) {
                    throw ApiException.badRequest(cap.label() + " 값은 " + cap.min() + "~" + cap.max()
                            + " 범위에서 " + cap.step() + " 단위여야 합니다.");
                }
                return n;
            }
            default -> throw ApiException.badRequest(cap.label() + "은(는) 변경할 수 없습니다.");
        }
    }
}
