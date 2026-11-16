package com.example.eyear.service;

import com.example.eyear.exception.ApiException;

final class Validation {
    private static final int MAX_NAME_LENGTH = 30;

    private Validation() {
    }

    /** 앞뒤 공백을 제거한 이름을 돌려주고, 비었거나 너무 길면 400 오류를 낸다. */
    static String requireName(String value, String field) {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty()) {
            throw ApiException.badRequest(field + "을(를) 입력해 주세요.");
        }
        if (name.length() > MAX_NAME_LENGTH) {
            throw ApiException.badRequest(field + "은(는) " + MAX_NAME_LENGTH + "자 이하여야 합니다.");
        }
        return name;
    }
}
