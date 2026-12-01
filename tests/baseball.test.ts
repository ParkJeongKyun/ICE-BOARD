import { describe, expect, it } from 'vitest';
import {
  CLOCK,
  TAKE,
  contact,
  gridCol,
  gridRow,
  scatter,
  sprayOf,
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
/** 딱 맞은 스윙 (한가운데 칸) */
const perfectMid = swingMove(40, 9);

describe('야구 규칙', () => {
  it('차례: 공을 기다리면 투수 (초는 홈 0), 공이 오면 타자 (초는 원정 1)', () => {
    const g = newBaseball();
    expect(toMove(g)).toBe(0);
    const a = play(g, pitchMove(0, 40))!;
    expect(toMove(a)).toBe(1);
    // 투수 차례에 타격 수는 못 둠, 타자 차례에 투구는 못 둠
    expect(play(g, TAKE)).toBeNull();
    expect(play(a, pitchMove(0, 40))).toBeNull();
  });

  it('안 치면 존 안은 스트라이크, 밖은 볼, 4볼 볼넷·3스트라이크 삼진', () => {
    let g = newBaseball();
    g = pa(g, 0, 40, TAKE);
    expect([g.balls, g.strikes]).toEqual([0, 1]);
    g = pa(g, 0, 13, TAKE);
    g = pa(g, 0, 67, TAKE);
    g = pa(g, 0, 37, TAKE);
    expect([g.balls, g.strikes]).toEqual([3, 1]);
    g = pa(g, 1, 43, TAKE);
    expect(g.last!.outcome).toBe('walk');
    expect(g.bases).toEqual([true, false, false]);
    expect([g.balls, g.strikes]).toEqual([0, 0]);
    for (let k = 0; k < 3; k++) g = pa(g, 2, 30, TAKE);
    expect(g.last!.outcome).toBe('strikeout');
    expect(g.outs).toBe(1);
  });

  it('맞힌 정도: 타이밍·높이가 맞을수록 좋고, 볼을 치면 손해, 많이 빗나가면 헛스윙', () => {
    expect(contact(pitchMove(0, 40), perfectMid)).toBe(4);
    expect(contact(pitchMove(0, 40), swingMove(40, 11))).toBe(3); // 40ms 늦음
    expect(contact(pitchMove(0, 40), swingMove(31, 9))).toBe(3); // 한 줄 어긋남
    expect(contact(pitchMove(0, 40), swingMove(49, 9))).toBe(3);
    expect(contact(pitchMove(0, 31), swingMove(49, 9))).toBe(2); // 두 줄 어긋남: 빗맞음
    expect(contact(pitchMove(0, 22), swingMove(49, 9))).toBe(0); // 세 줄: 못 맞힘
    expect(contact(pitchMove(0, 40), swingMove(40, 0))).toBe(0); // 180ms 이름
    expect(contact(pitchMove(0, 43), perfectMid)).toBe(0); // 바깥쪽 볼에 배트가 가운데: 좌우 세 칸, 못 맞힘
    expect(contact(pitchMove(0, 42), perfectMid)).toBe(3); // 좌우 두 칸: 배트 끝 (한 단계 손해)
    expect(contact(pitchMove(0, 43), swingMove(43, 9))).toBe(3); // 배트를 바깥으로 옮기면 맞힘 (볼이라 한 단계 손해)
    expect(contact(pitchMove(0, 41), perfectMid)).toBe(4); // 좌우 한 칸까지는 배트 안
    expect(judge(pitchMove(0, 40), swingMove(40, 0), 5)).toBe('whiff');
  });

  it('2스트라이크 뒤 파울은 그대로', () => {
    let g = newBaseball();
    g = pa(g, 0, 40, TAKE);
    g = pa(g, 0, 40, TAKE);
    // 빗맞음 (타이밍 ±60~90ms, 높이 한 줄 어긋남 → 1) 은 파울이 될 수 있음: 파울이 나올 때까지
    for (let t = 0; t < 19 && g.last!.outcome !== 'foul'; t++) {
      const n = play(play(g, pitchMove(0, 40))!, swingMove(31, t))!;
      if (n.last!.outcome === 'foul') g = n;
    }
    expect(g.last!.outcome).toBe('foul');
    expect(g.strikes).toBe(2);
  });

  it('주자 진루: 홈런은 모두 들어오고, 볼넷은 밀어내기만', () => {
    // 만루 만들기 (볼넷 셋)
    let g = newBaseball();
    for (let k = 0; k < 3; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.bases).toEqual([true, true, true]);
    expect(g.runs).toEqual([0, 0]);
    for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.runs).toEqual([0, 1]);
    // 홈런이 나올 때까지 딱 맞은 스윙 (결과는 기록에 따라 정해짐): 만루 홈런이면 4점
    let homers = 0;
    for (let k = 0; k < 60 && g.half === 0; k++) {
      const before = g;
      g = pa(g, 0, 40, perfectMid);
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
      for (let k = 0; k < 3; k++) g = pa(g, 0, 40, TAKE);
    expect(g.half).toBe(1);
    expect(g.outs).toBe(0);
    expect(toMove(g)).toBe(1); // 말: 원정이 투수
    // 말: 볼넷 넷으로 밀어내기 1점 → 홈 끝내기
    for (let k = 0; k < 4; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.result).toBe(0);
    expect(g.reason).toBe('끝내기');
  });

  it('0:0이면 연장, 3회까지 같으면 무승부', () => {
    let g = newBaseball();
    for (let half = 0; half < 6; half++)
      for (let o = 0; o < 3; o++)
        for (let k = 0; k < 3; k++) g = pa(g, 0, 40, TAKE);
    expect(g.result).toBe('draw');
    expect(g.inning).toBe(2);
  });

  it('한 공격 10점이면 그 공격 끝 (콜드)', () => {
    let g = newBaseball();
    // 볼넷 13개: 만루 뒤 10점째에서 공수 교대
    for (let k = 0; k < 13; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.runs[1]).toBe(10);
    expect(g.half).toBe(1);
  });

  it('기록 → 같은 판', () => {
    let g = newBaseball();
    g = pa(g, 0, 40, perfectMid);
    g = pa(g, 1, 48, swingMove(49, 12));
    g = pa(g, 2, 43, TAKE);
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
    const p = play(g, pitchMove(0, 40))!;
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
    expect(rate(40)).toBeGreaterThan(0.75); // 한가운데
    expect(rate(0)).toBeLessThan(0.15); // 위 왼쪽 구석 (멀리 빠진 볼)
    expect(rate(76, 1)).toBeLessThan(rate(40, 1)); // 낮게 빠진 커브 < 한가운데 커브
  });
});

describe('야구: 투구 타이밍·타구 방향', () => {
  it('타이밍이 딱 맞으면 노린 칸 그대로, 어긋날수록 멀리 빗나감 (9×9 안)', () => {
    expect(scatter(40, 0, 0)).toBe(40);
    let far = 0;
    for (let k = 0; k < 300; k++) {
      const z = scatter(40, 1, 1);
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThan(81);
      far = Math.max(far, Math.abs(gridRow(z) - 4) + Math.abs(gridCol(z) - 4));
      // 조금 어긋남은 한두 칸
      const n = scatter(40, 0.3, 0);
      expect(
        Math.abs(gridRow(n) - 4) + Math.abs(gridCol(n) - 4)
      ).toBeLessThanOrEqual(2);
    }
    expect(far).toBeGreaterThanOrEqual(2);
  });

  it('일찍 치거나 몸쪽 공은 당겨침 (+), 늦거나 바깥쪽은 밀어침 (−), 너무 당기면 파울', () => {
    expect(sprayOf(pitchMove(0, 40), swingMove(40, 9))).toBe(0);
    expect(sprayOf(pitchMove(0, 40), swingMove(40, 7))).toBeGreaterThan(0.33); // 40ms 일찍
    expect(sprayOf(pitchMove(0, 40), swingMove(40, 11))).toBeLessThan(-0.33); // 40ms 늦게
    expect(sprayOf(pitchMove(0, 38), swingMove(38, 9))).toBeGreaterThan(0.33); // 몸쪽 (왼쪽 칸)
    expect(sprayOf(pitchMove(0, 42), swingMove(42, 9))).toBeLessThan(-0.33); // 바깥쪽
    // 몸쪽 공을 크게 일찍: 파울 라인 밖
    expect(judge(pitchMove(0, 38), swingMove(38, 6), 3)).toBe('foul');
  });

  it('노림 고르기: 당겨치기는 왼쪽·조금 일러도 정타·바깥쪽은 손해, 밀어치기는 오른쪽·조금 늦어도 정타·몸쪽은 손해', () => {
    const mid = pitchMove(0, 40);
    // 방향 쏠림
    expect(sprayOf(mid, swingMove(40, 9, 1))).toBeGreaterThan(0.33);
    expect(sprayOf(mid, swingMove(40, 9, 2))).toBeLessThan(-0.33);
    // 타이밍 봐줌: 20ms 이른 당겨치기·20ms 늦은 밀어치기는 딱 맞은 것과 같음
    expect(contact(mid, swingMove(40, 8, 1))).toBe(
      contact(mid, swingMove(40, 9))
    );
    expect(contact(mid, swingMove(40, 10, 2))).toBe(
      contact(mid, swingMove(40, 9))
    );
    // 반대 코스는 한 단계 손해: 바깥쪽 (칸 6) 당겨치기, 몸쪽 (칸 2) 밀어치기
    const out = pitchMove(0, 42);
    const inn = pitchMove(0, 38);
    expect(contact(out, swingMove(42, 9, 1))).toBe(
      contact(out, swingMove(42, 9)) - 1
    );
    expect(contact(inn, swingMove(38, 9, 2))).toBe(
      contact(inn, swingMove(38, 9)) - 1
    );
    // 기록으로 같은 판 (노림이 수에 담김)
    let g = newBaseball();
    g = pa(g, 0, 40, swingMove(40, 9, 1));
    g = pa(g, 0, 42, swingMove(42, 10, 2));
    expect(replay(g.moves)).toEqual(g);
  });

  it('구속: 구종마다 범위가 다르고 (직구가 가장 빠름), 투구 타이밍이 잘 맞을수록 빠름, 수에 담겨 같은 판', async () => {
    const { pitchKmh, speedFor, speedOf, typeOf } =
      await import('../src/games/baseball');
    expect(pitchKmh(pitchMove(0, 40, 4))).toBe(154);
    expect(pitchKmh(pitchMove(0, 40, 0))).toBe(142);
    expect(pitchKmh(pitchMove(1, 40, 2))).toBe(118);
    expect(pitchKmh(pitchMove(2, 40, 2))).toBe(134);
    const m = pitchMove(2, 77, 3);
    expect([typeOf(m), speedOf(m)]).toEqual([2, 3]);
    let good = 0;
    let bad = 0;
    for (let k = 0; k < 200; k++) {
      good += speedFor(0.05);
      bad += speedFor(0.9);
    }
    expect(good / 200).toBeGreaterThan(bad / 200 + 1.5);
    let g = newBaseball();
    g = pa(g, 0, 40, TAKE);
    const p = play(g, pitchMove(1, 50, 4))!;
    expect(p.pending).toBe(pitchMove(1, 50, 4));
    expect(replay(play(p, TAKE)!.moves)).toEqual(play(p, TAKE));
  });

  it('좌·우 투타와 새 구종: 수에 손·구종이 담기고, 좌타는 몸쪽·당김이 거울처럼 반대', async () => {
    const {
      PITCH_NAMES,
      batHandOf,
      intentOf,
      aimOf,
      timeOf,
      isPitch,
      isSwing,
      pitchKmh,
      speedOf,
      throwHandOf,
      typeOf,
      zoneOf,
      legal,
    } = await import('../src/games/baseball');
    expect(PITCH_NAMES).toHaveLength(13);
    expect(pitchKmh(pitchMove(3, 40, 2))).toBe(130); // 체인지업
    expect(pitchKmh(pitchMove(4, 40, 2))).toBe(142); // 커터
    expect(pitchKmh(pitchMove(5, 40, 2))).toBe(130); // 스위퍼
    expect(pitchKmh(pitchMove(6, 40, 2))).toBe(82); // 아리랑볼
    expect(pitchKmh(pitchMove(7, 40, 2))).toBe(132); // 포크볼
    expect(pitchKmh(pitchMove(8, 40, 2))).toBe(145); // 투심
    expect(pitchKmh(pitchMove(9, 40, 2))).toBe(110); // 너클볼
    expect(pitchKmh(pitchMove(10, 40, 2))).toBe(140); // 스플리터
    expect(pitchKmh(pitchMove(11, 40, 2))).toBe(124); // 슬러브
    expect(pitchKmh(pitchMove(12, 40, 2))).toBe(124); // 너클 커브
    // 손·구종·구속·코스 되읽기 (가장 큰 수까지)
    for (const [type, zone, speed, hand] of [
      [4, 80, 4, 1],
      [7, 80, 4, 1],
      [12, 80, 4, 1],
      [9, 13, 1, 0],
      [6, 0, 0, 1],
      [3, 0, 0, 1],
      [0, 40, 2, 0],
    ]) {
      const m = pitchMove(type, zone, speed, hand);
      expect(isPitch(m)).toBe(true);
      expect([typeOf(m), zoneOf(m), speedOf(m), throwHandOf(m)]).toEqual([
        type,
        zone,
        speed,
        hand,
      ]);
    }
    const s = swingMove(80, 18, 2, 1);
    expect(isSwing(s)).toBe(true);
    expect([aimOf(s), timeOf(s), intentOf(s), batHandOf(s)]).toEqual([
      80, 18, 2, 1,
    ]);
    // 투구 폼: 수에 담기고, 팔을 낮출수록 느림
    const { slotOf, SWING } = await import('../src/games/baseball');
    const under = pitchMove(12, 80, 4, 1, 3);
    expect([
      slotOf(under),
      throwHandOf(under),
      typeOf(under),
      zoneOf(under),
    ]).toEqual([3, 1, 12, 80]);
    expect(isPitch(under)).toBe(true);
    expect(pitchKmh(pitchMove(0, 40, 2, 0, 1))).toBe(147); // 스리쿼터
    expect(pitchKmh(pitchMove(0, 40, 2, 0, 2))).toBe(144); // 사이드암
    expect(pitchKmh(pitchMove(0, 40, 2, 0, 3))).toBe(134); // 언더핸드
    expect(isPitch(SWING)).toBe(false);
    // 통신 한도 안 (가장 큰 수 < 65536), 둘 수 있는 수엔 두 손·네 폼 모두
    expect(Math.max(...legal(newBaseball()))).toBeLessThan(65536);
    expect(legal(newBaseball())).toContain(under);
    expect(swingMove(80, 18, 2, 1)).toBeLessThan(65536);
    // 좌타: 오른쪽 칸 (42)이 몸쪽이라 당겨침, 왼쪽 칸 (38)은 바깥쪽이라 밀어침
    expect(sprayOf(pitchMove(0, 42), swingMove(42, 9, 0, 1))).toBeGreaterThan(
      0.33
    );
    expect(sprayOf(pitchMove(0, 38), swingMove(38, 9, 0, 1))).toBeLessThan(
      -0.33
    );
    // 좌타 반대 코스 손해: 왼쪽 칸 (바깥쪽) 당겨치기
    const away = pitchMove(0, 38);
    expect(contact(away, swingMove(38, 9, 1, 1))).toBe(
      contact(away, swingMove(38, 9, 0, 1)) - 1
    );
    // 기록 → 같은 판 (좌투 체인지업·좌타 커터)
    let g = newBaseball();
    g = play(g, pitchMove(3, 49, 1, 1))!;
    g = play(g, swingMove(49, 9, 0, 1))!;
    g = play(g, pitchMove(4, 31, 3, 1, 3))!;
    g = play(g, swingMove(31, 10, 2, 0))!;
    expect(replay(g.moves)).toEqual(g);
  });

  it('너클볼: 손에서 나와 목표에 닿고, 가운데서 흔들림 (같은 공이면 늘 같게: 두 화면이 같음)', async () => {
    const { pitchAt, releasePoint, targetOf, flightOf } =
      await import('../src/ui/baseball3d');
    const T = flightOf(pitchMove(9, 40));
    const near = (a: number[], b: number[]) =>
      a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
    expect(near(pitchAt(9, 40, 0, T), releasePoint())).toBe(true);
    expect(near(pitchAt(9, 40, T, T), targetOf(40))).toBe(true);
    // 같은 코스면 같은 길, 다른 코스면 다른 흔들림
    expect(pitchAt(9, 40, T / 2, T)).toEqual(pitchAt(9, 40, T / 2, T));
    const a = pitchAt(9, 40, T / 2, T);
    const b = pitchAt(9, 41, T / 2, T);
    const flat = pitchAt(0, 40, T / 2, T);
    expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBeGreaterThan(0.05);
    expect(Math.abs(a[0] - flat[0]) + Math.abs(a[1] - flat[1])).toBeGreaterThan(
      0.05
    );
  });

  it('쪽마다 친 손을 따로 기억: 공수가 바뀐 뒤 상대 우타가 내 좌타로 보이지 않음 (버그 재발 막기)', async () => {
    const { battingHands, batter } = await import('../src/games/baseball');
    // 초: 원정 (1)이 좌타로 세 번 헛스윙 삼진 × 3 → 말: 홈 (0)이 우타로 침
    let g = newBaseball();
    for (let k = 0; k < 9; k++) {
      g = play(g, pitchMove(0, 40))!;
      g = play(g, swingMove(40, 0, 0, 1))!; // 아주 일러서 헛스윙
    }
    expect(g.half).toBe(1);
    expect(batter(g)).toBe(0);
    expect(battingHands(g)).toEqual([null, 1]);
    g = play(g, pitchMove(0, 40))!;
    g = play(g, swingMove(40, 0, 0, 0))!;
    expect(battingHands(g)).toEqual([0, 1]);
  });

  it('너클볼은 제구가 안 됨: 타이밍이 딱 맞아도 노린 칸에서 빗나감 (다른 공은 그대로)', () => {
    let off = 0;
    for (let i = 0; i < 400; i++) {
      if (scatter(40, 0, 9) !== 40) off++;
      expect(scatter(40, 0, 0)).toBe(40);
      expect(scatter(40, 0, 2)).toBe(40);
    }
    expect(off / 400).toBeGreaterThan(0.8);
    // 그래도 9×9 판 안
    for (let i = 0; i < 400; i++) {
      const z = scatter(0, 1, 9);
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThan(81);
    }
  });

  it('미리 알리는 선수 (타격 손·투구 손·폼) 숫자 하나로 오가고, 쪽마다 마지막 투구를 따로 기억', async () => {
    const { playerInfo, infoBats, infoThrows, infoSlot, seenBySide } =
      await import('../src/games/baseball');
    for (const [b, t, sl] of [
      [0, 0, 0],
      [1, 0, 3],
      [0, 1, 2],
      [1, 1, 1],
    ]) {
      const v = playerInfo(b, t, sl);
      expect(v).toBeLessThan(16);
      expect([infoBats(v), infoThrows(v), infoSlot(v)]).toEqual([b, t, sl]);
    }
    // 홈 (0)이 좌투 언더핸드로 던짐 → 원정이 치고, 쪽마다 따로
    let g = newBaseball();
    g = play(g, pitchMove(0, 40, 2, 1, 3))!;
    g = play(g, swingMove(40, 9, 0, 0))!;
    const seen = seenBySide(g);
    expect(seen.pitch[0]).toBe(pitchMove(0, 40, 2, 1, 3));
    expect(seen.pitch[1]).toBeNull();
    expect(seen.bats).toEqual([null, 0]);
  });

  it('컴퓨터 선수: 새로 고침한 판은 기록에서 되찾음 (판 중간에 손·폼이 바뀌지 않게)', async () => {
    const { vi } = await import('vitest');
    vi.resetModules();
    const { cpuInfo } = await import('../src/games/baseballAi');
    const { infoThrows, infoSlot, infoBats } =
      await import('../src/games/baseball');
    // 컴퓨터는 홈 (0): 좌투 사이드암으로 던졌고, 판을 처음 보는 (새로 고침한) 상태
    let g = newBaseball();
    g = play(g, pitchMove(2, 40, 2, 1, 2))!;
    g = play(g, TAKE)!;
    const v = cpuInfo(g, 0);
    expect([infoThrows(v), infoSlot(v)]).toEqual([1, 2]);
    // 같은 판이면 그대로
    expect(cpuInfo(g, 0)).toBe(v);
    expect(infoBats(v)).toBeLessThan(2);
  });
});
