package com.example.eyear.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/** 매분 0초에 시간 예약 루틴을 확인해 실행한다. 시각은 서버 시간대 기준이다. */
@Component
@RequiredArgsConstructor
@Slf4j
public class RoutineScheduler {
    private final RoutineService routines;

    @Scheduled(cron = "0 * * * * *")
    public void runDueRoutines() {
        LocalDateTime now = LocalDateTime.now();
        try {
            routines.runDue(now);
        } catch (OptimisticLockingFailureException e) {
            // 시뮬레이터와 충돌한 경우다. 전체가 롤백되었으므로 같은 분 기준으로 한 번 더 시도한다.
            log.info("예약 루틴 재시도: {}", now);
            routines.runDue(now);
        }
    }
}
