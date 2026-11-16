package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.dto.ApiDtos.CreateDeviceRequest;
import com.example.eyear.dto.ApiDtos.DeviceDto;
import com.example.eyear.dto.ApiDtos.DeviceTypeDto;
import com.example.eyear.dto.ApiDtos.DiagnosisDto;
import com.example.eyear.dto.ApiDtos.EnergyReport;
import com.example.eyear.dto.ApiDtos.UpdateDeviceRequest;
import com.example.eyear.service.DeviceService;
import com.example.eyear.service.EnergyService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class DeviceController {
    private final DeviceService deviceService;
    private final EnergyService energyService;

    @GetMapping("/device-types")
    public List<DeviceTypeDto> catalog() {
        return deviceService.catalog();
    }

    @GetMapping("/homes/{homeId}/devices")
    public List<DeviceDto> list(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId) {
        return deviceService.list(userId, homeId);
    }

    @PostMapping("/homes/{homeId}/devices")
    @ResponseStatus(HttpStatus.CREATED)
    public DeviceDto create(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId,
                            @RequestBody CreateDeviceRequest req) {
        return deviceService.create(userId, homeId, req);
    }

    @GetMapping("/devices/{id}")
    public DeviceDto get(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        return deviceService.get(userId, id);
    }

    @PatchMapping("/devices/{id}")
    public DeviceDto update(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id,
                            @RequestBody UpdateDeviceRequest req) {
        return deviceService.update(userId, id, req);
    }

    @DeleteMapping("/devices/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        deviceService.delete(userId, id);
    }

    @PostMapping("/devices/{id}/control")
    public DeviceDto control(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id,
                             @RequestBody Map<String, Object> command) {
        return deviceService.control(userId, id, command);
    }

    @PostMapping("/devices/{id}/diagnosis")
    public DiagnosisDto diagnose(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        return deviceService.diagnose(userId, id);
    }

    @GetMapping("/devices/{id}/energy")
    public EnergyReport energy(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id,
                               @RequestParam(defaultValue = "7") int days) {
        return energyService.deviceReport(userId, id, days);
    }
}
