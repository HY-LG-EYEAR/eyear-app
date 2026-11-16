package com.example.eyear;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 기본 설정으로 앱이 뜨고, 데모 계정으로 로그인해 데이터를 볼 수 있는지 확인한다. */
@SpringBootTest(properties = {"app.simulator.enabled=false", "spring.datasource.url=jdbc:h2:mem:seedtest"})
@AutoConfigureMockMvc
class DemoSeedTests {
    @Autowired
    MockMvc mvc;

    @Test
    void demoAccountSeesSeededHome() throws Exception {
        String login = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"demo@example.com\",\"password\":\"demo1234\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String bearer = "Bearer " + JsonPath.read(login, "$.token");
        String homes = mvc.perform(get("/api/homes").header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(jsonPath("$.length()").value(1))
                .andReturn().getResponse().getContentAsString();
        int homeId = JsonPath.read(homes, "$[0].id");

        mvc.perform(get("/api/homes/" + homeId + "/devices").header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(jsonPath("$.length()").value(10));
        mvc.perform(get("/api/homes/" + homeId + "/routines").header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/homes/" + homeId + "/energy?days=30").header(HttpHeaders.AUTHORIZATION, bearer))
                .andExpect(jsonPath("$.daily.length()").value(30));
    }
}
