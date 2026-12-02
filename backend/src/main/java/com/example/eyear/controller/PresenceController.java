package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.service.WorldService;
import com.example.eyear.service.WorldService.Presence;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;

/** 앱이 "지금 우리 집에 누가 어디 있어?"를 물어보는 곳. 로그인 필요, 내 집만. */
@RestController
public class PresenceController {
    private final WorldService worldService;

    public PresenceController(WorldService worldService) {
        this.worldService = worldService;
    }

    @GetMapping("/api/homes/{homeId}/presence")
    public Presence presence(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId) {
        return worldService.presence(userId, homeId);
    }
}
