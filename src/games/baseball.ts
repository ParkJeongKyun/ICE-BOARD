/*
 * 투수 대 타자 야구 (1회 초·말, 화면과 상관없는 순수 로직): 야수·주루 플레이 없이 공 하나하나의 승부만 (병살·희생플라이·희생번트는 규칙으로)
 * - 쪽: 0 홈 (초에 먼저 던지고 말에 침), 1 원정 (초에 먼저 침). 3아웃이면 공수 교대
 * - 수는 숫자 하나, 투수와 타자가 번갈아:
 *   투구 = PITCH + (((투구 폼 × 2 + 투구 손) × 5 + 구속) × 13 + 구종) × 96 + 코스
 *          (투구 폼 0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드: 놓는 곳·휘는 모양·구속이 다름, 투구 손 0 우투 · 1 좌투,
 *          구종 0 포심 · 1 커브 · 2 슬라이더 · 3 체인지업 · 4 커터 · 5 스위퍼 · 6 이퓨스볼 · 7 포크볼 ·
 *          8 투심 · 9 너클볼 · 10 스플리터 · 11 슬러브 · 12 너클 커브, 구속 0~4 (느림~빠름: 구종마다 ±6km/h),
 *          코스 0~80: 9×9 칸 (줄 × 9 + 칸, 0이 위 왼쪽), 가운데 5×5 (줄·칸 2~6)가 스트라이크존, 둘레 두 겹은 볼)
 *          → 투수가 노린 곳에서 투구 타이밍이 어긋난 만큼 빗나간 '실제로 간 곳' (빗나감은 던진 쪽 화면이 정해 수에 담음),
 *            크게 어긋나면 가끔 존 한가운데로 몰린 실투
 *   타격 = TAKE (안 침) 또는 SWING + ((타격 손 × 3 + 방식) × 81 + 배트 자리) × 20 + 타이밍 칸 (타격 손 0 우타 · 1 좌타)
 *          (방식 0 당겨치기 · 1 밀어치기 · 2 번트, 배트 자리: 같은 9×9 칸, 존 밖까지 위아래·좌우로 옮김,
 *          타이밍 칸 0~18: (칸 − 9) × 10ms만큼 늦음, 9가 공이 존을 지나는 때)
 *   → 타이밍은 타자 화면에서 재서 수로 보내니 통신이 느려도 공정함, 결과는 수에서 정해져 두 쪽이 같음
 * - 결과: 안 치면 존 안은 스트라이크·밖은 볼. 치면 실제 타구처럼 (batted·landing):
 *   1) 맞힘: 타이밍 (방식마다 정타 때·범위), 배트와 공의 높이 차·좌우 차, 코스 → 세기
 *      (못 맞히면 헛스윙, 그중 한 가지만 조금 어긋났으면 60%는 배트에 스쳐 파울: grazed)
 *   2) 타구: 세기·구속 → 타구 속도, 높이 차 → 발사각 (배트가 공보다 아래면 뜬공, 위면 땅볼), 타이밍·코스 → 방향
 *   3) 결과: 뜬공은 비거리가 펜스를 넘으면 홈런, 라인드라이브는 대개 안타, 땅볼은 셀수록 빠져나감, 팝플라이는 아웃, 파울 라인 밖은 파울
 *   당겨치기 (힘): 조금 일찍 (공을 앞에서), 타이밍이 좁고 좌우 한 칸까지, 세게 (장타), 몸쪽 공에 좋고 바깥쪽 끝은 빗맞음
 *   밀어치기 (맞히기): 조금 늦게 (끝까지 보고), 타이밍이 넓고 좌우 두 칸까지, 덜 세게 (단타), 바깥쪽 공에 좋고 몸쪽 끝은 빗맞음
 *   번트: 타이밍은 넉넉, 높이를 맞추면 앞에 굴림 (배트를 눕혀 대니 좌우는 두 칸까지, 두 칸이면 파울이 잘 남)
 *         → 주자가 있고 2아웃 전이면 희생번트 (주자만 한 베이스씩), 아니면 가끔 번트 안타
 *   (몸쪽·바깥쪽, 당기는 쪽은 우타 기준: 좌타는 좌우가 거울처럼 반대)
 *   타구의 흔들림 (속도·각도·방향 조금씩)과 애매한 타구의 안타 여부는 판 기록에서 만든 수 (해시)로 정함 (두 쪽이 늘 같은 결과)
 * - 4볼 볼넷 (밀어내기), 3스트라이크 삼진, 2스트라이크 뒤 파울은 그대로 (번트 파울은 삼진), 주자는 안타 종류만큼 진루
 * - 실책: 아웃이 될 타구를 가끔 놓침 (땅볼 7% · 직선타·뜬공 3% · 팝플라이 1%) → 타자 1루, 주자 한 베이스씩
 * - 2아웃 전 아웃: 1루 주자가 있을 때 땅볼 아웃은 병살이 될 수 있음 (셀수록 잘 됨, 다른 주자는 한 베이스씩),
 *   3루 주자가 있을 때 70m 넘게 뜬 공이 잡히면 희생플라이 (3루 주자만 들어옴). 직선타·팝플라이는 주자가 그대로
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
/** 구종마다 가운데 구속 (km/h): 포심 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 이퓨스볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브 */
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

export type PitchType = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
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
) => PITCH + (((slot * 2 + hand) * SPEEDS + speed) * TYPES + type) * 96 + zone;
/** 가장 큰 보통 투구 수 (언더핸드·좌투·가장 빠름·마지막 구종·마지막 칸) */
const LAST_PITCH = pitchMove(TYPES - 1, ZONES - 1, SPEEDS - 1, 1, SLOTS - 1);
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
  (isDerbyPitch(m)
    ? DERBY_TYPES[derbyKind(m)]
    : Math.floor((m - PITCH) / 96) % TYPES) as PitchType;
export const speedOf = (m: number) =>
  isDerbyPitch(m)
    ? derbyIdx(m) % SPEEDS
    : Math.floor(Math.floor((m - PITCH) / 96) / TYPES) % SPEEDS;
/** 던진 손 (0 우투 · 1 좌투) */
export const throwHandOf = (m: number) =>
  (isDerbyPitch(m)
    ? 0
    : Math.floor(Math.floor((m - PITCH) / 96) / (TYPES * SPEEDS)) % 2) as Hand;
/** 투구 폼 (0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드) */
export const slotOf = (m: number) =>
  (isDerbyPitch(m)
    ? Math.floor(derbyIdx(m) / SPEEDS / 2)
    : Math.floor(Math.floor((m - PITCH) / 96) / (TYPES * SPEEDS * 2))) as Slot;
/** 홈런더비 구속: 배팅볼 포심은 BP_KMH 둘레, 이퓨스볼은 경기의 이퓨스볼과 같음 */
const derbyKmh = (m: number) =>
  derbyKind(m) === 0
    ? BP_KMH + (speedOf(m) - 2) * 2 + SLOT_KMH[slotOf(m)]
    : kmhOf(6, speedOf(m), slotOf(m));
/** 투구 → 구속 (km/h) */
export const pitchKmh = (m: number) =>
  isDerbyPitch(m) ? derbyKmh(m) : kmhOf(typeOf(m), speedOf(m), slotOf(m));
export const zoneOf = (m: number) =>
  isDerbyPitch(m) ? (m - DERBY) % ZONES : (m - PITCH) % 96;
/** 칸 ↔ 9×9 자리 (줄 0 위 · 8 아래, 칸 0 왼쪽 · 8 오른쪽) */
export const gridZone = (row: number, col: number) => row * GRID + col;
export const gridRow = (zone: number) => Math.floor(zone / GRID);
export const gridCol = (zone: number) => zone % GRID;
/** 한가운데 칸 */
export const MIDDLE = gridZone(4, 4);
/** 보통 투구 (배팅볼은 아님) */
export const isPitch = (m: number) =>
  m >= PITCH && m <= LAST_PITCH && zoneOf(m) < ZONES;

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
const insideness = (zone: number, swing: number) => {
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
const clampG = (v: number) => Math.max(0, Math.min(GRID - 1, v));

/** 실투: 투구 타이밍이 이만큼 넘게 어긋나면 가끔 공이 가운데로 몰림 (어긋날수록 잘, 끝까지 어긋나면 40%) */
const HANG_FROM = 0.5;
const HANG_RATE = 0.8;

/**
 * 투구가 빗나감: 노린 칸에서 투구 타이밍 어긋남 (0 딱 맞음 ~ 1 크게 어긋남)만큼 무작위로 벗어난 칸
 * 휘는 공 (커브·슬라이더 등)은 조금 더, 너클볼은 가장 많이 벗어남 (타이밍이 딱 맞아도 늘 조금은 빗나감). rnd는 0~1 (던지는 쪽 화면이 한 번 정해 수에 담음: 두 쪽이 같은 결과)
 * 크게 어긋나면 가끔 실투: 노린 곳과 상관없이 존 한가운데 (조금 높게)로 몰림 (실제 야구에서 맞아 나가는 공)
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
  if (m > HANG_FROM && rnd() < (m - HANG_FROM) * HANG_RATE)
    return gridZone(rnd() < 0.6 ? 3 : 4, 3 + Math.floor(rnd() * 3));
  // 너클볼은 회전이 없어 던진 사람도 어디로 갈지 잘 모름: 가장 크게 빗나감
  const reach = m * (type === 0 ? 2.6 : type === KNUCKLE ? 4.2 : 3.2);
  const ang = rnd() * Math.PI * 2;
  const dist = reach * (0.5 + 0.5 * rnd());
  return gridZone(
    clampG(Math.round(gridRow(zone) + Math.sin(ang) * dist)),
    clampG(Math.round(gridCol(zone) + Math.cos(ang) * dist))
  );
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
  | 'strikeout'
  /** 희생번트: 타자는 아웃, 주자는 한 베이스씩 */
  | 'sac'
  /** 병살: 타자와 1루 주자가 아웃, 다른 주자는 한 베이스씩 */
  | 'dp'
  /** 희생플라이: 타자는 아웃, 3루 주자가 들어옴 */
  | 'sacfly'
  /** 실책: 잡을 공을 놓쳐 타자는 1루, 주자는 한 베이스씩 (안타는 아님) */
  | 'error';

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
  /** 쪽마다 잡은 삼진 수 (0 홈 · 1 원정, 낫아웃도 삼진) */
  ks: [number, number];
  moves: number[];
  result: Side | 'draw' | null;
  reason: string | null;
  /** 마지막 승부: 투구 (피치 클락 위반이면 CLOCK)·타격·결과·이번에 난 점수 */
  last: {
    pitch: number;
    swing: number;
    outcome: Outcome;
    scored: number;
    /** 배트에 맞은 타구 (헛스윙·지켜봄·볼넷이면 null): 화면이 이 값대로 공을 날림 */
    ball: Batted | null;
    /**
     * 포수가 공을 놓침 (주자가 있거나 3스트라이크일 때만): wp 폭투 (투수가 잘못 던짐) · pb 포일 (너클볼을 포수가 놓침)
     * 주자는 한 베이스씩, 3스트라이크면 낫아웃 (dropped: 1루가 비었거나 2아웃이면 타자가 1루로)
     */
    wild?: 'wp' | 'pb';
    dropped?: boolean;
  } | null;
  /** 홈런더비 한 라운드 (없으면 보통 경기): 원정 (1)이 치고 홈 (0) 배팅볼 투수가 던짐 */
  derby?: Derby;
};

/**
 * 홈런더비 한 라운드 (메이저리그 2026 규칙): 정해진 스윙 수 안에서 홈런 수를 셈
 * 휘두른 공만 셈 (지켜본 공은 안 셈), 파울·헛스윙·안타도 스윙 하나, 아웃·볼카운트·주자는 없음
 * 마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 침, 뒤에 치는 사람은 앞 사람을 넘기면 바로 끝 (beat)
 */
export type Derby = {
  /** 이 라운드 스윙 수 (1라운드 20 · 준결승·결승 15 · 동점 승부 3) */
  swings: number;
  /** 휘두른 수 */
  used: number;
  homers: number;
  /** 가장 멀리 친 홈런 (m, 1라운드 동점은 이것으로) */
  longest: number;
  /** 넘겨야 할 홈런 수 (앞에 친 상대 기록, 넘기면 바로 끝), 없으면 null */
  beat: number | null;
  /** 마지막 스윙 홈런 뒤 이어 치기 (동점 승부는 없음) */
  extend: boolean;
};

/** 이 판이 시작한 모습 (기록을 처음부터 다시 둘 때): 홈런더비면 같은 라운드의 처음 */
export const startOf = (g: Baseball): Baseball =>
  g.derby
    ? newDerbyRound(g.derby.swings, g.derby.beat, g.derby.extend)
    : newBaseball();

/** 홈런더비 새 라운드 */
export const newDerbyRound = (
  swings: number,
  beat: number | null = null,
  extend = true
): Baseball => ({
  ...newBaseball(),
  derby: { swings, used: 0, homers: 0, longest: 0, beat, extend },
});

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
  ks: [0, 0],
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

/** 판 기록에서 만든 0~1 수 (두 쪽이 늘 같게): 같은 승부라도 쓰임 (salt)마다 다른 수 */
function roll(n: number, pitch: number, swing: number, salt = 0) {
  let h =
    (n * 2654435761) ^ (pitch * 97 + 7) ^ (swing * 131 + 3) ^ (salt * 40503);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * 배트에 맞은 타구: 타구 속도 (km/h), 발사각 (도, 위로 +), 방향 (도, 0 가운데 · + 당기는 쪽 · − 미는 쪽, ±45 밖은 파울),
 * 비거리 (m, 뜬공), 맞힌 세기 (0~1)
 */
export type Batted = {
  ev: number;
  la: number;
  spray: number;
  dist: number;
  power: number;
};

/** 방식마다 정타 때 (ms, 늦으면 +): 당겨치기는 공을 앞에서 (조금 일찍), 밀어치기는 끝까지 보고 (조금 늦게) */
const IDEAL = [-20, 20, 0];
/** 방식마다 타이밍 범위 (ms): 이 안이면 정타 · 잘 맞음 · 빗맞음, 밖이면 못 맞힘 (당겨치기는 좁고 밀어치기는 넓음) */
const WINDOW = [
  [15, 35, 70],
  [25, 50, 90],
  [90, 90, 90],
];
/** 타이밍 범위를 늘리는 기준 구속 (km/h): 홈런더비 공은 이보다 느린 만큼 범위가 넓음 */
const WINDOW_KMH = 145;
/**
 * 이 공의 타이밍 범위 (ms): 홈런더비 공은 느린 만큼 넓게 (공이 느리면 맞는 구간을 지나는 시간이 길어 실제로도 타이밍 여유가 큼,
 * 배팅볼 포심 113km/h는 약 1.3배, 이퓨스볼은 약 1.8배), 경기의 공은 그대로 (온라인 규칙이 바뀌지 않게)
 */
const windowOf = (kind: number, pitch: number) => {
  if (!isDerbyPitch(pitch)) return WINDOW[kind];
  const k = Math.max(1, WINDOW_KMH / pitchKmh(pitch));
  return WINDOW[kind].map((v) => v * k);
};
/**
 * 스윙 타이밍 (보여 주기용, 판정과 같은 기준): 정타 때보다 몇 ms 늦었는지 (− 빠름)와 등급
 * (0 정타 · 1 잘 맞음 · 2 빗맞음 · 3 못 맞힘), 안 휘둘렀으면 null
 */
export function swingTiming(pitch: number, swing: number) {
  if (swing === TAKE) return null;
  const kind = kindOf(swing);
  const late = offsetMs(timeOf(swing)) - IDEAL[kind];
  const w = windowOf(kind, pitch);
  const e = Math.abs(late);
  return { late, grade: e <= w[0] ? 0 : e <= w[1] ? 1 : e <= w[2] ? 2 : 3 };
}

/** 배트 높이 (공보다 아래 +, 위 −) → 발사각 (도): 공 밑을 치면 뜨고, 위를 치면 땅볼 */
const LAUNCH: Record<number, number> = {
  [-2]: -28,
  [-1]: -6,
  0: 16,
  1: 32,
  2: 60,
};
/** 발사각 흔들림 (도, ±절반): 같은 줄로 맞혀도 라인드라이브부터 뜬공까지 넓게 (실제 정타도 각도가 퍼짐) */
const LAUNCH_SPREAD: Record<number, number> = {
  [-2]: 14,
  [-1]: 18,
  0: 30,
  1: 18,
  2: 14,
};
/** 구종마다 발사각 쏠림 (도): 가라앉는 공 (체인지업·포크볼·투심·스플리터)은 땅볼이 잘 나오고, 포심은 조금 뜸 */
const SINK = [3, 0, 0, -6, 0, 0, 0, -6, -6, 0, -6, 0, 0];
/** 외야 펜스까지 (m): 가운데 122 (400ft), 파울 라인 쪽 100 (330ft), 메이저리그 구장 크기쯤 */
export const fenceAt = (spray: number) =>
  122 - 22 * (Math.min(45, Math.abs(spray)) / 45) ** 1.5;
/**
 * 발사각마다 비거리 비율 (가장 멀리 가는 28~32°를 1로): 실제 타구 (Statcast)처럼 낮은 라인드라이브는 훨씬 짧고,
 * 높이 뜬 공은 천천히 짧아짐 (100mph 기준 10° 약 67m · 15° 85m · 20° 101m · 25° 115m · 28° 122m · 45° 98m · 50° 81m)
 */
/** 타구 속도 1km/h마다 늘어나는 비거리 (m) */
export const CARRY_PER_KMH = 0.95;
const CARRY: [number, number][] = [
  [0, 0],
  [5, 0.35],
  [10, 0.55],
  [15, 0.7],
  [20, 0.83],
  [25, 0.94],
  [28, 1],
  [32, 1],
  [36, 0.97],
  [40, 0.91],
  [45, 0.8],
  [50, 0.66],
  [55, 0.52],
  [60, 0.38],
  [70, 0.15],
  [80, 0],
];
const carryRatio = (la: number) => {
  if (la <= 0 || la >= 80) return 0;
  const i = CARRY.findIndex(([a]) => a > la);
  const [a0, r0] = CARRY[i - 1];
  const [a1, r1] = CARRY[i];
  return r0 + ((r1 - r0) * (la - a0)) / (a1 - a0);
};
/**
 * 뜬공 비거리 (m): 실제 타구처럼 (공기 저항 포함) 161km/h (100mph)·28°면 122m (400ft),
 * 타구 속도 1km/h에 0.95m (실제처럼 1mph에 약 5ft), 발사각마다 비율 (CARRY)
 */
export const carryOf = (ev: number, la: number) =>
  Math.max(0, 122 + (ev - 161) * CARRY_PER_KMH) * carryRatio(la);

/**
 * 맞혔는지와 타구 (못 맞히면 null). 같은 수면 늘 같은 타구 (두 화면이 같음)
 * 1) 타이밍: 방식마다 정타 때·범위 (IDEAL·WINDOW)
 * 2) 높이: 배트와 공의 줄 차이 (세 줄이면 헛스윙), 같은 줄이 가장 세고 한 줄은 조금, 두 줄은 빗맞음
 * 3) 좌우: 칸 차이 (세 칸이면 헛스윙), 당겨치기는 한 칸까지, 밀어치기는 두 칸까지 배트 안 (배트를 길게 씀)
 * 4) 코스: 몸쪽 공은 당겨치기가, 바깥쪽 공은 밀어치기가 잘 맞고, 반대면 빗맞음 (당겨친 바깥쪽 공은 힘없이 굴러감)
 * 5) 볼을 치면 조금 약함
 * 세기 → 타구 속도 (빠른 공일수록 맞으면 더 세게, 당겨치기는 더 세고 밀어치기는 덜), 높이 → 발사각, 타이밍·코스 → 방향
 * 번트: 타이밍은 넉넉하고 높이가 중요 (같은 줄이면 잘 댐), 배트를 눕혀 대니 좌우는 두 칸까지 (두 칸이면 배트 끝에 맞아 옆으로), 힘없이 앞에 굴러감
 */
/** 아깝게 빗나간 스윙: 타이밍이 범위를 이만큼 (ms) 넘었거나, 배트가 한 줄·한 칸 더 (세 줄·세 칸) 어긋났을 때 */
const NEAR_MS = 30;
/** 그중 이만큼은 배트에 스쳐 파울 (나머지는 헛스윙) */
const GRAZE = 0.6;

/**
 * 스친 파울: 못 맞힌 스윙 가운데 한 가지 (타이밍·높이·좌우)만 조금 어긋난 것은 60% 배트에 스침
 * 힘없이 옆·뒤로 빗나가는 파울 타구 (스치지 않았으면 null, 번트는 따로)
 */
export function grazed(pitch: number, swing: number, n: number): Batted | null {
  if (swing === TAKE) return null;
  const kind = kindOf(swing);
  if (kind === BUNT) return null;
  const zone = zoneOf(pitch);
  const aim = aimOf(swing);
  const dy = Math.abs(gridRow(aim) - gridRow(zone));
  const dx = Math.abs(gridCol(aim) - gridCol(zone));
  const e = Math.abs(offsetMs(timeOf(swing)) - IDEAL[kind]);
  const w = windowOf(kind, pitch)[2];
  if (e > w + NEAR_MS || dy > 3 || dx > 3) return null;
  const off = [e > w, dy === 3, dx === 3].filter(Boolean).length;
  if (off !== 1) return null;
  const r = (salt: number) => roll(n, pitch, swing, salt);
  if (r(9) >= GRAZE) return null;
  return {
    ev: 50 + r(10) * 30,
    // 뒤로 높이 뜨거나 발 앞에 꽂히고, 옆으로 크게 (파울 라인 밖)
    la: r(11) < 0.5 ? 55 + r(12) * 20 : -25,
    spray: (r(13) < 0.5 ? -1 : 1) * (50 + r(14) * 25),
    dist: 0,
    power: 0.05,
  };
}

export function batted(pitch: number, swing: number, n: number): Batted | null {
  if (swing === TAKE) return null;
  const kind = kindOf(swing);
  const zone = zoneOf(pitch);
  const aim = aimOf(swing);
  const dy = gridRow(aim) - gridRow(zone);
  const dx = Math.abs(gridCol(aim) - gridCol(zone));
  const off = offsetMs(timeOf(swing));
  const late = off - IDEAL[kind];
  const w = windowOf(kind, pitch);
  const e = Math.abs(late);
  const tq = e <= w[0] ? 3 : e <= w[1] ? 2 : e <= w[2] ? 1 : 0;
  if (tq === 0 || Math.abs(dy) >= 3 || dx >= 3) return null;
  const r = (salt: number) => roll(n, pitch, swing, salt);
  // 몸쪽이 몇 칸 (+ 몸쪽): 타자 손 기준
  const ins = insideness(zone, swing);
  if (kind === BUNT) {
    // 번트는 높이 두 줄이면 못 댐 (좌우 세 칸은 위에서 이미 헛스윙)
    if (Math.abs(dy) >= 2) return null;
    const ev = 35 + r(1) * 25;
    const la = dy === 0 ? -18 + r(2) * 10 : dy > 0 ? 45 + r(2) * 20 : -35;
    // 좌우 두 칸 (배트 끝)에 맞으면 옆으로 크게 빗나감: 절반쯤은 파울 라인 밖 (45° 넘음)
    const spray =
      dx === 2 ? (r(3) < 0.5 ? -1 : 1) * (30 + r(7) * 30) : (r(3) - 0.5) * 50;
    return { ev, la, spray, dist: 0, power: 0.1 };
  }
  const timing = [0, 0.65, 0.88, 1][tq];
  const sweet =
    dx === 0
      ? 1
      : dx === 1
        ? kind === PULL
          ? 0.9
          : 0.95
        : kind === PULL
          ? 0.55
          : 0.82;
  const height = [1, 0.95, 0.6][Math.abs(dy)];
  // 코스: 맞는 쪽이면 조금 더, 반대 끝이면 빗맞음
  const course =
    kind === PULL
      ? ins >= 1
        ? 1.06
        : ins <= -2
          ? 0.7
          : 1
      : ins <= -1
        ? 1.04
        : ins >= 2
          ? 0.7
          : 1;
  const ball = inZone(zone) ? 1 : 0.85;
  const power = Math.min(1, timing * sweet * height * course * ball);
  const ev =
    60 +
    power * 100 +
    (isDerbyPitch(pitch)
      ? DERBY_EV + (pitchKmh(pitch) - BP_KMH) * 0.3
      : (pitchKmh(pitch) - 130) * 0.3) +
    (kind === PULL ? 6 : -14) +
    (r(1) - 0.5) * 10;
  const la =
    (isDerbyPitch(pitch) && dy === 0 ? DERBY_LAUNCH : LAUNCH[dy]) +
    SINK[typeOf(pitch)] +
    (r(2) - 0.5) * LAUNCH_SPREAD[dy];
  // 방향: 당겨치면 당기는 쪽, 밀면 미는 쪽, 정타 때보다 일찍 칠수록 당겨지고 늦을수록 밀림, 몸쪽 공일수록 당겨짐
  const spray =
    (kind === PULL ? 20 : -18) - late * 0.4 + ins * 3 + (r(3) - 0.5) * 8;
  return { ev, la, spray, dist: carryOf(ev, la), power };
}

/** 타구 → 결과 (수비는 없지만 실제 타구처럼: 세게 뜬 공은 홈런, 라인드라이브는 안타, 땅볼은 대개 아웃) */
function landing(b: Batted, rr: (salt: number) => number) {
  const { ev, la, spray, dist } = b;
  const r = rr(4);
  if (Math.abs(spray) > 45) return 'foul';
  // 뜬공이 너무 높으면 (팝플라이) 대개 아웃, 가끔 뒤로 넘어가 파울
  if (la >= 50) return r < 0.85 ? 'out' : 'foul';
  if (la < 10) {
    // 땅볼: 셀수록 내야를 빠져나감, 파울 라인 쪽으로 세게 가면 2루타
    if (ev >= 155)
      return r < 0.55
        ? Math.abs(spray) > 30 && rr(5) < 0.3
          ? 'double'
          : 'single'
        : 'out';
    if (ev >= 135) return r < 0.35 ? 'single' : 'out';
    if (ev >= 115) return r < 0.15 ? 'single' : 'out';
    return r < 0.06 ? 'single' : 'out';
  }
  // 펜스를 넘는 공은 발사각과 상관없이 홈런 (아주 센 라인드라이브도 넘어감: 화면의 타구도 이 거리만큼 날아감)
  // 10° 아래 땅볼·50° 넘는 팝플라이는 펜스까지 못 감
  const fence = fenceAt(spray);
  if (dist >= fence) return 'homer';
  if (la < 25) {
    // 라인드라이브: 세면 장타
    if (ev >= 150)
      return r < 0.48
        ? 'single'
        : r < 0.75
          ? 'double'
          : r < 0.78
            ? 'triple'
            : 'out';
    if (ev >= 130) return r < 0.62 ? 'single' : r < 0.7 ? 'double' : 'out';
    if (ev >= 110) return r < 0.5 ? 'single' : 'out';
    return r < 0.3 ? 'single' : 'out';
  }
  // 뜬공: 펜스 앞이면 장타 또는 뜬공 아웃 (넘으면 위에서 홈런)
  if (dist >= fence - 10)
    return r < 0.5
      ? 'double'
      : r < 0.6 && Math.abs(spray) < 30
        ? 'triple'
        : 'out';
  if (dist >= 70) return r < 0.15 ? 'single' : 'out';
  return r < 0.3 ? 'single' : 'out';
}

/**
 * 승부 결과와 타구: 안 치면 존 안 스트라이크·밖 볼, 못 맞히면 헛스윙
 * 번트를 잘 대면 주자가 있고 2아웃 전이면 희생번트 (가끔 모두 살아 번트 안타), 아니면 낮은 확률로 번트 안타
 * (2스트라이크 번트 파울은 삼진: settle에서)
 */
export function judgePitch(
  g: Pick<Baseball, 'bases' | 'outs'>,
  pitch: number,
  swing: number,
  n: number
): { outcome: Exclude<Outcome, 'walk' | 'strikeout'>; ball: Batted | null } {
  if (swing === TAKE)
    return { outcome: inZone(zoneOf(pitch)) ? 'strike' : 'ball', ball: null };
  const b = batted(pitch, swing, n);
  if (!b) {
    // 아깝게 빗나가면 배트에 스쳐 파울 (2스트라이크 뒤에도 카운트 그대로)
    const g = grazed(pitch, swing, n);
    return g ? { outcome: 'foul', ball: g } : { outcome: 'whiff', ball: null };
  }
  const rr = (salt: number) => roll(n, pitch, swing, salt);
  if (kindOf(swing) === BUNT) {
    // 높이가 한 줄 어긋나면 파울이나 번트 뜬공
    if (b.la > 30) return { outcome: rr(4) < 0.5 ? 'out' : 'foul', ball: b };
    if (b.la < -30) return { outcome: 'foul', ball: b };
    // 배트 끝에 맞아 파울 라인 밖으로
    if (Math.abs(b.spray) > 45) return { outcome: 'foul', ball: b };
    // 볼을 대면 파울이 잘 남
    if (!inZone(zoneOf(pitch)) && rr(5) < 0.4)
      return { outcome: 'foul', ball: b };
    const runners = g.bases.some(Boolean) && g.outs < 2;
    if (runners) return { outcome: rr(4) < 0.1 ? 'single' : 'sac', ball: b };
    return { outcome: rr(4) < 0.22 ? 'single' : 'out', ball: b };
  }
  const outcome = landing(b, rr);
  // 실책: 잡을 공을 놓쳐 타자가 삼 (병살·희생플라이보다 먼저: 놓친 공으로는 아웃을 못 잡음)
  if (outcome === 'out' && rr(15) < errorRate(b))
    return { outcome: 'error', ball: b };
  if (outcome === 'out' && g.outs < 2) {
    // 병살: 1루 주자가 있을 때 땅볼 아웃, 셀수록 내야수가 빨리 잡아 잘 됨
    if (
      b.la < 10 &&
      g.bases[0] &&
      rr(6) < (b.ev >= 135 ? 0.7 : b.ev >= 110 ? 0.5 : 0.3)
    )
      return { outcome: 'dp', ball: b };
    // 희생플라이: 3루 주자가 있을 때 멀리 (70m 넘게) 뜬 공이 잡히면 늘 들어옴 (직선타·팝플라이는 못 들어옴)
    if (b.la >= 25 && b.la < 50 && g.bases[2] && b.dist >= 70)
      return { outcome: 'sacfly', ball: b };
  }
  return { outcome, ball: b };
}

/**
 * 실책: 아웃이 될 타구를 수비가 놓칠 확률. 실제 야구처럼 땅볼 (잡고 던질 게 많음)이 가장 잦고,
 * 직선타·뜬공은 드물고 팝플라이는 거의 없음 (실제보다 조금 후하게: 사람 타자가 너무 어렵지 않게)
 */
const ERROR_RATE = { ground: 0.07, air: 0.03, pop: 0.01 };
const errorRate = (b: Batted) =>
  b.la < 10 ? ERROR_RATE.ground : b.la >= 50 ? ERROR_RATE.pop : ERROR_RATE.air;

/**
 * 투수 직선타: 가운데 (투수 쪽 ±8°)로 낮고 세게 (발사각 2~6°, 120km/h 이상) 간 아웃은 투수가 잡음
 * (화면에서 공이 마운드 앞에서 멈춤, 글은 '투수 직선타'). 이보다 높은 라인드라이브는 투수 머리 위로 지나가
 * (마운드에서 3m 넘게) 내야수·외야수가 잡음. 결과 (아웃)는 같고 보여 주는 것만 다름
 */
export const comebacker = (b: Batted) =>
  b.la >= 2 && b.la <= 6 && b.ev >= 120 && Math.abs(b.spray) <= 8;

/**
 * 포수가 공을 놓칠 확률 (안 친 공·헛스윙): 존에서 멀리 빠진 공, 바닥에 꽂히는 맨 아래 줄, 타이밍 막대 빨간 쪽에서 던진 공
 * (가장 느린 구속 단계: 막대 끝에서 멈추면 나옴)일수록 잦음, 너클볼은 흔들려서 포수가 자주 놓침 (실제 너클볼 투수의 포일처럼)
 */
export function wildChance(pitch: number) {
  const zone = zoneOf(pitch);
  const row = gridRow(zone);
  const col = gridCol(zone);
  const out = Math.max(
    Math.max(0, 2 - row, row - 6),
    Math.max(0, 2 - col, col - 6)
  );
  const speed = speedOf(pitch);
  const p =
    [0.004, 0.015, 0.05][out] +
    (row === GRID - 1 ? 0.05 : 0) +
    (speed === 0 ? 0.06 : speed === 1 ? 0.02 : 0) +
    (typeOf(pitch) === KNUCKLE ? 0.12 : 0);
  return Math.min(0.3, p);
}

/** 결과만 (규칙 약속·테스트용, 주자 없는 0아웃 기준) */
export function judge(pitch: number, swing: number, n: number) {
  return judgePitch({ bases: [false, false, false], outs: 0 }, pitch, swing, n)
    .outcome;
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

/** 희생번트: 주자만 한 베이스씩 (타자는 아웃) */
function sacrifice(bases: Baseball['bases']) {
  const [a, b, c] = bases;
  const next: Baseball['bases'] = [false, a, b];
  return { bases: next, scored: c ? 1 : 0 };
}

/** 병살: 1루 주자는 아웃, 2루·3루 주자는 한 베이스씩 (3루 주자 점수는 세 번째 아웃이 아닐 때만: settle에서) */
function doublePlay(bases: Baseball['bases']) {
  const [, b, c] = bases;
  const next: Baseball['bases'] = [false, false, b];
  return { bases: next, scored: c ? 1 : 0 };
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
    // 홈런더비는 홈런더비 투구만 (피치 클락도 없음)
    if (g.derby) {
      if (!isDerbyPitch(m)) return null;
      return { ...g, pending: m, moves };
    }
    // 피치 클락 위반: 안 던졌으니 타자는 지켜본 셈, 볼 하나
    if (m === CLOCK) return settle(g, moves, CLOCK, TAKE, 'ball', null);
    if (!isPitch(m)) return null;
    const pitches: Baseball['pitches'] = [...g.pitches];
    pitches[pitcher(g)]++;
    return { ...g, pending: m, pitches, moves };
  }
  if (m !== TAKE && !isSwing(m)) return null;
  if (g.derby) {
    // 홈런더비는 번트가 없음
    if (m !== TAKE && kindOf(m) === BUNT) return null;
    return derbySwing(g, g.derby, moves, g.pending, m);
  }
  const { outcome, ball } = judgePitch(g, g.pending, m, moves.length);
  return settle(g, moves, g.pending, m, outcome, ball);
}

/** 홈런더비 한 공: 휘둘렀으면 스윙 하나, 홈런이면 홈런 수·가장 먼 거리, 라운드가 끝나면 result 1 (친 쪽) */
function derbySwing(
  g: Baseball,
  d: Derby,
  moves: number[],
  pitch: number,
  m: number
): Baseball {
  let { outcome, ball } = judgePitch(g, pitch, m, moves.length);
  // 수비 실책은 없음 (홈런이 아니면 모두 같음): 놓친 공도 그냥 아웃으로 보여 줌
  if (outcome === 'error') outcome = 'out';
  const swung = m !== TAKE;
  const homer = outcome === 'homer';
  const next: Derby = {
    ...d,
    used: d.used + (swung ? 1 : 0),
    homers: d.homers + (homer ? 1 : 0),
    longest: homer && ball ? Math.max(d.longest, ball.dist) : d.longest,
  };
  // 끝: 앞 사람을 넘김, 스윙을 다 씀 (마지막이 홈런이면 홈런이 아닐 때까지 이어 침)
  const over =
    (next.beat !== null && next.homers > next.beat) ||
    (swung && next.used >= next.swings && !(homer && next.extend));
  return {
    ...g,
    pending: null,
    moves,
    derby: next,
    result: over ? 1 : null,
    reason: over ? '라운드 끝' : null,
    last: { pitch, swing: m, outcome, scored: 0, ball },
  };
}

/** 한 승부 끝: 볼카운트·아웃·주자·점수·공수 교대·끝 */
function settle(
  g: Baseball,
  moves: number[],
  pitch: number,
  m: number,
  judged: Exclude<Outcome, 'walk' | 'strikeout'>,
  ball: Batted | null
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
      // 2스트라이크 번트 파울은 삼진 (실제 규칙)
      else if (m !== TAKE && kindOf(m) === BUNT) {
        outcome = 'strikeout';
        outs++;
        next = true;
      }
      break;
    case 'out':
      outs++;
      next = true;
      break;
    case 'sac':
      // 희생번트: 타자는 아웃, 주자는 한 베이스씩 (3루 주자는 들어옴)
      outs++;
      ({ bases, scored } = sacrifice(bases));
      next = true;
      break;
    case 'dp':
      // 병살: 아웃 둘, 세 번째 아웃이 되면 그 사이 들어온 점수는 없음 (실제 규칙: 포스 아웃으로 끝난 회)
      outs += 2;
      ({ bases, scored } = doublePlay(bases));
      if (outs >= 3) scored = 0;
      next = true;
      break;
    case 'sacfly':
      // 희생플라이: 타자는 아웃, 3루 주자만 들어옴 (1·2루 주자는 그대로)
      outs++;
      scored = 1;
      bases = [bases[0], bases[1], false];
      next = true;
      break;
    case 'error':
      // 실책: 타자는 1루, 주자는 한 베이스씩 (안타처럼 나가지만 안타는 아님)
      ({ bases, scored } = advance(bases, 1));
      next = true;
      break;
    default: {
      const k = { single: 1, double: 2, triple: 3, homer: 4 }[outcome];
      ({ bases, scored } = advance(bases, k));
      next = true;
    }
  }
  // 포수가 공을 놓침 (안 친 공·헛스윙, 볼넷은 빼고): 주자가 있으면 한 베이스씩, 3스트라이크면 낫아웃
  // 주자도 없고 3스트라이크도 아니면 놓쳐도 바뀌는 게 없어서 없던 일로 (실제 기록도 그렇게)
  let wild: 'wp' | 'pb' | undefined;
  let dropped = false;
  if (
    pitch !== CLOCK &&
    (m === TAKE || judged === 'whiff') &&
    outcome !== 'walk' &&
    roll(moves.length, pitch, m, 21) < wildChance(pitch)
  ) {
    // 낫아웃: 1루가 비었거나 2아웃이면 타자가 1루로 뜀 (삼진은 그대로 기록, 아웃은 아님)
    dropped = outcome === 'strikeout' && (!g.bases[0] || g.outs === 2);
    const runners = bases.some(Boolean);
    if (runners || dropped) {
      wild = typeOf(pitch) === KNUCKLE ? 'pb' : 'wp';
      if (runners) {
        scored += bases[2] ? 1 : 0;
        bases = [false, bases[0], bases[1]];
      }
      if (dropped) {
        outs--;
        bases = [true, bases[1], bases[2]];
      }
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
    ks:
      outcome === 'strikeout'
        ? pitcher(g) === 0
          ? [g.ks[0] + 1, g.ks[1]]
          : [g.ks[0], g.ks[1] + 1]
        : g.ks,
    moves,
    result,
    reason,
    last: {
      pitch,
      swing: m,
      outcome,
      scored,
      ball,
      ...(wild ? { wild, ...(dropped ? { dropped } : {}) } : {}),
    },
  };
}

/**
 * 쪽마다 이 판에서 본 것: 친 손 (그 쪽의 마지막 스윙)과 마지막으로 던진 공 (손·폼을 알 수 있음) [홈, 원정],
 * 아직 없으면 null (공수가 바뀌어도 쪽끼리 섞이지 않게)
 */
export function seenBySide(g: Baseball) {
  const bats: [number | null, number | null] = [null, null];
  const pitch: [number | null, number | null] = [null, null];
  let s = startOf(g);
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
