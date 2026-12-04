/*
 * 홈런더비 (혼자: 나 + 컴퓨터 타자 7명, 메이저리그 2026 규칙)
 * - 1라운드: 8명 모두 스윙 20번, 홈런 수 상위 4명이 준결승 (동점은 가장 멀리 친 홈런)
 * - 준결승: 1위 대 4위, 2위 대 3위 (1라운드 순위), 스윙 15번 / 결승: 스윙 15번
 *   시드가 낮은 쪽이 먼저 치고, 뒤에 치는 쪽은 앞 사람 기록을 넘기는 순간 끝
 *   동점이면 3스윙 승부를 승자가 나올 때까지
 * - 휘두른 공만 셈 (지켜본 공은 안 셈), 라운드 마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 침 (3스윙 승부는 없음)
 * 공은 배팅볼 투수 (오른손)가 던짐: 대회를 시작할 때 고른 구종 (포심 배팅볼·이퓨스볼)과 투구 폼, 구속은 공마다 조금씩 다름
 * 컴퓨터 타자도 같은 투수의 공을 사람과 같은 타구 계산 (batted)으로 침: 솜씨마다 타이밍·배트 자리가 흔들리는 정도가 다름
 * 내 라운드는 화면에서 직접 (baseball.ts의 홈런더비 라운드), 그 밖은 여기서 바로 계산
 */
import {
  DERBY,
  GRID,
  ZONES,
  derbyPitch,
  PULL,
  PUSH,
  STEP_MS,
  TIMES,
  batted,
  gridCol,
  gridRow,
  gridZone,
  judge,
  swingMove,
} from './baseball';
import type { Level } from './omokAi';

export const R1_SWINGS = 20;
export const LATER_SWINGS = 15;
export const SWING_OFF = 3;
/** 나오는 타자 수 (0번이 나) */
export const HITTERS = 8;
export const ME = 0;

type Rnd = () => number;

/** 배팅볼 투수: 구종 (0 포심 배팅볼 · 1 이퓨스볼)과 투구 폼 (0 오버핸드 ~ 3 언더핸드) */
export type BpPick = { kind: number; slot: number };
export const BP_DEFAULT: BpPick = { kind: 0, slot: 0 };

/**
 * 배팅볼 하나: 타자가 치기 좋게 가운데 근처 (존 가운데 3×3이 대부분, 가끔 한 칸 바깥),
 * 실제 배팅볼 투수처럼 거의 다 스트라이크. 구속은 가운데 단계 둘레로 조금씩 (대개 ±1단계)
 */
export function bpPitch(bp: BpPick = BP_DEFAULT, rnd: Rnd = Math.random) {
  const ring = rnd() < 0.15 ? 2 : 1;
  const r = 4 + Math.round((rnd() * 2 - 1) * ring);
  const c = 4 + Math.round((rnd() * 2 - 1) * ring);
  const speed = 2 + Math.round((rnd() + rnd() - 1) * 2);
  return derbyPitch(bp.kind, gridZone(r, c), speed, bp.slot);
}

/** 한 라운드 기록: 홈런 수와 가장 멀리 친 홈런 (m) */
export type Score = { hr: number; long: number };

/** 맞대결 한 번 (준결승·결승): a 시드가 높은 쪽 (뒤에 침), b 낮은 쪽 (먼저 침), 라운드마다 [b, a] 기록 */
export type Duel = {
  a: number;
  b: number;
  /** 0번은 본 라운드 (스윙 15번), 그 뒤는 3스윙 승부 */
  rounds: { b: Score | null; a: Score | null }[];
  winner: number | null;
};

export type Tour = {
  /** 배팅볼 투수 (모든 타자가 같은 투수의 공을 침) */
  bp: BpPick;
  /** 컴퓨터 타자 솜씨 (0~1, 나는 0번 자리라 쓰지 않음) */
  skill: number[];
  r1: (Score | null)[];
  /** 1라운드 순위 (상위 4명, 1위부터), 1라운드가 끝나기 전엔 null */
  seeds: number[] | null;
  semi: [Duel, Duel] | null;
  final: Duel | null;
  champ: number | null;
};

/** 수준마다 컴퓨터 타자 솜씨 범위 */
const SKILL: Record<Level, [number, number]> = {
  easy: [0, 0.5],
  normal: [0.25, 0.8],
  hard: [0.5, 1],
};

/** 새 대회: 컴퓨터 7명의 솜씨를 범위 안에 고루 (조금씩 흔들림), 컴퓨터 1라운드는 바로 계산 (내가 마지막에 침) */
export function newTour(
  level: Level,
  bp: BpPick = BP_DEFAULT,
  rnd: Rnd = Math.random
): Tour {
  const [lo, hi] = SKILL[level];
  const skill = [0];
  for (let i = 0; i < HITTERS - 1; i++) {
    const k = (i + rnd()) / (HITTERS - 1);
    skill.push(lo + (hi - lo) * k);
  }
  const r1: (Score | null)[] = skill.map((s, i) =>
    i === ME ? null : cpuRound(s, bp, R1_SWINGS, null, true, rnd)
  );
  return { bp, skill, r1, seeds: null, semi: null, final: null, champ: null };
}

/**
 * 컴퓨터 스윙 하나 → 홈런이면 거리 (m), 아니면 null
 * 솜씨가 좋을수록 타이밍이 덜 흔들리고 배트를 공 자리 (또는 한 줄 아래: 띄우려고)에 더 정확히, 대개 당겨침
 * 느리게 떠서 오는 이퓨스볼은 타이밍을 맞추기 더 어려움
 */
export function cpuSwing(
  skill: number,
  bp: BpPick = BP_DEFAULT,
  rnd: Rnd = Math.random
) {
  const pitch = bpPitch(bp, rnd);
  const zone = (pitch - DERBY) % ZONES;
  const miss = 0.32 - 0.22 * skill;
  const off = () => (rnd() < miss ? (rnd() < 0.5 ? -1 : 1) : 0);
  const clamp = (v: number) => Math.max(0, Math.min(GRID - 1, v));
  const aim = gridZone(
    clamp(gridRow(zone) + (rnd() < 0.5 ? 1 : 0) + off()),
    clamp(gridCol(zone) + off())
  );
  const kind = rnd() < 0.85 ? PULL : PUSH;
  const sd = (42 - 26 * skill) * (bp.kind === 1 ? 1.3 : 1);
  // 정규분포 비슷한 흔들림
  let z = 0;
  for (let i = 0; i < 6; i++) z += rnd();
  const ms = (kind === PULL ? -20 : 20) + ((z - 3) / Math.sqrt(0.5)) * sd;
  const time = Math.max(0, Math.min(TIMES - 1, Math.round(9 + ms / STEP_MS)));
  const swing = swingMove(aim, time, kind, 0);
  const n = Math.floor(rnd() * 1e9);
  if (judge(pitch, swing, n) !== 'homer') return null;
  return batted(pitch, swing, n)?.dist ?? null;
}

/** 컴퓨터 한 라운드: 스윙 수, 넘길 기록 (넘기면 끝), 마지막 스윙 홈런 뒤 이어 치기 */
export function cpuRound(
  skill: number,
  bp: BpPick,
  swings: number,
  beat: number | null,
  extend: boolean,
  rnd: Rnd = Math.random
): Score {
  const s: Score = { hr: 0, long: 0 };
  for (let used = 1; ; used++) {
    const d = cpuSwing(skill, bp, rnd);
    if (d !== null) {
      s.hr++;
      s.long = Math.max(s.long, d);
    }
    if (beat !== null && s.hr > beat) return s;
    if (used >= swings && !(d !== null && extend)) return s;
  }
}

/** 1라운드 순위 (홈런 수, 같으면 가장 먼 홈런, 그것도 같으면 번호 차례) */
export function ranking(r1: (Score | null)[]) {
  return r1
    .map((s, i) => ({ i, s: s ?? { hr: 0, long: 0 } }))
    .sort((x, y) => y.s.hr - x.s.hr || y.s.long - x.s.long || x.i - y.i)
    .map((x) => x.i);
}

const newDuel = (a: number, b: number): Duel => ({
  a,
  b,
  rounds: [{ b: null, a: null }],
  winner: null,
});

/** 내 다음 라운드: 스윙 수, 넘길 기록, 이어 치기 (내 차례가 없으면 null) */
export type MyRound = {
  stage: 'r1' | 'semi' | 'final';
  /** 3스윙 승부 (몇 번째, 0은 본 라운드) */
  off: number;
  swings: number;
  beat: number | null;
  extend: boolean;
  /** 맞대결 상대 (1라운드는 null) */
  vs: number | null;
};

const myDuel = (t: Tour): [Duel, 'semi' | 'final'] | null => {
  if (t.final && t.final.winner === null && [t.final.a, t.final.b].includes(ME))
    return [t.final, 'final'];
  if (t.semi && !t.final)
    for (const d of t.semi)
      if (d.winner === null && [d.a, d.b].includes(ME)) return [d, 'semi'];
  return null;
};

export function myRound(t: Tour): MyRound | null {
  if (t.r1[ME] === null)
    return {
      stage: 'r1',
      off: 0,
      swings: R1_SWINGS,
      beat: null,
      extend: true,
      vs: null,
    };
  const md = myDuel(t);
  if (!md) return null;
  const [d, stage] = md;
  const k = d.rounds.length - 1;
  const r = d.rounds[k];
  const first = d.b === ME;
  return {
    stage,
    off: k,
    swings: k === 0 ? LATER_SWINGS : SWING_OFF,
    // 뒤에 치면 앞 사람 기록을 넘기는 순간 끝
    beat: first ? null : (r.b?.hr ?? null),
    extend: k === 0,
    vs: first ? d.a : d.b,
  };
}

/** 맞대결을 컴퓨터 차례만 계산 (내 차례가 오면 멈춤): 먼저 b, 그다음 a (b를 넘기면 끝), 동점이면 3스윙 승부 */
function runDuel(t: Tour, d: Duel, rnd: Rnd) {
  while (d.winner === null) {
    const k = d.rounds.length - 1;
    const r = d.rounds[k];
    const swings = k === 0 ? LATER_SWINGS : SWING_OFF;
    const extend = k === 0;
    if (!r.b) {
      if (d.b === ME) return;
      r.b = cpuRound(t.skill[d.b], t.bp, swings, null, extend, rnd);
    }
    if (!r.a) {
      if (d.a === ME) return;
      r.a = cpuRound(t.skill[d.a], t.bp, swings, r.b.hr, extend, rnd);
    }
    if (r.a.hr !== r.b.hr) d.winner = r.a.hr > r.b.hr ? d.a : d.b;
    else d.rounds.push({ b: null, a: null });
  }
}

/** 컴퓨터 차례를 내 다음 차례 (또는 대회 끝)까지 계산 */
function advance(t: Tour, rnd: Rnd) {
  if (t.r1[ME] === null) return;
  if (!t.seeds) {
    t.seeds = ranking(t.r1).slice(0, 4);
    const s = t.seeds;
    t.semi = [newDuel(s[0], s[3]), newDuel(s[1], s[2])];
  }
  if (t.semi && !t.final) {
    for (const d of t.semi) runDuel(t, d, rnd);
    if (t.semi.some((d) => d.winner === null)) return;
    // 결승: 1라운드 순위가 높은 쪽이 뒤에 침
    const [w0, w1] = t.semi.map((d) => d.winner!);
    const s = t.seeds;
    const hi = s.indexOf(w0) < s.indexOf(w1) ? w0 : w1;
    t.final = newDuel(hi, hi === w0 ? w1 : w0);
  }
  if (t.final) {
    runDuel(t, t.final, rnd);
    if (t.final.winner !== null) t.champ = t.final.winner;
  }
}

/** 내 라운드 기록을 넣고 컴퓨터 차례를 이어서 계산한 새 대회 (원래 것은 그대로) */
export function record(t: Tour, s: Score, rnd: Rnd = Math.random): Tour {
  const n: Tour = structuredClone(t);
  const mine = myRound(n);
  if (!mine) return n;
  if (mine.stage === 'r1') n.r1[ME] = s;
  else {
    const [d] = myDuel(n)!;
    const r = d.rounds[d.rounds.length - 1];
    if (d.b === ME) r.b = s;
    else r.a = s;
  }
  advance(n, rnd);
  return n;
}
