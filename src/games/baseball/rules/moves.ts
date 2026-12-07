/*
 * 야구 수 (숫자 하나)를 만들고 읽기: 투구·타격·홈런더비 배팅볼, 구종·구속·투구 폼·코스·타이밍 (규칙과 결과는 baseball.ts)
 * 수 모양은 baseball.ts 맨 위 설명
 */

export type Side = 0 | 1;

export const PITCH = 100;
export const TAKE = 0;
/** 타격 수의 시작 (투구 수 100~50019 뒤, 가장 큰 타격 수 59819), 새 구종 투구는 EXTRA부터 (통신 한도 262144 안) */
export const SWING = 50100;
/** 구속 단계 (0 느림 ~ 4 빠름) */
export const SPEEDS = 5;
/**
 * 구종마다 가운데 구속 (km/h): 포심 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 이퓨스볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브 ·
 * 파워 커브 · 슬로 커브 · 12-6 커브 · 요요 커브 · 서클 체인지업 · 싱커 · 슈트 · 자이로 슬라이더 · 스크류볼 · 팜볼 · 벌컨 체인지업
 */
const BASE_KMH = [
  148, 118, 134, 130, 142, 130, 82, 132, 145, 110, 140, 124, 124, 130, 104, 120,
  122, 131, 146, 143, 136, 118, 112, 128,
];
/** 투구 폼마다 구속 차이 (km/h): 팔을 낮출수록 느림 */
const SLOT_KMH = [0, -1, -4, -14];
/** 구속 (km/h): 한 단계 3km/h */
export const kmhOf = (type: number, speed: number, slot = 0) =>
  BASE_KMH[type] + (speed - 2) * 3 + SLOT_KMH[slot];
export const TYPES = 24;
/** 처음부터 있던 구종 수 (이 구종들의 수 번호는 그대로: 예전 기록도 같은 결과) */
const OLD_TYPES = 13;
/** 너클볼 구종 번호 (제구가 안 되는 공) */
export const KNUCKLE = 9;
/** 코스·배트 자리 칸: 9×9, 가운데 5×5 (줄·칸 2~6)가 스트라이크존 */
export const GRID = 9;
export const ZONES = GRID * GRID;
const Z0 = 2;
const Z1 = 6;
export const TIMES = 19;
/** 타이밍 칸 한 칸 (ms): 19칸이라 ±90ms까지 (그보다 빠르거나 늦으면 못 맞힘) */
export const STEP_MS = 10;
export const MAX_INNINGS = 3;
export const MERCY = 10;
/** 판 전체 수 한도 (2스트라이크 뒤 파울이 끝없이 이어져도 통신 한도 안에서 끝나게): 넘으면 점수로, 같으면 무승부 */
export const MAX_PLIES = 1200;
/** 피치 클락 위반 (투수가 제한 시간 안에 안 던짐): 볼 하나 */
export const CLOCK = 99;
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

/**
 * 새 구종 (파워 커브부터)의 투구 수: EXTRA + (((폼 × 2 + 손) × 구속 단계 + 구속) × 새 구종 수 + (구종 − 13)) × 96 + 코스
 * (90000~132224, 홈런더비 투구 뒤): 처음 13구종의 수 번호를 바꾸지 않으려고 따로 둠
 */
export const EXTRA = 90000;
const NEW_TYPES = TYPES - OLD_TYPES;

export const pitchMove = (
  type: number,
  zone: number,
  speed = 2,
  hand = 0,
  slot = 0
) =>
  type < OLD_TYPES
    ? PITCH +
      (((slot * 2 + hand) * SPEEDS + speed) * OLD_TYPES + type) * 96 +
      zone
    : EXTRA +
      (((slot * 2 + hand) * SPEEDS + speed) * NEW_TYPES + type - OLD_TYPES) *
        96 +
      zone;
/** 가장 큰 보통 투구 수 (언더핸드·좌투·가장 빠름·마지막 구종·마지막 칸): 처음 13구종 · 새 구종 */
const LAST_PITCH = pitchMove(
  OLD_TYPES - 1,
  ZONES - 1,
  SPEEDS - 1,
  1,
  SLOTS - 1
);
const LAST_EXTRA = pitchMove(TYPES - 1, ZONES - 1, SPEEDS - 1, 1, SLOTS - 1);
/** 보통 투구 수 → [구종, 구속, 손, 폼] */
function unpack(m: number): [number, number, number, number] {
  const extra = m >= EXTRA;
  const n = extra ? NEW_TYPES : OLD_TYPES;
  const q = Math.floor((m - (extra ? EXTRA : PITCH)) / 96);
  const rest = Math.floor(q / n);
  return [
    (q % n) + (extra ? OLD_TYPES : 0),
    rest % SPEEDS,
    Math.floor(rest / SPEEDS) % 2,
    Math.floor(rest / SPEEDS / 2),
  ];
}
/**
 * 홈런더비 투구 (배팅볼 투수, 오른손): 구종 (0 포심 배팅볼 · 1 이퓨스볼)·투구 폼·구속 단계·코스
 * DERBY + ((폼 × 2 + 구종) × 구속 단계 + 구속) × 81 + 코스 (60000~63239: 가장 큰 타격 수 59818 뒤),
 * 홈런더비에서만 받고 통신으로는 보내지 않음
 */
export const DERBY = 60000;
/** 홈런더비 구종 → 구종 번호 (포심 · 이퓨스볼) */
export const DERBY_TYPES = [0, 6] as const;
export const derbyPitch = (kind: number, zone: number, speed = 2, slot = 0) =>
  DERBY + ((slot * 2 + kind) * SPEEDS + speed) * ZONES + zone;
export const isDerbyPitch = (m: number) =>
  m >= DERBY && m < DERBY + SLOTS * 2 * SPEEDS * ZONES;
/** 홈런더비 투구의 (폼 × 2 + 구종) × 구속 단계 + 구속 */
const derbyIdx = (m: number) => Math.floor((m - DERBY) / ZONES);
/** 홈런더비 구종 (0 포심 배팅볼 · 1 이퓨스볼) */
export const derbyKind = (m: number) => Math.floor(derbyIdx(m) / SPEEDS) % 2;
/** 배팅볼 포심 가운데 구속 (km/h): 실제 홈런더비 배팅볼 투수처럼 약 70mph, 한 단계 2km/h, 팔을 낮출수록 느림 */
export const BP_KMH = 113;
/**
 * 홈런더비 공을 칠 때 더해지는 타구 속도 (km/h): 홈런더비 타자는 맞히려고 줄이지 않고 끝까지 세게 휘두름
 * (실제 홈런더비 홈런 타구는 대개 170~185km/h, 경기보다 셈), 느린 공이라 덜 나가는 것 대신 (배팅볼 포심 기준)
 */
export const DERBY_EV = 14;
/**
 * 홈런더비에서 배트가 공과 같은 높이일 때 발사각 (도, 경기는 16°): 홈런더비 타자는 띄우려고 올려 침 (어퍼 스윙),
 * 정타가 라인드라이브 대신 홈런이 잘 나오는 각도 (25~30°)로
 */
export const DERBY_LAUNCH = 26;
export const typeOf = (m: number) =>
  (isDerbyPitch(m) ? DERBY_TYPES[derbyKind(m)] : unpack(m)[0]) as PitchType;
export const speedOf = (m: number) =>
  isDerbyPitch(m) ? derbyIdx(m) % SPEEDS : unpack(m)[1];
/** 던진 손 (0 우투 · 1 좌투) */
export const throwHandOf = (m: number) =>
  (isDerbyPitch(m) ? 0 : unpack(m)[2]) as Hand;
/** 투구 폼 (0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드) */
export const slotOf = (m: number) =>
  (isDerbyPitch(m)
    ? Math.floor(derbyIdx(m) / SPEEDS / 2)
    : unpack(m)[3]) as Slot;
/** 홈런더비 구속: 배팅볼 포심은 BP_KMH 둘레, 이퓨스볼은 경기의 이퓨스볼과 같음 */
const derbyKmh = (m: number) =>
  derbyKind(m) === 0
    ? BP_KMH + (speedOf(m) - 2) * 2 + SLOT_KMH[slotOf(m)]
    : kmhOf(6, speedOf(m), slotOf(m));
/** 투구 → 구속 (km/h) */
export const pitchKmh = (m: number) =>
  isDerbyPitch(m) ? derbyKmh(m) : kmhOf(typeOf(m), speedOf(m), slotOf(m));
export const zoneOf = (m: number) =>
  isDerbyPitch(m)
    ? (m - DERBY) % ZONES
    : (m - (m >= EXTRA ? EXTRA : PITCH)) % 96;
/** 칸 ↔ 9×9 자리 (줄 0 위 · 8 아래, 칸 0 왼쪽 · 8 오른쪽) */
export const gridZone = (row: number, col: number) => row * GRID + col;
export const gridRow = (zone: number) => Math.floor(zone / GRID);
export const gridCol = (zone: number) => zone % GRID;
/** 한가운데 칸 */
export const MIDDLE = gridZone(4, 4);
/** 보통 투구 (배팅볼은 아님) */
export const isPitch = (m: number) =>
  ((m >= PITCH && m <= LAST_PITCH) || (m >= EXTRA && m <= LAST_EXTRA)) &&
  zoneOf(m) < ZONES;

/** 투구 타이밍 어긋남 (0 딱 맞음 ~ 1) → 구속 단계: 잘 맞을수록 빠르게 (조금씩 들쭉날쭉) */
export function speedFor(miss: number, rnd: () => number = Math.random) {
  const base = miss < 0.15 ? 3.4 : miss < 0.4 ? 2.4 : miss < 0.7 ? 1.4 : 0.6;
  return Math.max(0, Math.min(SPEEDS - 1, Math.round(base + rnd() - 0.5)));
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
) => SWING + ((hand * 3 + kind) * ZONES + aim) * 20 + time;
/** 배트 자리 (9×9 칸) */
export const aimOf = (m: number) => Math.floor((m - SWING) / 20) % ZONES;
export const kindOf = (m: number) =>
  (Math.floor(Math.floor((m - SWING) / 20) / ZONES) % 3) as Kind;
/** 친 손 (0 우타 · 1 좌타) */
export const batHandOf = (m: number) =>
  Math.floor(Math.floor((m - SWING) / 20) / (ZONES * 3)) as Hand;
export const timeOf = (m: number) => (m - SWING) % 20;
export const isSwing = (m: number) =>
  m >= SWING && batHandOf(m) < 2 && timeOf(m) < TIMES;
/** 그 타자의 몸쪽이 몇 칸 (가운데 기준, +면 몸쪽): 우타는 왼쪽 칸, 좌타는 오른쪽 칸 */
export const insideness = (zone: number, swing: number) => {
  const d = (Z0 + Z1) / 2 - gridCol(zone);
  return batHandOf(swing) === 1 ? -d : d;
};
/** 타이밍 칸 → 늦은 ms (빠르면 음수, 0이 공이 존 가운데를 지나는 때) */
export const offsetMs = (time: number) => (time - 9) * STEP_MS;
export const inZone = (zone: number) => {
  const r = gridRow(zone);
  const c = gridCol(zone);
  return r >= Z0 && r <= Z1 && c >= Z0 && c <= Z1;
};
export const clampG = (v: number) => Math.max(0, Math.min(GRID - 1, v));

/** 실투: 투구 타이밍이 이만큼 넘게 어긋나면 가끔 공이 가운데로 몰림 (어긋날수록 잘, 끝까지 어긋나면 40%) */
