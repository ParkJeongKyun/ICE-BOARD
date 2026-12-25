/*
 * 투수 대 타자 야구 (1회 초·말, 화면과 상관없는 순수 로직): 주루 플레이 없이 공 하나하나의 승부 (아웃은 수비 자리로 정함) (병살·희생플라이·희생번트는 규칙으로)
 * - 쪽: 0 홈 (초에 먼저 던지고 말에 침), 1 원정 (초에 먼저 침). 3아웃이면 공수 교대
 * - 수는 숫자 하나, 투수와 타자가 번갈아:
 *   투구 = PITCH | 폼·손·구속·구종·코스 비트 칸 (moves.ts 맨 위 표)
 *          (투구 폼 0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드: 놓는 곳·휘는 모양·구속이 다름, 투구 손 0 우투 · 1 좌투,
 *          구종 0 포심 · 1 커브 · 2 슬라이더 · 3 체인지업 · 4 커터 · 5 스위퍼 · 6 이퓨스볼 · 7 포크볼 ·
 *          8 투심 · 9 너클볼 · 10 스플리터 · 11 슬러브 · 12 너클 커브 · 13 파워 커브 · 14 슬로 커브 · 15 12-6 커브 · 16 요요 커브 ·
 *          17 서클 체인지업 · 18 싱커 · 19 슈트 · 20 자이로 슬라이더 · 21 스크류볼 · 22 팜볼 · 23 벌컨 체인지업, 구속 0~4 (느림~빠름: 구종마다 ±6km/h),
 *          코스 0~80: 9×9 칸 (줄 × 9 + 칸, 0이 위 왼쪽), 가운데 5×5 (줄·칸 2~6)가 스트라이크존, 둘레 두 겹은 볼)
 *          → 투수가 노린 곳에서 투구 타이밍이 어긋난 만큼 빗나간 '실제로 간 곳' (빗나감은 던진 쪽 화면이 정해 수에 담음),
 *            크게 어긋나면 가끔 존 한가운데로 몰린 실투
 *   타격 = TAKE (안 침) 또는 SWING | 타격 손·방식·배트 자리·타이밍 칸 비트 칸 (타격 손 0 우타 · 1 좌타)
 *          (방식 0 당겨치기 · 1 밀어치기 · 2 번트, 배트 자리: 같은 9×9 칸, 존 밖까지 위아래·좌우로 옮김,
 *          타이밍 칸 0~22: (칸 − 11) × 10ms만큼 늦음, 11이 공이 존을 지나는 때, ±110ms)
 *   → 타이밍은 타자 화면에서 재서 수로 보내니 통신이 느려도 공정함, 결과는 수에서 정해져 두 쪽이 같음
 * - 결과: 안 치면 존 안은 스트라이크·밖은 볼. 치면 실제 타구처럼 (batted·fielding):
 *   1) 맞힘: 타이밍 (방식마다 정타 때·범위, 기록 칸 끝은 헛스윙), 배트와 공의 높이 차·좌우 차, 코스 → 세기
 *      (못 맞히면 헛스윙, 그중 한 가지만 조금 어긋났으면 60%는 배트에 스쳐 파울: grazed)
 *   2) 타구: 세기·구속 → 타구 속도, 높이 차 → 발사각 (배트가 공보다 아래면 뜬공, 위면 땅볼), 타이밍·코스 → 방향
 *   3) 결과: 타구가 가는 곳과 수비 자리 (FIELDERS: 투수·내야 4·외야 3)로 정함. 뜬공·직선타는 떨어지는 곳까지 체공 시간 안에
 *      뛰어가면 아웃 (낮은 직선타는 내야수 옆을 지날 때 손이 닿으면), 땅볼은 내야수가 길목을 막고 1루 송구가 타자보다 빠르면 아웃,
 *      비거리가 펜스를 넘으면 홈런, 팝플라이는 대개 아웃 (같은 세기라도 수비 정면은 아웃, 사이로 가면 안타)
 *      파울 라인 밖은 파울, 다만 높이 뜬 공이 파울 지역 (관중석 벽 안 15m)에 떨어지면 포수·1루수·3루수가 잡아 아웃
 *   좌우: 배트는 바깥쪽으로 뻗으니 판정 칸에서 손잡이 쪽 한 칸 ~ 배트 끝 쪽 두 칸 (가로 4칸, 화면의 노란 막대: 가운데가 손가락 자리)이
 *   잘 맞고 (가운데 두 칸이 가장 셈), 그 바깥 한 칸씩은 빗맞음
 *   당겨치기 (힘): 조금 일찍 (공을 앞에서), 타이밍이 좁고 끝 칸에서 많이 약함, 세게 (장타), 몸쪽 공에 좋고 바깥쪽 끝은 빗맞음
 *   밀어치기 (맞히기): 조금 늦게 (끝까지 보고), 타이밍이 넓고 끝 칸에서 덜 약함, 덜 세게 (단타), 바깥쪽 공에 좋고 몸쪽 끝은 빗맞음
 *   번트: 타이밍은 넉넉, 배트를 눕혀 대니 위아래 두 줄·좌우 세 칸까지 닿고 한 줄·두 칸 안이면 대개 앞에 굴림 (멀수록 파울·뜬공)
 *         → 주자가 있고 2아웃 전이면 대개 희생번트 (주자만 한 베이스씩, 가끔 번트 안타·타자만 아웃·실책), 아니면 가끔 번트 안타
 *   (몸쪽·바깥쪽, 당기는 쪽은 우타 기준: 좌타는 좌우가 거울처럼 반대)
 *   타구의 흔들림 (속도·각도·방향 조금씩)과 애매한 타구의 안타 여부는 판 기록에서 만든 수 (해시)로 정함 (두 쪽이 늘 같은 결과)
 * - 4볼 볼넷 (밀어내기), 3스트라이크 삼진, 2스트라이크 뒤 파울은 그대로 (번트 파울은 삼진), 주자는 안타 종류만큼 진루
 * - 실책: 아웃이 될 타구를 가끔 놓침 (땅볼 7% · 직선타·뜬공 3% · 팝플라이 1%) → 타자 1루, 주자 한 베이스씩
 *   (파울 뜬공을 놓치면 그냥 파울)
 * - 2아웃 전 아웃: 1루 주자가 있을 때 땅볼 아웃은 병살이 될 수 있음 (셀수록 잘 됨, 다른 주자는 한 베이스씩),
 *   3루 주자가 있을 때 70m 넘게 뜬 공이 잡히면 희생플라이 (3루 주자만 들어옴). 직선타·팝플라이는 주자가 그대로
 * - 말에 홈이 앞서면 바로 끝 (끝내기), 1회가 끝나 같으면 연장 (3회까지), 그래도 같으면 무승부, 한 공격 10점이면 그 공격 끝
 * - 판 전체 1200수가 넘으면 (끝없는 파울) 점수로 끝
 * - 피치 클락: 투수가 2분 안에 안 던지면 투수 쪽 화면이 CLOCK 수를 둠 → 볼 하나 (4볼이면 볼넷), 투구 수에는 안 셈
 * - 투구 수: 쪽마다 던진 공 수 (화면 표시용)
 */

import { ACC } from './breaks';
import { AIR_DT, atDistance, flyPath, hangOf } from './air';
import { dcos, dsin } from './dmath';
import {
  aimOf,
  barrelOffset,
  BASE_PITCH,
  BAT_IN,
  BAT_OUT,
  batHandOf,
  BP_KMH,
  BUNT,
  clampG,
  CLOCK,
  DERBY_EV,
  DERBY_LAUNCH,
  GRID,
  gridCol,
  gridRow,
  gridZone,
  insideness,
  inZone,
  isDerbyPitch,
  isPitch,
  isSwing,
  kindOf,
  KNUCKLE,
  MAX_INNINGS,
  MAX_PLIES,
  MERCY,
  offsetMs,
  pitchKmh,
  pitchMove,
  PULL,
  slotOf,
  SLOTS,
  speedOf,
  SPEEDS,
  swingMove,
  TAKE,
  timeOf,
  TIMES,
  typeOf,
  TYPES,
  zoneOf,
  ZONES,
  type Hand,
  type Side,
  type Slot,
} from './moves';
// 수 만들기·읽기는 moves.ts (예전처럼 여기서도 가져다 쓸 수 있게)
export * from './moves';

const HANG_FROM = 0.5;
const HANG_RATE = 0.8;
/** 투구 타이밍의 초록 구간 (가운데에서 벗어난 정도 0~1): 이 안에서 멈추면 노린 칸 그대로, 밖이면 빗나가기 시작 */
export const GREEN = 0.06;

/**
 * 투구 타이밍 어긋남 → 실제로 쓰는 어긋남 m과 빗나갈 수 있는 거리 (칸, 0이면 노린 칸 그대로): scatter와 투수 화면의 미리 보기가 같이 씀
 * 너클볼은 회전이 없어 던진 사람도 어디로 갈지 모름: 타이밍이 딱 맞아도 늘 한 칸쯤은 제멋대로 빗나가고 가장 크게 빗나감
 */
export function scatterReach(miss: number, type: number, effort = false) {
  const m = Math.max(
    0,
    Math.min(1, type === KNUCKLE ? Math.max(miss, 0.4) : miss)
  );
  // 전력투구: 노린 칸 그대로 들어가는 구간이 절반, 빗나가는 거리는 1.5배 (빠른 대신 제구가 나쁨)
  const green = effort ? GREEN / 2 : GREEN;
  const reach =
    m < green
      ? 0
      : (0.6 +
          (m - green) * (type === 0 ? 2.6 : type === KNUCKLE ? 4.2 : 3.2)) *
        (effort ? 1.5 : 1);
  return { m, reach };
}

/**
 * 투구가 빗나감: 노린 칸에서 투구 타이밍 어긋남 (0 딱 맞음 ~ 1 크게 어긋남)만큼 무작위로 벗어난 칸
 * 초록 구간 (GREEN) 안에서 멈춰야 노린 칸 그대로, 초록을 조금만 벗어나도 한 칸쯤 빗나갈 수 있음 (잘 멈출수록 정확: 실력)
 * 휘는 공 (커브·슬라이더 등)은 조금 더, 너클볼은 가장 많이 벗어남 (타이밍이 딱 맞아도 늘 조금은 빗나감). rnd는 0~1 (던지는 쪽 화면이 한 번 정해 수에 담음: 두 쪽이 같은 결과)
 * 크게 어긋나면 가끔 실투: 노린 곳과 상관없이 존 한가운데 (조금 높게)로 몰림 (실제 야구에서 맞아 나가는 공)
 */
export function scatter(
  zone: number,
  miss: number,
  type: number,
  rnd: () => number = Math.random,
  effort = false
) {
  const { m, reach } = scatterReach(miss, type, effort);
  if (reach === 0) return zone;
  if (m > HANG_FROM && rnd() < (m - HANG_FROM) * HANG_RATE)
    return gridZone(rnd() < 0.6 ? 3 : 4, 3 + Math.floor(rnd() * 3));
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
  /** 잡힌 곳까지 거리 (m, 아웃일 때만): 화면에서 공이 그 자리에서 멈춤 */
  at?: number;
};

/** 방식마다 정타 때 (ms, 늦으면 +): 당겨치기는 공을 앞에서 (조금 일찍), 밀어치기는 끝까지 보고 (조금 늦게) */
export const IDEAL = [-20, 20, 0];
/** 방식마다 타이밍 범위 (ms): 이 안이면 정타 · 잘 맞음 · 빗맞음, 밖이면 못 맞힘 (당겨치기는 좁고 밀어치기는 넓음) */
const WINDOW = [
  [15, 35, 70],
  [25, 50, 90],
  [90, 90, 90],
];
/** 타이밍 범위를 늘리는 기준 구속 (km/h): 홈런더비 공은 이보다 느린 만큼 범위가 넓음 */
const WINDOW_KMH = 145;
/** 홈런더비 타이밍 범위를 넓히는 한도 (배) */
const DERBY_WINDOW_MAX = 1.4;
/**
 * 이 공의 타이밍 범위 (ms): 홈런더비 공은 느린 만큼 넓게 (공이 느리면 맞는 구간을 지나는 시간이 길어 실제로도 타이밍 여유가 큼,
 * 배팅볼 포심 113km/h는 약 1.3배, 이퓨스볼은 한도인 1.4배), 경기의 공은 그대로 (온라인 규칙이 바뀌지 않게)
 */
const windowOf = (kind: number, pitch: number) => {
  if (!isDerbyPitch(pitch)) return WINDOW[kind];
  // 아무리 느려도 1.4배까지: 더 넓히면 이퓨스볼·언더핸드 배팅볼은 아무 때나 휘둘러도 맞아 타이밍이 실력에서 빠짐
  const k = Math.min(
    DERBY_WINDOW_MAX,
    Math.max(1, WINDOW_KMH / pitchKmh(pitch))
  );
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
  // 기록 칸 끝은 경기에서 늘 헛스윙 (batted와 같게)
  if (offEdge(pitch, swing)) return { late, grade: 3 };
  return { late, grade: e <= w[0] ? 0 : e <= w[1] ? 1 : e <= w[2] ? 2 : 3 };
}

/**
 * 배트 높이 (공보다 아래 +, 위 −) → 발사각 가운데 (도): 공 밑을 치면 뜨고, 위를 치면 땅볼
 * 같은 줄로 맞혀도 각도가 넓게 퍼짐 (LAUNCH_SPREAD: 가운데가 가장 잦고 양 끝으로 갈수록 드문 삼각 분포, 정타면 ± 이만큼까지,
 * 빗맞을수록 WEAK_SPREAD만큼 더 넓게: 세기 0이면 두 배)
 * → 실제 타구 (Statcast)처럼 땅볼 · 라인드라이브 · 뜬공 · 팝플라이가 고루, 정타의 대부분은 라인드라이브·뜬공
 */
const LAUNCH: Record<number, number> = {
  [-2]: -28,
  [-1]: -2,
  0: 14,
  1: 44,
  2: 60,
};
/** 빗맞은 타구 (세기 0)의 각도가 정타보다 얼마나 더 퍼지나 (몫) */
const WEAK_SPREAD = 1;
const LAUNCH_SPREAD: Record<number, number> = {
  [-2]: 14,
  [-1]: 18,
  0: 36,
  1: 28,
  2: 14,
};
/** 홈런더비 (예전 그대로): 발사각 가운데 · 고르게 흔들림 (±절반) */
const DERBY_LAUNCH_AT: Record<number, number> = {
  [-2]: -28,
  [-1]: -6,
  0: DERBY_LAUNCH,
  1: 32,
  2: 60,
};
const DERBY_SPREAD: Record<number, number> = {
  [-2]: 14,
  [-1]: 18,
  0: 30,
  1: 18,
  2: 14,
};
/** 구종마다 발사각 쏠림 (도): 가라앉는 공 (체인지업·포크볼·투심·스플리터)은 땅볼이 잘 나오고, 포심은 조금 뜸 */
const SINK = [
  3, 0, 0, -6, 0, 0, 0, -6, -6, 0, -6, 0, 0, 0, 0, 0, 0, -7, -8, -3, 0, -5, -6,
  -7,
];
/** 외야 펜스까지 (m): 가운데 122 (400ft), 파울 라인 쪽 100 (330ft), 메이저리그 구장 크기쯤 */
export const fenceAt = (spray: number) =>
  122 - 22 * pow15(Math.min(45, Math.abs(spray)) / 45);
/** x^1.5 (거듭제곱 대신 sqrt: 어느 브라우저에서나 같은 값) */
const pow15 = (x: number) => x * Math.sqrt(x);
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
 * 타이밍 칸 끝 (0·22)은 "그보다 더 일찍·늦게"까지 담긴 칸 (기록할 수 있는 범위를 넘은 스윙을 끝 칸에 넣음)이라
 * 경기에서는 헛스윙 (맞히지도 스치지도 않음). 홈런더비는 공이 느려 범위가 넓으니 그대로
 */
const offEdge = (pitch: number, swing: number) =>
  !isDerbyPitch(pitch) && (timeOf(swing) === 0 || timeOf(swing) === TIMES - 1);
/** 아깝게 빗나간 스윙: 타이밍이 범위를 이만큼 (ms) 넘었거나, 배트가 한 줄·한 칸 더 (세 줄 · 빗맞는 끝 바깥 한 칸) 어긋났을 때 */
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
  // 좌우: 빗맞는 끝 (BAT_IN − 1 · BAT_OUT + 1)에서 한 칸 더 어긋난 것까지
  const bo = barrelOffset(zone, swing);
  const near = bo === BAT_IN - 2 || bo === BAT_OUT + 2;
  const e = Math.abs(offsetMs(timeOf(swing)) - IDEAL[kind]);
  const w = windowOf(kind, pitch)[2];
  if (offEdge(pitch, swing)) return null;
  if (e > w + NEAR_MS || dy > 3 || bo < BAT_IN - 2 || bo > BAT_OUT + 2)
    return null;
  const off = [e > w, dy === 3, near].filter(Boolean).length;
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

/**
 * 맞혔는지와 타구 (못 맞히면 null). 같은 수면 늘 같은 타구 (두 화면이 같음)
 * 1) 타이밍: 방식마다 정타 때·범위 (IDEAL·WINDOW)
 * 2) 높이: 배트와 공의 줄 차이 (세 줄이면 헛스윙), 같은 줄이 가장 세고 한 줄은 약해지고 (공 밑 0.75 · 위 0.85), 두 줄은 빗맞음 (0.4)
 * 3) 좌우: 배트 막대 (손잡이 쪽 한 칸 ~ 배트 끝 쪽 두 칸, 가로 4칸)가 잘 맞고 가운데 두 칸이 정타, 그 바깥 한 칸씩은 빗맞음
 *    (당겨치기는 0.55, 밀어치기는 0.65로 약함), 더 어긋나면 헛스윙 (barrelOffset · BAT_IN · BAT_OUT)
 * 4) 코스: 몸쪽 공은 당겨치기가, 바깥쪽 공은 밀어치기가 잘 맞고, 반대면 빗맞음 (당겨친 바깥쪽 공은 힘없이 굴러감)
 * 5) 볼을 치면 조금 약함
 * 세기 → 타구 속도 (빠른 공일수록 맞으면 더 세게, 당겨치기는 더 세고 밀어치기는 덜), 높이 → 발사각, 타이밍·코스 → 방향
 * 번트: 타이밍은 넉넉하고 높이가 중요 (같은 줄이면 잘 댐), 배트를 눕혀 대니 좌우는 세 칸까지 (끝일수록 옆으로 빗나가 파울), 힘없이 앞에 굴러감
 */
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
  const tq = offEdge(pitch, swing)
    ? 0
    : e <= w[0]
      ? 3
      : e <= w[1]
        ? 2
        : e <= w[2]
          ? 1
          : 0;
  // 좌우로 닿는 범위: 휘두르면 손잡이 쪽 두 칸 ~ 배트 끝 쪽 세 칸 (그중 바깥 한 칸씩은 빗맞음),
  // 번트는 배트를 눕혀 대서 양쪽 세 칸까지
  const bo = barrelOffset(zone, swing);
  if (
    tq === 0 ||
    Math.abs(dy) >= 3 ||
    (kind === BUNT ? dx >= 4 : bo < BAT_IN - 1 || bo > BAT_OUT + 1)
  )
    return null;
  const r = (salt: number) => roll(n, pitch, swing, salt);
  // 몸쪽이 몇 칸 (+ 몸쪽): 타자 손 기준
  const ins = insideness(zone, swing);
  if (kind === BUNT) {
    // 번트 높이: 같은 줄이면 잘 굴림, 한 줄 어긋나도 대개 굴림 (가끔 뜨거나 바로 앞에 꽂힘),
    // 두 줄이면 뜬공 (배트가 공 아래)이나 발 앞에 꽂힘 (공 위), 세 줄이면 못 댐 (위에서 이미)
    const ady = Math.abs(dy);
    const ev = 35 + r(1) * 25;
    const la =
      ady === 0 || (ady === 1 && r(2) < 0.75)
        ? -18 + r(5) * 10 + ady * 4
        : dy > 0
          ? 45 + r(5) * 20
          : -35;
    // 좌우 한 칸까지는 앞으로 굴림, 두 칸이면 옆으로 흘러 30%쯤, 세 칸 (배트 끝)이면 65%쯤 파울 라인 밖 (45° 넘음)
    const side = r(3) < 0.5 ? -1 : 1;
    const spray =
      dx === 3
        ? side * (35 + r(7) * 30)
        : dx === 2
          ? side * (20 + r(7) * 35)
          : (r(3) - 0.5) * 50;
    return { ev, la, spray, dist: 0, power: 0.1 };
  }
  const timing = [0, 0.65, 0.88, 1][tq];
  // 좌우: 배트 막대 (가로 4칸)의 가운데 두 칸이 가장 잘 맞고 (막대 가운데가 손가락 자리라 양쪽 같게), 막대 양 끝 칸은 조금,
  // 막대 바깥 한 칸 (빗맞는 끝)은 많이 약함 (경기는 밀어쳐도 배트 끝에 맞으면 힘이 없음: 홈런더비는 예전 그대로)
  const derby = isDerbyPitch(pitch);
  const sweet =
    bo === 0 || bo === 1
      ? 1
      : bo >= BAT_IN && bo <= BAT_OUT
        ? kind === PULL
          ? 0.9
          : 0.95
        : kind === PULL
          ? 0.55
          : derby
            ? 0.82
            : 0.65;
  // 높이: 같은 줄이 가장 세고, 한 줄 어긋나면 약해짐 (공 밑을 쳐 뜬 공은 더: 실제로도 높이 뜬 공은 타구가 느림),
  // 두 줄은 배트 가장자리에 걸린 빗맞음 (경기는 힘없는 땅볼·팝플라이)
  const height = derby
    ? [1, 0.95, 0.6][Math.abs(dy)]
    : [1, dy > 0 ? 0.75 : 0.85, 0.4][Math.abs(dy)];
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
  // 타구 속도: 정타면 메이저리그 강한 타구 (150~180km/h)쯤, 평균은 실제 (약 140km/h)보다 조금 낮게
  const ev =
    (derby ? 60 : 72) +
    power * 100 +
    (derby
      ? DERBY_EV + (pitchKmh(pitch) - BP_KMH) * 0.3
      : (pitchKmh(pitch) - 130) * 0.3) +
    (kind === PULL ? 6 : -14) +
    (r(1) - 0.5) * 10;
  const la = derby
    ? DERBY_LAUNCH_AT[dy] +
      SINK[typeOf(pitch)] +
      (r(2) - 0.5) * DERBY_SPREAD[dy]
    : LAUNCH[dy] +
      SINK[typeOf(pitch)] +
      // 빗맞을수록 (세기가 약할수록) 각도가 양 끝으로 더 퍼짐: 공 위를 때린 땅볼·밑을 친 팝플라이가 많아지고, 힘없는 라인드라이브는 드묾
      (r(2) + r(16) - 1) * LAUNCH_SPREAD[dy] * (1 + WEAK_SPREAD * (1 - power));
  // 방향: 당겨치면 당기는 쪽, 밀면 미는 쪽, 정타 때보다 일찍 칠수록 당겨지고 늦을수록 밀림, 몸쪽 공일수록 당겨짐
  // (많이 일찍이면 당기는 쪽 파울, 많이 늦으면 반대쪽 파울: 실제처럼 맞힌 공의 절반쯤이 파울이 되어 타석이 길어짐)
  const spray =
    (kind === PULL ? 20 : -18) - late * 0.6 + ins * 3 + (r(3) - 0.5) * 8;
  return { ev, la, spray, dist: carryOf(ev, la), power };
}

/**
 * 수비 위치 (구장 기준): 거리 (m, 홈에서) · 각도 (도, 0 가운데 · + 1루 쪽 · − 3루 쪽) · 달리는 빠르기 (m/s) · 첫발 (초)
 * 메이저리그 보통 수비 위치쯤 (1루·3루는 베이스 둘레, 2루수·유격수는 내야 흙 끝 가까이, 외야는 펜스 앞 25~30m),
 * 빠르기는 실제 전력 질주쯤 (외야수 8.5~8.8m/s)
 */
const FIELDERS = [
  { pos: 'P', r: 18.4, phi: 0, speed: 6.5, react: 0.4 },
  { pos: '1B', r: 31, phi: 36, speed: 7, react: 0.35 },
  { pos: '2B', r: 44, phi: 13, speed: 7.5, react: 0.35 },
  { pos: 'SS', r: 44, phi: -13, speed: 7.5, react: 0.35 },
  { pos: '3B', r: 33, phi: -34, speed: 7, react: 0.35 },
  { pos: 'LF', r: 88, phi: -28, speed: 8.5, react: 0.5 },
  { pos: 'CF', r: 97, phi: 0, speed: 8.8, react: 0.5 },
  { pos: 'RF', r: 88, phi: 28, speed: 8.5, react: 0.5 },
] as const;
const INFIELD = FIELDERS.filter((f) => f.r < 60);
/** 수비수 하나 (자리·빠르기·첫발) */
type Fielder = {
  readonly r: number;
  readonly phi: number;
  readonly speed: number;
  readonly react: number;
};
/** 첫발을 뗀 뒤 빨라지는 정도 (m/s²): 서 있다가 가장 빠르기까지 1.5초쯤 */
const ACCEL = 6;
/** 뒤로 (홈에서 멀어지는 쪽) 뛸 때 빠르기 비율: 몸을 돌려 공을 보며 쫓느라 느림 */
const ROUTE = 0.75;
/** 뛰는 빠르기 비율: 뒤로 뛰는 몫만큼 ROUTE (앞·옆은 그대로), r: 가는 곳의 홈에서 거리, d: 뛰는 거리 */
const routeOf = (f: Fielder, r: number, d: number) =>
  1 - (1 - ROUTE) * Math.max(0, Math.min(1, (r - f.r) / Math.max(1, d)));
/** d m를 뛰어가는 데 걸리는 시간 (초, runOf를 거꾸로) */
const timeTo = (f: Fielder, d: number, r: number) => {
  const k = routeOf(f, r, d);
  const ramp = f.speed / ACCEL;
  const u =
    d <= 0
      ? 0
      : d / k < 0.5 * ACCEL * ramp * ramp
        ? Math.sqrt((2 * d) / k / ACCEL)
        : d / k / f.speed + ramp / 2;
  return f.react + u;
};
/** t초 동안 홈에서 r m 떨어진 곳 쪽으로 d m 거리를 얼마나 뛰어갈 수 있는지 (m): 첫발 (react) 뒤 빨라지다가 가장 빠르기 (speed)로 */
const runOf = (f: Fielder, t: number, r: number, d: number) => {
  const u = Math.max(0, t - f.react);
  const ramp = f.speed / ACCEL;
  return (
    (u < ramp ? 0.5 * ACCEL * u * u : f.speed * (u - ramp / 2)) *
    routeOf(f, r, d)
  );
};
/** 수비 손이 닿는 거리 (m): 몸을 날리거나 팔을 뻗어 잡는 만큼 */
const GLOVE = 1;
/** 내야수가 땅볼을 막으러 옆으로 움직이는 빠르기 (m/s, 뛰는 것보다 느림: 자세를 낮추고 잡아야 함) */
const RANGE_IF = 3;
/** 타자가 1루까지 가는 시간 (초, 친 순간부터) · 공을 꺼내 던지기까지 (초) · 송구 빠르기 (m/s) */
const TO_FIRST = 4.3;
const TRANSFER = 0.6;
const THROW = 32;
/** 1루 베이스 자리 (m): 홈에서 27.4m, 1루 쪽 45° */
const FIRST: [number, number] = [27.4 * Math.SQRT1_2, 27.4 * Math.SQRT1_2];
/** 2루·3루 베이스 자리 (m) · 타자가 2루·3루까지 가는 시간 (초, 친 순간부터) */
const SECOND: [number, number] = [0, 27.4 * Math.SQRT2];
const THIRD: [number, number] = [-FIRST[0], FIRST[1]];
const TO_SECOND = 8.2;
const TO_THIRD = 11;
/** 땅에 떨어져 굴러가는 공이 느려지는 정도 (m/s², 잔디) */
const ROLL_STOP = 3;
/** 땅에 떨어진 뒤 굴러가는 빠르기 (떨어질 때 앞으로 가던 빠르기의 몫) */
const ROLL_SPEED = 0.6;
/** 두 값의 길이 (Math.hypot 대신 sqrt: sqrt는 어느 브라우저에서나 같은 값이라 두 화면의 판정이 같음) */
const len2 = (a: number, b: number) => Math.sqrt(a * a + b * b);
const rad = (d: number) => (d * Math.PI) / 180;
/** 구장 기준 각도 → 평면 자리 (x 1루 쪽 +, z 가운데로) */
const at = (r: number, phi: number): [number, number] => [
  r * dsin(rad(phi)),
  r * dcos(rad(phi)),
];
/** 타구 방향 (+ 당기는 쪽) → 구장 각도 (+ 1루 쪽): 우타가 당기면 3루 쪽, 좌타는 거울 */
export const fieldAngle = (spray: number, hand: number) =>
  hand === 1 ? spray : -spray;

/**
 * 수비를 빠져나간 공 → 안타 종류: 홈에서 r0 m에 t0초에 닿아 바깥쪽으로 v0 m/s로 굴러가다 서서히 멈추고 (펜스에서 멈춤),
 * 수비수는 굴러가는 공을 가장 빨리 막을 수 있는 곳으로 뛰어감 (앞으로 오는 공은 다가와 바로 막고, 사이를 가른 공은 쫓아감)
 * → 주운 곳에서 2루·3루로 던지는 때와 타자가 뛰는 때를 비교, 멀리 (60m 넘게) 던지면 중계를 거쳐 조금 더 걸림
 */
function extraBases(
  r0: number,
  t0: number,
  v0: number,
  phi: number,
  fence: number,
  rr: (salt: number) => number
): 'single' | 'double' | 'triple' {
  const stop = Math.min(v0 / ROLL_STOP, 8);
  let pick = Infinity;
  let px = 0;
  let pz = 0;
  for (let k = 0; k <= 80 && pick === Infinity; k++) {
    const u = Math.min(stop, k * 0.1);
    const rd = Math.min(r0 + v0 * u - 0.5 * ROLL_STOP * u * u, fence);
    const [bx, bz] = at(rd, phi);
    for (const f of FIELDERS) {
      const [fx, fz] = at(f.r, f.phi);
      if (timeTo(f, len2(bx - fx, bz - fz) - GLOVE, rd) <= t0 + k * 0.1) {
        pick = t0 + k * 0.1 + 0.4;
        [px, pz] = [bx, bz];
        break;
      }
    }
  }
  const relay = (bx: number, bz: number) => {
    const d = len2(px - bx, pz - bz);
    return pick + TRANSFER + d / THROW + (d > 60 ? 0.7 : 0);
  };
  const noise = (rr(5) - 0.5) * 1.2;
  if (relay(...THIRD) > TO_THIRD + noise) return 'triple';
  if (relay(...SECOND) > TO_SECOND + noise) return 'double';
  return 'single';
}

/** 파울 지역 넓이 (m): 파울 라인에서 관중석 벽까지 (메이저리그 구장쯤, 그 너머는 관중석이라 못 잡음) */
const FOUL_GROUND = 15;
/** 포수 자리 (m, 홈 바로 뒤): 뒤로 뜬 파울을 쫓음 */
const CATCHER = { pos: 'C', r: 0, phi: 0, speed: 6.5, react: 0.4 } as const;

/**
 * 파울 라인 밖으로 간 타구: 뜬공 (30° 넘게)이 파울 지역 (관중석 벽 안)에 떨어지면 포수·1루수·3루수가 쫓아가
 * 체공 시간 안에 닿으면 파울 뜬공 아웃 (아슬아슬하면 반반), 아니면 파울
 */
function foulFly(
  b: Batted,
  hand: number,
  rr: (salt: number) => number
): { outcome: 'foul' | 'out'; at?: number } {
  const { la, spray, dist } = b;
  if (la < 30 || la >= 80 || dist <= 0) return { outcome: 'foul' };
  const phi = fieldAngle(spray, hand);
  // 파울 라인에서 떨어진 거리 (홈 뒤 120°보다 더 넘어간 공은 백네트 너머라 못 잡음)
  const off = dist * dsin(rad(Math.min(90, Math.abs(phi) - 45)));
  if (off > FOUL_GROUND || Math.abs(phi) > 120) return { outcome: 'foul' };
  const hang = hangOf(flyPath(b.ev, la, dist));
  const [lx, lz] = at(dist, phi);
  let miss = Infinity;
  for (const f of [CATCHER, FIELDERS[1], FIELDERS[4]]) {
    const [fx, fz] = at(f.r, f.phi);
    const d = len2(lx - fx, lz - fz);
    miss = Math.min(miss, d - GLOVE - runOf(f, hang, dist, d));
  }
  return miss <= 0 || (miss < 1 && rr(18) < 0.5)
    ? { outcome: 'out', at: dist }
    : { outcome: 'foul' };
}

/**
 * 타구 → 결과: 공이 가는 곳에 수비수가 닿는지로 정함 (수비 자리 FIELDERS)
 * - 파울 라인 밖: 대개 파울, 높이 뜬 공이 파울 지역에 떨어지면 포수·1루수·3루수가 쫓아 잡기도 함 (foulFly)
 * - 뜬공·직선타: 실제 비행 (공기 저항·역회전, rules/air)의 체공 시간 안에 떨어지는 곳까지 뛰어가면 아웃
 *   (첫발 뒤 빨라지며 뛰고, 뒤로 뛰면 느림), 낮은 직선타는 내야수 옆을 지날 때 손이 닿으면 아웃, 펜스를 넘으면 홈런
 *   못 잡으면 굴러가는 공을 수비수가 막아 2루·3루로 던지는 때와 타자가 뛰는 때를 비교해 안타·2루타·3루타
 * - 땅볼: 공이 내야수 자리를 지날 때 옆으로 막을 수 있으면 잡고, 1루로 던져 타자보다 빠르면 아웃 (느린 땅볼은 내야 안타)
 *   아무도 못 막으면 외야로 빠지는 안타 (세게 파울 라인 쪽이면 가끔 2루타)
 * - 팝플라이 (50° 넘게)는 대개 아웃, 가끔 뒤로 넘어가 파울
 * at: 잡힌 곳까지 거리 (m, 화면에서 공이 그 자리에서 멈춤)
 */
export function fielding(
  b: Batted,
  hand: number,
  rr: (salt: number) => number
): {
  outcome: 'foul' | 'out' | 'single' | 'double' | 'triple' | 'homer';
  at?: number;
} {
  const { ev, la, spray, dist } = b;
  if (Math.abs(spray) > 45) return foulFly(b, hand, rr);
  const r = rr(4);
  const phi = fieldAngle(spray, hand);
  const sp = ev / 3.6;
  if (la >= 50)
    return r < 0.85 ? { outcome: 'out', at: dist } : { outcome: 'foul' };
  if (la < 10) {
    // 땅볼: 튀며 느려짐 (평균 빠르기), 내야수 자리를 지나는 때 옆으로 막을 수 있는지
    const speed = Math.max(4, sp * dcos(rad(la)) * 0.78 - 2);
    let best: { t: number; f: (typeof INFIELD)[number] } | null = null;
    for (const f of INFIELD) {
      const t = f.r / speed;
      const side = f.r * dsin(rad(Math.min(90, Math.abs(phi - f.phi))));
      if (
        side <= GLOVE + RANGE_IF * Math.max(0, t - f.react) &&
        (!best || t < best.t)
      )
        best = { t, f };
    }
    if (best) {
      // 1루 송구: 잡은 자리에서 1루까지 (1루수는 직접 밟음)
      const [x, z] = at(best.f.r, phi);
      const throwT =
        best.f.pos === '1B'
          ? 0.8
          : TRANSFER + len2(x - FIRST[0], z - FIRST[1]) / THROW;
      // 느린 땅볼은 수비가 앞으로 달려 나와 조금 빨리 잡음
      const charge = Math.max(0, best.t - 1.2) * 0.35;
      if (best.t - charge + throwT + (rr(5) - 0.5) * 0.6 <= TO_FIRST)
        return { outcome: 'out', at: best.f.r };
      return { outcome: 'single' };
    }
    // 아무도 못 막은 땅볼: 내야를 빠져나가 (45m) 외야로 굴러감 (파울 라인 쪽으로 세게 가면 구석까지 굴러 2루타)
    const past = 45;
    return {
      outcome: extraBases(
        past,
        past / speed,
        speed * 0.8,
        phi,
        fenceAt(phi),
        rr
      ),
    };
  }
  // 펜스를 넘는 공은 발사각과 상관없이 홈런 (아주 센 라인드라이브도 넘어감: 화면의 타구도 이 거리만큼 날아감)
  const fence = fenceAt(spray);
  if (dist >= fence) return { outcome: 'homer' };
  // 실제 비행 (공기 저항·역회전, rules/air): 체공 시간과 지나가는 높이
  const path = flyPath(ev, la, dist);
  const hang = hangOf(path);
  // 낮은 직선타: 내야수 옆을 지날 때 높이가 손 닿는 곳 (3m 아래)이면 잡음
  for (const f of INFIELD) {
    if (f.r >= dist) continue;
    const [t, h] = atDistance(path, f.r) ?? [hang, 0];
    const side = f.r * dsin(rad(Math.min(90, Math.abs(phi - f.phi))));
    if (h <= 3.0 && side <= GLOVE + runOf(f, t, f.r, side))
      return { outcome: 'out', at: f.r };
  }
  // 떨어지는 곳까지 뛰어감
  const [lx, lz] = at(dist, phi);
  let miss = Infinity;
  for (const f of FIELDERS) {
    const [fx, fz] = at(f.r, f.phi);
    const d = len2(lx - fx, lz - fz);
    miss = Math.min(miss, d - GLOVE - runOf(f, hang, dist, d));
  }
  // 아슬아슬하면 (1m 안) 반반: 몸을 날려 잡기도 놓치기도
  if (miss <= 0 || (miss < 1 && r < 0.5)) return { outcome: 'out', at: dist };
  // 못 잡음: 떨어진 공은 떨어질 때 빠르기의 60%쯤으로 바깥쪽으로 굴러감
  const n = path.length - 1;
  return {
    outcome: extraBases(
      dist,
      hang,
      (ROLL_SPEED * (path[n][0] - path[n - 1][0])) / AIR_DT,
      phi,
      fence,
      rr
    ),
  };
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
  let b = batted(pitch, swing, n);
  if (!b) {
    // 아깝게 빗나가면 배트에 스쳐 파울 (2스트라이크 뒤에도 카운트 그대로)
    const g = grazed(pitch, swing, n);
    return g ? { outcome: 'foul', ball: g } : { outcome: 'whiff', ball: null };
  }
  const rr = (salt: number) => roll(n, pitch, swing, salt);
  if (kindOf(swing) === BUNT) {
    // 높이가 많이 어긋나면 (두 줄, 한 줄도 가끔) 파울이나 번트 뜬공
    if (b.la > 30) return { outcome: rr(4) < 0.5 ? 'out' : 'foul', ball: b };
    if (b.la < -30) return { outcome: 'foul', ball: b };
    // 배트 끝에 맞아 파울 라인 밖으로
    if (Math.abs(b.spray) > 45) return { outcome: 'foul', ball: b };
    // 볼을 대면 파울이 잘 남
    if (!inZone(zoneOf(pitch)) && rr(17) < 0.4)
      return { outcome: 'foul', ball: b };
    // 앞으로 굴린 번트 (실제 희생번트 성공은 70~80%): 주자가 있고 2아웃 전이면 75% 희생번트 · 10% 번트 안타 ·
    // 10% 실패 (수비 정면으로 세게 굴러가 타자만 아웃, 주자는 그대로: 스퀴즈면 3루 주자가 못 들어옴) · 5% 실책 (모두 삶),
    // 주자가 없으면 22% 번트 안타 · 3% 실책 · 나머지 아웃
    const runners = g.bases.some(Boolean) && g.outs < 2;
    const v = rr(4);
    if (runners)
      return {
        outcome:
          v < 0.1 ? 'single' : v < 0.85 ? 'sac' : v < 0.95 ? 'out' : 'error',
        ball: b,
      };
    return {
      outcome: v < 0.22 ? 'single' : v < 0.25 ? 'error' : 'out',
      ball: b,
    };
  }
  const field = fielding(b, batHandOf(swing), rr);
  const outcome = field.outcome;
  // 잡힌 곳 (화면에서 공이 멈추는 자리)
  if (field.at !== undefined) b = { ...b, at: field.at };
  // 실책: 잡을 공을 놓쳐 타자가 삼 (병살·희생플라이보다 먼저: 놓친 공으로는 아웃을 못 잡음)
  // (파울 지역 뜬공을 놓치면 실책이 아니라 그냥 파울)
  if (outcome === 'out' && Math.abs(b.spray) > 45 && rr(15) < errorRate(b))
    return { outcome: 'foul', ball: b };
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
  b.la >= 2 &&
  b.la <= 6 &&
  b.ev >= 120 &&
  Math.abs(b.spray) <= 8 &&
  // 판정에서 투수가 잡은 공만 (투수 옆을 지나 2루수·유격수가 잡은 땅볼은 아님)
  b.at !== undefined &&
  b.at < 20;

/** 포크볼 · 스플리터 (구종 번호) */
const FORK = 7;
const SPLITTER = 10;

/**
 * 포수가 공을 놓칠 확률 (안 친 공·헛스윙만, 친 공은 없음): 메이저리그 포수 기준
 * 실제: 주자가 있을 때 폭투·포일은 투구의 0.52%, 바닥에 꽂힌 공에서는 2.78% (2025, Inside Edge), 그 밖의 공은 약 0.2%,
 * 존 안은 거의 없음. 많이 놓치는 건 바닥으로 떨어지는 변화구, 너클볼은 예외로 포일이 폭투보다 많음
 * - 자리 (직구 기준): 존 안 0.05% · 존 바로 바깥 0.3% · 두 줄 바깥 1.2% · 바닥에 꽂힌 맨 아래 줄 1.6% (구석이면 더)
 *   (존을 많이 벗어난 공은 실제 평균보다 조금 높게: 투수가 마음 놓고 멀리 빼지 못하게)
 * - 변화구는 그 몇 배: 같은 폼 직구보다 많이 휠수록 (움직임 표 rules/breaks.ts), 휘는 쪽 끝일수록
 *   (떨어지는 공은 낮을수록, 옆으로 휘는 공은 양 끝일수록, 떠오르는 공은 높을수록) → 바닥 변화구 6~8%, 바닥 구석 10~15%
 * - 존 밖 포크볼은 2배·스플리터는 1.4배 (회전이 적어 뚝 떨어지며 흔들림)
 * - 투구 타이밍이 크게 어긋난 쪽 (가장 느린 구속 단계)은 1.5배, 너클볼은 8배 (이리저리 흔들려 포수가 가장 많이 놓침)
 */
export function wildChance(pitch: number) {
  const zone = zoneOf(pitch);
  const row = gridRow(zone);
  const col = gridCol(zone);
  const ring = (v: number) => Math.max(0, 2 - v, v - 6);
  const out = Math.max(ring(row), ring(col));
  // 자리 (직구 기준): 바닥 (맨 아래 줄)은 옆으로도 빠졌으면 더
  const base =
    row === GRID - 1
      ? 0.016 + [0, 0.003, 0.01][ring(col)]
      : [0.0005, 0.003, 0.012][out];
  const type = typeOf(pitch);
  const slot = slotOf(pitch);
  const [ax, ay] = ACC[slot][type];
  const [fx, fy] = ACC[slot][BASE_PITCH];
  // 직구 대비 휨 (0~1, 가속 차이 m/s²): 옆 · 아래 · 위 · 전체 (옆 휨은 실제로도 세로보다 작아 1.5배로 셈)
  const side = Math.min(1, Math.abs(ax - fx) / 8);
  const drop = Math.min(1, Math.max(0, fy - ay) / 12);
  const rise = Math.min(1, Math.max(0, ay - fy) / 12);
  const bend = Math.min(1, len2((ax - fx) * 1.5, ay - fy) / 8);
  // 자리 (0~1): 낮음 · 높음 · 양 끝
  const low = Math.max(0, row - 4) / 4;
  const high = Math.max(0, 4 - row) / 4;
  const edge = Math.abs(col - 4) / 4;
  const breaking = 1 + 2 * bend + 2 * (drop * low + rise * high + side * edge);
  const speed = speedOf(pitch);
  // 포크볼 (회전이 거의 없어 뚝 떨어지며 흔들림)·스플리터는 존을 벗어나면 더 못 잡음
  const fork = out > 0 ? ({ [FORK]: 2, [SPLITTER]: 1.4 }[type] ?? 1) : 1;
  const p =
    base *
    breaking *
    fork *
    (speed === 0 ? 1.5 : speed === 1 ? 1.15 : 1) *
    (type === KNUCKLE ? 8 : 1);
  return Math.min(0.25, p);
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
        reason = '연장까지 동점';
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
