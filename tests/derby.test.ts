import { describe, expect, it } from 'vitest';
import {
  BP_KMH,
  BUNT,
  DERBY,
  SLOTS,
  SPEEDS,
  batted,
  derbyPitch,
  isDerbyPitch,
  isSwing,
  kmhOf,
  speedOf,
  throwHandOf,
  MIDDLE,
  PULL,
  TAKE,
  TIMES,
  ZONES,
  isPitch,
  judge,
  legal,
  newBaseball,
  newDerbyRound,
  pitchKmh,
  pitchMove,
  play,
  slotOf,
  swingMove,
  typeOf,
  zoneOf,
  type Baseball,
} from '../src/games/baseball/rules/baseball';
import {
  BP_DEFAULT,
  BP_MIDDLE_ROW,
  HITTERS,
  HITTER_NAMES,
  LATER_SWINGS,
  ME,
  R1_SWINGS,
  SWING_OFF,
  bpPitch,
  cpuRound,
  myRound,
  newTour,
  ranking,
  record,
} from '../src/games/baseball/rules/derby';

const PITCH = derbyPitch(0, MIDDLE);

/** n번째 수에서 홈런인 (또는 홈런이 아닌) 스윙을 찾음 (타구는 판 기록 길이 n으로 정해짐) */
function swingFor(n: number, homer: boolean) {
  for (const row of [5, 4, 3])
    for (let t = 0; t < TIMES; t++) {
      const m = swingMove(row * 9 + 4, t, PULL, 0);
      if ((judge(PITCH, m, n) === 'homer') === homer) return m;
    }
  throw new Error('no swing');
}

/** 배팅볼 하나와 스윙 하나 (홈런 / 아님 / 지켜봄) */
function pa(g: Baseball, what: 'hr' | 'no' | 'take') {
  const a = play(g, PITCH);
  expect(a, '배팅볼').not.toBeNull();
  const m =
    what === 'take' ? TAKE : swingFor(a!.moves.length + 1, what === 'hr');
  const b = play(a!, m);
  expect(b, '스윙').not.toBeNull();
  return b!;
}

describe('홈런더비 투구 수', () => {
  it('보통 투구·타격과 겹치지 않고, 보통 경기는 받지 않음', () => {
    const last = derbyPitch(1, ZONES - 1, SPEEDS - 1, SLOTS - 1);
    expect(isPitch(DERBY)).toBe(false);
    expect(isSwing(DERBY)).toBe(false);
    expect(isSwing(last)).toBe(false);
    expect(isDerbyPitch(last)).toBe(true);
    expect(isDerbyPitch(last + 1)).toBe(false);
    // 투구와 같은 칸: 구종은 실제 번호 (이퓨스볼 6), 그 밖의 구종·왼손은 배팅볼이 아님
    expect(typeOf(last)).toBe(6);
    expect(derbyPitch(0, 40) - DERBY).toBe(pitchMove(0, 40) - (1 << 19));
    expect(isDerbyPitch(DERBY | (1 << 7) | 40)).toBe(false);
    expect(isDerbyPitch(derbyPitch(0, 40) | (1 << 16))).toBe(false);
    expect(DERBY).toBeGreaterThan(swingMove(ZONES - 1, TIMES - 1, BUNT, 1));
    expect(play(newBaseball(), PITCH)).toBeNull();
    // 보통 투구는 모두 그대로 투구
    const pitches = legal(newBaseball()).filter((m) => m >= 100);
    expect(pitches.every(isPitch)).toBe(true);
    expect(pitches.some(isDerbyPitch)).toBe(false);
  });
  it('구종·폼·구속·코스를 그대로 담음 (오른손)', () => {
    expect(typeOf(PITCH)).toBe(0);
    expect(slotOf(PITCH)).toBe(0);
    expect(pitchKmh(PITCH)).toBe(BP_KMH);
    expect(zoneOf(PITCH)).toBe(MIDDLE);
    const e = derbyPitch(1, 30, 4, 3);
    expect(typeOf(e)).toBe(6);
    expect(slotOf(e)).toBe(3);
    expect(speedOf(e)).toBe(4);
    expect(throwHandOf(e)).toBe(0);
    expect(zoneOf(e)).toBe(30);
    expect(pitchKmh(e)).toBe(kmhOf(6, 4, 3));
    // 배팅볼 포심: 한 단계 2km/h, 팔을 낮출수록 느림
    expect(pitchKmh(derbyPitch(0, MIDDLE, 4, 0))).toBe(BP_KMH + 4);
    expect(pitchKmh(derbyPitch(0, MIDDLE, 2, 3))).toBeLessThan(BP_KMH);
  });
  it('홈런더비는 홈런더비 투구만, 번트는 없음', () => {
    const g = newDerbyRound(20);
    expect(play(g, pitchMove(0, MIDDLE))).toBeNull();
    const a = play(g, PITCH)!;
    expect(play(a, swingMove(MIDDLE, 11, BUNT, 0))).toBeNull();
  });
  it('배팅볼은 고른 구종·폼으로, 존 가운데 9칸에만 (가운데 높이 줄이 가장 잦음), 구속은 조금씩', () => {
    const speeds = new Set<number>();
    let middle = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const m = bpPitch({ kind: 1, slot: 2 });
      expect(typeOf(m)).toBe(6);
      expect(slotOf(m)).toBe(2);
      const z = zoneOf(m);
      expect(Math.abs(Math.floor(z / 9) - 4)).toBeLessThanOrEqual(1);
      expect(Math.abs((z % 9) - 4)).toBeLessThanOrEqual(1);
      if (Math.floor(z / 9) === 4) middle++;
      speeds.add(speedOf(m));
    }
    expect(middle / N).toBeGreaterThan(BP_MIDDLE_ROW - 0.05);
    expect(middle / N).toBeLessThan(BP_MIDDLE_ROW + 0.05);
    expect(speeds.size).toBeGreaterThan(2);
  });
  it('컴퓨터 솜씨는 난이도를 따름 (쉬움 < 보통 < 어려움)', () => {
    const avg = (lv: 'easy' | 'normal' | 'hard') => {
      let t = 0;
      for (let i = 0; i < 60; i++)
        t += newTour(lv).r1.reduce((a, s) => a + (s?.hr ?? 0), 0) / 7;
      return t / 60;
    };
    const [e, n, h] = [avg('easy'), avg('normal'), avg('hard')];
    expect(e).toBeLessThan(n);
    expect(n).toBeLessThan(h);
    expect(e).toBeLessThan(6);
  });
  it('이퓨스볼은 느려서 같은 정타라도 배팅볼보다 덜 날아감', () => {
    const fast = batted(PITCH, swingMove(5 * 9 + 4, 9, PULL, 0), 1)!;
    const slow = batted(
      derbyPitch(1, MIDDLE),
      swingMove(5 * 9 + 4, 9, PULL, 0),
      1
    )!;
    expect(slow.ev).toBeLessThan(fast.ev);
  });
});

describe('홈런더비 라운드', () => {
  it('휘두른 공만 세고, 스윙을 다 쓰면 끝', () => {
    let g = newDerbyRound(3);
    g = pa(g, 'take');
    expect(g.derby!.used).toBe(0);
    g = pa(g, 'hr');
    g = pa(g, 'no');
    expect(g.derby).toMatchObject({ used: 2, homers: 1 });
    expect(g.result).toBeNull();
    g = pa(g, 'no');
    expect(g.result).toBe(1);
    expect(g.derby!.longest).toBeGreaterThan(90);
  });
  it('마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 침', () => {
    let g = newDerbyRound(1);
    g = pa(g, 'hr');
    expect(g.result).toBeNull();
    g = pa(g, 'hr');
    expect(g.result).toBeNull();
    g = pa(g, 'take');
    expect(g.result).toBeNull();
    g = pa(g, 'no');
    expect(g.result).toBe(1);
    expect(g.derby).toMatchObject({ used: 3, homers: 2 });
  });
  it('3스윙 승부는 이어 치기가 없음', () => {
    let g = newDerbyRound(1, null, false);
    g = pa(g, 'hr');
    expect(g.result).toBe(1);
  });
  it('뒤에 치는 쪽은 앞 사람 기록을 넘기는 순간 끝', () => {
    let g = newDerbyRound(15, 1);
    g = pa(g, 'hr');
    expect(g.result).toBeNull();
    g = pa(g, 'hr');
    expect(g.result).toBe(1);
    expect(g.derby!.used).toBe(2);
  });
});

describe('대회', () => {
  it('컴퓨터 라운드: 넘기면 끝, 스윙 수 안에서', () => {
    for (let i = 0; i < 50; i++) {
      const s = cpuRound(1, BP_DEFAULT, LATER_SWINGS, 3, true);
      expect(s.hr).toBeLessThanOrEqual(LATER_SWINGS + 20);
      const b = cpuRound(1, BP_DEFAULT, LATER_SWINGS, 0, true);
      expect(b.hr).toBeLessThanOrEqual(1);
    }
  });
  it('1라운드 순위: 홈런 수, 같으면 가장 먼 홈런', () => {
    expect(
      ranking([
        { hr: 5, long: 120 },
        { hr: 7, long: 110 },
        { hr: 5, long: 130 },
      ])
    ).toEqual([1, 2, 0]);
    // 완전히 같으면 (둘 다 0개) 대회마다 제비뽑기: 0번 (나)이 늘 이기지 않음
    const zero = [{ hr: 0, long: 0 }, null];
    const wins = Array.from({ length: 40 }, (_, k) =>
      ranking(zero, [-1, k, k + 3]).indexOf(0)
    ).filter((x) => x === 0).length;
    expect(wins).toBeGreaterThan(5);
    expect(wins).toBeLessThan(35);
    // 같은 대회면 볼 때마다 같은 순서
    expect(ranking(zero, [-1, 4, 9])).toEqual(ranking(zero, [-1, 4, 9]));
  });
  it('컴퓨터 7명은 먼저 치고, 내 1라운드부터', () => {
    const t = newTour('normal');
    expect(t.r1).toHaveLength(HITTERS);
    expect(t.r1[ME]).toBeNull();
    expect(t.r1.filter(Boolean)).toHaveLength(HITTERS - 1);
    expect(myRound(t)).toMatchObject({ stage: 'r1', swings: R1_SWINGS });
    // 컴퓨터 7명은 서로 다른 이름
    const names = t.names.slice(1);
    expect(new Set(names).size).toBe(HITTERS - 1);
    expect(names.every((n) => HITTER_NAMES[n] !== undefined)).toBe(true);
  });
  it('1라운드 꼴찌면 탈락하고 대회는 끝까지 계산됨', () => {
    let t = newTour('hard');
    t = record(t, { hr: 0, long: 0 });
    expect(t.seeds).not.toContain(ME);
    expect(myRound(t)).toBeNull();
    expect(t.champ).not.toBeNull();
    expect(t.champ).not.toBe(ME);
  });
  it('계속 이기면 준결승·결승을 거쳐 우승', () => {
    let t = newTour('easy', { kind: 1, slot: 3 });
    expect(t.bp).toEqual({ kind: 1, slot: 3 });
    t = record(t, { hr: 99, long: 160 });
    expect(t.seeds![0]).toBe(ME);
    // 1번 시드는 4번 시드와, 뒤에 침 (넘길 기록이 있음)
    const semi = myRound(t)!;
    expect(semi).toMatchObject({
      stage: 'semi',
      swings: LATER_SWINGS,
      vs: t.seeds![3],
    });
    expect(semi.beat).not.toBeNull();
    t = record(t, { hr: semi.beat! + 1, long: 150 });
    const fin = myRound(t)!;
    expect(fin.stage).toBe('final');
    t = record(t, { hr: (fin.beat ?? 0) + 1, long: 150 });
    expect(t.champ).toBe(ME);
    expect(myRound(t)).toBeNull();
  });
  it('맞대결 동점이면 3스윙 승부', () => {
    let t = newTour('easy');
    t = record(t, { hr: 99, long: 160 });
    const semi = myRound(t)!;
    t = record(t, { hr: semi.beat!, long: 150 });
    expect(myRound(t)).toMatchObject({
      stage: 'semi',
      off: 1,
      swings: SWING_OFF,
      extend: false,
    });
  });
});
