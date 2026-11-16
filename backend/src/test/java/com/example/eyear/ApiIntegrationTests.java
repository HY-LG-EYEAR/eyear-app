package com.example.eyear;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {
        "app.seed.enabled=false",
        "app.simulator.enabled=false",
        "spring.datasource.url=jdbc:h2:mem:apitest",
})
@AutoConfigureMockMvc
class ApiIntegrationTests {
    @Autowired
    MockMvc mvc;

    private record Account(String token, long homeId) {
    }

    private MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder builder, String token) {
        return builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON);
    }

    private Account signup() throws Exception {
        String email = UUID.randomUUID() + "@test.com";
        String body = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"name\":\"테스터\",\"password\":\"password1\"}".formatted(email)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");
        String homes = mvc.perform(auth(get("/api/homes"), token)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return new Account(token, ((Number) JsonPath.read(homes, "$[0].id")).longValue());
    }

    private long addDevice(Account a, String type) throws Exception {
        String body = mvc.perform(auth(post("/api/homes/" + a.homeId() + "/devices"), a.token())
                        .content("{\"type\":\"%s\",\"name\":\"테스트 기기\"}".formatted(type)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private org.springframework.test.web.servlet.ResultActions control(Account a, long id, String json) throws Exception {
        return mvc.perform(auth(post("/api/devices/" + id + "/control"), a.token()).content(json));
    }

    @Test
    void apiRequiresToken() throws Exception {
        mvc.perform(get("/api/homes")).andExpect(status().isUnauthorized());
        mvc.perform(auth(get("/api/homes"), "invalid")).andExpect(status().isUnauthorized());
    }

    @Test
    void logoutInvalidatesToken() throws Exception {
        Account a = signup();
        mvc.perform(auth(post("/api/auth/logout"), a.token())).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/me"), a.token())).andExpect(status().isUnauthorized());
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@test.com\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void controlValidatesAgainstCapabilities() throws Exception {
        Account a = signup();
        long ac = addDevice(a, "AIR_CONDITIONER");

        // 전원이 꺼져 있으면 다른 설정은 거부한다.
        control(a, ac, "{\"targetTemp\":22}").andExpect(status().isConflict());
        control(a, ac, "{\"power\":true,\"targetTemp\":22}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state.targetTemp").value(22))
                .andExpect(jsonPath("$.active").value(true));
        // 범위 초과, 소수, 잘못된 옵션, 읽기 전용 항목, 없는 항목
        control(a, ac, "{\"targetTemp\":99}").andExpect(status().isBadRequest());
        control(a, ac, "{\"targetTemp\":22.5}").andExpect(status().isBadRequest());
        control(a, ac, "{\"mode\":\"nope\"}").andExpect(status().isBadRequest());
        control(a, ac, "{\"currentTemp\":10}").andExpect(status().isBadRequest());
        control(a, ac, "{\"unknown\":1}").andExpect(status().isBadRequest());
        control(a, ac, "{}").andExpect(status().isBadRequest());
    }

    @Test
    void washerCycleSetsRemainingTimeAndStopsWithPower() throws Exception {
        Account a = signup();
        long washer = addDevice(a, "WASHER");
        control(a, washer, "{\"power\":true,\"course\":\"speed\",\"running\":true}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state.remainingMinutes").value(30));
        control(a, washer, "{\"course\":\"wool\"}").andExpect(status().isConflict());
        control(a, washer, "{\"power\":false}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state.running").value(false))
                .andExpect(jsonPath("$.state.remainingMinutes").value(0));
    }

    @Test
    void otherUsersDataIsNotAccessible() throws Exception {
        Account owner = signup();
        Account other = signup();
        long device = addDevice(owner, "LIGHT");

        mvc.perform(auth(get("/api/devices/" + device), other.token())).andExpect(status().isNotFound());
        control(other, device, "{\"power\":true}").andExpect(status().isNotFound());
        mvc.perform(auth(delete("/api/devices/" + device), other.token())).andExpect(status().isNotFound());
        mvc.perform(auth(get("/api/homes/" + owner.homeId() + "/devices"), other.token())).andExpect(status().isNotFound());
        mvc.perform(auth(post("/api/homes/" + other.homeId() + "/routines"), other.token())
                        .content("{\"name\":\"침입\",\"trigger\":\"MANUAL\",\"actions\":[{\"deviceId\":%d,\"command\":{\"power\":true}}]}".formatted(device)))
                .andExpect(status().isNotFound());
    }

    @Test
    void routineRunsPartiallyWhenOneActionFails() throws Exception {
        Account a = signup();
        long light = addDevice(a, "LIGHT");
        long tv = addDevice(a, "TV");
        String body = mvc.perform(auth(post("/api/homes/" + a.homeId() + "/routines"), a.token())
                        // TV는 전원이 꺼져 있어 음량 변경이 실패해야 한다.
                        .content("{\"name\":\"저녁\",\"trigger\":\"MANUAL\",\"actions\":[{\"deviceId\":%d,\"command\":{\"power\":true}},{\"deviceId\":%d,\"command\":{\"volume\":20}}]}".formatted(light, tv)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long routine = ((Number) JsonPath.read(body, "$.id")).longValue();

        mvc.perform(auth(post("/api/routines/" + routine + "/run"), a.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.succeeded").value(1))
                .andExpect(jsonPath("$.failures.length()").value(1));
        // 실패한 동작이 있어도 성공한 기기의 변경과 알림은 저장되어야 한다.
        mvc.perform(auth(get("/api/devices/" + light), a.token())).andExpect(jsonPath("$.state.power").value(true));
        mvc.perform(auth(get("/api/notifications/unread-count"), a.token())).andExpect(jsonPath("$.count").value(1));
    }

    @Test
    void routineValidationAndUpdate() throws Exception {
        Account a = signup();
        long light = addDevice(a, "LIGHT");
        String routines = "/api/homes/" + a.homeId() + "/routines";
        String action = "[{\"deviceId\":%d,\"command\":{\"power\":true}}]".formatted(light);

        mvc.perform(auth(post(routines), a.token()).content("{\"name\":\"빈 루틴\",\"trigger\":\"MANUAL\",\"actions\":[]}"))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post(routines), a.token()).content("{\"name\":\"시간없음\",\"trigger\":\"TIME\",\"days\":[\"MONDAY\"],\"actions\":%s}".formatted(action)))
                .andExpect(status().isBadRequest());
        mvc.perform(auth(post(routines), a.token()).content("{\"name\":\"요일오류\",\"trigger\":\"TIME\",\"time\":\"07:00\",\"days\":[\"FUNDAY\"],\"actions\":%s}".formatted(action)))
                .andExpect(status().isBadRequest());

        String created = mvc.perform(auth(post(routines), a.token()).content("{\"name\":\"기상\",\"trigger\":\"TIME\",\"time\":\"07:00\",\"days\":[\"MONDAY\"],\"actions\":%s}".formatted(action)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.time").value("07:00"))
                .andReturn().getResponse().getContentAsString();
        long id = ((Number) JsonPath.read(created, "$.id")).longValue();

        mvc.perform(auth(put("/api/routines/" + id), a.token()).content("{\"name\":\"수동\",\"trigger\":\"MANUAL\",\"actions\":[{\"deviceId\":%d,\"command\":{\"brightness\":50,\"power\":true}}]}".formatted(light)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.time").doesNotExist())
                .andExpect(jsonPath("$.actions.length()").value(1))
                .andExpect(jsonPath("$.actions[0].command.brightness").value(50));
    }

    @Test
    void deletingDeviceRemovesItFromRoutines() throws Exception {
        Account a = signup();
        long light = addDevice(a, "LIGHT");
        mvc.perform(auth(post("/api/homes/" + a.homeId() + "/routines"), a.token())
                        .content("{\"name\":\"끄기\",\"trigger\":\"MANUAL\",\"actions\":[{\"deviceId\":%d,\"command\":{\"power\":false}}]}".formatted(light)))
                .andExpect(status().isCreated());
        mvc.perform(auth(delete("/api/devices/" + light), a.token())).andExpect(status().isNoContent());
        mvc.perform(auth(get("/api/homes/" + a.homeId() + "/routines"), a.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].actions.length()").value(0));
    }

    @Test
    void energyReportFillsEveryDay() throws Exception {
        Account a = signup();
        mvc.perform(auth(get("/api/homes/" + a.homeId() + "/energy?days=7"), a.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.daily.length()").value(7))
                .andExpect(jsonPath("$.totalKwh").value(0.0));
        mvc.perform(auth(get("/api/homes/" + a.homeId() + "/energy?days=0"), a.token()))
                .andExpect(status().isBadRequest());
    }
}
