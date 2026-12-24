/*
 * 뜬 타구의 실제 비행 (src/games/baseball/rules/air.ts): 엔진이 정한 비거리에 떨어지고, 체공 시간·높이가 실제 타구쯤
 */
import { describe, expect, it } from 'vitest';
import { atDistance, flyPath, hangOf } from '../src/games/baseball/rules/air';
import { carryOf } from '../src/games/baseball/rules/baseball';

const fly = (ev: number, la: number) => {
  const dist = carryOf(ev, la);
  const p = flyPath(ev, la, dist);
  return { dist, p, hang: hangOf(p), top: Math.max(...p.map((q) => q[1])) };
};

describe('뜬 타구 비행', () => {
  it('여러 타구 속도·발사각 모두 비거리에 떨어짐 (1m 안)', () => {
    for (const ev of [100, 130, 160, 185])
      for (const la of [8, 15, 25, 35, 45]) {
        const { dist, p } = fly(ev, la);
        expect(Math.abs(p[p.length - 1][0] - dist)).toBeLessThan(1);
      }
  });

  it('실제 타구쯤: 122m 홈런은 약 5초·꼭대기 25~32m, 낮은 직선타는 2초쯤, 높이 뜬 공이 더 오래', () => {
    const hr = fly(161, 28);
    expect(hr.hang).toBeGreaterThan(4.5);
    expect(hr.hang).toBeLessThan(5.6);
    expect(hr.top).toBeGreaterThan(25);
    expect(hr.top).toBeLessThan(32);
    const liner = fly(161, 12);
    expect(liner.hang).toBeGreaterThan(1.6);
    expect(liner.hang).toBeLessThan(2.6);
    expect(fly(150, 45).hang).toBeGreaterThan(fly(150, 25).hang);
  });

  it('올라갈 때보다 떨어질 때가 가파름 (공기 저항): 꼭대기는 비거리의 절반보다 멀리', () => {
    const { p, top, dist } = fly(161, 28);
    const peak = p.find((q) => q[1] === top)!;
    expect(peak[0]).toBeGreaterThan(dist / 2);
    expect(atDistance(p, dist + 5)).toBeNull();
  });
});
