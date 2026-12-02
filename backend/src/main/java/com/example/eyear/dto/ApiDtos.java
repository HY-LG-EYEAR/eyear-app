package com.example.eyear.dto;

import com.example.eyear.entity.Capability;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** API 요청과 응답에 쓰는 DTO 모음. */
public final class ApiDtos {
    private ApiDtos() {
    }

    // 인증
    public record SignupRequest(String email, String name, String password) {
    }

    public record LoginRequest(String email, String password) {
    }

    public record UserDto(Long id, String email, String name) {
    }

    public record AuthResponse(String token, UserDto user) {
    }

    // 집과 공간
    public record NameRequest(String name) {
    }

    public record HomeDto(Long id, String name) {
    }

    public record RoomDto(Long id, String name) {
    }

    // 기기
    public record DeviceTypeDto(String type, String label, String category, List<CapabilityDto> capabilities) {
    }

    public record CapabilityDto(String key, String label, String kind, Integer min, Integer max, Integer step,
                                String unit, List<Capability.Option> options, boolean writable) {
    }

    public record CreateDeviceRequest(String type, String name, Long roomId) {
    }

    /** 전달된 필드만 변경한다. clearRoom이 true이면 공간 지정을 해제한다. */
    public record UpdateDeviceRequest(String name, Long roomId, Boolean clearRoom, Boolean favorite) {
    }

    public record DeviceDto(Long id, Long homeId, Long roomId, String roomName, String type, String typeLabel,
                            String category, String name, boolean online, boolean favorite, boolean active,
                            Map<String, Object> state) {
    }

    public record DiagnosisCheck(String name, String status, String message) {
    }

    public record DiagnosisDto(Long deviceId, String deviceName, String overall, List<DiagnosisCheck> checks) {
    }

    // 루틴
    public record RoutineActionRequest(Long deviceId, Map<String, Object> command) {
    }

    public record RoutineRequest(String name, String trigger, String time, List<String> days, Boolean enabled,
                                 List<RoutineActionRequest> actions) {
    }

    public record EnabledRequest(Boolean enabled) {
    }

    public record RoutineActionDto(Long deviceId, String deviceName, Map<String, Object> command) {
    }

    public record RoutineDto(Long id, String name, String trigger, String time, List<String> days, boolean enabled,
                             Instant lastRunAt, List<RoutineActionDto> actions) {
    }

    public record RoutineRunResult(int succeeded, List<String> failures) {
    }

    // 가족
    /** 가족 추가·수정. preferredTempC는 18~30, 비워도 됨 */
    public record FamilyMemberRequest(String displayName, Double preferredTempC) {
    }

    /** Node에 등록을 마친 뒤 앱이 알려주는 값. 보낸 것만 바뀐다 */
    public record EnrollmentRequest(Boolean faceEnrolled, Boolean voiceEnrolled) {
    }

    public record FamilyMemberDto(Long id, String identity, String displayName, Double preferredTempC,
                                  boolean faceEnrolled, boolean voiceEnrolled) {
    }

    // 알림
    public record NotificationDto(Long id, String title, String body, Long deviceId, boolean read, Instant createdAt) {
    }

    public record UnreadCount(long count) {
    }

    // 에너지 리포트
    public record DailyEnergy(LocalDate date, double kwh) {
    }

    public record DeviceEnergy(Long deviceId, String name, String type, double kwh) {
    }

    public record EnergyReport(LocalDate from, LocalDate to, double totalKwh, double todayKwh,
                               List<DailyEnergy> daily, List<DeviceEnergy> byDevice) {
    }
}
