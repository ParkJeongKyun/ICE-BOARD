import { describe, expect, it } from 'vitest';
import {
  CLOCK,
  TAKE,
  contact,
  judge,
  newBaseball,
  pitchMove,
  play,
  replay,
  swingMove,
  toMove,
  type Baseball,
} from '../src/games/baseball';

/** 투구 (구종, 코스) 다음 타격 */
const pa = (g: Baseball, type: number, zone: number, swing: number) => {
  const a = play(g, pitchMove(type, zone));
  expect(a, '투구').not.toBeNull();
  const b = play(a!, swing);
  expect(b, '타격').not.toBeNull();
  return b!;
};
/** 딱 맞은 스윙 (가운데 높이) */
const perfectMid = swingMove(1, 9);

describe('야구 규칙', () => {
  it('차례: 공을 기다리면 투수 (초는 홈 0), 공이 오면 타자 (초는 원정 1)', () => {
    const g = newBaseball();
    expect(toMove(g)).toBe(0);
    const a = play(g, pitchMove(0, 12))!;
    expect(toMove(a)).toBe(1);
    // 투수 차례에 타격 수는 못 둠, 타자 차례에 투구는 못 둠
    expect(play(g, TAKE)).toBeNull();
    expect(play(a, pitchMove(0, 12))).toBeNull();
  });

  it('안 치면 존 안은 스트라이크, 밖은 볼, 4볼 볼넷·3스트라이크 삼진', () => {
    let g = newBaseball();
    g = pa(g, 0, 12, TAKE);
    expect([g.balls, g.strikes]).toEqual([0, 1]);
    g = pa(g, 0, 2, TAKE);
    g = pa(g, 0, 22, TAKE);
    g = pa(g, 0, 10, TAKE);
    expect([g.balls, g.strikes]).toEqual([3, 1]);
    g = pa(g, 1, 14, TAKE);
    expect(g.last!.outcome).toBe('walk');
    expect(g.bases).toEqual([true, false, false]);
    expect([g.balls, g.strikes]).toEqual([0, 0]);
    for (let k = 0; k < 3; k++) g = pa(g, 2, 6, TAKE);
    expect(g.last!.outcome).toBe('strikeout');
    expect(g.outs).toBe(1);
  });

  it('맞힌 정도: 타이밍·높이가 맞을수록 좋고, 볼을 치면 손해, 많이 빗나가면 헛스윙', () => {
    expect(contact(pitchMove(0, 12), perfectMid)).toBe(4);
    expect(contact(pitchMove(0, 12), swingMove(1, 11))).toBe(3); // 40ms 늦음
    expect(contact(pitchMove(0, 12), swingMove(0, 9))).toBe(3); // 한 줄 어긋남
    expect(contact(pitchMove(0, 12), swingMove(2, 9))).toBe(3);
    expect(contact(pitchMove(0, 7), swingMove(2, 9))).toBe(0); // 두 줄 어긋남
    expect(contact(pitchMove(0, 12), swingMove(1, 0))).toBe(0); // 180ms 이름
    expect(contact(pitchMove(0, 14), perfectMid)).toBe(3); // 바깥쪽 볼
    expect(judge(pitchMove(0, 12), swingMove(1, 0), 5)).toBe('whiff');
  });

  it('2스트라이크 뒤 파울은 그대로', () => {
    let g = newBaseball();
    g = pa(g, 0, 12, TAKE);
    g = pa(g, 0, 12, TAKE);
    // 빗맞음 (타이밍 ±60~90ms, 높이 한 줄 어긋남 → 1) 은 파울이 될 수 있음: 파울이 나올 때까지
    for (let t = 0; t < 19 && g.last!.outcome !== 'foul'; t++) {
      const n = play(play(g, pitchMove(0, 12))!, swingMove(0, t))!;
      if (n.last!.outcome === 'foul') g = n;
    }
    expect(g.last!.outcome).toBe('foul');
    expect(g.strikes).toBe(2);
  });

  it('주자 진루: 홈런은 모두 들어오고, 볼넷은 밀어내기만', () => {
    // 만루 만들기 (볼넷 셋)
    let g = newBaseball();
    for (let k = 0; k < 3; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 2, TAKE);
    expect(g.bases).toEqual([true, true, true]);
    expect(g.runs).toEqual([0, 0]);
    for (let b = 0; b < 4; b++) g = pa(g, 0, 2, TAKE);
    expect(g.runs).toEqual([0, 1]);
    // 홈런이 나올 때까지 딱 맞은 스윙 (결과는 기록에 따라 정해짐): 만루 홈런이면 4점
    let homers = 0;
    for (let k = 0; k < 60 && g.half === 0; k++) {
      const before = g;
      g = pa(g, 0, 12, perfectMid);
      const o: string = g.last!.outcome;
      if (o === 'homer') {
        homers++;
        const on = before.bases.filter(Boolean).length;
        expect(g.runs[1] - before.runs[1]).toBe(on + 1);
        expect(g.bases).toEqual([false, false, false]);
      }
    }
    expect(homers).toBeGreaterThan(0);
  });

  it('3아웃이면 공수 교대, 말에 홈이 앞서면 끝내기', () => {
    let g = newBaseball();
    for (let o = 0; o < 3; o++)
      for (let k = 0; k < 3; k++) g = pa(g, 0, 12, TAKE);
    expect(g.half).toBe(1);
    expect(g.outs).toBe(0);
    expect(toMove(g)).toBe(1); // 말: 원정이 투수
    // 말: 볼넷 넷으로 밀어내기 1점 → 홈 끝내기
    for (let k = 0; k < 4; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 2, TAKE);
    expect(g.result).toBe(0);
    expect(g.reason).toBe('끝내기');
  });

  it('0:0이면 연장, 3회까지 같으면 무승부', () => {
    let g = newBaseball();
    for (let half = 0; half < 6; half++)
      for (let o = 0; o < 3; o++)
        for (let k = 0; k < 3; k++) g = pa(g, 0, 12, TAKE);
    expect(g.result).toBe('draw');
    expect(g.inning).toBe(2);
  });

  it('한 공격 10점이면 그 공격 끝 (콜드)', () => {
    let g = newBaseball();
    // 볼넷 13개: 만루 뒤 10점째에서 공수 교대
    for (let k = 0; k < 13; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 2, TAKE);
    expect(g.runs[1]).toBe(10);
    expect(g.half).toBe(1);
  });

  it('기록 → 같은 판', () => {
    let g = newBaseball();
    g = pa(g, 0, 12, perfectMid);
    g = pa(g, 1, 16, swingMove(2, 12));
    g = pa(g, 2, 14, TAKE);
    expect(replay(g.moves)).toEqual(g);
  });
});

import { baseballMove } from '../src/games/baseballAi';
import { legal } from '../src/games/baseball';

describe('야구 컴퓨터', () => {
  it('늘 둘 수 있는 수, 판은 끝남, 어려움 타자가 쉬움 타자보다 점수를 더 냄', () => {
    const score = (bat: 'easy' | 'hard') => {
      let total = 0;
      for (let n = 0; n < 40; n++) {
        let g = newBaseball();
        while (g.result === null) {
          // 원정 (1)이 치는 초만 셈: 투수는 보통
          const lv = g.pending === null ? 'normal' : bat;
          const m = baseballMove(g, lv);
          expect(legal(g)).toContain(m);
          g = play(g, m)!;
          if (g.half === 1) break;
        }
        total += g.runs[1];
      }
      return total;
    };
    expect(score('hard')).toBeGreaterThan(score('easy'));
  });

  it('피치 클락 위반: 볼 하나 (투구 수는 그대로), 4번이면 볼넷, 투수 차례에만', () => {
    let g = newBaseball();
    expect(toMove(g)).toBe(0);
    g = play(g, CLOCK)!;
    expect(g.balls).toBe(1);
    expect(g.pitches).toEqual([0, 0]);
    expect(g.last?.outcome).toBe('ball');
    expect(toMove(g)).toBe(0); // 다시 투수
    for (let k = 0; k < 3; k++) g = play(g, CLOCK)!;
    expect(g.last?.outcome).toBe('walk');
    expect(g.bases[0]).toBe(true);
    expect(g.balls).toBe(0);
    // 공이 오는 중 (타자 차례)에는 위반 수를 받지 않음
    const p = play(g, pitchMove(0, 12))!;
    expect(p.pitches).toEqual([1, 0]);
    expect(play(p, CLOCK)).toBeNull();
    expect(replay(g.moves)).toEqual(g);
  });

  it('컴퓨터 타자는 공을 보고 침: 한가운데 직구엔 자주, 멀리 빠진 볼엔 거의 안 침', async () => {
    const { baseballMove } = await import('../src/games/baseballAi');
    const rate = (zone: number, type = 0) => {
      let swings = 0;
      for (let k = 0; k < 400; k++) {
        const g = play(newBaseball(), pitchMove(type, zone))!;
        if (baseballMove(g, 'hard') !== TAKE) swings++;
      }
      return swings / 400;
    };
    expect(rate(12)).toBeGreaterThan(0.75); // 한가운데
    expect(rate(0)).toBeLessThan(0.15); // 위 왼쪽 구석 (멀리 빠진 볼)
    expect(rate(22, 1)).toBeLessThan(rate(12, 1)); // 낮게 빠진 커브 < 한가운데 커브
  });
});
