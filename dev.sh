#!/bin/bash
# EYEAR 개발 환경 한 번에 켜기
#   DB(Docker) → ngrok → Spring 서버 → Expo 순서로 켭니다.
#   Ctrl+C 한 번이면 ngrok과 서버도 같이 꺼집니다. (DB는 계속 켜 둡니다)
#
# 주의: IntelliJ에서 서버를 따로 켜 두면 8081 포트가 겹칩니다.
#       이 파일을 쓸 때는 IntelliJ 서버를 꺼 주세요.

cd "$(dirname "$0")"
NGROK_URL="palatable-barracuda-cane.ngrok-free.dev"

# Ctrl+C로 끝낼 때 같이 켠 프로그램도 끄기
trap 'echo ""; echo "■ ngrok, 서버 끄는 중..."; kill $(jobs -p) 2>/dev/null; exit 0' INT TERM

echo "① DB 켜는 중..."
(cd backend && docker compose up -d) || { echo "❌ Docker Desktop이 켜져 있는지 확인하세요"; exit 1; }

if lsof -i :8081 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "❌ 8081 포트를 이미 누가 쓰고 있어요. IntelliJ 서버를 끄고 다시 실행하세요."
  exit 1
fi

echo "② ngrok 켜는 중... (기록: logs/ngrok.log)"
mkdir -p logs
ngrok http --url="$NGROK_URL" 8081 --log=stdout > logs/ngrok.log 2>&1 &

echo "③ Spring 서버 켜는 중... (기록: logs/server.log)"
(cd backend && ./gradlew bootRun > ../logs/server.log 2>&1) &

# 서버가 다 켜질 때까지 기다리기 (최대 90초)
for i in $(seq 1 90); do
  if lsof -i :8081 -sTCP:LISTEN >/dev/null 2>&1; then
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
