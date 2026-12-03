#!/bin/bash
# EYEAR 개발 환경 한 번에 켜기
#   DB(Docker) → ngrok → Spring 서버 → Expo 순서로 켭니다.
#   Ctrl+C 한 번이면 ngrok과 서버도 같이 꺼집니다. (DB는 계속 켜 둡니다)
#   8081에 예전 서버가 남아 있으면 알아서 끄고 새로 켭니다.

cd "$(dirname "$0")"
NGROK_URL="palatable-barracuda-cane.ngrok-free.dev"

stop_server() {
  local pids
  pids=$(lsof -ti :8081 -sTCP:LISTEN 2>/dev/null)
  if [ -n "$pids" ]; then
    kill $pids 2>/dev/null
    # 5초 안에 안 꺼지면 강제로 끄기
    for i in 1 2 3 4 5; do
      sleep 1
      lsof -ti :8081 -sTCP:LISTEN >/dev/null 2>&1 || return 0
    done
    kill -9 $(lsof -ti :8081 -sTCP:LISTEN 2>/dev/null) 2>/dev/null
  fi
}

cleanup() {
  echo ""
  echo "■ ngrok, 서버 끄는 중..."
  kill $(jobs -p) 2>/dev/null
  pkill -f "ngrok http --url=$NGROK_URL" 2>/dev/null
  stop_server
  echo "■ 다 꺼짐"
  exit 0
}
trap cleanup INT TERM

echo "① DB 켜는 중..."
(cd backend && docker compose up -d) || { echo "❌ Docker Desktop이 켜져 있는지 확인하세요"; exit 1; }

if lsof -ti :8081 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "   8081에 예전 서버가 남아 있어서 끄는 중..."
  stop_server
fi
pkill -f "ngrok http --url=$NGROK_URL" 2>/dev/null

mkdir -p logs

echo "② ngrok 켜는 중... (기록: logs/ngrok.log)"
ngrok http --url="$NGROK_URL" 8081 --log=stdout > logs/ngrok.log 2>&1 &

echo "③ Spring 서버 켜는 중... (기록: logs/server.log)"
(cd backend && ./gradlew bootRun > ../logs/server.log 2>&1) &

# 서버가 다 켜질 때까지 기다리기 (최대 90초)
for i in $(seq 1 90); do
  if lsof -ti :8081 -sTCP:LISTEN >/dev/null 2>&1; then
    echo "   ✔ 서버 켜짐 (${i}초)"
    break
  fi
  if [ "$i" = "90" ]; then
    echo "❌ 서버가 90초 안에 안 켜졌어요. logs/server.log 맨 아래를 확인하세요."
  fi
  sleep 1
done

echo "④ Expo 켜는 중... QR을 폰으로 찍으세요"
echo ""
cd app && npx expo start --tunnel --port 8082
cleanup
