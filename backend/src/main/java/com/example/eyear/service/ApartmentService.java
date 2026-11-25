package com.example.eyear.service;

import com.example.eyear.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/** 국토교통부 공동주택 단지 목록 API: 시도 → 시군구 → 단지 */
@Service
public class ApartmentService {
    private static final String BASE = "https://apis.data.go.kr/1613000/AptListService4";
    private static final int PAGE_SIZE = 1000;

    public record Region(String code, String name) {}
    public record Apartment(String code, String name, String address) {}
    private record Complex(String code, String name, String sigunguCode, String sigunguName, String address) {}

    /** apiCodes: API에 보낼 시도 코드 후보. 특별자치도로 바뀐 강원, 전북은 새 코드 → 옛 코드 순으로 시도 */
    private record Sido(String code, String name, List<String> apiCodes) {}

    private static final List<Sido> SIDOS = List.of(
            new Sido("11", "서울특별시", List.of("11")),
            new Sido("26", "부산광역시", List.of("26")),
            new Sido("27", "대구광역시", List.of("27")),
            new Sido("28", "인천광역시", List.of("28")),
            new Sido("29", "광주광역시", List.of("29")),
            new Sido("30", "대전광역시", List.of("30")),
            new Sido("31", "울산광역시", List.of("31")),
            new Sido("36", "세종특별자치시", List.of("36")),
            new Sido("41", "경기도", List.of("41")),
            new Sido("51", "강원특별자치도", List.of("51", "42")),
            new Sido("43", "충청북도", List.of("43")),
            new Sido("44", "충청남도", List.of("44")),
            new Sido("52", "전북특별자치도", List.of("52", "45")),
            new Sido("46", "전라남도", List.of("46")),
            new Sido("47", "경상북도", List.of("47")),
            new Sido("48", "경상남도", List.of("48")),
            new Sido("50", "제주특별자치도", List.of("50"))
    );

    private final RestClient http = RestClient.create();
    private final Map<String, List<Complex>> cache = new ConcurrentHashMap<>();   // 시도별 단지 목록

    @Value("${kapt.service-key}") private String serviceKey;

    /** 시도 목록 */
    public List<Region> sidos() {
        return SIDOS.stream().map(s -> new Region(s.code(), s.name())).toList();
    }

    /** 시도 안의 시군구 목록 (단지 데이터에서 뽑음) */
    public List<Region> sigungus(String sidoCode) {
        Map<String, String> byCode = new TreeMap<>();
        for (Complex c : complexes(sidoCode)) {
            if (!c.sigunguCode().isBlank()) byCode.putIfAbsent(c.sigunguCode(), c.sigunguName());
        }
        return byCode.entrySet().stream()
                .map(e -> new Region(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing(Region::name))
                .toList();
    }

    /** 시군구 안의 단지 검색 (검색어 없으면 전체) */
    public List<Apartment> search(String sidoCode, String sigunguCode, String query) {
        String q = query == null ? "" : query.trim();
        return complexes(sidoCode).stream()
                .filter(c -> c.sigunguCode().equals(sigunguCode))
                .filter(c -> q.isEmpty() || c.name().contains(q))
                .sorted(Comparator.comparing(Complex::name))
                .map(c -> new Apartment(c.code(), c.name(), c.address()))
                .toList();
    }

    private List<Complex> complexes(String sidoCode) {
        Sido sido = SIDOS.stream().filter(s -> s.code().equals(sidoCode)).findFirst()
                .orElseThrow(() -> ApiException.badRequest("시도 코드가 올바르지 않습니다."));
        return cache.computeIfAbsent(sido.code(), k -> fetchSido(sido));
    }

    private List<Complex> fetchSido(Sido sido) {
        for (String apiCode : sido.apiCodes()) {
            List<Complex> list = fetchAllPages(apiCode);
            if (!list.isEmpty()) return list;
        }
        return List.of();
    }

    /** 한 번에 1000개씩, 전체 개수(totalCount)만큼 페이지를 넘기며 받기 */
    private List<Complex> fetchAllPages(String apiCode) {
        List<Complex> out = new ArrayList<>();
        for (int page = 1; page <= 30; page++) {
            Map<?, ?> res = call(apiCode, page);
            List<Map<?, ?>> items = items(res);
            for (Map<?, ?> m : items) out.add(toComplex(m));
            if (items.isEmpty() || out.size() >= totalCount(res)) break;
        }
        return out;
    }

    private Map<?, ?> call(String sidoCode, int page) {
        URI uri = URI.create(BASE + "/getSidoAptList4"
                + "?serviceKey=" + URLEncoder.encode(serviceKey, StandardCharsets.UTF_8)
                + "&sidoCode=" + sidoCode
                + "&pageNo=" + page + "&numOfRows=" + PAGE_SIZE);
        try {
            Map<?, ?> res = http.get().uri(uri).retrieve().body(Map.class);
            if (res == null) throw new IllegalStateException("빈 응답");
            return res;
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "아파트 정보를 불러오지 못했습니다.");
        }
    }

    private static Complex toComplex(Map<?, ?> m) {
        String bjd = text(m.get("bjdCode"));
        String sigunguCode = bjd.length() >= 5 ? bjd.substring(0, 5) : "";
        String as1 = text(m.get("as1")), as2 = text(m.get("as2")), as3 = text(m.get("as3"));
        String sigunguName = as2.isBlank() ? as1 : as2;          // 세종처럼 시군구가 없는 곳
        String address = String.join(" ", as1, as2, as3).trim().replaceAll("\\s+", " ");
        return new Complex(text(m.get("kaptCode")), text(m.get("kaptName")), sigunguCode, sigunguName, address);
    }

    private static Map<?, ?> body(Map<?, ?> res) {
        Object body = res.get("response") instanceof Map<?, ?> r ? r.get("body") : res.get("body");
        return body instanceof Map<?, ?> b ? b : Map.of();
    }

    private static List<Map<?, ?>> items(Map<?, ?> res) {
        Object items = body(res).get("items");
        if (items instanceof Map<?, ?> m) items = m.get("item");
        if (items instanceof Map<?, ?> one) return List.of(one);
        List<Map<?, ?>> result = new ArrayList<>();
        if (items instanceof List<?> list) {
            for (Object o : list) {
                if (o instanceof Map<?, ?> m) result.add(m);
            }
        }
        return result;
    }

    private static int totalCount(Map<?, ?> res) {
        try {
            return Integer.parseInt(text(body(res).get("totalCount")));
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static String text(Object o) {
        return o == null ? "" : String.valueOf(o);
    }
}