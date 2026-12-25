/*
 * 야구 공 궤적 (src/games/baseball/scene/flight.ts): 투구 폼 4 × 손 2 × 구종 24 모두
 * - 날아오는 시간은 표시하는 구속 (놓을 때 빠르기)에서 공기 저항으로 고르게 느려진 평균 빠르기 (거리 ÷ 시간 = 구속의 96%)
 * - 땅에 닿거나 하늘로 솟지 않음, 늘 홈 쪽으로만 (뒤로 가지 않음), 끝은 노린 칸
 * - 왼손은 오른손의 거울 (놓는 곳·높이·앞뒤 같고 좌우만 반대)
 * - 휘는 쪽: 슬라이더·스위퍼·슬러브·커터는 글러브 쪽, 체인지업·투심은 팔 쪽 (오른손 투수: 글러브 쪽 x+)
 * - 오버핸드는 세로, 사이드암은 가로가 큼 / 언더핸드 직구는 위로 날아옴 / 팔을 낮게 써도 비슷하게 앞에서 놓음
 * - 실제 투구처럼: 위로 가속하는 공은 없고, 휨은 실제 크기쯤 (가장 크게 휘는 스위퍼도 옆으로 1m 안)
 */
import { describe, expect, it } from 'vitest';
import {
  PITCH_SLOW,
  flightOf,
  pitchAt,
  releasePoint,
  targetOf,
} from '../src/games/baseball/scene';
import {
  TYPES,
  pitchKmh,
  pitchMove,
} from '../src/games/baseball/rules/baseball';
import { ACC } from '../src/games/baseball/rules/breaks';

/** 처음 방향 그대로 갔을 때보다 도착이 얼마나 비켰나 (m): 타자 눈에 보이는 휨 */
function breakOf(type: number, slot: number, hand = 0) {
  const T = flightOf(pitchMove(type, 40, 2, hand, slot));
  const a = pitchAt(type, 40, 0, T, hand, slot);
  const b = pitchAt(type, 40, 1e-3, T, hand, slot);
  const end = pitchAt(type, 40, T, T, hand, slot);
  return end.map((v, i) => v - (a[i] + ((b[i] - a[i]) / 1e-3) * T));
}

describe('야구 공 궤적', () => {
  it('모든 폼·손·구종: 구속대로 날아오고, 땅·하늘에 닿지 않고, 앞으로만, 노린 칸에 닿음', () => {
    for (let slot = 0; slot < 4; slot++)
      for (let hand = 0; hand < 2; hand++)
        for (let t = 0; t < TYPES; t++)
          for (const speed of [0, 4])
            for (const zone of [0, 8, 40, 72, 80]) {
              const m = pitchMove(t, zone, speed, hand, slot);
              const T = flightOf(m);
              const from = releasePoint(hand, slot);
              const to = targetOf(zone);
              const kmh =
                (Math.hypot(...to.map((v, i) => v - from[i])) / T) * 3.6;
              const avg = pitchKmh(m) * (1 - PITCH_SLOW / 2);
              expect(Math.abs(kmh - avg) / avg).toBeLessThan(0.01);
              let z = Infinity;
              for (let k = 0; k <= 30; k++) {
                const p = pitchAt(t, zone, (k / 30) * T, T, hand, slot);
                expect(p[1]).toBeGreaterThan(0.05);
                expect(p[1]).toBeLessThan(3.2);
                expect(p[2]).toBeLessThanOrEqual(z + 1e-9);
                z = p[2];
              }
              const end = pitchAt(t, zone, T, T, hand, slot);
              end.forEach((v, i) => expect(v).toBeCloseTo(to[i], 6));
            }
  });

  it('왼손은 오른손의 거울, 팔을 낮게 쓰는 폼도 비슷하게 앞에서 놓음 (익스텐션)', () => {
    const front = Math.min(...[0, 1, 2, 3].map((s) => releasePoint(0, s)[2]));
    for (let slot = 0; slot < 4; slot++) {
      const r = releasePoint(0, slot);
      const l = releasePoint(1, slot);
      expect(l).toEqual([-r[0], r[1], r[2]]);
      expect(r[2] - front).toBeLessThan(0.15);
    }
    // 놓는 높이: 오버핸드·스리쿼터 > 사이드암 > 언더핸드 (무릎 높이)
    // 영상 투수는 손 자리가 영상 그대로라, 오버핸드 (178cm)가 스리쿼터 (193cm)보다 낮을 수 있음
    const ys = [0, 1, 2, 3].map((s) => releasePoint(0, s)[1]);
    expect(Math.min(ys[0], ys[1])).toBeGreaterThan(1.5);
    expect(ys[0]).toBeGreaterThan(ys[2]);
    expect(ys[1]).toBeGreaterThan(ys[2]);
    expect(ys[2]).toBeGreaterThan(ys[3]);
    expect(ys[3]).toBeLessThan(0.6);
  });

  it('휘는 쪽: 글러브 쪽 (슬라이더·스위퍼·슬러브·커터), 팔 쪽 (체인지업·투심), 왼손은 반대', () => {
    for (let slot = 0; slot < 4; slot++)
      for (const hand of [0, 1]) {
        const side = hand ? -1 : 1;
        for (const t of [2, 5, 11])
          expect(breakOf(t, slot, hand)[0] * side).toBeGreaterThan(0.03);
        // 커터는 글러브 쪽으로 조금만 (메이저리그 평균 약 2인치)
        expect(breakOf(4, slot, hand)[0] * side).toBeGreaterThan(0);
        for (const t of [3, 8])
          expect(breakOf(t, slot, hand)[0] * side).toBeLessThan(-0.1);
        // 스위퍼가 슬라이더보다 옆으로 더
        expect(Math.abs(breakOf(5, slot, hand)[0])).toBeGreaterThan(
          Math.abs(breakOf(2, slot, hand)[0])
        );
      }
  });

  it('폼마다: 오버핸드는 세로, 사이드암은 가로가 큼, 언더핸드 직구는 아래에서 위로 날아옴, 떨어지는 공은 직구보다 많이 떨어짐', () => {
    const [ox, oy] = breakOf(1, 0); // 오버핸드 커브
    expect(Math.abs(oy)).toBeGreaterThan(Math.abs(ox) * 3);
    const [sx, sy] = breakOf(1, 2); // 사이드암 커브: 오버핸드 커브 (11-5, 옆으로 조금)보다 옆으로 훨씬, 덜 떨어짐
    expect(Math.abs(sx)).toBeGreaterThan(Math.abs(ox) * 2);
    expect(sy).toBeGreaterThan(oy);
    // 언더핸드 직구: 무릎 높이에서 놓아 존 가운데까지 위로 날아옴
    const T = flightOf(pitchMove(0, 40, 2, 0, 3));
    expect(pitchAt(0, 40, T, T, 0, 3)[1]).toBeGreaterThan(
      releasePoint(0, 3)[1] + 0.3
    );
    // 포크볼·스플리터·너클 커브 (오버핸드~사이드암), 커브 (오버핸드·스리쿼터: 사이드암 커브는 옆으로 휘는 원반 같은 공)
    for (let slot = 0; slot < 3; slot++)
      for (const t of slot < 2 ? [1, 7, 10, 12] : [7, 10, 12])
        expect(breakOf(t, slot)[1]).toBeLessThan(breakOf(0, slot)[1] - 0.2);
    // 너클 커브는 커브보다 빠르면서 비슷하게 (25cm 안: 스리쿼터 커브는 오타니 값이라 평균 너클 커브보다 20cm쯤 더 떨어짐) 떨어지고,
    // 포크볼은 스플리터보다 더 떨어짐 (오버핸드·스리쿼터)
    for (const slot of [0, 1]) {
      expect(breakOf(12, slot)[1]).toBeLessThan(breakOf(1, slot)[1] + 0.25);
      expect(breakOf(7, slot)[1]).toBeLessThan(breakOf(10, slot)[1]);
    }
  });

  it('새 구종: 팔 쪽 (싱커·슈트·스크류볼·서클·벌컨)·글러브 쪽 (자이로), 12-6은 거의 세로, 요요 커브는 커브만큼 떨어짐', () => {
    for (let slot = 0; slot < 4; slot++) {
      for (const t of [17, 18, 19, 21, 23])
        expect(breakOf(t, slot)[0], `구종 ${t} 폼 ${slot}`).toBeLessThan(0);
      expect(breakOf(20, slot)[0]).toBeGreaterThan(0);
      expect(Math.abs(breakOf(15, slot)[0])).toBeLessThan(
        Math.abs(breakOf(1, slot)[0]) + 0.01
      );
    }
    // 위에서 던지는 폼: 요요 커브는 커브보다 빠르면서 거의 같이 (10cm 안) 떨어짐, 슬로 커브는 가장 느린 커브
    for (const slot of [0, 1])
      expect(breakOf(16, slot)[1]).toBeLessThan(breakOf(1, slot)[1] + 0.1);
    expect(pitchKmh(pitchMove(14, 40))).toBeLessThan(
      pitchKmh(pitchMove(1, 40))
    );
  });

  it('실제 투구처럼: 위로 가속하는 공은 없고 (회전이 띄우는 힘은 중력보다 작음), 옆 휨은 1m 안', () => {
    for (let slot = 0; slot < 4; slot++)
      for (let t = 0; t < TYPES; t++) {
        expect(ACC[slot][t][1]).toBeLessThan(-3);
        expect(Math.abs(breakOf(t, slot)[0])).toBeLessThan(1);
      }
    // 스리쿼터 포심은 실제처럼 중력보다 덜 떨어지고 (역회전), 커브는 포심보다 50cm 넘게 더 떨어짐
    const T = flightOf(pitchMove(0, 40, 2, 0, 1));
    expect(breakOf(0, 1)[1]).toBeGreaterThan(-0.5 * 9.8 * T * T);
    expect(breakOf(1, 1)[1]).toBeLessThan(breakOf(0, 1)[1] - 0.5);
  });

  it('구종 계열 순서가 모든 투구 폼에서 실제와 같음 (싱커·포크·스위퍼·커브 계열·스크류볼 등)', async () => {
    const { ACC } = await import('../src/games/baseball/rules/breaks');
    const { PITCH_NAMES } =
      await import('../src/games/baseball/rules/baseball');
    const N = Object.fromEntries(PITCH_NAMES.map((n, i) => [n, i])) as Record<
      string,
      number
    >;
    for (let s = 0; s < 4; s++) {
      const ax = (n: string) => ACC[s][N[n]][0];
      const ay = (n: string) => ACC[s][N[n]][1];
      expect(ay('싱커')).toBeLessThan(ay('투심'));
      expect(ay('포크볼')).toBeLessThan(ay('스플리터'));
      expect(ay('스플리터')).toBeLessThan(ay('체인지업'));
      expect(ax('스위퍼')).toBeGreaterThan(ax('슬라이더'));
      expect(ax('슬라이더')).toBeGreaterThan(ax('커터'));
      expect(ax('자이로 슬라이더')).toBeLessThan(ax('슬라이더'));
      for (const c of [
        '커브',
        '너클 커브',
        '파워 커브',
        '슬로 커브',
        '12-6 커브',
      ])
        expect(ay('요요 커브')).toBeLessThanOrEqual(ay(c));
      expect(Math.abs(ax('12-6 커브'))).toBeLessThan(Math.abs(ax('커브')));
      expect(ay('파워 커브')).toBeGreaterThan(ay('커브'));
      expect(ax('슬러브')).toBeGreaterThan(ax('슬라이더'));
      expect(ax('서클 체인지업')).toBeLessThanOrEqual(ax('체인지업'));
      // 스크류볼: 체인지업보다 더 떨어짐 (Statcast 스크류볼은 체인지업보다 팔 쪽으로 덜 휨)
      expect(ay('스크류볼')).toBeLessThan(ay('체인지업'));
      for (const n of PITCH_NAMES) expect(ay(n)).toBeLessThanOrEqual(-3.5);
    }
  });
});
