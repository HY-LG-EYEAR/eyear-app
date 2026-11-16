package com.example.eyear.entity;

import java.util.List;

/**
 * 기기가 제공하는 기능 하나의 명세.
 * 서버는 이 명세로 제어 명령을 검증하고, 프론트엔드는 이 명세로 제어 화면을 그린다.
 */
public record Capability(String key, String label, Kind kind, Integer min, Integer max, Integer step,
                         String unit, List<Option> options) {

    public enum Kind {TOGGLE, RANGE, SELECT, READONLY}

    public record Option(String value, String label) {
    }

    public boolean isWritable() {
        return kind != Kind.READONLY;
    }

    public static Capability toggle(String key, String label) {
        return new Capability(key, label, Kind.TOGGLE, null, null, null, null, List.of());
    }

    public static Capability range(String key, String label, int min, int max, int step, String unit) {
        return new Capability(key, label, Kind.RANGE, min, max, step, unit, List.of());
    }

    public static Capability select(String key, String label, Option... options) {
        return new Capability(key, label, Kind.SELECT, null, null, null, null, List.of(options));
    }

    public static Capability readonly(String key, String label, String unit) {
        return new Capability(key, label, Kind.READONLY, null, null, null, unit, List.of());
    }

    public static Option opt(String value, String label) {
        return new Option(value, label);
    }
}
