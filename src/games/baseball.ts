/*
 * 투수 대 타자 야구 (1회 초·말, 화면과 상관없는 순수 로직): 수비·주루 없이 공 하나하나의 승부만
 * - 쪽: 0 홈 (초에 먼저 던지고 말에 침), 1 원정 (초에 먼저 침). 3아웃이면 공수 교대
 * - 수는 숫자 하나, 투수와 타자가 번갈아:
 *   투구 = PITCH + (((투구 폼 × 2 + 투구 손) × 5 + 구속) × 13 + 구종) × 96 + 코스
 *          (투구 폼 0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드: 놓는 곳·휘는 모양·구속이 다름, 투구 손 0 우투 · 1 좌투,
 *          구종 0 직구 · 1 커브 · 2 슬라이더 · 3 체인지업 · 4 커터 · 5 스위퍼 · 6 아리랑볼 · 7 포크볼 ·
 *          8 투심 · 9 너클볼 · 10 스플리터 · 11 슬러브 · 12 너클 커브, 구속 0~4 (느림~빠름: 구종마다 ±6km/h),
 *          코스 0~80: 9×9 칸 (줄 × 9 + 칸, 0이 위 왼쪽), 가운데 5×5 (줄·칸 2~6)가 스트라이크존, 둘레 두 겹은 볼)
 *          → 투수가 노린 곳에서 투구 타이밍이 어긋난 만큼 빗나간 '실제로 간 곳' (빗나감은 던진 쪽 화면이 정해 수에 담음)
 *   타격 = TAKE (안 침) 또는 SWING + ((타격 손 × 3 + 노림) × 81 + 배트 자리) × 20 + 타이밍 칸 (타격 손 0 우타 · 1 좌타)
 *          (노림 0 보통 · 1 당겨치기 · 2 밀어치기, 배트 자리: 같은 9×9 칸, 존 밖까지 위아래·좌우로 옮김,
 *          타이밍 칸 0~18: (칸 − 9) × 20ms만큼 늦음, 9가 딱 맞음)
 *   → 타이밍은 타자 화면에서 재서 수로 보내니 통신이 느려도 공정함, 결과는 수에서 정해져 두 쪽이 같음
 * - 결과: 안 치면 존 안은 스트라이크·밖은 볼. 치면 타이밍·높이·좌우가 얼마나 맞았나 (볼을 치면 한 단계 손해):
 *   못 맞힘 → 헛스윙 스트라이크, 조금 → 파울 (빗맞음) 또는 땅볼 아웃, 잘 → 안타·2루타 또는 아웃, 아주 잘 → 장타·홈런 많음
 *   (아래 왼쪽·오른쪽, 몸쪽·바깥쪽 칸은 우타 기준: 좌타는 좌우가 거울처럼 반대)
 *   타구 방향: 일찍 치거나 몸쪽 공은 당겨침 (왼쪽, 힘이 실려 장타·홈런 ↑), 늦게 치거나 바깥쪽 공은 밀어침 (오른쪽, 단타 ↑),
 *   너무 당기거나 밀리면 파울 라인 밖. 타자가 노림을 고르면: 당겨치기는 왼쪽으로 쏠리고 조금 일찍 쳐도 정타,
 *   몸쪽·가운데엔 좋지만 바깥쪽 (칸 6 이상: 존 오른쪽 끝 칸부터)은 한 단계 손해 / 밀어치기는 오른쪽으로, 조금 늦어도 정타,
 *   몸쪽 (칸 2 이하: 존 왼쪽 끝 칸부터)은 한 단계 손해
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
/** 타격 수의 시작 (투구 수 100~50019 뒤, 가장 큰 타격 수 59819: 통신 한도 65536 안) */
export const SWING = 50100;
/** 구속 단계 (0 느림 ~ 4 빠름) */
export const SPEEDS = 5;
/** 구종마다 가운데 구속 (km/h): 직구 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 아리랑볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브 */
const BASE_KMH = [
  148, 118, 134, 130, 142, 130, 82, 132, 145, 110, 140, 124, 124,
];
/** 투구 폼마다 구속 차이 (km/h): 팔을 낮출수록 느림 */
const SLOT_KMH = [0, -1, -4, -14];
/** 구속 (km/h): 한 단계 3km/h */
export const kmhOf = (type: number, speed: number, slot = 0) =>
  BASE_KMH[type] + (speed - 2) * 3 + SLOT_KMH[slot];
export const TYPES = 13;
/** 너클볼 구종 번호 (제구가 안 되는 공) */
export const KNUCKLE = 9;
/** 코스·배트 자리 칸: 9×9, 가운데 5×5 (줄·칸 2~6)가 스트라이크존 */
export const GRID = 9;
export const ZONES = GRID * GRID;
const Z0 = 2;
const Z1 = 6;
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

export type PitchType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export const PITCH_NAMES = [
  '직구',
  '커브',
  '슬라이더',
  '체인지업',
  '커터',
  '스위퍼',
  '아리랑볼',
  '포크볼',
  '투심',
  '너클볼',
  '스플리터',
  '슬러브',
  '너클 커브',
] as const;
/** 손: 0 오른손 · 1 왼손 */
export type Hand = 0 | 1;
/** 투구 폼 (팔 각도): 0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드 */
export type Slot = 0 | 1 | 2 | 3;
export const SLOT_NAMES = [
  '오버핸드',
  '스리쿼터',
  '사이드암',
  '언더핸드',
] as const;
export const SLOTS = 4;

export const pitchMove = (
  type: number,
  zone: number,
  speed = 2,
  hand = 0,
  slot = 0
) => PITCH + (((slot * 2 + hand) * SPEEDS + speed) * TYPES + type) * 96 + zone;
export const typeOf = (m: number) =>
  (Math.floor((m - PITCH) / 96) % TYPES) as PitchType;
export const speedOf = (m: number) =>
  Math.floor(Math.floor((m - PITCH) / 96) / TYPES) % SPEEDS;
/** 던진 손 (0 우투 · 1 좌투) */
export const throwHandOf = (m: number) =>
  (Math.floor(Math.floor((m - PITCH) / 96) / (TYPES * SPEEDS)) % 2) as Hand;
/** 투구 폼 (0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드) */
export const slotOf = (m: number) =>
  Math.floor(Math.floor((m - PITCH) / 96) / (TYPES * SPEEDS * 2)) as Slot;
/** 투구 → 구속 (km/h) */
export const pitchKmh = (m: number) => kmhOf(typeOf(m), speedOf(m), slotOf(m));
export const zoneOf = (m: number) => (m - PITCH) % 96;
/** 칸 ↔ 9×9 자리 (줄 0 위 · 8 아래, 칸 0 왼쪽 · 8 오른쪽) */
export const gridZone = (row: number, col: number) => row * GRID + col;
export const gridRow = (zone: number) => Math.floor(zone / GRID);
export const gridCol = (zone: number) => zone % GRID;
/** 한가운데 칸 */
export const MIDDLE = gridZone(4, 4);
export const isPitch = (m: number) =>
  m >= PITCH && m < SWING && slotOf(m) < SLOTS && zoneOf(m) < ZONES;

/** 투구 타이밍 어긋남 (0 딱 맞음 ~ 1) → 구속 단계: 잘 맞을수록 빠르게 (조금씩 들쭉날쭉) */
export function speedFor(miss: number, rnd: () => number = Math.random) {
  const base = miss < 0.15 ? 3.4 : miss < 0.4 ? 2.4 : miss < 0.7 ? 1.4 : 0.6;
  return Math.max(0, Math.min(SPEEDS - 1, Math.round(base + rnd() - 0.5)));
}
/** 타자의 노림: 0 보통 · 1 당겨치기 · 2 밀어치기 */
export type Intent = 0 | 1 | 2;
export const INTENT_NAMES = ['보통', '당겨치기', '밀어치기'] as const;
export const swingMove = (
  aim: number,
  time: number,
  intent: number = 0,
  hand = 0
) => SWING + ((hand * 3 + intent) * ZONES + aim) * 20 + time;
/** 배트 자리 (9×9 칸) */
export const aimOf = (m: number) => Math.floor((m - SWING) / 20) % ZONES;
export const intentOf = (m: number) =>
  (Math.floor(Math.floor((m - SWING) / 20) / ZONES) % 3) as Intent;
/** 친 손 (0 우타 · 1 좌타) */
export const batHandOf = (m: number) =>
  Math.floor(Math.floor((m - SWING) / 20) / (ZONES * 3)) as Hand;
export const timeOf = (m: number) => (m - SWING) % 20;
export const isSwing = (m: number) =>
  m >= SWING && batHandOf(m) < 2 && timeOf(m) < TIMES;
/** 그 타자의 몸쪽이 몇 칸 (가운데 기준, +면 몸쪽): 우타는 왼쪽 칸, 좌타는 오른쪽 칸 */
const insideness = (zone: number, swing: number) => {
  const d = (Z0 + Z1) / 2 - gridCol(zone);
  return batHandOf(swing) === 1 ? -d : d;
};
/** 타이밍 칸 → 늦은 ms (빠르면 음수) */
export const offsetMs = (time: number) => (time - 9) * STEP_MS;
/** 노림이 봐주는 타이밍 (ms): 당겨치기는 이른 쪽 20ms, 밀어치기는 늦은 쪽 20ms까지 딱 맞은 셈 */
function effOffset(swing: number) {
  const off = offsetMs(timeOf(swing));
  const it = intentOf(swing);
  if (it === 1 && off < 0) return Math.min(0, off + 20);
  if (it === 2 && off > 0) return Math.max(0, off - 20);
  return off;
}
export const inZone = (zone: number) => {
  const r = gridRow(zone);
  const c = gridCol(zone);
  return r >= Z0 && r <= Z1 && c >= Z0 && c <= Z1;
};
const clampG = (v: number) => Math.max(0, Math.min(GRID - 1, v));

/**
 * 투구가 빗나감: 노린 칸에서 투구 타이밍 어긋남 (0 딱 맞음 ~ 1 크게 어긋남)만큼 무작위로 벗어난 칸
 * 휘는 공 (커브·슬라이더 등)은 조금 더, 너클볼은 가장 많이 벗어남 (타이밍이 딱 맞아도 늘 조금은 빗나감). rnd는 0~1 (던지는 쪽 화면이 한 번 정해 수에 담음: 두 쪽이 같은 결과)
 */
export function scatter(
  zone: number,
  miss: number,
  type: number,
  rnd: () => number = Math.random
) {
  // 너클볼은 회전이 없어 던진 사람도 어디로 갈지 모름: 타이밍이 딱 맞아도 늘 한 칸쯤은 제멋대로 빗나감
  const m = Math.max(
    0,
    Math.min(1, type === KNUCKLE ? Math.max(miss, 0.4) : miss)
  );
  if (m < 0.12) return zone;
  // 너클볼은 회전이 없어 던진 사람도 어디로 갈지 잘 모름: 가장 크게 빗나감
  const reach = m * (type === 0 ? 2.6 : type === KNUCKLE ? 4.2 : 3.2);
  const ang = rnd() * Math.PI * 2;
  const dist = reach * (0.5 + 0.5 * rnd());
  return gridZone(
    clampG(Math.round(gridRow(zone) + Math.sin(ang) * dist)),
    clampG(Math.round(gridCol(zone) + Math.cos(ang) * dist))
  );
}

/**
 * 타구 방향 (−1 밀어침 · 0 가운데 · +1 당겨침): 일찍 칠수록·몸쪽 공일수록 당김
 * (우타는 왼쪽 칸이 몸쪽·당기면 3루 쪽, 좌타는 반대) 1을 넘으면 파울 라인 밖
 */
export function sprayOf(pitch: number, swing: number) {
  const early = -offsetMs(timeOf(swing)) / 90;
  const inside = insideness(zoneOf(pitch), swing);
  const it = intentOf(swing);
  // 노림: 당겨치기 왼쪽으로, 밀어치기 오른쪽으로 쏠림
  const bias = it === 1 ? 0.45 : it === 2 ? -0.45 : 0;
  return early * 0.85 + inside * 0.22 + bias;
}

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
    for (let a = 0; a < SLOTS; a++)
      for (let h = 0; h < 2; h++)
        for (let v = 0; v < SPEEDS; v++)
          for (let t = 0; t < TYPES; t++)
            for (let z = 0; z < ZONES; z++) out.push(pitchMove(t, z, v, h, a));
    out.push(CLOCK);
  } else {
    out.push(TAKE);
    for (let h = 0; h < 2; h++)
      for (let i = 0; i < 3; i++)
        for (let a = 0; a < ZONES; a++)
          for (let t = 0; t < TIMES; t++) out.push(swingMove(a, t, i, h));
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
 * 타이밍: ±20ms 3, ±50ms 2, ±90ms 1, 그 밖 0
 * 높이 (배트와 공의 줄 차이): 같은 줄 +1, 한 줄 0, 두 줄 −1 (빗맞음), 세 줄 이상 못 맞힘
 * 좌우 (칸 차이, 배트가 길어 조금 너그러움): 한 칸까지 0, 두 칸 −1 (배트 끝·손잡이), 세 칸 이상 못 맞힘
 * 볼을 치면 −1
 */
export function contact(pitch: number, swing: number) {
  const off = Math.abs(effOffset(swing));
  const t = off <= 20 ? 3 : off <= 50 ? 2 : off <= 90 ? 1 : 0;
  if (t === 0) return 0;
  const zone = zoneOf(pitch);
  const aim = aimOf(swing);
  const dy = Math.abs(gridRow(zone) - gridRow(aim));
  const dx = Math.abs(gridCol(zone) - gridCol(aim));
  if (dy >= 3 || dx >= 3) return 0;
  // 노림과 반대 코스는 한 단계 손해: 당겨치기로 바깥쪽·밀어치기로 몸쪽 (그 타자 기준, 존 끝 칸부터)
  const it = intentOf(swing);
  const ins = insideness(zone, swing);
  const against = (it === 1 && ins <= -2) || (it === 2 && ins >= 2);
  const q =
    t +
    [1, 0, -1][dy] +
    (dx <= 1 ? 0 : -1) -
    (inZone(zone) ? 0 : 1) -
    (against ? 1 : 0);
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
  const spray = sprayOf(pitch, swing);
  // 너무 당기거나 밀리면 파울 라인 밖
  if (Math.abs(spray) > 1) return 'foul';
  const r = roll(n, pitch, swing);
  // 당겨치면 힘이 실림 (장타 쪽으로), 밀어치면 단타 쪽으로
  const pull = Math.max(-1, Math.min(1, spray));
  const p = Math.min(
    0.999,
    Math.max(0, r + (pull > 0.33 ? -0.08 : pull < -0.33 ? 0.08 : 0))
  );
  const off = Math.abs(effOffset(swing));
  if (q === 1) return off >= 50 ? 'foul' : p < 0.5 ? 'foul' : 'out';
  if (q === 2)
    return p < 0.42 ? 'single' : p < 0.55 ? 'double' : p < 0.7 ? 'foul' : 'out';
  // 단타 칸을 당겨칠수록 줄이고 장타 칸을 늘림
  const sh = pull > 0.33 ? 0.08 : pull < -0.33 ? -0.1 : 0;
  if (q === 3)
    return r < 0.4 - sh
      ? 'single'
      : r < 0.62
        ? 'double'
        : r < 0.67
          ? 'triple'
          : r < 0.82 + sh
            ? 'homer'
            : 'out';
  // 4: 타이밍·높이·좌우 다 맞은 존 안 공
  return r < 0.3 - sh
    ? 'single'
    : r < 0.55
      ? 'double'
      : r < 0.62
        ? 'triple'
        : r < 0.92 + sh / 2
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

/**
 * 쪽마다 이 판에서 본 것: 친 손 (그 쪽의 마지막 스윙)과 마지막으로 던진 공 (손·폼을 알 수 있음) [홈, 원정],
 * 아직 없으면 null (공수가 바뀌어도 쪽끼리 섞이지 않게)
 */
export function seenBySide(g: Baseball) {
  const bats: [number | null, number | null] = [null, null];
  const pitch: [number | null, number | null] = [null, null];
  let s = newBaseball();
  for (const m of g.moves) {
    if (isSwing(m)) bats[toMove(s)] = batHandOf(m);
    else if (isPitch(m)) pitch[toMove(s)] = m;
    s = play(s, m) ?? s;
  }
  return { bats, pitch };
}
/** 쪽마다 친 손만 */
export const battingHands = (g: Baseball) => seenBySide(g).bats;

/**
 * 판 시작에 상대에게 미리 알리는 내 선수 (온라인 알림·컴퓨터): 타격 손 · 투구 손 · 투구 폼을 숫자 하나에
 * (타격 손 + 투구 손 × 2 + 폼 × 4, 0~15)
 */
export const playerInfo = (bats: number, throws: number, slot: number) =>
  bats + throws * 2 + slot * 4;
export const infoBats = (v: number) => (v & 1) as Hand;
export const infoThrows = (v: number) => ((v >> 1) & 1) as Hand;
export const infoSlot = (v: number) => ((v >> 2) & 3) as Slot;

export function replay(moves: number[]): Baseball {
  let g = newBaseball();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`bad move ${m}`);
    g = n;
  }
  return g;
}
