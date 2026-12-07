/*
 * 지금 연결이 어떤 길로 이어졌는지 (브라우저 연결 통계): 같은 와이파이 직접 · 인터넷 직접 · 중계 (TURN) · 서버로 연결
 * 브라우저는 내 내부 IP를 웹페이지에 알려 주지 않아서 IP 대신 "어떤 길로, 얼마나 빠른지 (왕복 ms)"를 보여 줌
 * 같은 와이파이면 방 번호로 이어도 게임 데이터는 공유기 안에서 바로 오감 (서버는 처음 소개만)
 */

export type Route = {
  kind: 'lan' | 'direct' | 'relay' | 'server';
  rtt: number | null;
};

/** 사설 주소 (같은 공유기 안): 10.x, 172.16~31.x, 192.168.x, 169.254.x, fd00::/8, fe80:: */
function isPrivate(addr: string | undefined) {
  if (!addr) return false;
  if (addr.endsWith('.local')) return true;
  const m = addr.match(/^(\d+)\.(\d+)\./);
  if (m) {
    const [a, b] = [+m[1], +m[2]];
    return (
      a === 10 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    );
  }
  return /^f[cd]|^fe80/i.test(addr);
}

type Cand = { candidateType?: string; address?: string; ip?: string };

/** 통계에서 지금 쓰는 후보 짝 → 길 */
export async function routeOf(pc: RTCPeerConnection): Promise<Route | null> {
  const stats = await pc.getStats();
  let pair: RTCIceCandidatePairStats | undefined;
  stats.forEach((r) => {
    if (r.type === 'transport' && r.selectedCandidatePairId)
      pair = stats.get(r.selectedCandidatePairId);
  });
  if (!pair)
    stats.forEach((r) => {
      if (
        r.type === 'candidate-pair' &&
        r.state === 'succeeded' &&
        (r.nominated || r.selected)
      )
        pair = r;
    });
  if (!pair) return null;
  const local = stats.get(pair.localCandidateId) as Cand | undefined;
  const remote = stats.get(pair.remoteCandidateId) as Cand | undefined;
  if (!local || !remote) return null;
  const rtt =
    typeof pair.currentRoundTripTime === 'number'
      ? Math.round(pair.currentRoundTripTime * 1000)
      : null;
  if (local.candidateType === 'relay' || remote.candidateType === 'relay')
    return { kind: 'relay', rtt };
  const near = (c: Cand) =>
    c.candidateType === 'host' || isPrivate(c.address ?? c.ip);
  return { kind: near(local) && near(remote) ? 'lan' : 'direct', rtt };
}
