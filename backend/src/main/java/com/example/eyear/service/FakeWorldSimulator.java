package com.example.eyear.service;

import com.example.eyear.entity.Home;
import com.example.eyear.repository.Repositories.HomeRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 가짜 World Model (서버 안에서 돌아감).
 * 진짜 World Model이 붙기 전 시연·테스트용으로, 1초마다 '모든 집'에 계약 2.0 스냅샷을 넣어 준다.
 * 팀 시연 시나리오 t0~t7과 같은 위치·시각으로 움직인다 (tools/fake-world.mjs와 같은 내용).
 *   A = MEMBER_1 : 방1에 들어와 눕고, 자고, 일어나 거실로 감
 *   B = MEMBER_2 : 거실 소파에서 계속 TV 시청
 *
 * 켜고 끄기: application.properties 의 app.fake-world.enabled=true / false
 * 효창오빠의 진짜 World Model을 붙일 때는 반드시 false 로! (안 그러면 진짜·가짜 위치가 섞임)
 */
@Component
@Slf4j
@ConditionalOnProperty(name = "app.fake-world.enabled", havingValue = "true")
public class FakeWorldSimulator {
    private static final String A = "MEMBER_1";
    private static final String B = "MEMBER_2";
    /** t7-2 뒤 조금 쉬었다가 처음부터 다시 (초) */
    private static final int PERIOD = 125;
    private static final List<String> ROOMS = List.of("room1", "room2", "living", "laundry");

    /** 시나리오 한 장면. room=null 이면 이동 중, held=true 면 방엔 있는데 위치 모름, present=false 면 아직 집에 안 보임 */
    private record Step(int at, boolean present, String room, boolean held, String posture, double x, double y) {
        static Step absent(int at) { return new Step(at, false, null, false, null, 0, 0); }
        static Step moving(int at) { return new Step(at, true, null, false, "UNKNOWN", 0, 0); }
        static Step held(int at, String room) { return new Step(at, true, room, true, "UNKNOWN", 0, 0); }
        static Step at(int at, String room, String posture, double x, double y) {
            return new Step(at, true, room, false, posture, x, y);
        }
    }

    // A의 움직임 (fake-world.mjs STEPS와 같은 시각·좌표, 좌표는 방 왼쪽 아래 기준 미터)
    private static final List<Step> STEPS_A = List.of(
            Step.absent(0),                                   // t0   B 혼자 거실
            Step.at(18, "room1", "STANDING", 1.4, 1.25),      // t1   방1 들어옴
            Step.at(32, "room1", "LYING", 2.4, 2.67),         // t2   침대에 누움
            Step.at(38, "room1", "LYING", 2.4, 2.67),         // t3   불 끔
            Step.at(50, "room1", "UNKNOWN", 2.4, 2.67),       // t4   어두움, 레이더로 유지
            Step.at(64, "room1", "UNKNOWN", 2.4, 2.67),       // t5-1 "불 켜줘"
            Step.at(70, "room1", "SITTING", 2.4, 2.55),       // t5-2 일어나 앉음
            Step.at(82, "room1", "WALKING", 0.5, 1.2),        // t6-1 문 쪽으로
            Step.held(86, "room1"),                           // t6-2 문 나서는 중
            Step.moving(92),                                  // t6-3 이동 중
            Step.at(98, "living", "WALKING", 1.6, 3.0),       // t7-1 거실 들어옴
            Step.at(106, "living", "SITTING", 0.6, 2.4)       // t7-2 소파에 앉음
    );
    private static final double SOFA_B_X = 0.6, SOFA_B_Y = 4.9;

    private final HomeRepository homes;
    private final WorldService worldService;
    private final String session = UUID.randomUUID().toString();
    private final long startedAt = System.currentTimeMillis();
    private long revision = 0;

    public FakeWorldSimulator(HomeRepository homes, WorldService worldService) {
        this.homes = homes;
        this.worldService = worldService;
        log.info("가짜 World Model 켜짐: 1초마다 모든 집에 t0~t7 시나리오를 넣습니다 (app.fake-world.enabled=false로 끄기)");
    }

    @Scheduled(fixedRate = 1000)
    public void tick() {
        int t = (int) ((System.currentTimeMillis() - startedAt) / 1000 % PERIOD);
        revision++;
        Map<String, Object> body = snapshot(t);
        for (Home home : homes.findAll()) {
            try {
                worldService.acceptSnapshot(home.getId(), body);
            } catch (RuntimeException e) {
                log.debug("가짜 스냅샷 건너뜀 (집 {}): {}", home.getId(), e.getMessage());
            }
        }
    }

    private Map<String, Object> snapshot(int t) {
        Step a = STEPS_A.get(0);
        for (Step s : STEPS_A) if (s.at() <= t) a = s;

        List<Map<String, Object>> people = new ArrayList<>();
        if (a.present()) people.add(person(A, a, t));
        people.add(person(B, Step.at(0, "living", "SITTING", SOFA_B_X, SOFA_B_Y), t + 3));

        List<Map<String, Object>> rooms = new ArrayList<>();
        for (String room : ROOMS) {
            boolean occupied = people.stream().anyMatch(p -> room.equals(p.get("room_id")));
            String state = room.equals("laundry") ? "UNKNOWN" : occupied ? "OCCUPIED" : "EMPTY";
            rooms.add(Map.of("room_id", room, "occupancy", Map.of("state", state)));
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("schema_version", "2.0");
        body.put("world_session_id", session);
        body.put("world_revision", revision);
        body.put("as_of", Instant.now().toString());
        body.put("rooms", rooms);
        body.put("people", people);
        return body;
    }

    private static Map<String, Object> person(String identity, Step s, int t) {
        Map<String, Object> p = new HashMap<>();
        p.put("person_id", identity);
        p.put("identity", identity);
        p.put("room_id", s.room());                      // 이동 중이면 null
        p.put("posture", s.posture());
        if (s.room() == null || s.held()) {
            p.put("position", null);                     // 위치 모름
        } else {
            boolean walking = "WALKING".equals(s.posture());
            double x = walking ? s.x() : round(s.x() + Math.sin(t * 1.7) * 0.03);   // 살짝 흔들려서 살아 있는 느낌
            double y = walking ? s.y() : round(s.y() + Math.cos(t * 1.3) * 0.03);
            p.put("position", Map.of("frame", "room_local", "x", x, "y", y));
        }
        return p;
    }

    private static double round(double v) {
        return Math.round(v * 100) / 100.0;
    }
}
