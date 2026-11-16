package com.example.eyear;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
// 저장소를 Repositories 클래스 안에 중첩 인터페이스로 두었기 때문에 필요하다.
@EnableJpaRepositories(considerNestedRepositories = true)
public class EyearApplication {

    public static void main(String[] args) {
        SpringApplication.run(EyearApplication.class, args);
    }
}
