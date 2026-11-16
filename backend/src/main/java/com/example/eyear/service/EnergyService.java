package com.example.eyear.service;

import com.example.eyear.dto.ApiDtos.DailyEnergy;
import com.example.eyear.dto.ApiDtos.DeviceEnergy;
import com.example.eyear.dto.ApiDtos.EnergyReport;
import com.example.eyear.entity.Device;
import com.example.eyear.entity.DeviceUsage;
import com.example.eyear.exception.ApiException;
import com.example.eyear.repository.Repositories.DeviceRepository;
import com.example.eyear.repository.Repositories.DeviceUsageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class EnergyService {
    private final HomeService homeService;
    private final DeviceService deviceService;
    private final DeviceRepository devices;
    private final DeviceUsageRepository usages;

    @Transactional(readOnly = true)
    public EnergyReport homeReport(Long userId, Long homeId, int days) {
        homeService.requireHome(userId, homeId);
        LocalDate to = LocalDate.now();
        LocalDate from = from(to, days);
        List<DeviceUsage> rows = usages.findByDevice_Home_IdAndUsageDateBetween(homeId, from, to);

        Map<Long, Double> perDevice = new HashMap<>();
        rows.forEach(r -> perDevice.merge(r.getDevice().getId(), r.getEnergyKwh(), Double::sum));
        List<DeviceEnergy> byDevice = devices.findByHome_IdOrderById(homeId).stream()
                .map(d -> toDeviceEnergy(d, perDevice.getOrDefault(d.getId(), 0.0)))
                .sorted(Comparator.comparingDouble(DeviceEnergy::kwh).reversed())
                .toList();
        return report(from, to, rows, byDevice);
    }

    @Transactional(readOnly = true)
    public EnergyReport deviceReport(Long userId, Long deviceId, int days) {
        Device device = deviceService.requireDevice(userId, deviceId);
        LocalDate to = LocalDate.now();
        LocalDate from = from(to, days);
        List<DeviceUsage> rows = usages.findByDevice_IdAndUsageDateBetween(deviceId, from, to);
        double total = rows.stream().mapToDouble(DeviceUsage::getEnergyKwh).sum();
        return report(from, to, rows, List.of(toDeviceEnergy(device, total)));
    }

    private EnergyReport report(LocalDate from, LocalDate to, List<DeviceUsage> rows, List<DeviceEnergy> byDevice) {
        Map<LocalDate, Double> perDay = new HashMap<>();
        rows.forEach(r -> perDay.merge(r.getUsageDate(), r.getEnergyKwh(), Double::sum));
        List<DailyEnergy> daily = new ArrayList<>();
        // 사용 기록이 없는 날도 0으로 채워 차트의 날짜 간격을 유지한다.
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            daily.add(new DailyEnergy(d, round(perDay.getOrDefault(d, 0.0))));
        }
        double total = rows.stream().mapToDouble(DeviceUsage::getEnergyKwh).sum();
        return new EnergyReport(from, to, round(total), round(perDay.getOrDefault(to, 0.0)), daily, byDevice);
    }

    private static LocalDate from(LocalDate to, int days) {
        if (days < 1 || days > 31) {
            throw ApiException.badRequest("조회 기간은 1~31일이어야 합니다.");
        }
        return to.minusDays(days - 1L);
    }

    private static DeviceEnergy toDeviceEnergy(Device d, double kwh) {
        return new DeviceEnergy(d.getId(), d.getName(), d.getType().name(), round(kwh));
    }

    private static double round(double value) {
        return Math.round(value * 100) / 100.0;
    }
}
