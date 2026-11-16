package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.dto.ApiDtos.EnabledRequest;
import com.example.eyear.dto.ApiDtos.RoutineDto;
import com.example.eyear.dto.ApiDtos.RoutineRequest;
import com.example.eyear.dto.ApiDtos.RoutineRunResult;
import com.example.eyear.service.RoutineService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class RoutineController {
    private final RoutineService routineService;

    @GetMapping("/homes/{homeId}/routines")
    public List<RoutineDto> list(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId) {
        return routineService.list(userId, homeId);
    }

    @PostMapping("/homes/{homeId}/routines")
    @ResponseStatus(HttpStatus.CREATED)
    public RoutineDto create(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long homeId,
                             @RequestBody RoutineRequest req) {
        return routineService.create(userId, homeId, req);
    }

    @GetMapping("/routines/{id}")
    public RoutineDto get(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        return routineService.get(userId, id);
    }

    @PutMapping("/routines/{id}")
    public RoutineDto update(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id,
                             @RequestBody RoutineRequest req) {
        return routineService.update(userId, id, req);
    }

    @PatchMapping("/routines/{id}/enabled")
    public RoutineDto setEnabled(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id,
                                 @RequestBody EnabledRequest req) {
        return routineService.setEnabled(userId, id, req);
    }

    @DeleteMapping("/routines/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        routineService.delete(userId, id);
    }

    @PostMapping("/routines/{id}/run")
    public RoutineRunResult run(@RequestAttribute(AuthInterceptor.USER_ID) Long userId, @PathVariable Long id) {
        return routineService.run(userId, id);
    }
}
