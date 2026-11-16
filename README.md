# EYEAR

스마트홈 가전을 등록하고 제어하는 모바일 웹앱입니다. LG ThinQ 앱의 구조를 참고했으며, LG와 무관한 학습용 프로젝트입니다. **모든 기기와 전력 사용량은 시뮬레이션입니다.**

## 실행

JDK 17이 필요합니다. Node.js는 필요하지 않습니다.

```bash
cd backend
./gradlew bootRun
```

브라우저에서 http://localhost:8081 을 열고 **데모 계정으로 둘러보기**를 누르거나 `demo@example.com` / `demo1234`로 로그인합니다.

프론트엔드를 수정한 뒤에는 서버를 다시 시작해야 반영됩니다. DB는 인메모리라 재시작하면 데모 데이터로 초기화됩니다.

테스트: `cd backend && ./gradlew test`

## 구조

```
eyear/
├── frontend/                 빌드 없는 HTML/CSS/JS (ES 모듈)
│   ├── index.html
│   ├── css/app.css
│   └── js/
│       ├── app.js            해시 라우터, 하단 탭, 주기적 새로고침
│       ├── api.js            REST 호출, 토큰 관리
│       ├── state.js          사용자, 현재 집, 기기 카탈로그
│       ├── ui.js             템플릿(자동 이스케이프), 아이콘, 공용 조각
│       └── views/            화면별 파일
└── backend/                  Spring Boot 4, JPA, H2
    └── src/main/java/com/example/eyear/
        ├── controller/       REST API
        ├── service/          비즈니스 로직, 시뮬레이터, 예약 실행, 데모 데이터
        ├── entity/           JPA 엔티티, DeviceType(기기 카탈로그)
        ├── repository/       Spring Data 저장소
        ├── dto/              요청·응답 형식
        ├── config/           토큰 인증 인터셉터
        └── exception/        오류 응답 처리
```

빌드할 때 `frontend/`가 백엔드 정적 리소스로 복사되어 서버 하나로 함께 제공됩니다.

## 화면

| 탭 | 내용 |
|---|---|
| 홈 | 집 선택, 작동 요약, 스마트 루틴 바로 실행, 즐겨찾는 기기 |
| 디바이스 | 공간 필터, 카테고리별 기기, 기기 추가, 기기 상세 제어 |
| 루틴 | 직접 실행과 시간 예약 루틴 만들기, 편집, 실행 |
| 리포트 | 일별 전력 차트, 기기별 사용량 |
| 메뉴 | 집과 공간 관리, 알림, 스마트 진단, 고객지원, 로그아웃 |

## API

`/api/auth/signup`, `/api/auth/login`을 제외한 모든 요청에 `Authorization: Bearer <token>`이 필요합니다.

| 메서드 | 경로 | 설명 |
|---|---|---|
| POST | `/api/auth/signup`, `/login`, `/logout` | 가입, 로그인, 로그아웃 |
| GET | `/api/me`, `/api/device-types` | 내 정보, 기기 카탈로그 |
| GET, POST | `/api/homes` | 집 목록, 추가 |
| GET, POST | `/api/homes/{id}/rooms` | 공간 목록, 추가 |
| DELETE | `/api/rooms/{id}` | 공간 삭제 |
| GET, POST | `/api/homes/{id}/devices` | 기기 목록, 등록 |
| GET, PATCH, DELETE | `/api/devices/{id}` | 기기 조회, 수정, 삭제 |
| POST | `/api/devices/{id}/control` | 제어. 예: `{"power":true,"targetTemp":24}` |
| POST | `/api/devices/{id}/diagnosis` | 스마트 진단 |
| GET | `/api/homes/{id}/energy?days=7`, `/api/devices/{id}/energy?days=7` | 사용량 (1~31일) |
| GET, POST | `/api/homes/{id}/routines` | 루틴 목록, 생성 |
| GET, PUT, DELETE | `/api/routines/{id}` | 루틴 조회, 수정, 삭제 |
| PATCH | `/api/routines/{id}/enabled` | 예약 사용 여부 |
| POST | `/api/routines/{id}/run` | 루틴 즉시 실행 |
| GET | `/api/notifications`, `/api/notifications/unread-count` | 알림 목록, 안 읽은 수 |
| POST | `/api/notifications/{id}/read`, `/read-all` | 읽음 처리 |

## 확장 지점

- **새 기기 종류:** `DeviceType`에 상수를 추가하면 제어 검증과 화면에 함께 반영됩니다. 동적 상태 변화가 필요하면 `DeviceSimulator`에도 추가합니다.
- **실제 기기 연동:** `DeviceCommandService.apply`의 상태 반영 지점을 제조사 API 호출로 바꾸고, `app.simulator.enabled=false`로 시뮬레이터를 끕니다.

## 운영 배포 전 필요한 작업

- H2 인메모리 DB를 운영 DB로 교체하고 마이그레이션 도구 도입
- `app.seed.enabled=false`, `spring.h2.console.enabled=false` 설정 (데모 계정 비밀번호가 공개되어 있음)
- HTTPS 적용, 로그인 시도 횟수 제한 추가
