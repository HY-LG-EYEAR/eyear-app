package com.example.eyear.controller;

import com.example.eyear.config.AuthInterceptor;
import com.example.eyear.dto.ApiDtos.EnrollmentRequest;
import com.example.eyear.dto.ApiDtos.FamilyMemberDto;
import com.example.eyear.dto.ApiDtos.FamilyMemberRequest;
import com.example.eyear.service.FamilyService;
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

/** 가족 목록. 얼굴·목소리 파일은 여기로 오지 않고 앱이 Node로 바로 보낸다. */
@RestController
@RequestMapping("/api/homes/{homeId}/family")
@RequiredArgsConstructor
public class FamilyController {
    private final FamilyService familyService;

    /** 가족 목록 */
    @GetMapping
    public List<FamilyMemberDto> list(@RequestAttribute(AuthInterceptor.USER_ID) Long userId,
                                      @PathVariable Long homeId) {
        return familyService.list(userId, homeId);
    }

    /** 가족 추가 → identity(MEMBER_1 등)가 정해져서 돌아옴 */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FamilyMemberDto add(@RequestAttribute(AuthInterceptor.USER_ID) Long userId,
                               @PathVariable Long homeId,
                               @RequestBody FamilyMemberRequest req) {
        return familyService.add(userId, homeId, req);
    }

    /** 이름·선호 온도 수정 (identity는 그대로) */
    @PutMapping("/{memberId}")
    public FamilyMemberDto update(@RequestAttribute(AuthInterceptor.USER_ID) Long userId,
                                  @PathVariable Long homeId,
                                  @PathVariable Long memberId,
                                  @RequestBody FamilyMemberRequest req) {
        return familyService.update(userId, homeId, memberId, req);
    }

    /** Node 등록이 끝난 뒤 얼굴·목소리 등록 여부 기록 */
    @PatchMapping("/{memberId}/enrollment")
    public FamilyMemberDto updateEnrollment(@RequestAttribute(AuthInterceptor.USER_ID) Long userId,
                                            @PathVariable Long homeId,
                                            @PathVariable Long memberId,
                                            @RequestBody EnrollmentRequest req) {
        return familyService.updateEnrollment(userId, homeId, memberId, req);
    }

    /** 가족 삭제 (앱은 Node에도 DELETE를 따로 보내야 함) */
    @DeleteMapping("/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@RequestAttribute(AuthInterceptor.USER_ID) Long userId,
                       @PathVariable Long homeId,
                       @PathVariable Long memberId) {
        familyService.delete(userId, homeId, memberId);
    }
}
