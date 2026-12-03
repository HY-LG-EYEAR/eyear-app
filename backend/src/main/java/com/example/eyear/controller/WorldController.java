package com.example.eyear.controller;

import com.example.eyear.entity.FamilyMember;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.FamilyMemberRepository;
import com.example.eyear.repository.Repositories.HomeRepository;
import com.example.eyear.service.WorldService;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;

/**
 * World Model(eyear-worldmodel)과 주고받는 곳. 둘 다 World Model이 먼저 부른다 (집 안 → 서버).
 *   A. GET  /api/world/homes/{homeId}/app-data   앱 설정을 가져감 (계약 2.0 profiles / routines / user_restrictions)
 *   B. POST /api/world/homes/{homeId}/snapshots  집 상태 스냅샷(계약 2.0 WorldSnapshot)을 놓고 감
 *
 * - World Model은 로그인한 사용자가 아니므로 앱 토큰 대신 팀 전용 키(X-EYEAR-World-Key)로 들어온다.
 *   키는 secret.properties의 app.world.api-key. 없으면 이 주소는 아무도 못 쓴다.
 * - WebConfig에서 /api/world/** 는 로그인 검사에서 빼야 한다.
 * - 생체정보(사진·녹음·특징값)는 여기 없다. identity·온도·조용히 설정만.
 */
@RestController
@RequestMapping("/api/world")
public class WorldController {
    private final HomeRepository homes;
    private final FamilyMemberRepository members;
    private final Environment env;
    private final WorldService worldService;

    public WorldController(HomeRepository homes, FamilyMemberRepository members, Environment env,
                           WorldService worldService) {
        this.homes = homes;
        this.members = members;
        this.env = env;
        this.worldService = worldService;
    }

    // ---------- 계약 2.0 모양 (키 이름을 그대로 맞춤. null도 빼지 않고 보낸다) ----------

    public record WorldProfile(
            @JsonProperty("profile_id") String profileId,
            @JsonProperty("identity") String identity,
            @JsonProperty("preferred_min_c") Double preferredMinC,
            @JsonProperty("preferred_max_c") Double preferredMaxC,
            @JsonProperty("quiet_rest") Boolean quietRest,
            @JsonProperty("quiet_meeting") Boolean quietMeeting) {
    }

    public record WorldAppData(
            @JsonProperty("home_id") String homeId,
            @JsonProperty("profiles") List<WorldProfile> profiles,
            @JsonProperty("routines") List<Object> routines,
            @JsonProperty("user_restrictions") List<Object> userRestrictions) {
    }

    /** World Model이 몇 초마다 읽는다 → engine.set_profiles / set_routines / set_restrictions */
    @GetMapping("/homes/{homeId}/app-data")
    @Transactional(readOnly = true)
    public WorldAppData appData(@RequestHeader(value = "X-EYEAR-World-Key", required = false) String key,
                                @PathVariable Long homeId) {
        checkKey(key);
        if (!homes.existsById(homeId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "집을 찾을 수 없습니다.");
        }
        List<WorldProfile> profiles = members.findByHomeIdOrderByMemberNoAsc(homeId).stream()
                .map(WorldController::toProfile)
                .toList();
        // 앱 루틴은 World Model 기기 ID와 아직 연결 안 됨 → 빈 목록. 제한(이 방 청소 금지 등)도 아직 없음
        return new WorldAppData(String.valueOf(homeId), profiles, List.of(), List.of());
    }

    /**
     * B. World Model이 스냅샷을 놓고 감. 중앙(:8765)에 보내는 것과 같은 본문을 그대로 보내면 된다.
     * 202 = 받음. 같은 세션에서 revision이 같거나 작은(늦게 온) 것은 "ignored": true로 답하고 버린다.
     */
    @PostMapping("/homes/{homeId}/snapshots")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String, Object> snapshot(@RequestHeader(value = "X-EYEAR-World-Key", required = false) String key,
                                        @PathVariable Long homeId,
                                        @RequestBody Map<String, Object> body) {
        checkKey(key);
        boolean stored = worldService.acceptSnapshot(homeId, body);
        return Map.of("accepted", stored, "ignored", !stored);
    }

    private static WorldProfile toProfile(FamilyMember m) {
        // 앱은 좋아하는 온도를 숫자 하나로 받는다 → 범위 [t, t]. 정하지 않았으면 둘 다 null (계약: 둘 다 null 또는 둘 다 수치)
        Double t = m.getPreferredTempC();
        return new WorldProfile(
                "profile_" + m.getId(),
                m.getIdentity(),
                t,
                t,
                null,   // 쉴 때 조용히: 앱에서 아직 안 물어봄 → 모름
                null);  // 회의할 때 조용히: 마찬가지
    }

    private void checkKey(String given) {
        String expected = env.getProperty("app.world.api-key", "");
        boolean ok = !expected.isBlank() && given != null
                && MessageDigest.isEqual(given.getBytes(StandardCharsets.UTF_8), expected.getBytes(StandardCharsets.UTF_8));
        if (!ok) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "World Model 키가 맞지 않습니다.");
        }
    }
}
