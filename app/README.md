# LG EYEAR 모바일 앱

한양대학교–LG전자 산학 소프트웨어공학 프로젝트 EYEAR의 모바일 앱입니다. 집·가족·가전을 등록하고, 방의 Node에 가족 얼굴·목소리를 등록하고, 누가 어느 방에 있는지 봅니다. 화면 구성은 LG ThinQ 앱을 참고했고, 모든 기기와 전력 사용량은 시뮬레이션입니다.

## 실행

백엔드와 앱을 각각 실행합니다.

```bash
# 터미널 1: DB(Docker) → 백엔드 (JDK 17 필요, 포트 8081)
cd ../backend && docker compose up -d && ./gradlew bootRun

# 터미널 2: 앱 (Metro 포트 8082)
npm install
npm start
```

**데모 계정으로 둘러보기**를 누르거나 `demo@example.com` / `demo1234`로 로그인합니다.

- `npx expo start`를 직접 실행하면 Metro가 백엔드와 같은 8081 포트를 쓰려고 하므로 `--port 8082`를 붙이거나 `npm start`를 사용합니다.
- 실기기는 개발 컴퓨터와 같은 네트워크에 있어야 합니다. 앱이 개발 서버의 주소로 백엔드(8081)에 접속합니다.
- 다른 서버를 쓰려면 `EXPO_PUBLIC_API_URL=http://주소:포트`를 지정합니다.
- 웹(`npm run web`)은 CORS를 피하려고 `src/app/api/[...path]+api.ts` 프록시를 거칩니다. 백엔드 주소는 `API_PROXY_TARGET`으로 바꿀 수 있습니다.

## 구조

```
src/
├── app/                  Expo Router 라우트
│   ├── _layout.tsx       로그인 여부에 따른 라우트 보호
│   ├── login.tsx
│   ├── (tabs)/           홈, 디바이스, 케어(에너지 리포트), 메뉴
│   ├── devices/          기기 추가, 기기 상세
│   ├── routines/         루틴 만들기, 편집
│   ├── diagnosis/        스마트 진단
│   ├── family/           가족 목록, 가족 상세 (선호 온도)
│   ├── enroll/           얼굴·목소리 등록 (Node로 바로 전송)
│   ├── node.tsx          Node 연결 (QR)
│   ├── floorplan.tsx, apartments.tsx  배치도 편집, 아파트 단지 검색
│   ├── onboarding.tsx, notifications.tsx, homes.tsx, support.tsx
│   └── api/              웹 전용 API 프록시
├── components/           공용 UI, 기기 카드, 슬라이더, 차트, 루틴 편집기, 배치도, 가족·재실 표시
├── hooks/use-resource.ts 데이터 로딩, 주기적 새로고침, 낙관적 업데이트
├── lib/                  API 클라이언트, Node 등록 클라이언트(node.ts), 재실 표시(presence.ts), 저장소, 형식, 타입
├── providers/            세션(사용자, 집, 기기 카탈로그), 토스트
└── constants/            디자인 토큰, 배치도·World Model 방 연결
```

기기 제어 화면은 서버의 기기 카탈로그(`/api/device-types`)로 그립니다. 백엔드 `DeviceType`에 기기를 추가하면 제어 화면과 루틴 편집기에 자동으로 반영되고, 아이콘은 `src/components/icon.tsx`에 추가합니다.

## 검사

```bash
npx expo lint
npx tsc --noEmit
```

## 앱 스토어 배포 전 남은 일

- 앱 아이콘과 스플래시 이미지 교체 (현재 Expo 기본 이미지)
- 백엔드에 HTTPS 적용 (릴리스 빌드는 기본적으로 암호화되지 않은 HTTP 연결을 차단합니다)
- `EXPO_PUBLIC_API_URL`을 운영 서버 주소로 지정
