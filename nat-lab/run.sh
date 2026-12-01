#!/bin/sh
# 시나리오 하나: ./run.sh <diff|same> [NAT_A] [NAT_B] [DELAY초] [BLOCK_MDNS 0|1] [LANIP]
# 예) ./run.sh diff cone cone 60      다른 집끼리, 응답 코드를 60초 뒤에 넣음
#     ./run.sh same cone cone 30 1     같은 와이파이, 기기 이름 찾기 막힘
#     ./run.sh same cone cone 30 1 10.10.1.11   … 상대가 자기 IP를 넣음
# 먼저 ice-board에서 npm run build (dist를 가상 인터넷이 그대로 씀)
cd "$(dirname "$0")"
export PROFILE=$1 NAT_A=${2:-cone} NAT_B=${3:-cone} DELAY=${4:-0} BLOCK_MDNS=${5:-0} LANIP=${6:-} RUN=$(date +%s)
GUEST=guest-b; [ "$PROFILE" = same ] && GUEST=guest-a
docker compose --profile "$PROFILE" up -d --build net router-a router-b >/dev/null 2>&1
docker compose --profile "$PROFILE" up --no-log-prefix host $GUEST 2>&1 | grep -E '^\[(host|guest)' 
docker compose --profile "$PROFILE" rm -sf host $GUEST >/dev/null 2>&1
docker compose --profile "$PROFILE" stop router-a router-b >/dev/null 2>&1
docker compose --profile "$PROFILE" rm -f router-a router-b >/dev/null 2>&1
