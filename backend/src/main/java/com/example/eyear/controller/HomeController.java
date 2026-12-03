package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.dto.ApiDtos.EnergyReport;
import com.example.eyear.dto.ApiDtos.HomeDto;
import com.example.eyear.dto.ApiDtos.NameRequest;
import com.example.eyear.dto.ApiDtos.RoomDto;
import com.example.eyear.service.EnergyService;
import com.example.eyear.service.HomeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class HomeController {
    private final HomeService homeService;
    private final EnergyService energyService;

    @GetMapping("/homes")
    public List<HomeDto> homes(@RequestAttribute(AuthInterceptor.USER_ID) Long userId) {
        return homeService.list(userId);
    }

    @PostMapping("/homes")
    @ResponseStatus(HttpStatus.CREATED)
    public HomeDto createHome(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @RequestBody NameRequest req) {
        return homeService.create(userId, req.name());
    }

    /** 집 이름 바꾸기: { "name": "새 이름" } */
    @PutMapping("/homes/{homeId}")
    public HomeDto renameHome(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId,
                              @RequestBody NameRequest req) {
        return homeService.rename(userId, homeId, req.name());
    }

    @GetMapping("/homes/{homeId}/rooms")
    public List<RoomDto> rooms(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId) {
        return homeService.rooms(userId, homeId);
    }

    @PostMapping("/homes/{homeId}/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    public RoomDto addRoom(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId,
                           @RequestBody NameRequest req) {
        return homeService.addRoom(userId, homeId, req.name());
    }

    @DeleteMapping("/rooms/{roomId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRoom(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long roomId) {
        homeService.deleteRoom(userId, roomId);
    }

    @GetMapping("/homes/{homeId}/energy")
    public EnergyReport energy(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId,
                               @RequestParam(defaultValue = "7") int days) {
        return energyService.homeReport(userId, homeId, days);
    }
}
