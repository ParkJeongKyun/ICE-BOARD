# 공유기 (GW)를 거쳐 나가게, BLOCK_MDNS=1이면 같은 와이파이 기기 이름 찾기 (mDNS)를 막음
set -e
ip route replace default via "$GW"
if [ "$BLOCK_MDNS" = "1" ]; then
  iptables -A OUTPUT -d 224.0.0.251 -j DROP
  iptables -A INPUT -p udp --dport 5353 -j DROP
fi
exec node /app/driver.mjs
