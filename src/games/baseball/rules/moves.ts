/*
 * 야구 수 (숫자 하나)를 만들고 읽기: 투구·타격·홈런더비 배팅볼, 구종·구속·투구 폼·코스·타이밍 (규칙과 결과는 baseball.ts)
 * 수 하나 = 21비트: 위 2비트가 종류, 나머지는 종류마다 칸 (비트 수가 정해져 있어 값이 늘어도 다른 칸·예전 수가 밀리지 않음)
 *   종류 (19~20): 0 특수 · 1 투구 · 2 타격 · 3 홈런더비 배팅볼
 *   투구:   코스 0~6 (7) · 구종 7~12 (6, 64가지까지) · 구속 13~15 (3) · 손 16 (1) · 폼 17~18 (2)
 *   타격:   타이밍 0~4 (5) · 배트 자리 5~11 (7) · 방식 12~13 (2) · 손 14 (1)
 *   배팅볼: 투구와 같은 칸 (구종은 포심 0·이퓨스볼 6만, 손은 늘 오른손 0)
 *   특수:   0 안 침 (TAKE) · 1 피치 클락 위반 (CLOCK)
 */

export type Side = 0 | 1;

/** 종류 칸 (위 2비트) */
const KIND_SHIFT = 19;
const kindBits = (m: number) => m >>> KIND_SHIFT;
/** m의 shift번째 비트부터 bits개 */
const bitsOf = (m: number, shift: number, bits: number) =>
  (m >>> shift) & ((1 << bits) - 1);
/** 종류마다 시작 값 */
export const PITCH = 1 << KIND_SHIFT;
export const SWING = 2 << KIND_SHIFT;
export const DERBY = 3 << KIND_SHIFT;
export const TAKE = 0;
/** 구속 단계 (0 느림 ~ 4 빠름, 5 전력투구: 투수가 전력을 골랐고 타이밍이 괜찮을 때) */
export const SPEEDS = 6;
/** 전력투구 단계 */
export const MAX_EFFORT = 5;
/** 전력투구로 최고 구속이 나오는 어긋남: 완벽한 타이밍 (하늘색 한가운데, 보통 하늘색 구간의 절반)일 때만, 그 밖은 보통처럼 */
export const EFFORT_MISS = 0.03;
/**
 * 구종마다 가운데 구속 (km/h): 포심 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 이퓨스볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브 ·
 * 파워 커브 · 슬로 커브 · 12-6 커브 · 요요 커브 · 서클 체인지업 · 싱커 · 슈트 · 자이로 슬라이더 · 스크류볼 · 팜볼 · 벌컨 체인지업
 * Statcast 2025 메이저리그 오른손 투수 평균 구속에 맞춤 (스리쿼터로 보통 던지면 평균쯤): 포심 153 · 싱커 152 · 커터 146 · 슬라이더 140 ·
 * 체인지업 140 · 스플리터 139 · 너클 커브 135 · 스위퍼 134 · 슬러브 132 · 커브 130 · 너클볼 122 · 이퓨스볼 80
 */
const BASE_KMH = [
  153, 130, 140, 140, 146, 134, 80, 133, 151, 122, 139, 132, 135, 138, 109, 126,
  124, 140, 152, 148, 141, 130, 118, 137,
];
/** 투구 폼마다 구속 차이 (km/h): 팔을 낮출수록 느림 (사이드암은 라이언 톰슨쯤 −4, 잠수함은 타일러 로저스쯤 −18) */
const SLOT_KMH = [0, -1, -4, -18];
/**
 * 폼마다 모델 투수에 맞춘 구종 구속 (km/h): 모델 투수가 많이 던지는 구종 중 직구와 구속 차이가 평균과 크게 다른 것만
 * 오버핸드 스플리터는 야마모토처럼 빠르고 (직구보다 8 느림), 사이드암 슬라이더는 톰슨처럼 느림 (22 느림)
 */
const SLOT_TYPE_KMH: Partial<Record<number, number>>[] = [
  { 10: 6 },
  {},
  { 2: -9 },
  {},
];
/** 속구 (전력투구면 더 빨라짐): 포심 · 커터 · 투심 · 싱커 · 슈트 */
const FASTBALLS = new Set([0, 4, 8, 18, 19]);
/**
 * 구속 (km/h): 한 단계 2km/h (실제 투수도 한 경기 안 같은 구종 구속은 3~5km/h쯤만 오르내림, 포심 144~152),
 * 전력투구 (5)는 속구 +9 (오버핸드 포심 162km/h · 스리쿼터 161km/h = 100마일) · 변화구 +8 (세게 던진 변화구도 실제로 3~5km/h쯤 빨라짐) ·
 * 너클볼·이퓨스볼 +4 (원래 느리게 던지는 공)
 */
export const kmhOf = (type: number, speed: number, slot = 0) =>
  BASE_KMH[type] +
  (speed === MAX_EFFORT
    ? FASTBALLS.has(type)
      ? 9
      : type === KNUCKLE || type === EEPHUS
        ? 4
        : 8
    : (speed - 2) * 2) +
  SLOT_KMH[slot] +
  (SLOT_TYPE_KMH[slot][type] ?? 0);
export const TYPES = 24;
/** 너클볼 구종 번호 (제구가 안 되는 공) */
export const KNUCKLE = 9;
/** 이퓨스볼 구종 번호 (아주 느리게 높이 던지는 공) */
export const EEPHUS = 6;
/** 코스·배트 자리 칸: 9×9, 가운데 5×5 (줄·칸 2~6)가 스트라이크존 */
export const GRID = 9;
export const ZONES = GRID * GRID;
const Z0 = 2;
const Z1 = 6;
/**
 * 타이밍 칸 수: 23칸 (0~22), 가운데 11번이 공이 존 가운데를 지나는 때 → ±110ms
 * (밀어치기는 정타 +20ms에 빗맞음까지 ±90ms라 +110ms까지, 당겨치기는 −90ms까지 맞힐 수 있음)
 */
export const TIMES = 23;
/** 타이밍 칸 한 칸 (ms) */
export const STEP_MS = 10;
/** 공이 존 가운데를 지나는 칸 (가운데) */
export const ON_TIME = (TIMES - 1) / 2;
/** 기록할 수 있는 가장 늦은 스윙 (ms): 이보다 늦으면 공이 지나간 것 */
export const LATEST_MS = (TIMES - 1 - ON_TIME) * STEP_MS;
export const MAX_INNINGS = 3;
export const MERCY = 10;
/** 판 전체 수 한도 (2스트라이크 뒤 파울이 끝없이 이어져도 통신 한도 안에서 끝나게): 넘으면 점수로, 같으면 무승부 */
export const MAX_PLIES = 1200;
/** 피치 클락 위반 (투수가 제한 시간 안에 안 던짐): 볼 하나 */
export const CLOCK = 1;
/** 피치 클락 (ms) */
export const CLOCK_MS = 120_000;

export type PitchType = number;
export const PITCH_NAMES = [
  '포심',
  '커브',
  '슬라이더',
  '체인지업',
  '커터',
  '스위퍼',
  '이퓨스볼',
  '포크볼',
  '투심',
  '너클볼',
  '스플리터',
  '슬러브',
  '너클 커브',
  '파워 커브',
  '슬로 커브',
  '12-6 커브',
  '요요 커브',
  '서클 체인지업',
  '싱커',
  '슈트',
  '자이로 슬라이더',
  '스크류볼',
  '팜볼',
  '벌컨 체인지업',
] as const;
/** 포심: 모든 투수가 기본으로 가짐 (고르는 건 나머지 2가지) */
export const BASE_PITCH = 0;
/** 고른 구종이 쓸 수 있는지: 포심 + 서로 다른 2가지 */
export const validPitches = (ts: number[]) =>
  ts.length === 3 && new Set(ts).size === 3 && ts.includes(BASE_PITCH);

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
) => PITCH | (slot << 17) | (hand << 16) | (speed << 13) | (type << 7) | zone;
/**
 * 홈런더비 투구 (배팅볼 투수, 오른손): 투구와 같은 칸, 종류만 배팅볼
 * kind: 배팅볼 구종 (0 포심 배팅볼 · 1 이퓨스볼, 고르기 화면·저장 값), 수에는 실제 구종 번호로 담음
 * 홈런더비에서만 받고 통신으로는 보내지 않음
 */
/** 홈런더비 구종 → 구종 번호 (포심 · 이퓨스볼) */
export const DERBY_TYPES = [0, 6] as const;
export const derbyPitch = (kind: number, zone: number, speed = 2, slot = 0) =>
  DERBY | (slot << 17) | (speed << 13) | (DERBY_TYPES[kind] << 7) | zone;
export const isDerbyPitch = (m: number) =>
  Number.isInteger(m) &&
  kindBits(m) === 3 &&
  zoneOf(m) < ZONES &&
  (DERBY_TYPES as readonly number[]).includes(bitsOf(m, 7, 6)) &&
  bitsOf(m, 13, 3) < SPEEDS &&
  bitsOf(m, 16, 1) === 0;
/** 홈런더비 구종 (0 포심 배팅볼 · 1 이퓨스볼) */
export const derbyKind = (m: number) =>
  (DERBY_TYPES as readonly number[]).indexOf(bitsOf(m, 7, 6));
/** 배팅볼 포심 가운데 구속 (km/h): 실제 홈런더비 배팅볼 투수처럼 약 70mph, 한 단계 2km/h, 팔을 낮출수록 느림 */
export const BP_KMH = 113;
/**
 * 홈런더비 공을 칠 때 더해지는 타구 속도 (km/h): 홈런더비 타자는 맞히려고 줄이지 않고 끝까지 세게 휘두름
 * (실제 홈런더비 홈런 타구는 대개 170~185km/h, 경기보다 셈), 느린 공이라 덜 나가는 것 대신 (배팅볼 포심 기준)
 */
export const DERBY_EV = 14;
/**
 * 홈런더비에서 배트가 공과 같은 높이일 때 발사각 (도, 경기는 14° 둘레로 넓게): 홈런더비 타자는 띄우려고 올려 침 (어퍼 스윙),
 * 정타가 라인드라이브 대신 홈런이 잘 나오는 각도 (25~30°)로
 */
export const DERBY_LAUNCH = 26;
/** 투구·배팅볼 칸 읽기 (둘이 같은 칸) */
export const typeOf = (m: number) => bitsOf(m, 7, 6) as PitchType;
export const speedOf = (m: number) => bitsOf(m, 13, 3);
/** 던진 손 (0 우투 · 1 좌투) */
export const throwHandOf = (m: number) => bitsOf(m, 16, 1) as Hand;
/** 투구 폼 (0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드) */
export const slotOf = (m: number) => bitsOf(m, 17, 2) as Slot;
/** 홈런더비 구속: 배팅볼 포심은 BP_KMH 둘레, 이퓨스볼은 경기의 이퓨스볼과 같음 */
const derbyKmh = (m: number) =>
  derbyKind(m) === 0
    ? BP_KMH + (speedOf(m) - 2) * 2 + SLOT_KMH[slotOf(m)]
    : kmhOf(6, speedOf(m), slotOf(m));
/** 투구 → 구속 (km/h) */
export const pitchKmh = (m: number) =>
  isDerbyPitch(m) ? derbyKmh(m) : kmhOf(typeOf(m), speedOf(m), slotOf(m));
export const zoneOf = (m: number) => bitsOf(m, 0, 7);
/** 칸 ↔ 9×9 자리 (줄 0 위 · 8 아래, 칸 0 왼쪽 · 8 오른쪽) */
export const gridZone = (row: number, col: number) => row * GRID + col;
export const gridRow = (zone: number) => Math.floor(zone / GRID);
export const gridCol = (zone: number) => zone % GRID;
/** 한가운데 칸 */
export const MIDDLE = gridZone(4, 4);
/** 보통 투구 (배팅볼은 아님) */
export const isPitch = (m: number) =>
  Number.isInteger(m) &&
  kindBits(m) === 1 &&
  zoneOf(m) < ZONES &&
  bitsOf(m, 7, 6) < TYPES &&
  bitsOf(m, 13, 3) < SPEEDS;

/** 투구 타이밍 어긋남 (0 딱 맞음 ~ 1) → 구속 단계: 잘 맞을수록 빠르게 (조금씩 들쭉날쭉) */
export function speedFor(
  miss: number,
  rnd: () => number = Math.random,
  effort = false
) {
  // 전력투구를 골랐으면 (MLB 더 쇼의 최대 노력처럼) 완벽한 타이밍일 때 최고 구속, 그 밖은 오르내리되 보통보다 한 단계 빠르게
  //  (대가는 제구: 빗나가는 거리가 커짐, scatterReach)
  if (effort && miss < EFFORT_MISS) return MAX_EFFORT;
  const base =
    (miss < 0.15 ? 3.4 : miss < 0.4 ? 2.4 : miss < 0.7 ? 1.4 : 0.6) +
    (effort ? 1 : 0);
  return Math.max(0, Math.min(MAX_EFFORT - 1, Math.round(base + rnd() - 0.5)));
}
/** 타격 방식: 0 당겨치기 · 1 밀어치기 · 2 번트 (휘두르는 순간 고름, 번트는 누르고 있는 동안 자세를 잡고 공이 오면 저절로 댐) */
export type Kind = 0 | 1 | 2;
export const PULL = 0;
export const PUSH = 1;
export const BUNT = 2;
export const KIND_NAMES = ['당겨치기', '밀어치기', '번트'] as const;
export const swingMove = (
  aim: number,
  time: number,
  kind: number = PULL,
  hand = 0
) => SWING | (hand << 14) | (kind << 12) | (aim << 5) | time;
/** 배트 자리 (9×9 칸) */
export const aimOf = (m: number) => bitsOf(m, 5, 7);
export const kindOf = (m: number) => bitsOf(m, 12, 2) as Kind;
/** 친 손 (0 우타 · 1 좌타) */
export const batHandOf = (m: number) => bitsOf(m, 14, 1) as Hand;
export const timeOf = (m: number) => bitsOf(m, 0, 5);
export const isSwing = (m: number) =>
  Number.isInteger(m) &&
  kindBits(m) === 2 &&
  m >>> 15 === SWING >>> 15 &&
  timeOf(m) < TIMES &&
  aimOf(m) < ZONES &&
  kindOf(m) < 3;
/** 그 타자의 몸쪽이 몇 칸 (가운데 기준, +면 몸쪽): 우타는 왼쪽 칸, 좌타는 오른쪽 칸 */
export const insideness = (zone: number, swing: number) => {
  const d = (Z0 + Z1) / 2 - gridCol(zone);
  return batHandOf(swing) === 1 ? -d : d;
};
/**
 * 공이 배트 자리에서 배트 끝 쪽 (바깥쪽)으로 몇 칸 (+ 배트 끝 · − 손잡이 쪽): 우타는 오른쪽 칸, 좌타는 왼쪽 칸이 +
 * 배트는 손잡이에서 끝까지 바깥쪽으로 뻗으니 좌우 범위가 바깥쪽으로 한 칸 더 김 (BAT_IN ~ BAT_OUT)
 */
export const barrelOffset = (zone: number, swing: number) => {
  const d = gridCol(zone) - gridCol(aimOf(swing));
  return batHandOf(swing) === 1 ? -d : d;
};
/**
 * 휘두를 때 잘 맞는 좌우 범위 (barrelOffset, 판정 칸 기준): 손잡이 쪽 한 칸 ~ 배트 끝 쪽 두 칸 = 가로 4칸, 그 바깥 한 칸씩은 빗맞음
 * (화면의 노란 막대는 이 4칸이고, 막대 가운데가 손가락 자리: ui/common의 barShift)
 */
export const BAT_IN = -1;
export const BAT_OUT = 2;
/** 타이밍 칸 → 늦은 ms (빠르면 음수, 0이 공이 존 가운데를 지나는 때) */
export const offsetMs = (time: number) => (time - ON_TIME) * STEP_MS;
/** 늦은 ms → 타이밍 칸 (offsetMs를 거꾸로, 기록 범위 밖은 끝 칸: 경기에서는 헛스윙) */
export const timeAt = (ms: number) =>
  Math.max(0, Math.min(TIMES - 1, Math.round(ms / STEP_MS) + ON_TIME));
export const inZone = (zone: number) => {
  const r = gridRow(zone);
  const c = gridCol(zone);
  return r >= Z0 && r <= Z1 && c >= Z0 && c <= Z1;
};
export const clampG = (v: number) => Math.max(0, Math.min(GRID - 1, v));

/** 실투: 투구 타이밍이 이만큼 넘게 어긋나면 가끔 공이 가운데로 몰림 (어긋날수록 잘, 끝까지 어긋나면 40%) */
