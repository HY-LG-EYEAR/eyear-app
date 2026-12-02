package com.example.eyear.service;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * World Model이 보낸 최신 스냅샷 보관함 (서버 메모리).
 * 집마다 가장 최근 것 하나만 들고 있다. DB에 쌓지 않는다 (위치 기록이 쌓이지 않게).
 * 서버를 다시 켜면 비지만, World Model이 늦어도 30초 안에 다시 보낸다.
 */
@Component
public class WorldSnapshotStore {

    /** 스냅샷 people[] 중 앱에 필요한 것만. roomId가 null이면 방을 옮기는 중(추적이 끊긴 상태) */
    public record SeenPerson(String personId, String identity, String roomId, String posture, Double x, Double y) {
    }

    /** 스냅샷 rooms[] 중 재실 상태만. OCCUPIED / EMPTY / UNKNOWN */
    public record RoomOccupancy(String roomId, String occupancy) {
    }

    public record Latest(String sessionId, long revision, Instant asOf, Instant receivedAt,
                         List<SeenPerson> people, List<RoomOccupancy> rooms) {
    }

    private final Map<Long, Latest> byHome = new ConcurrentHashMap<>();

    /**
     * 새 스냅샷을 넣는다. 같은 World Model 세션에서 revision이 같거나 작은(늦게 도착한) 것은 버린다.
     * 반환: 넣었으면 true
     */
    public boolean put(Long homeId, Latest next) {
        boolean[] accepted = {false};
        byHome.compute(homeId, (id, prev) -> {
            if (prev != null && prev.sessionId().equals(next.sessionId()) && next.revision() <= prev.revision()) {
                return prev;
            }
            accepted[0] = true;
            return next;
        });
        return accepted[0];
    }

    public Optional<Latest> get(Long homeId) {
        return Optional.ofNullable(byHome.get(homeId));
    }
}
