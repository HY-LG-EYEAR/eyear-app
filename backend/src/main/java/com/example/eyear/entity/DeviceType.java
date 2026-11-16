package com.example.eyear.entity;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.example.eyear.entity.Capability.opt;
import static com.example.eyear.entity.Capability.range;
import static com.example.eyear.entity.Capability.readonly;
import static com.example.eyear.entity.Capability.select;
import static com.example.eyear.entity.Capability.toggle;

/**
 * 지원 기기 카탈로그. 새 기기 종류는 여기에 상수 하나만 추가하면
 * 등록, 제어 검증, 제어 화면, 루틴 편집에 모두 반영된다.
 * activeKw는 작동 중 소비 전력(kW)으로, 시뮬레이터의 에너지 계산에 쓰인다.
 */
public enum DeviceType {
    AIR_CONDITIONER("에어컨", "공기·냉난방", 1.2,
            List.of(toggle("power", "전원"),
                    select("mode", "운전 모드", opt("cool", "냉방"), opt("heat", "난방"), opt("dry", "제습"), opt("fan", "송풍")),
                    range("targetTemp", "희망 온도", 18, 30, 1, "℃"),
                    select("fanSpeed", "바람 세기", opt("low", "약"), opt("mid", "중"), opt("high", "강")),
                    readonly("currentTemp", "현재 온도", "℃")),
            Map.of("power", false, "mode", "cool", "targetTemp", 24, "fanSpeed", "mid", "currentTemp", 27)),
    AIR_PURIFIER("공기청정기", "공기·냉난방", 0.05,
            List.of(toggle("power", "전원"),
                    select("mode", "운전 모드", opt("auto", "자동"), opt("sleep", "취침"), opt("turbo", "터보")),
                    select("fanSpeed", "바람 세기", opt("low", "약"), opt("mid", "중"), opt("high", "강")),
                    readonly("pm25", "초미세먼지", "㎍/㎥")),
            Map.of("power", false, "mode", "auto", "fanSpeed", "low", "pm25", 22)),
    WASHER("세탁기", "세탁·의류", 0.5,
            List.of(toggle("power", "전원"),
                    select("course", "코스", opt("standard", "표준"), opt("speed", "스피드"), opt("wool", "울"), opt("bedding", "이불")),
                    toggle("running", "작동"),
                    readonly("remainingMinutes", "남은 시간", "분")),
            Map.of("power", false, "course", "standard", "running", false, "remainingMinutes", 0)),
    DRYER("건조기", "세탁·의류", 0.9,
            List.of(toggle("power", "전원"),
                    select("course", "코스", opt("standard", "표준"), opt("speed", "스피드"), opt("wool", "울"), opt("bedding", "이불")),
                    toggle("running", "작동"),
                    readonly("remainingMinutes", "남은 시간", "분")),
            Map.of("power", false, "course", "standard", "running", false, "remainingMinutes", 0)),
    REFRIGERATOR("냉장고", "주방", 0.05,
            List.of(range("fridgeTemp", "냉장실 온도", 1, 7, 1, "℃"),
                    range("freezerTemp", "냉동실 온도", -23, -15, 1, "℃"),
                    toggle("expressFreeze", "급속 냉동")),
            Map.of("fridgeTemp", 3, "freezerTemp", -18, "expressFreeze", false)),
    DISHWASHER("식기세척기", "주방", 0.7,
            List.of(toggle("power", "전원"),
                    select("course", "코스", opt("standard", "표준"), opt("speed", "스피드")),
                    toggle("running", "작동"),
                    readonly("remainingMinutes", "남은 시간", "분")),
            Map.of("power", false, "course", "standard", "running", false, "remainingMinutes", 0)),
    ROBOT_VACUUM("로봇청소기", "청소", 0.04,
            List.of(toggle("running", "청소"),
                    select("mode", "청소 모드", opt("zigzag", "지그재그"), opt("edge", "꼼꼼"), opt("spot", "집중")),
                    readonly("battery", "배터리", "%")),
            Map.of("running", false, "mode", "zigzag", "battery", 80)),
    TV("TV", "TV·조명", 0.12,
            List.of(toggle("power", "전원"),
                    range("volume", "음량", 0, 100, 1, ""),
                    range("channel", "채널", 1, 999, 1, "")),
            Map.of("power", false, "volume", 15, "channel", 7)),
    LIGHT("조명", "TV·조명", 0.01,
            List.of(toggle("power", "전원"),
                    range("brightness", "밝기", 10, 100, 10, "%")),
            Map.of("power", false, "brightness", 80));

    private static final Map<String, Integer> COURSE_MINUTES =
            Map.of("standard", 48, "speed", 30, "wool", 40, "bedding", 60);

    private final String label;
    private final String category;
    private final double activeKw;
    private final List<Capability> capabilities;
    private final Map<String, Object> defaultState;

    DeviceType(String label, String category, double activeKw,
               List<Capability> capabilities, Map<String, Object> defaultState) {
        this.label = label;
        this.category = category;
        this.activeKw = activeKw;
        this.capabilities = capabilities;
        this.defaultState = defaultState;
    }

    public String getLabel() {
        return label;
    }

    public String getCategory() {
        return category;
    }

    public double getActiveKw() {
        return activeKw;
    }

    public List<Capability> getCapabilities() {
        return capabilities;
    }

    public Map<String, Object> getDefaultState() {
        return defaultState;
    }

    public Optional<Capability> capability(String key) {
        return capabilities.stream().filter(c -> c.key().equals(key)).findFirst();
    }

    public boolean has(String key) {
        return capability(key).isPresent();
    }

    /** 세탁기처럼 코스를 시작하면 남은 시간이 줄어드는 기기인지 여부. */
    public boolean isCycleDevice() {
        return has("remainingMinutes");
    }

    public int cycleMinutes(String course) {
        return COURSE_MINUTES.getOrDefault(course, 48);
    }
}
