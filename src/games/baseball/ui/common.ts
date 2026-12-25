/*
 * 야구 판 여러 파일이 같이 쓰는 값·타입: 시간 (쉼·스윙·투구 타이밍), 칸 계산, 승부 그림 (Anim) 등
 */
import {
  gridRow,
  gridCol,
  BAT_IN,
  BAT_OUT,
  GRID,
  clampG,
  type Batted,
  type Outcome,
} from '../rules/baseball';
import {
  flightOf,
  videoWindupPhase,
  RELEASE_PHASE,
  cellX,
  cellY,
  videoSlot,
} from '../scene';

/** 투구가 날아오는 시간 (ms): 구종·구속마다 (3D 물리와 같게) */
export const flightMs = (pitch: number) => flightOf(pitch) * 1000;

/** 배트에 맞은 결과 (진동) */
export const HIT: Outcome[] = [
  'foul',
  'out',
  'dp',
  'sacfly',
  'error',
  'single',
  'double',
  'triple',
  'homer',
];

/** 휴대폰 가로 (높이가 낮음): 터치 단추를 경기장 오른쪽에 (MatchView의 가로 배치와 같은 조건) */
export const LANDSCAPE_PHONE =
  '@media (orientation: landscape) and (max-height: 540px)';

/** 공수 교대 때 더 쉬는 시간 (ms) */
export const TURN_REST = 2500;

/** 와인드업 시간 (0~1) → 동작 단계: 다리를 든 자세 (0.44)에서 잠깐 멈췄다가 빠르게 던짐 */
export function windupPhase(t: number, slot: number) {
  // 영상 투수 (시험): 준비 → 발을 모은 세트 (잠깐 멈춤) → 영상 시간 그대로
  if (videoSlot(slot)) return videoWindupPhase(t, slot);
  if (t < 0.45) return (t / 0.45) * 0.44;
  if (t < 0.68) return 0.44 + ((t - 0.45) / 0.23) * 0.04;
  return 0.48 + ((t - 0.68) / 0.32) * (RELEASE_PHASE - 0.48);
}

/** 스윙: 누름보다 조금 앞서 시작해 누른 때 존을 가로지름 */
/** 영상 타자가 노리는 칸을 따라 움직이는 정도 (배트가 움직이는 양에 곱함): 옆으로 절반, 위아래는 1/10 (발이 타석 밖으로 내려가지 않게) */
export const BODY_FOLLOW_X = 0.5;

export const BODY_FOLLOW_Y = 0.1;

export const SWING_PRE = 90;

export const SWING_LEN = 260;

/** 구종마다 실밥 회전 (0 역회전 · 1 앞회전 · 2 옆회전)과 한 바퀴 빠르기 (이퓨스볼은 느릿, 포크볼·스플리터는 거의 안 돎, 너클볼은 멈춘 듯) */
export const SPIN = [
  0, 1, 2, 0, 2, 2, 1, 0, 0, 0, 0, 2, 1, 1, 1, 1, 1, 0, 0, 0, 2, 1, 0, 0,
];

export const SPIN_MS = [
  22, 30, 26, 30, 23, 24, 70, 140, 24, 900, 90, 28, 26, 26, 34, 28, 28, 30, 24,
  23, 25, 30, 120, 60,
];

/** 홈런더비 배팅볼 투수 고르기: 구종 (0 포심 배팅볼 · 1 이퓨스볼)과 투구 폼 */
export type BpPick = { kind: number; slot: number };

/** 판을 톡 눌러 칠 때: 방향을 치는 때로 정함 (swing의 방식 대신) */
export const AUTO = -1;

/** 판을 이만큼 꾹 누르고 있으면 번트 자세 (ms, 톡 누르기 250ms보다 넉넉히 길게) */
export const BUNT_HOLD_MS = 400;

/**
 * 배트 막대 가운데가 판정하는 칸에서 몇 칸 비켜 있나: 휘두를 때 잘 맞는 가로 4칸 (BAT_IN ~ BAT_OUT)의 가운데라
 * 우타는 오른쪽 · 좌타는 왼쪽 (배트 끝 쪽)으로 반 칸, 번트는 양쪽 같은 칸이라 0
 */
export const barShift = (hand: number, bunt: boolean) =>
  bunt ? 0 : ((BAT_IN + BAT_OUT) / 2) * (hand === 1 ? -1 : 1);

/**
 * 배트가 맞힐 수 있는 곳 (batted와 같게, 판·직전 공 표시가 같이 씀): 칸 범위 [c0, r0, c1, r1) (9×9 안으로 자름)과 단계
 * 단계 0 가장 옅음 (빗맞는 끝: 위아래 두 줄·좌우 한 칸씩 더) · 1 옅음 (잘 맞음: 위아래 한 줄·가로 4칸) · 2 진함 (배트가 지나는 줄)
 * 휘두를 때 가로는 손잡이 쪽 한 칸 ~ 배트 끝 쪽 두 칸 (우타는 오른쪽이 배트 끝), 번트는 양쪽 세 칸
 * (번트: 진함은 같은 줄 가운데 세 칸, 옅음은 위아래 한 줄·좌우 두 칸, 가장 옅음은 위아래 두 줄·좌우 세 칸)
 */
export function batReach(aim: number, hand: number, bunt: boolean) {
  const c = gridCol(aim);
  const r = gridRow(aim);
  const inn = -BAT_IN;
  const bands: [number, number, number][] = bunt
    ? [
        [2, 3, 3],
        [1, 2, 2],
        [0, 1, 1],
      ]
    : [
        [2, inn + 1, BAT_OUT + 1],
        [1, inn, BAT_OUT],
        [0, inn, BAT_OUT],
      ];
  return bands.map(([dr, i, o], level) => {
    // 배트 끝 쪽 칸 수 o · 손잡이 쪽 칸 수 i → 화면 왼쪽·오른쪽
    const [left, right] = hand === 1 ? [o, i] : [i, o];
    return {
      level,
      c0: Math.max(0, c - left),
      r0: Math.max(0, r - dr),
      c1: Math.min(GRID, c + right + 1),
      r1: Math.min(GRID, r + dr + 1),
    };
  });
}

/** 칸 ↔ 9×9 자리 (방향키로 옮기기): [칸, 줄] */
export const gridOf = (zone: number): [number, number] => [
  gridCol(zone),
  gridRow(zone),
];

export const zoneOfGrid = (gx: number, gy: number) =>
  gx < 0 || gx >= GRID || gy < 0 || gy >= GRID ? null : gy * GRID + gx;

/** 칸을 (dx, dy)만큼 옮김 (가장자리에서 멈춤) */
export const nudge = (zone: number, dx: number, dy: number) => {
  const [x, y] = gridOf(zone);
  return clampG(y + dy) * GRID + clampG(x + dx);
};

/** 투구 타이밍 (조준 모서리): 한 번 오가는 시간 (ms), 지금 자리 (0~1, 가운데 0.5가 딱 맞음) */
export const METER_MS = 1800;

// 누른 순간 (실제 입력 시각·화면 지연·타이밍 보정)은 app/timing.ts
export { DISPLAY_LAG_MS, inputAt, timingOffset } from '../../../app/timing';

export const meterAt = (t0: number, now: number) => {
  const p = ((((now - t0) % METER_MS) + METER_MS) % METER_MS) / METER_MS;
  return p < 0.5 ? p * 2 : 2 - p * 2;
};

/** 보이는 스윙: 때·칸·손·방식 (0 당겨치기 · 1 밀어치기 · 2 번트), 칸 가운데에서 벗어난 만큼 (칸 단위, 그리기만) */
export type SwingShot = {
  at: number;
  aim: number;
  hand: number;
  kind: number;
  off: [number, number];
};

export const NO_OFF: [number, number] = [0, 0];

export type Anim = {
  pitch: number;
  /** 공을 놓는 때 (performance.now) */
  release: number;
  live: boolean;
  /** 스윙한 때와 배트 자리 (없으면 지켜봄) */
  swing?: SwingShot;
  outcome?: Outcome;
  /** 맞은 공이 날아가는 길 (PATH_DT마다 3D 자리, 맞은 순간부터) */
  path?: [number, number, number][];
  /** 포수가 공을 놓침 (미트에 맞고 튀어 뒤로 빠짐) */
  wild?: boolean;
  /** 이 공의 타자가 좌타 (타구 지도를 왼쪽에), 없으면 지금 타자 쪽 */
  left?: boolean;
  /**
   * 내가 던진 공: 전력투구 불꽃은 던진 쪽 화면에서만 날아오는 동안 보임
   * (상대·컴퓨터가 던진 공을 칠 때는 공이 닿은 뒤 구속 표시로만 알게: 미리 알면 타이밍을 맞추기 쉬움)
   */
  mine?: boolean;
};

/**
 * 그릴 타구 방향: 파울인데 방향이 페어 지역 (±45° 안)인 공 (뒤로 넘어간 팝플라이·옆으로 빠진 번트)은
 * 가까운 파울 라인 바깥으로 (판정은 파울인데 공이 페어 지역에 떨어져 보이지 않게)
 */
export const foulSide = (b: Batted, o: Outcome): Batted =>
  o === 'foul' && Math.abs(b.spray) <= 45
    ? {
        ...b,
        spray: (b.spray < 0 ? -1 : 1) * (52 + (Math.abs(b.spray) / 45) * 20),
      }
    : b;

/** 잡힌 타구 (공이 잡힌 곳에서 멈춤) */
export const CAUGHT: Outcome[] = ['out', 'sac', 'dp', 'sacfly'];

/** 내 선수: 투구 손·타격 손 (0 오른손 · 1 왼손), 투구 폼 (0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드), 이 게임에 쓸 구종 3개 (포심 다음 고른 차례: 1·2·3 키·단추 순서) */
export type Player = {
  throws: number;
  slot: number;
  bats: number;
  pitches: number[];
};

export const isTouch = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** 존: 얇은 얼음 테두리 + 3×3 칸 (3D 투영), 투수면 고른 코스, 타자면 노리는 높이 띠 */
/** 방금 공 칸의 칸 높이 (칸 너비 10 기준): 큰 화면의 칸과 같은 세로 비율 (스트라이크존 높이 ÷ 너비) */
export const CELL_H = (10 * (cellY(0) - cellY(1))) / (cellX(1) - cellX(0));

/** 위에서 본 작은 구장 (오른쪽 아래): 축척 (도트/m), 크기 */
export const MAP = { w: 66, h: 54, sc: 0.38 };

/**
 * 타구 지도: 위에서 본 구장 (홈·내야·파울 라인·펜스)에 지금까지 날아온 길과 공 (높을수록 크게, 그림자),
 * 멈춘 뒤엔 떨어진 자리에 X. 펜스는 판정과 같은 거리 (fenceAt)라 넘어가면 홈런
 * 오른손 타자의 당겨친 공은 왼쪽 (3루·좌익수 쪽)
 */
/**
 * 위에서 본 작은 구장의 타구 길: 포수 뒤 시점은 좁아 높이·멀리 간 공이 곧 화면 밖으로 나가므로 (중계 화면처럼)
 * 타자 그림보다 나중에 그려 가리지 않게 (drawPlay와 같은 때에만)
 */
/** 홈런더비 지도에 남기는 타구: 날아간 길 (3D 자리 x·z, m, 마지막이 떨어진 자리), 보이기 시작하는 때 */
export type Mark = { path: [number, number][]; homer: boolean; at: number };
