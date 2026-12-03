# LG EYEAR Application

Mobile app and application backend for [EYEAR](https://github.com/HY-LG-EYEAR).

**Maintainer:** Yewon Joung

Residents use the app to set up their home and family, connect the room Node, and see who is in which room. The mobile app uses Expo (React Native) and TypeScript; the backend uses Spring Boot (Java 17) and PostgreSQL. The screen layout follows the LG ThinQ app; all appliances and energy figures are simulated.

## What it does

- **Home and floor plan:** search an apartment complex, load its floor plan, and edit rooms and furniture. Devices are placed on the plan.
- **Devices and routines:** register appliances, control them from per-device screens built from the server's device catalog, and create routines.
- **Family:** add family members with their EYEAR identity (`MEMBER_A`, …) and preferred temperature.
- **Node connection and enrollment:** pair with the room's Node by scanning its QR code, then enroll each member's face and voice. Photos and voice clips go directly from the phone to the Node over home Wi-Fi (`:8770`, 6-digit pairing code). The Node stores only features and discards the media; nothing biometric reaches the backend or the cloud. See [`app/src/lib/node.ts`](app/src/lib/node.ts) and the [Node enrollment API](https://github.com/HY-LG-EYEAR/eyear-node/blob/main/docs/enroll_api.md).
- **Who is where:** shows family members on the floor plan from World Model snapshots.

## How it connects to EYEAR

| Direction | Route | Status |
| --- | --- | --- |
| App → Node | `PUT /v1/family/{identity}`, `POST .../face`, `POST .../voice` on the Node (`X-EYEAR-Pairing`) | Used |
| World Model → backend | `GET /api/world/homes/{id}/app-data` (family profiles), `POST /api/world/homes/{id}/snapshots` (home state), key `X-EYEAR-World-Key` | Implemented in the backend; in the demo the World Model read profiles from its own config file |
| App → Orchestrator | `POST /v1/control` (pause / resume / reset) | Not implemented in the app |

## Run

```bash
# 1. Database (Docker, local only: user/password eyear/eyear)
cd backend && docker compose up -d

# 2. Backend on :8081 (JDK 17)
./gradlew bootRun

# 3. App on Metro :8082
cd ../app && npm install && npm start
```

Log in with **데모 계정으로 둘러보기** or `demo@example.com` / `demo1234` (seeded when `app.seed.enabled=true`, for development only).

`dev.sh` starts the database, an ngrok tunnel, the backend, and Expo in one step; it needs `export NGROK_URL=<your ngrok static domain>`.

Optional keys go in `backend/src/main/resources/secret.properties` (git-ignored): `kakao|naver|google.client-id` and `.client-secret` for social login, `kapt.service-key` for the apartment complex search (public data API), and `app.world.api-key` for the World Model routes. The social login callback base URL is `app.public-url`, overridden by the `APP_PUBLICURL` environment variable.

Tests: `cd backend && ./gradlew test` (integration tests on H2). App checks: `cd app && npx expo lint && npx tsc --noEmit`.

## Repository layout

| Path | Purpose |
| --- | --- |
| `app/` | Mobile app (Expo Router, TypeScript). Details (Korean): [app/README.md](app/README.md) |
| `backend/` | Spring Boot API, PostgreSQL via `docker-compose.yml`, integration tests |
| `backend/test-snapshots/` | Sample WorldSnapshot payloads for trying the World Model routes by hand |
| `dev.sh` | One-step development launcher |
