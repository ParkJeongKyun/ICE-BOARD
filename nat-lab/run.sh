#!/bin/sh
# 시나리오 하나 (P2P 연결, 방 번호): ./run.sh <diff|same> [NAT_A] [NAT_B] [DELAY초] [BLOCK_MDNS 0|1] [LAN 0|1]
# 예) ./run.sh diff cone cone 60      다른 집끼리, 상대가 60초 뒤에 들어옴
#     ./run.sh same cone cone 30 1     같은 와이파이, 기기 이름 찾기 막힘
#     ./run.sh same cone cone 30 1 1   … 상대가 [같은 와이파이 연결 켜기] (가짜 마이크)
# 시그널링 서버를 가상 인터넷 것으로 바꿔 빌드함 (dist-dev)
cd "$(dirname "$0")"
[ "$NO_BUILD" = 1 ] || (cd .. && VITE_PEER_SERVER=http://100.64.0.10:9000/ npx vite build --outDir nat-lab/dist-dev --emptyOutDir >/dev/null)
export PROFILE=$1 NAT_A=${2:-cone} NAT_B=${3:-cone} DELAY=${4:-0} BLOCK_MDNS=${5:-0} LAN=${6:-0} RUN=$(date +%s)
GUEST=guest-b; [ "$PROFILE" = same ] && GUEST=guest-a
docker compose --profile "$PROFILE" up -d --build net router-a router-b >/dev/null 2>&1
docker compose --profile "$PROFILE" up --build --no-log-prefix host $GUEST 2>&1 | grep -E '^\[(host|guest)' 
docker compose --profile "$PROFILE" rm -sf host $GUEST >/dev/null 2>&1
docker compose --profile "$PROFILE" stop router-a router-b >/dev/null 2>&1
docker compose --profile "$PROFILE" rm -f router-a router-b >/dev/null 2>&1
