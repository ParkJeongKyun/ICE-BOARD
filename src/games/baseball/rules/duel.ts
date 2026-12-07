/*
 * 홈런더비 1대1 (온라인, 친구와): 두 사람이 같은 배팅볼을 각자 화면에서 동시에 치고 홈런 수를 겨룸
 * - 수 기록: 처음 한 수는 씨앗 (먼저 두는 쪽 화면이 고름: 배팅볼 투수 (구종·폼)와 공 순서),
 *   그다음은 라운드마다 각자 낸 홈런 수 (먼저 두는 쪽 → 나중 쪽 차례로 실음: 나중 쪽이 먼저 끝나면 앞사람 결과가 올 때까지 기다렸다 보냄)
 * - 본 라운드: 스윙 15번, 마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 침 (메이저리그 2026 준결승·결승처럼)
 * - 같으면 3스윙 승부 (이어 치기 없음)를 승자가 나올 때까지, SWING_OFFS번 넘게 같으면 무승부
 * - 공 순서는 씨앗·라운드·몇 번째 공으로만 정해져 두 화면이 같은 공을 받음 (duelPitch)
 * 실제 스윙은 각 화면의 홈런더비 라운드 (baseball.ts)가 판정하고, 여기는 결과만 주고받음 (친구끼리 믿고 하는 방식)
 */
import { LATER_SWINGS, SWING_OFF, bpPitch, type BpPick } from './derby';

/** 본 라운드 스윙 수 */
export const DUEL_SWINGS = LATER_SWINGS;
/** 3스윙 승부를 이만큼 넘게 해도 같으면 무승부 (판이 끝없이 이어지지 않게) */
export const SWING_OFFS = 20;
/**
 * 수 = 비트 칸 (종류 16~17: 1 씨앗 · 2 결과), 칸 크기가 정해져 있어 배팅볼 구종이 늘어도 다른 수가 밀리지 않음
 *   씨앗: 공 순서 0~11 (12) · 배팅볼 구종 12~13 (2) · 폼 14~15 (2)
 *   결과: 홈런 수 0~7 (8)
 */
export const SEED = 1 << 16;
export const RESULT = 2 << 16;
/** 공 순서 가짓수 (12비트) */
export const SEEDS = 1 << 12;
/** 배팅볼 구종 가짓수 (포심 배팅볼 · 이퓨스볼) */
const BP_KINDS = 2;
/** 본 라운드 홈런 수 상한 (이어 치기가 있어 스윙 수보다 많을 수 있음) */
export const MAX_HR = 60;

export type Side = 0 | 1;

export type Duel = {
  moves: number[];
  /** 공 순서 씨앗 (아직 안 정했으면 null) */
  seed: number | null;
  /** 배팅볼 투수 (씨앗과 함께 정함) */
  bp: BpPick | null;
  /** 라운드마다 쪽별 홈런 수 (0: 본 라운드, 1~: 3스윙 승부), 아직 안 냈으면 null */
  hr: [number | null, number | null][];
  result: Side | 'draw' | null;
};

export const newDuel = (): Duel => ({
  moves: [],
  seed: null,
  bp: null,
  hr: [],
  result: null,
});

/** 지금 라운드 (씨앗 전이면 -1) */
export const stageOf = (g: Duel) => g.hr.length - 1;
/** 라운드의 스윙 수·이어 치기 */
export const swingsOf = (stage: number) =>
  stage === 0 ? DUEL_SWINGS : SWING_OFF;
export const extendOf = (stage: number) => stage === 0;
const capOf = (stage: number) => (stage === 0 ? MAX_HR : SWING_OFF);

/** 씨앗 수 (배팅볼 투수와 공 순서) */
export const seedMove = (bp: BpPick, s: number) =>
  SEED | (bp.slot << 14) | (bp.kind << 12) | (Math.abs(Math.floor(s)) % SEEDS);
export const resultMove = (hr: number) => RESULT + hr;

/** 둘 차례: 씨앗은 먼저 두는 쪽, 라운드마다 먼저 두는 쪽 결과 → 나중 쪽 결과 */
export function toMove(g: Duel): Side {
  if (g.seed === null) return 0;
  const cur = g.hr[g.hr.length - 1];
  return cur && cur[0] === null ? 0 : 1;
}

export function play(g: Duel, m: number): Duel | null {
  if (g.result !== null || !Number.isInteger(m)) return null;
  const moves = [...g.moves, m];
  if (g.seed === null) {
    if (m >>> 16 !== 1) return null;
    const kind = (m >>> 12) & 3;
    if (kind >= BP_KINDS) return null;
    return {
      ...g,
      moves,
      seed: m & (SEEDS - 1),
      bp: { kind, slot: (m >>> 14) & 3 },
      hr: [[null, null]],
    };
  }
  const stage = stageOf(g);
  if (m >>> 16 !== 2) return null;
  const hr = m - RESULT;
  if (hr > capOf(stage)) return null;
  const side = toMove(g);
  const cur: [number | null, number | null] = [...g.hr[stage]];
  cur[side] = hr;
  const all = [...g.hr.slice(0, stage), cur];
  if (cur[0] === null || cur[1] === null) return { ...g, moves, hr: all };
  if (cur[0] !== cur[1])
    return { ...g, moves, hr: all, result: cur[0] > cur[1] ? 0 : 1 };
  if (stage >= SWING_OFFS) return { ...g, moves, hr: all, result: 'draw' };
  return { ...g, moves, hr: [...all, [null, null]] };
}

export function replay(moves: number[]): Duel {
  let g = newDuel();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`홈런더비 1대1: 둘 수 없는 수 ${m}`);
    g = n;
  }
  return g;
}

export function legal(g: Duel): number[] {
  if (g.result !== null) return [];
  if (g.seed === null)
    return Array.from(
      { length: 4 * BP_KINDS * SEEDS },
      (_, k) =>
        SEED |
        (Math.floor(k / (BP_KINDS * SEEDS)) << 14) |
        (k % (BP_KINDS * SEEDS))
    );
  return Array.from({ length: capOf(stageOf(g)) + 1 }, (_, k) => RESULT + k);
}

/** 같은 수면 같은 값 (mulberry32) */
function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 그 라운드의 n번째 배팅볼 (두 화면이 같은 공): 씨앗·라운드·몇 번째로만 정함 */
export function duelPitch(g: Duel, stage: number, n: number) {
  const r = rng(((g.seed ?? 0) * 7919 + stage * 104729 + n * 31) | 0);
  return bpPitch(g.bp ?? undefined, r);
}

/** 그 쪽 라운드별 홈런 (본 라운드 · 3스윙 승부들), 낸 것만 */
export const hrOf = (g: Duel, side: Side) =>
  g.hr.map((r) => r[side]).filter((v): v is number => v !== null);
