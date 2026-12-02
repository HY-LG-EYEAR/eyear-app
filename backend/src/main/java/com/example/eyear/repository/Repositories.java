package com.example.eyear.repository;

import com.example.eyear.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/** Spring Data 저장소 모음. 조회 메서드는 소유자 조건을 포함해 다른 사용자 데이터 접근을 막는다. */
public final class Repositories {
    private Repositories() {
    }

    public interface AppUserRepository extends JpaRepository<AppUser, Long> {
        Optional<AppUser> findByEmail(String email);
        Optional<AppUser> findByProviderAndProviderId(String provider, String providerId);

        boolean existsByEmail(String email);
    }

    public interface AuthTokenRepository extends JpaRepository<AuthToken, String> {
    }

    public interface HomeRepository extends JpaRepository<Home, Long> {
        List<Home> findByOwner_IdOrderById(Long ownerId);

        Optional<Home> findByIdAndOwner_Id(Long id, Long ownerId);
    }

    public interface RoomRepository extends JpaRepository<Room, Long> {
        List<Room> findByHome_IdOrderById(Long homeId);

        Optional<Room> findByIdAndHome_Owner_Id(Long id, Long ownerId);
    }

    public interface DeviceRepository extends JpaRepository<Device, Long> {
        List<Device> findByHome_IdOrderById(Long homeId);

        List<Device> findByRoom_Id(Long roomId);

        Optional<Device> findByIdAndHome_Owner_Id(Long id, Long ownerId);
    }

    public interface DeviceUsageRepository extends JpaRepository<DeviceUsage, Long> {
        Optional<DeviceUsage> findByDevice_IdAndUsageDate(Long deviceId, LocalDate date);

        List<DeviceUsage> findByDevice_Home_IdAndUsageDateBetween(Long homeId, LocalDate from, LocalDate to);

        List<DeviceUsage> findByDevice_IdAndUsageDateBetween(Long deviceId, LocalDate from, LocalDate to);

        void deleteByDevice_Id(Long deviceId);
    }

    public interface RoutineRepository extends JpaRepository<Routine, Long> {
        List<Routine> findByHome_IdOrderById(Long homeId);

        List<Routine> findByEnabledTrueAndTriggerType(Routine.Trigger trigger);

        Optional<Routine> findByIdAndHome_Owner_Id(Long id, Long ownerId);
    }

    public interface RoutineActionRepository extends JpaRepository<RoutineAction, Long> {
        List<RoutineAction> findByDevice_Id(Long deviceId);
    }

    public interface NotificationRepository extends JpaRepository<Notification, Long> {
        List<Notification> findTop50ByUser_IdOrderByCreatedAtDescIdDesc(Long userId);

        long countByUser_IdAndReadFlagFalse(Long userId);

        Optional<Notification> findByIdAndUser_Id(Long id, Long userId);

        @Modifying
        @Query("update Notification n set n.readFlag = true where n.user.id = :userId and n.readFlag = false")
        int markAllRead(@Param("userId") Long userId);

        @Modifying
        @Query("update Notification n set n.deviceId = null where n.deviceId = :deviceId")
        int clearDevice(@Param("deviceId") Long deviceId);
    }

    public interface AuthCodeRepository extends JpaRepository<AuthCode, String> {}

    public interface FamilyMemberRepository extends JpaRepository<FamilyMember, Long> {
        List<FamilyMember> findByHomeIdOrderByMemberNoAsc(Long homeId);

        Optional<FamilyMember> findByIdAndHomeId(Long id, Long homeId);

        Optional<FamilyMember> findTopByHomeIdOrderByMemberNoDesc(Long homeId);
    }

}
