# 공유기: 안쪽 (LAN) → 바깥 (WAN) 주소 바꾸기, 바깥에서 먼저 오는 것은 막음 (안에서 보낸 상대·포트에서 온 답만)
# NAT=cone: 가정용 공유기처럼 (안쪽 포트마다 바깥 포트 하나, 헤어핀 없음)
# NAT=symmetric: 통신사·회사 망처럼 (상대마다 바깥 포트가 다름)
set -e
WAN=$(ip -o -4 addr show | awk '/ 100\.64\.0\./{print $2}')
LAN=$(ip -o -4 addr show | awk '/ 10\.10\./{print $2}')
RANDOM_PORTS=""
[ "$NAT" = "symmetric" ] && RANDOM_PORTS="--random-fully"
# 공개 STUN (Google 19302·Cloudflare 3478)으로 가는 것은 가상 인터넷의 STUN으로 (진짜 인터넷 대신)
iptables -t nat -A PREROUTING -i "$LAN" -p udp --dport 19302 -j DNAT --to-destination 100.64.0.10:19302
iptables -t nat -A PREROUTING -i "$LAN" -p udp --dport 3478 -j DNAT --to-destination 100.64.0.10:19302
iptables -t nat -A POSTROUTING -o "$WAN" -j MASQUERADE $RANDOM_PORTS
iptables -A FORWARD -i "$WAN" -o "$LAN" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A FORWARD -i "$WAN" -o "$LAN" -j DROP
iptables -A FORWARD -i "$LAN" -o "$WAN" -j ACCEPT
# 바깥에서 공유기 자신에게 먼저 온 것은 버림 (진짜 공유기처럼): 받아 주면 연결 추적에 남아
# 안에서 나가는 같은 포트를 못 써 포트가 바뀜 (원뿔형인데 대칭형처럼 되어 구멍 뚫기가 막힘), 포트 닫힘 알림도 안 보냄
iptables -A INPUT -i "$WAN" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A INPUT -i "$WAN" -j DROP
# 안쪽에서는 가상 인터넷으로만 (도커의 진짜 인터넷으로 새면 진짜 공인 주소가 잡혀 시험이 틀어짐)
iptables -A FORWARD -i "$LAN" -j DROP
echo "router $(hostname): NAT=$NAT wan=$WAN lan=$LAN"
exec sleep infinity
