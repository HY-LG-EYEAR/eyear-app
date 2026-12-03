package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.HomeDto;
import com.example.eyear.dto.ApiDtos.RoomDto;
import com.example.eyear.entity.AppUser;
import com.example.eyear.entity.Home;
import com.example.eyear.entity.Room;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.AppUserRepository;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.HomeRepository;
import com.example.eyear.repository.Repositories.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class HomeService {
    private final AppUserRepository users;
    private final HomeRepository homes;
    private final RoomRepository rooms;
    private final DeviceRepository devices;

    /** 다른 사용자의 집이면 존재 여부를 드러내지 않도록 404로 응답한다. */
    public Home requireHome(Long userId, Long homeId) {
        return homes.findByIdAndOwner_Id(homeId, userId).orElseThrow(() -> ApiException.notFound("집"));
    }

    @Transactional(readOnly = true)
    public List<HomeDto> list(Long userId) {
        return homes.findByOwner_IdOrderById(userId).stream().map(h -> new HomeDto(h.getId(), h.getName())).toList();
    }

    @Transactional
    public HomeDto create(Long userId, String rawName) {
        String name = Validation.requireName(rawName, "집 이름");
        AppUser owner = users.getReferenceById(userId);
        Home home = homes.save(new Home(name, owner));
        return new HomeDto(home.getId(), home.getName());
    }

    /** 내 집이 아니면 404. 이름 검사는 집 만들기와 같다 */
    @Transactional
    public HomeDto rename(Long userId, Long homeId, String rawName) {
        String name = Validation.requireName(rawName, "집 이름");
        Home home = requireHome(userId, homeId);
        home.rename(name);
        return new HomeDto(home.getId(), home.getName());
    }

    @Transactional(readOnly = true)
    public List<RoomDto> rooms(Long userId, Long homeId) {
        requireHome(userId, homeId);
        return rooms.findByHome_IdOrderById(homeId).stream().map(r -> new RoomDto(r.getId(), r.getName())).toList();
    }

    @Transactional
    public RoomDto addRoom(Long userId, Long homeId, String rawName) {
        String name = Validation.requireName(rawName, "공간 이름");
        Room room = rooms.save(new Room(name, requireHome(userId, homeId)));
        return new RoomDto(room.getId(), room.getName());
    }

    /** 공간을 지워도 그 안의 기기는 지우지 않고 "공간 미지정"으로 남긴다. */
    @Transactional
    public void deleteRoom(Long userId, Long roomId) {
        Room room = rooms.findByIdAndHome_Owner_Id(roomId, userId).orElseThrow(() -> ApiException.notFound("공간"));
        devices.findByRoom_Id(roomId).forEach(device -> device.setRoom(null));
        rooms.delete(room);
    }
}
