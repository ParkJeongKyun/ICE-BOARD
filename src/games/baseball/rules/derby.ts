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
  clampG,
  IDEAL,
  timeAt,
  zoneOf,
  derbyPitch,
  PULL,
  PUSH,
  batted,
  gridCol,
  gridRow,
  gridZone,
  judge,
  swingMove,
} from './baseball';
import type { Level } from '../../omok/ai';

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

/** 배팅볼이 가운데 높이 줄 (정가운데 3칸)로 올 확률, 나머지는 그 위아래 줄 6칸 */
export const BP_MIDDLE_ROW = 0.6;
/**
 * 배팅볼 하나: 타자가 치기 좋게 존 가운데 9칸 (3×3)에만, 그중 가운데 높이 줄 3칸이 가장 잦음
 * 실제 배팅볼 투수처럼 다 스트라이크. 구속은 가운데 단계 둘레로 조금씩 (대개 ±1단계)
 */
export function bpPitch(bp: BpPick = BP_DEFAULT, rnd: Rnd = Math.random) {
  const r = rnd() < BP_MIDDLE_ROW ? 4 : rnd() < 0.5 ? 3 : 5;
  const c = 3 + Math.min(2, Math.floor(rnd() * 3));
  const speed = 2 + Math.round((rnd() + rnd() - 1) * 2);
  return derbyPitch(bp.kind, gridZone(r, c), speed, bp.slot);
}

/**
 * 컴퓨터 타자 이름 [한국어, 영어]: 메이저리그에 있을 법한 지어낸 이름 (실제 선수 이름은 선수 협회 허락이 필요해서 쓰지 않음)
 * 대회마다 7명을 무작위로
 */
export const HITTER_NAMES: [string, string][] = [
  ['마커스 델가도', 'Marcus Delgado'],
  ['타일러 브레넌', 'Tyler Brennan'],
  ['디에고 발데스', 'Diego Valdez'],
  ['겐지 모리타', 'Kenji Morita'],
  ['한재원', 'Jae-won Han'],
  ['루이스 페레르', 'Luis Ferrer'],
  ['코디 휘트필드', 'Cody Whitfield'],
  ['안드레 로슨', 'Andre Lawson'],
  ['라파엘 오르테가', 'Rafael Ortega'],
  ['쇼타 기무라', 'Shota Kimura'],
  ['브랜던 헤일', 'Brandon Hale'],
  ['하비에르 몬테로', 'Javier Montero'],
  ['데릭 캘러웨이', 'Derek Calloway'],
  ['놀런 피어스', 'Nolan Pierce'],
  ['렌 다케다', 'Ren Takeda'],
  ['빅터 살리나스', 'Victor Salinas'],
  ['제이크 홀러웨이', 'Jake Holloway'],
  ['마테오 리바스', 'Mateo Rivas'],
  ['크리스 도널리', 'Chris Donnelly'],
  ['서민준', 'Min-jun Seo'],
  ['이선 크롤리', 'Ethan Crowley'],
  ['오스카 메디나', 'Oscar Medina'],
  ['라이언 케슬러', 'Ryan Kessler'],
  ['다이스케 하라', 'Daisuke Hara'],
  ['토마스 이바라', 'Tomas Ibarra'],
  ['그랜트 설리번', 'Grant Sullivan'],
  ['일라이 나바로', 'Eli Navarro'],
  ['조던 프라이스', 'Jordan Price'],
  ['박현우', 'Hyun-woo Park'],
  ['박현준', 'Hyun-jun Park'],
  ['오스틴 레예스', 'Austin Reyes'],
];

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
  /** 타자마다 이름 (HITTER_NAMES 번호, 나는 0번 자리라 쓰지 않음) */
  names: number[];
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
  // 1라운드 (스윙 20번) 평균 홈런: 쉬움 3~5개 · 보통 5~8개 · 어려움 8~13개
  easy: [0, 0.35],
  normal: [0.35, 0.7],
  hard: [0.65, 1],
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
  // 이름 7개를 겹치지 않게 무작위로
  const pool = HITTER_NAMES.map((_, i) => i);
  const names = [-1];
  for (let i = 1; i < HITTERS; i++)
    names.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return {
    names,
    bp,
    skill,
    r1,
    seeds: null,
    semi: null,
    final: null,
    champ: null,
  };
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
  const zone = zoneOf(pitch);
  const miss = 0.5 - 0.38 * skill;
  const off = () => (rnd() < miss ? (rnd() < 0.5 ? -1 : 1) : 0);
  const aim = gridZone(
    clampG(gridRow(zone) + (rnd() < 0.5 ? 1 : 0) + off()),
    clampG(gridCol(zone) + off())
  );
  const kind = rnd() < 0.85 ? PULL : PUSH;
  const sd = (90 - 70 * skill) * (bp.kind === 1 ? 1.3 : 1);
  // 정규분포 비슷한 흔들림
  let z = 0;
  for (let i = 0; i < 6; i++) z += rnd();
  const ms = IDEAL[kind] + ((z - 3) / Math.sqrt(0.5)) * sd;
  const swing = swingMove(aim, timeAt(ms), kind, 0);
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

/**
 * 1라운드 순위 (홈런 수, 같으면 가장 먼 홈런): 그것도 같으면 (대개 둘 다 홈런 0개) 대회마다 정해진 제비뽑기 순서
 * (번호 차례로 하면 0번인 내가 늘 이김), 제비는 대회의 컴퓨터 이름 (무작위로 뽑힘)에서 만들어 볼 때마다 같음
 */
export function ranking(r1: (Score | null)[], names: number[] = []) {
  const salt = names.reduce((a, n) => (a * 31 + n + 7) >>> 0, 17);
  const lot = (i: number) => {
    let h = Math.imul(salt ^ (i + 1), 2654435761);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return (h ^ (h >>> 13)) >>> 0;
  };
  return r1
    .map((s, i) => ({ i, s: s ?? { hr: 0, long: 0 } }))
    .sort(
      (x, y) => y.s.hr - x.s.hr || y.s.long - x.s.long || lot(x.i) - lot(y.i)
    )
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
    t.seeds = ranking(t.r1, t.names).slice(0, 4);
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
