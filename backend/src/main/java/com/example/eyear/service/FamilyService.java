package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.EnrollmentRequest;
import com.example.eyear.dto.ApiDtos.FamilyMemberDto;
import com.example.eyear.dto.ApiDtos.FamilyMemberRequest;
import com.example.eyear.entity.FamilyMember;
import com.example.eyear.entity.Home;
import com.example.eyear.repository.Repositories;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** 가족 목록 관리. 모든 메서드는 그 집 주인만 쓸 수 있다. */
@Service
public class FamilyService {
    private static final double MIN_TEMP = 18.0;   // 에어컨이 받는 범위 (World Model devices.js와 같음)
    private static final double MAX_TEMP = 30.0;
    private static final int MAX_NAME = 20;

    private final Repositories.HomeRepository homes;
    private final Repositories.FamilyMemberRepository members;

    public FamilyService(Repositories.HomeRepository homes, Repositories.FamilyMemberRepository members) {
        this.homes = homes;
        this.members = members;
    }

    @Transactional(readOnly = true)
    public List<FamilyMemberDto> list(Long userId, Long homeId) {
        ownedHome(userId, homeId);
        return members.findByHomeIdOrderByMemberNoAsc(homeId).stream().map(this::toDto).toList();
    }

    @Transactional
    public FamilyMemberDto add(Long userId, Long homeId, FamilyMemberRequest req) {
        Home home = ownedHome(userId, homeId);
        String name = validName(req.displayName());
        Double temp = validTemp(req.preferredTempC());
        int nextNo = members.findTopByHomeIdOrderByMemberNoDesc(homeId)
                .map(m -> m.getMemberNo() + 1)
                .orElse(1);
        return toDto(members.save(new FamilyMember(home, nextNo, name, temp)));
    }

    @Transactional
    public FamilyMemberDto update(Long userId, Long homeId, Long memberId, FamilyMemberRequest req) {
        FamilyMember m = ownedMember(userId, homeId, memberId);
        m.updateProfile(validName(req.displayName()), validTemp(req.preferredTempC()));
        return toDto(m);
    }

    @Transactional
    public FamilyMemberDto updateEnrollment(Long userId, Long homeId, Long memberId, EnrollmentRequest req) {
        FamilyMember m = ownedMember(userId, homeId, memberId);
        m.updateEnrollment(req.faceEnrolled(), req.voiceEnrolled());
        return toDto(m);
    }

    @Transactional
    public void delete(Long userId, Long homeId, Long memberId) {
        members.delete(ownedMember(userId, homeId, memberId));
    }

    // ---------- 확인 ----------
    private Home ownedHome(Long userId, Long homeId) {
        Home home = homes.findById(homeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "집을 찾을 수 없습니다."));
        if (!home.getOwner().getId().equals(userId)) {
            // 남의 집이면 있다는 것도 알려주지 않음
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "집을 찾을 수 없습니다.");
        }
        return home;
    }

    private FamilyMember ownedMember(Long userId, Long homeId, Long memberId) {
        ownedHome(userId, homeId);
        return members.findByIdAndHomeId(memberId, homeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "가족을 찾을 수 없습니다."));
    }

    private String validName(String name) {
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이름을 입력해 주세요.");
        }
        String trimmed = name.trim();
        if (trimmed.length() > MAX_NAME) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "이름은 " + MAX_NAME + "자까지 쓸 수 있어요.");
        }
        return trimmed;
    }

    private Double validTemp(Double temp) {
        if (temp == null) return null;
        if (temp < MIN_TEMP || temp > MAX_TEMP) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "선호 온도는 18~30°C 사이로 정해 주세요.");
        }
        return temp;
    }

    private FamilyMemberDto toDto(FamilyMember m) {
        return new FamilyMemberDto(m.getId(), m.getIdentity(), m.getDisplayName(), m.getPreferredTempC(),
                m.isFaceEnrolled(), m.isVoiceEnrolled());
    }
}
