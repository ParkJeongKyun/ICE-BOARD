/*
 * 대전 화면 윗줄의 연결 길 (같은 와이파이 · 인터넷 직접 · 중계 · 서버)과 왕복 시간: 몇 초마다 다시 봄 (길 알아내기는 net/route.ts)
 */
import { useEffect, useState } from 'react';
import type { Conn } from '../../net/conn';
import { routeOf, type Route } from '../../net/route';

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
