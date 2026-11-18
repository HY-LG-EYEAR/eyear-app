# EYEAR Application

Application interface for [EYEAR](https://github.com/HY-LG-EYEAR).

**Maintainer:** Yewon Joung

The application provides resident preference settings, home-state views, scenario controls, and explanations of appliance decisions. The mobile app uses Expo (React Native) and TypeScript; the application backend uses Spring Boot and Java.

## Repository layout

- `app/` — mobile app (Expo, React Native)
- `backend/` — application backend (Spring Boot)
- `frontend/` — earlier web prototype (no longer maintained)

Preferences are passed to the World Model. Operator controls are passed to the Orchestrator, which owns automated decision-making.
