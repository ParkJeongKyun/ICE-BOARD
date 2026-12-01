/*
 * 투수 대 타자 야구 (1회 초·말, 화면과 상관없는 순수 로직): 수비·주루 없이 공 하나하나의 승부만
 * - 쪽: 0 홈 (초에 먼저 던지고 말에 침), 1 원정 (초에 먼저 침). 3아웃이면 공수 교대
 * - 수는 숫자 하나, 투수와 타자가 번갈아:
 *   투구 = PITCH + 구종 × 32 + 코스 (구종 0 직구 · 1 커브 · 2 슬라이더,
 *          코스 0~24: 5×5 칸 (줄 × 5 + 칸, 0이 위 왼쪽), 가운데 3×3 (줄·칸 1~3)이 스트라이크존, 둘레 16칸은 볼)
 *   타격 = TAKE (안 침) 또는 SWING + 노린 높이 × 20 + 타이밍 칸 (높이 0 위 · 1 가운데 · 2 아래,
 *          타이밍 칸 0~18: (칸 − 9) × 20ms만큼 늦음, 9가 딱 맞음)
 *   → 타이밍은 타자 화면에서 재서 수로 보내니 통신이 느려도 공정함, 결과는 수에서 정해져 두 쪽이 같음
 * - 결과: 안 치면 존 안은 스트라이크·밖은 볼. 치면 타이밍과 높이가 얼마나 맞았나 (볼을 치면 한 단계 손해):
 *   못 맞힘 → 헛스윙 스트라이크, 조금 → 파울 (빗맞음) 또는 땅볼 아웃, 잘 → 안타·2루타 또는 아웃, 아주 잘 → 장타·홈런 많음
 *   안타 종류는 판 기록에서 만든 수 (해시)로 정함 (운처럼 보이지만 두 쪽이 늘 같은 결과)
 * - 4볼 볼넷 (밀어내기), 3스트라이크 삼진, 2스트라이크 뒤 파울은 그대로, 주자는 안타 종류만큼 진루
 * - 말에 홈이 앞서면 바로 끝 (끝내기), 1회가 끝나 같으면 연장 (3회까지), 그래도 같으면 무승부, 한 공격 10점이면 그 공격 끝
 * - 판 전체 1200수가 넘으면 (끝없는 파울) 점수로 끝
 * - 피치 클락: 투수가 2분 안에 안 던지면 투수 쪽 화면이 CLOCK 수를 둠 → 볼 하나 (4볼이면 볼넷), 투구 수에는 안 셈
 * - 투구 수: 쪽마다 던진 공 수 (화면 표시용)
 */

export type Side = 0 | 1;

export const PITCH = 100;
export const TAKE = 0;
export const SWING = 1;
export const TYPES = 3;
/** 코스 칸 수 (5×5), 가운데 3×3이 스트라이크존 */
export const ZONES = 25;
export const GRID = 5;
export const AIMS = 3;
export const TIMES = 19;
/** 타이밍 칸 한 칸 (ms) */
export const STEP_MS = 20;
export const MAX_INNINGS = 3;
export const MERCY = 10;
/** 판 전체 수 한도 (2스트라이크 뒤 파울이 끝없이 이어져도 통신 한도 안에서 끝나게): 넘으면 점수로, 같으면 무승부 */
export const MAX_PLIES = 1200;
/** 피치 클락 위반 (투수가 제한 시간 안에 안 던짐): 볼 하나 */
export const CLOCK = 99;
/** 피치 클락 (ms) */
export const CLOCK_MS = 120_000;

export type PitchType = 0 | 1 | 2;
export const PITCH_NAMES = ['직구', '커브', '슬라이더'] as const;

export const pitchMove = (type: number, zone: number) =>
  PITCH + type * 32 + zone;
export const typeOf = (m: number) => Math.floor((m - PITCH) / 32) as PitchType;
export const zoneOf = (m: number) => (m - PITCH) % 32;
/** 코스 ↔ 5×5 칸 (줄 0 위 · 4 아래, 칸 0 왼쪽 · 4 오른쪽) */
export const gridZone = (row: number, col: number) => row * GRID + col;
export const gridRow = (zone: number) => Math.floor(zone / GRID);
export const gridCol = (zone: number) => zone % GRID;
export const isPitch = (m: number) =>
  m >= PITCH && typeOf(m) < TYPES && zoneOf(m) < ZONES;
export const swingMove = (aim: number, time: number) => SWING + aim * 20 + time;
export const aimOf = (m: number) => Math.floor((m - SWING) / 20);
export const timeOf = (m: number) => (m - SWING) % 20;
export const isSwing = (m: number) =>
  m >= SWING && m < PITCH && aimOf(m) < AIMS && timeOf(m) < TIMES;
/** 타이밍 칸 → 늦은 ms (빠르면 음수) */
export const offsetMs = (time: number) => (time - 9) * STEP_MS;
export const inZone = (zone: number) => {
  const r = gridRow(zone);
  const c = gridCol(zone);
  return r >= 1 && r <= 3 && c >= 1 && c <= 3;
};
/** 코스의 높이 줄 (0 위 · 1 가운데 · 2 아래, 높은 볼 −1, 낮은 볼 3) */
export const rowOf = (zone: number) => gridRow(zone) - 1;

export type Outcome =
  | 'ball'
  | 'strike'
  | 'whiff'
  | 'foul'
  | 'out'
  | 'single'
  | 'double'
  | 'triple'
  | 'homer'
  | 'walk'
  | 'strikeout';

export type Baseball = {
  /** 회 (0부터), 초 0 · 말 1 */
  inning: number;
  half: 0 | 1;
  outs: number;
  balls: number;
  strikes: number;
  /** 1·2·3루 주자 */
  bases: [boolean, boolean, boolean];
  /** 쪽마다 점수 (0 홈 · 1 원정) */
  runs: [number, number];
  /** 이번 공격을 시작할 때 타자 쪽 점수 (한 공격 점수 = 지금 − 이것, 콜드) */
  halfBase: number;
  /** 던졌지만 아직 타자가 안 받은 공 */
  pending: number | null;
  /** 쪽마다 던진 공 수 (0 홈 · 1 원정) */
  pitches: [number, number];
  moves: number[];
  result: Side | 'draw' | null;
  reason: string | null;
  /** 마지막 승부: 투구 (피치 클락 위반이면 CLOCK)·타격·결과·이번에 난 점수 */
  last: {
    pitch: number;
    swing: number;
    outcome: Outcome;
    scored: number;
  } | null;
};

export const newBaseball = (): Baseball => ({
  inning: 0,
  half: 0,
  outs: 0,
  balls: 0,
  strikes: 0,
  bases: [false, false, false],
  runs: [0, 0],
  halfBase: 0,
  pending: null,
  pitches: [0, 0],
  moves: [],
  result: null,
  reason: null,
  last: null,
});

/** 지금 타자인 쪽 (초는 원정 1, 말은 홈 0) */
export const batter = (g: Baseball): Side => (g.half === 0 ? 1 : 0);
export const pitcher = (g: Baseball): Side => g.half;
/** 지금 둘 쪽: 공을 기다리면 투수, 공이 오면 타자 */
export const toMove = (g: Baseball): Side =>
  g.pending === null ? pitcher(g) : batter(g);

export function legal(g: Baseball): number[] {
  if (g.result !== null) return [];
  const out: number[] = [];
  if (g.pending === null) {
    for (let t = 0; t < TYPES; t++)
      for (let z = 0; z < ZONES; z++) out.push(pitchMove(t, z));
    out.push(CLOCK);
  } else {
    out.push(TAKE);
    for (let a = 0; a < AIMS; a++)
      for (let t = 0; t < TIMES; t++) out.push(swingMove(a, t));
  }
  return out;
}

/** 판 기록에서 만든 0~1 수 (두 쪽이 늘 같게): 안타 종류 고르기 */
function roll(n: number, pitch: number, swing: number) {
  let h = (n * 2654435761) ^ (pitch * 97 + 7) ^ (swing * 131 + 3);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * 맞힌 정도 (0 못 맞힘 · 1 빗맞음 · 2 잘 맞음 · 3 정타 · 4 아주 정타)
 * 타이밍: ±20ms 3, ±50ms 2, ±90ms 1, 그 밖 0 / 높이: 같은 줄 +1, 한 줄 차이 0, 두 줄 이상 못 맞힘 / 볼을 치면 −1
 */
export function contact(pitch: number, swing: number) {
  const off = Math.abs(offsetMs(timeOf(swing)));
  const t = off <= 20 ? 3 : off <= 50 ? 2 : off <= 90 ? 1 : 0;
  if (t === 0) return 0;
  const zone = zoneOf(pitch);
  const gap = Math.abs(rowOf(zone) - aimOf(swing));
  if (gap >= 2) return 0;
  const q = t + (gap === 0 ? 1 : 0) - (inZone(zone) ? 0 : 1);
  return Math.max(0, q);
}

/** 한 승부 결과 (볼카운트 반영 전) */
export function judge(
  pitch: number,
  swing: number,
  n: number
): Exclude<Outcome, 'walk' | 'strikeout'> {
  if (swing === TAKE) return inZone(zoneOf(pitch)) ? 'strike' : 'ball';
  const q = contact(pitch, swing);
  if (q <= 0) return 'whiff';
  const r = roll(n, pitch, swing);
  const off = Math.abs(offsetMs(timeOf(swing)));
  if (q === 1) return off >= 50 ? 'foul' : r < 0.5 ? 'foul' : 'out';
  if (q === 2)
    return r < 0.42 ? 'single' : r < 0.55 ? 'double' : r < 0.7 ? 'foul' : 'out';
  if (q === 3)
    return r < 0.4
      ? 'single'
      : r < 0.62
        ? 'double'
        : r < 0.67
          ? 'triple'
          : r < 0.82
            ? 'homer'
            : 'out';
  // 4: 타이밍·높이 다 맞은 존 안 공
  return r < 0.3
    ? 'single'
    : r < 0.55
      ? 'double'
      : r < 0.62
        ? 'triple'
        : r < 0.92
          ? 'homer'
          : 'out';
}

/** 주자 진루: k루타 (k = 4면 홈런), 들어온 점수 */
function advance(bases: Baseball['bases'], k: number) {
  let scored = 0;
  const next: Baseball['bases'] = [false, false, false];
  for (let b = 2; b >= 0; b--)
    if (bases[b]) {
      if (b + k >= 3) scored++;
      else next[b + k] = true;
    }
  if (k >= 4) scored++;
  else next[k - 1] = true;
  return { bases: next, scored };
}

/** 볼넷: 밀려 나가는 주자만 */
function walk(bases: Baseball['bases']) {
  const [a, b, c] = bases;
  const scored = a && b && c ? 1 : 0;
  const next: Baseball['bases'] = [true, a || b, (a && b) || c];
  return { bases: next, scored };
}

export function play(g: Baseball, m: number): Baseball | null {
  if (g.result !== null || !Number.isInteger(m)) return null;
  const moves = [...g.moves, m];
  if (g.pending === null) {
    // 피치 클락 위반: 안 던졌으니 타자는 지켜본 셈, 볼 하나
    if (m === CLOCK) return settle(g, moves, CLOCK, TAKE, 'ball');
    if (!isPitch(m)) return null;
    const pitches: Baseball['pitches'] = [...g.pitches];
    pitches[pitcher(g)]++;
    return { ...g, pending: m, pitches, moves };
  }
  if (m !== TAKE && !isSwing(m)) return null;
  return settle(g, moves, g.pending, m, judge(g.pending, m, moves.length));
}

/** 한 승부 끝: 볼카운트·아웃·주자·점수·공수 교대·끝 */
function settle(
  g: Baseball,
  moves: number[],
  pitch: number,
  m: number,
  judged: Exclude<Outcome, 'walk' | 'strikeout'>
): Baseball {
  let outcome: Outcome = judged;
  let { outs, balls, strikes, bases } = g;
  let scored = 0;
  let next = false; // 타자가 바뀜
  switch (outcome) {
    case 'ball':
      balls++;
      if (balls >= 4) {
        outcome = 'walk';
        ({ bases, scored } = walk(bases));
        next = true;
      }
      break;
    case 'strike':
    case 'whiff':
      strikes++;
      if (strikes >= 3) {
        outcome = 'strikeout';
        outs++;
        next = true;
      }
      break;
    case 'foul':
      if (strikes < 2) strikes++;
      break;
    case 'out':
      outs++;
      next = true;
      break;
    default: {
      const k = { single: 1, double: 2, triple: 3, homer: 4 }[outcome];
      ({ bases, scored } = advance(bases, k));
      next = true;
    }
  }
  if (next) {
    balls = 0;
    strikes = 0;
  }
  const runs: Baseball['runs'] = [...g.runs];
  const bat = batter(g);
  runs[bat] += scored;
  let { inning, half, halfBase } = g;
  let result: Baseball['result'] = null;
  let reason: string | null = null;
  const halfRuns = runs[bat] - g.halfBase;
  // 말 공격에 홈이 앞서면 끝내기
  if (half === 1 && runs[0] > runs[1]) {
    result = 0;
    reason = '끝내기';
  } else if (outs >= 3 || halfRuns >= MERCY) {
    // 공수 교대
    outs = 0;
    balls = 0;
    strikes = 0;
    bases = [false, false, false];
    if (half === 0) half = 1;
    else {
      // 회 끝: 앞선 쪽 승리, 같으면 연장 (3회까지) 뒤 무승부
      if (runs[0] !== runs[1]) {
        result = runs[0] > runs[1] ? 0 : 1;
        reason = '경기 끝';
      } else if (inning + 1 >= MAX_INNINGS) {
        result = 'draw';
        reason = '연장 끝 동점';
      } else {
        inning++;
        half = 0;
      }
    }
    halfBase = runs[half === 0 ? 1 : 0];
  }
  if (result === null && moves.length >= MAX_PLIES) {
    result = runs[0] === runs[1] ? 'draw' : runs[0] > runs[1] ? 0 : 1;
    reason = '수 제한';
  }
  return {
    inning,
    half,
    outs,
    balls,
    strikes,
    bases,
    runs,
    halfBase,
    pending: null,
    pitches: g.pitches,
    moves,
    result,
    reason,
    last: { pitch, swing: m, outcome, scored },
  };
}

export function replay(moves: number[]): Baseball {
  let g = newBaseball();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`bad move ${m}`);
    g = n;
  }
  return g;
}
