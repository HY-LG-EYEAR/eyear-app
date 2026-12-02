package com.example.eyear.service;

import com.example.eyear.entity.FamilyMember;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.FamilyMemberRepository;
import com.example.eyear.repository.Repositories.HomeRepository;
import com.example.eyear.service.WorldSnapshotStore.Latest;
import com.example.eyear.service.WorldSnapshotStore.RoomOccupancy;
import com.example.eyear.service.WorldSnapshotStore.SeenPerson;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * World Model과 앱 사이.
 *   B-1 받기:  World Model 스냅샷(계약 2.0) → 필요한 것만 골라 메모리에 보관 + 가족별 '마지막으로 본 곳' DB 갱신
 *   B-2 주기:  앱이 물어보면 가족 목록 + 최신 스냅샷을 합쳐서 '누가 어디' 모양으로
 */
@Service
public class WorldService {
    /** World Model은 변화가 없어도 30초마다 보낸다(keepalive). 조금 여유를 둬서 이보다 오래 안 오면 연결 끊김 */
    private static final Duration CONNECTED_WITHIN = Duration.ofSeconds(35);
    /** 같은 방에 계속 있으면 마지막 본 시각을 이 간격으로만 DB에 씀 (1초마다 쓰지 않게) */
    private static final Duration LAST_SEEN_WRITE_EVERY = Duration.ofSeconds(60);

    private final HomeRepository homes;
    private final FamilyMemberRepository members;
    private final HomeService homeService;
    private final WorldSnapshotStore store;

    public WorldService(HomeRepository homes, FamilyMemberRepository members, HomeService homeService,
                        WorldSnapshotStore store) {
        this.homes = homes;
        this.members = members;
        this.homeService = homeService;
        this.store = store;
    }

    // =====================================================================
    // B-1. World Model → 서버
    // =====================================================================

    /** 반환: 보관했으면 true, 늦게 도착한 옛 스냅샷이라 버렸으면 false */
    @Transactional
    public boolean acceptSnapshot(Long homeId, Map<String, Object> body) {
        if (!homes.existsById(homeId)) {
            throw ApiException.notFound("집");
        }
        if (!"2.0".equals(body.get("schema_version"))) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "schema_version 2.0 스냅샷만 받습니다.");
        }
        String sessionId = str(body, "world_session_id");
        Long revision = num(body, "world_revision") == null ? null : num(body, "world_revision").longValue();
        if (sessionId == null || revision == null) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "world_session_id와 world_revision이 필요합니다.");
        }
        Instant now = Instant.now();
        Instant asOf = time(str(body, "as_of"), now);

        List<SeenPerson> people = new ArrayList<>();
        for (Map<String, Object> p : list(body, "people")) {
            Map<String, Object> pos = map(p, "position");
            people.add(new SeenPerson(
                    str(p, "person_id"),
                    str(p, "identity"),
                    str(p, "room_id"),
                    str(p, "posture"),
                    pos == null ? null : num(pos, "x"),
                    pos == null ? null : num(pos, "y")));
        }
        List<RoomOccupancy> rooms = new ArrayList<>();
        for (Map<String, Object> r : list(body, "rooms")) {
            Map<String, Object> occ = map(r, "occupancy");
            rooms.add(new RoomOccupancy(str(r, "room_id"), occ == null ? "UNKNOWN" : str(occ, "state")));
        }

        boolean accepted = store.put(homeId, new Latest(sessionId, revision, asOf, now, people, rooms));
        if (accepted) {
            updateLastSeen(homeId, people, asOf);
        }
        return accepted;
    }

    /** 방과 함께 보인 가족만 '마지막으로 본 곳'을 덮어씀 */
    private void updateLastSeen(Long homeId, List<SeenPerson> people, Instant asOf) {
        Map<String, FamilyMember> byIdentity = members.findByHomeIdOrderByMemberNoAsc(homeId).stream()
                .collect(Collectors.toMap(FamilyMember::getIdentity, Function.identity()));
        for (SeenPerson p : people) {
            FamilyMember m = byIdentity.get(p.identity());
            if (m == null || p.roomId() == null) continue;
            boolean moved = !p.roomId().equals(m.getLastSeenRoomId());
            boolean old = m.getLastSeenAt() == null
                    || Duration.between(m.getLastSeenAt(), asOf).compareTo(LAST_SEEN_WRITE_EVERY) >= 0;
            if (moved || old) {
                m.markSeen(p.roomId(), asOf);
            }
        }
    }

    // =====================================================================
    // B-2. 서버 → 앱
    // =====================================================================

    public record FamilyPresence(Long memberId, String name, String identity, String status,
                                 String roomId, String posture, Double x, Double y,
                                 String lastSeenRoomId, Instant lastSeenAt) {
    }

    public record UnknownPerson(String roomId, Double x, Double y) {
    }

    public record RoomPresence(String roomId, String occupancy) {
    }

    /**
     * connected: World Model 스냅샷이 최근(35초 안)에 왔는지
     * family.status:
     *   SEEN          지금 방에 있음 (x, y가 없으면 방 안 어딘가)
     *   MOVING        스냅샷에 있지만 방을 옮기는 중
     *   NOT_SEEN      지금 스냅샷에 없음 → '집에서 안 보임' (외출이라고 단정하지 않음)
     *   NOT_ENROLLED  얼굴·목소리를 등록하지 않아 알아볼 수 없음
     *   UNKNOWN       World Model 연결이 끊겨서 지금은 모름
     */
    public record Presence(boolean connected, Instant asOf, List<FamilyPresence> family,
                           List<UnknownPerson> unknown, List<RoomPresence> rooms) {
    }

    @Transactional(readOnly = true)
    public Presence presence(Long userId, Long homeId) {
        homeService.requireHome(userId, homeId);   // 내 집이 아니면 404
        List<FamilyMember> family = members.findByHomeIdOrderByMemberNoAsc(homeId);
        Latest latest = store.get(homeId).orElse(null);
        Instant now = Instant.now();
        boolean connected = latest != null
                && Duration.between(latest.receivedAt(), now).compareTo(CONNECTED_WITHIN) <= 0;

        Map<String, SeenPerson> seenByIdentity = new HashMap<>();
        if (connected) {
            for (SeenPerson p : latest.people()) {
                if (p.identity() != null) seenByIdentity.putIfAbsent(p.identity(), p);
            }
        }

        List<FamilyPresence> out = new ArrayList<>();
        for (FamilyMember m : family) {
            SeenPerson p = seenByIdentity.get(m.getIdentity());
            String status;
            if (p != null) {
                status = p.roomId() != null ? "SEEN" : "MOVING";
            } else if (!m.isFaceEnrolled() && !m.isVoiceEnrolled()) {
                status = "NOT_ENROLLED";
            } else {
                status = connected ? "NOT_SEEN" : "UNKNOWN";
            }
            boolean here = "SEEN".equals(status);
            out.add(new FamilyPresence(
                    m.getId(), m.getDisplayName(), m.getIdentity(), status,
                    here ? p.roomId() : null,
                    here ? p.posture() : null,
                    here ? p.x() : null,
                    here ? p.y() : null,
                    m.getLastSeenRoomId(), m.getLastSeenAt()));
        }

        List<UnknownPerson> unknown = new ArrayList<>();
        List<RoomPresence> rooms = new ArrayList<>();
        if (connected) {
            var familyIds = family.stream().map(FamilyMember::getIdentity).collect(Collectors.toSet());
            for (SeenPerson p : latest.people()) {
                if (p.roomId() != null && !familyIds.contains(p.identity())) {
                    unknown.add(new UnknownPerson(p.roomId(), p.x(), p.y()));
                }
            }
            for (RoomOccupancy r : latest.rooms()) {
                rooms.add(new RoomPresence(r.roomId(), r.occupancy()));
            }
        }
        return new Presence(connected, latest == null ? null : latest.asOf(), out, unknown, rooms);
    }

    // =====================================================================
    // JSON(Map) 꺼내기 도우미. 스냅샷 전체를 자바 클래스로 옮기지 않고 필요한 칸만 읽는다
    // =====================================================================

    private static String str(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v == null ? null : String.valueOf(v);
    }

    private static Double num(Map<String, Object> m, String key) {
        return m.get(key) instanceof Number n ? n.doubleValue() : null;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Map<String, Object> m, String key) {
        return m.get(key) instanceof Map<?, ?> v ? (Map<String, Object>) v : null;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> list(Map<String, Object> m, String key) {
        if (!(m.get(key) instanceof List<?> items)) return List.of();
        return items.stream().filter(Map.class::isInstance).map(x -> (Map<String, Object>) x)
                .filter(Objects::nonNull).toList();
    }

    private static Instant time(String iso, Instant fallback) {
        if (iso == null) return fallback;
        try {
            return OffsetDateTime.parse(iso).toInstant();
        } catch (Exception e) {
            return fallback;
        }
    }
}
