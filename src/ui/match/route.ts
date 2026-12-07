/*
 * 지금 연결이 어떤 길로 이어졌는지 (브라우저 연결 통계): 같은 와이파이 직접 · 인터넷 직접 · 중계 (TURN) · 서버로 연결
 * 브라우저는 내 내부 IP를 웹페이지에 알려 주지 않아서 IP 대신 "어떤 길로, 얼마나 빠른지 (왕복 ms)"를 보여 줌
 * 같은 와이파이면 방 번호로 이어도 게임 데이터는 공유기 안에서 바로 오감 (서버는 처음 소개만)
 */
import { useEffect, useState } from 'react';
import type { Conn } from '../../net/conn';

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

/** 열려 있는 동안 몇 초마다 길·왕복 시간을 다시 봄 (끊겼다 다시 이으면 길이 바뀔 수 있음) */
export function useRoute(link: Conn, open: boolean) {
  const [route, setRoute] = useState<Route | null>(null);
  useEffect(() => {
    if (!open) return setRoute(null);
    let alive = true;
    const look = async () => {
      // 서버로 연결: 서버까지 왕복 시간
      if (link.via === 'server')
        return setRoute({ kind: 'server', rtt: link.rtt ?? null });
      const pc = link.pc;
      if (!pc) return;
      try {
        const r = await routeOf(pc);
        if (alive) setRoute(r);
      } catch {
        // 통계를 못 읽는 브라우저: 표시 안 함
      }
    };
    void look();
    const t = setInterval(look, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [link, open]);
  return route;
}
