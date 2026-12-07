/*
 * 투수: 원래 입체 리그 (폼마다 자세), 영상 도트 그림 (art/*-sheet.png, 칸 정보는 art/*Sprite·*Mocap), 와인드업·마무리 시간
 */
import threeQuarterSheet from '../art/threequarter-sheet.png';
import underSheet from '../art/under-sheet.png';
import {
  UNDER_SET,
  UNDER_SHEET,
  UNDER_RELEASE,
  UNDER_FRAMES,
} from '../art/underMocap';
import sideSheet from '../art/side-sheet.png';
import {
  SIDE_SET,
  SIDE_SHEET,
  SIDE_RELEASE,
  SIDE_FRAMES,
} from '../art/sideMocap';
import overhandSheet from '../art/overhand-sheet.png';
import {
  THREE_QUARTER_FRAMES,
  THREE_QUARTER_JOINTS,
  THREE_QUARTER_RELEASE,
  THREE_QUARTER_SET,
  THREE_QUARTER_SHEET,
} from '../art/threeQuarterMocap';
import { OVERHAND_SHEET } from '../art/overhandSprite';
import { RUBBER_Z, onPlane, project } from './camera';
import { V, add, cross, lerp, mul, norm, sub } from './math';
import { Mat } from '../art/palette';
import { Prim, cache, render } from './render';

/* ---------- 투수 ---------- */
/** 투수 발 기준: 투수판 위 (마운드 높이 0.254) */
export const MOUND_TOP: V = [0, 0.254, RUBBER_Z + 0.08];

/** 앞으로 내딛는 보폭·팔 뻗음을 실제처럼 늘림 (열쇠 자세의 앞쪽 z에 곱함): 공을 투수판 앞 약 1.6m에서 놓게 */
export const STRIDE = 1.9;

export type Pose = Record<
  | 'head'
  | 'neck'
  | 'pelvis'
  | 'shR'
  | 'elR'
  | 'haR'
  | 'shL'
  | 'elL'
  | 'haL'
  | 'hipR'
  | 'knR'
  | 'ftR'
  | 'hipL'
  | 'knL'
  | 'ftL',
  V
>;

/** 동작 열쇠 자세 (마운드 위 기준, 투수는 카메라를 봄: 오른팔은 화면 왼쪽 x−) */
export const KEYS: [number, Pose][] = [
  [
    0,
    {
      head: [0, 1.74, 0],
      neck: [0, 1.56, 0],
      pelvis: [0, 1.0, 0],
      // 사인을 볼 때: 글러브는 가슴 글러브 쪽, 공 든 손은 반대쪽 허리 옆 (타자가 좌·우투를 알아봄)
      shR: [-0.2, 1.48, 0],
      elR: [-0.27, 1.22, -0.02],
      haR: [-0.28, 0.98, -0.06],
      shL: [0.2, 1.48, 0],
      elL: [0.28, 1.2, -0.1],
      haL: [0.14, 1.24, -0.22],
      hipR: [-0.11, 0.98, 0],
      knR: [-0.14, 0.52, -0.02],
      ftR: [-0.16, 0.06, 0],
      hipL: [0.11, 0.98, 0],
      knL: [0.14, 0.52, -0.02],
      ftL: [0.16, 0.06, 0],
    },
  ],
  // 두 손을 머리 위로 (와인드업 시작이 멀리서도 보이게)
  [
    0.2,
    {
      head: [0, 1.75, 0.02],
      neck: [0, 1.57, 0.02],
      pelvis: [0, 1.0, 0.02],
      shR: [-0.2, 1.5, 0.02],
      elR: [-0.26, 1.76, 0.0],
      haR: [-0.06, 2.0, -0.04],
      shL: [0.2, 1.5, 0.02],
      elL: [0.26, 1.76, 0.0],
      haL: [0.06, 2.0, -0.04],
      hipR: [-0.11, 0.98, 0.02],
      knR: [-0.14, 0.52, 0.0],
      ftR: [-0.16, 0.06, 0.02],
      hipL: [0.11, 0.98, 0.02],
      knL: [0.14, 0.53, -0.02],
      ftL: [0.16, 0.07, 0.0],
    },
  ],
  // 다리 들기: 앞 무릎을 가슴 높이까지 높이, 두 손은 가슴 앞에 모음 (여기서 잠깐 멈췄다 내딛음)
  [
    0.44,
    {
      head: [-0.05, 1.77, 0.06],
      neck: [-0.04, 1.58, 0.06],
      pelvis: [-0.04, 1.03, 0.06],
      shR: [-0.22, 1.49, 0.08],
      elR: [-0.28, 1.3, -0.08],
      haR: [-0.06, 1.38, -0.18],
      shL: [0.16, 1.5, 0.0],
      elL: [0.26, 1.3, -0.1],
      haL: [0.04, 1.38, -0.2],
      hipR: [-0.14, 1.0, 0.06],
      knR: [-0.17, 0.53, 0.05],
      ftR: [-0.18, 0.06, 0.06],
      hipL: [0.08, 1.02, 0.0],
      knL: [0.16, 1.32, -0.3],
      ftL: [0.2, 0.9, -0.36],
    },
  ],
  // 손을 나누며 팔을 뒤로 (공을 든 오른팔이 크게 뒤로 감)
  [
    0.54,
    {
      head: [-0.05, 1.74, 0.0],
      neck: [-0.04, 1.56, 0.02],
      pelvis: [-0.03, 1.0, 0.02],
      shR: [-0.24, 1.48, 0.08],
      elR: [-0.5, 1.5, 0.2],
      haR: [-0.66, 1.76, 0.34],
      shL: [0.16, 1.5, -0.04],
      elL: [0.32, 1.42, -0.22],
      haL: [0.42, 1.34, -0.34],
      hipR: [-0.14, 1.0, 0.05],
      knR: [-0.17, 0.53, 0.04],
      ftR: [-0.18, 0.06, 0.05],
      hipL: [0.08, 1.0, -0.04],
      knL: [0.2, 1.06, -0.4],
      ftL: [0.2, 0.62, -0.52],
    },
  ],
  [
    0.66,
    {
      head: [-0.06, 1.62, -0.35],
      neck: [-0.05, 1.45, -0.3],
      pelvis: [-0.02, 0.92, -0.1],
      shR: [-0.25, 1.42, -0.2],
      elR: [-0.42, 1.74, -0.12],
      haR: [-0.36, 2.02, -0.32],
      shL: [0.16, 1.4, -0.38],
      elL: [0.34, 1.24, -0.5],
      haL: [0.26, 1.08, -0.42],
      hipR: [-0.13, 0.92, -0.05],
      knR: [-0.2, 0.48, 0.12],
      ftR: [-0.22, 0.08, 0.32],
      hipL: [0.1, 0.92, -0.18],
      knL: [0.18, 0.52, -0.62],
      ftL: [0.2, 0.06, -0.9],
    },
  ],
  [
    0.78,
    {
      head: [-0.02, 1.5, -0.55],
      neck: [-0.02, 1.34, -0.48],
      pelvis: [0.0, 0.88, -0.24],
      shR: [-0.22, 1.32, -0.42],
      elR: [-0.42, 1.44, -0.62],
      haR: [-0.4, 1.6, -0.82],
      shL: [0.18, 1.3, -0.5],
      elL: [0.36, 1.08, -0.44],
      haL: [0.3, 0.94, -0.3],
      hipR: [-0.12, 0.9, -0.15],
      knR: [-0.2, 0.5, 0.14],
      ftR: [-0.22, 0.12, 0.38],
      hipL: [0.1, 0.88, -0.34],
      knL: [0.16, 0.48, -0.72],
      ftL: [0.2, 0.06, -0.92],
    },
  ],
  [
    1,
    {
      head: [0.08, 1.36, -0.62],
      neck: [0.06, 1.22, -0.56],
      pelvis: [0.04, 0.84, -0.36],
      shR: [-0.14, 1.2, -0.56],
      elR: [0.06, 0.98, -0.78],
      haR: [0.3, 0.84, -0.66],
      shL: [0.24, 1.2, -0.52],
      elL: [0.4, 1.0, -0.34],
      haL: [0.32, 0.92, -0.18],
      hipR: [-0.1, 0.86, -0.3],
      knR: [-0.1, 0.62, -0.06],
      ftR: [-0.12, 0.36, 0.22],
      hipL: [0.12, 0.84, -0.42],
      knL: [0.16, 0.46, -0.74],
      ftL: [0.2, 0.06, -0.92],
    },
  ],
];

/** 던지는 순간 (동작 단계) */
export const RELEASE_PHASE = 0.78;

/*
 * 투수 그림 (기본 sprite, 주소에 ?pitcher=rig 면 원래 리그, ?pitcher=mocap 이면 영상 관절로 리그를 움직임)
 * - mocap: 영상에서 뽑은 관절로 이 리그 (구·캡슐)를 움직임 → 그림체는 그대로, 동작만 실제 투구
 *   (mocap은 투구 폼을 무시하고 모두 이 동작)
 * - sprite: 영상 도트 그림을 그대로 (게임 팔레트로 다시 칠함): 오버핸드·스리쿼터는 각각의 투구 영상, 언더핸드는
 *   잠수함 투수 영상, 사이드암은 헬멧 캠 영상
 * 영상 동작은 영상 시간 그대로: 와인드업은 멈춤 없이 고르게 (영상 51장 = 1.7초), 마무리는 영상 길이 (0.9초)
 * 왼손 투수는 원래처럼 거울
 */
export const PITCHER_MODE: 'rig' | 'mocap' | 'sprite' = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get(
    'pitcher'
  );
  return q === 'mocap' || q === 'rig' ? q : 'sprite';
})();

/**
 * sprite 시험의 영상 투수 (폼마다): 그림 칸 크기·한 줄 칸 수·장 수·던지는 장 (공을 쥔 마지막 장),
 * 디딤발 신발 바닥·던지는 손 (칸 안 점), 손 깊이 (m, 투수판 위 기준), 디딤발이 딛는 x (m), 장마다 옆으로 옮김 (화면 점)
 */
export type VideoPitcher = {
  src: string;
  frame: readonly [number, number];
  cols: number;
  count: number;
  release: number;
  /** 세트 자세의 장: 기다릴 때와 와인드업 첫 SET_HOLD_MS 동안 이 장, 그 앞 장은 쓰지 않음 */
  setFrame: number;
  /** 원본 영상 프레임 속도: 던진 뒤 마무리를 영상 시간 그대로 보여 주는 데 씀 */
  fps: number;
  /** 영상 재생 배속 (없으면 1): 슬로 모션으로 찍힌 영상은 올려서 제 속도로 (와인드업·마무리 모두) */
  rate?: number;
  /** 마무리에만 더 곱하는 배속 (없으면 1) */
  followRate?: number;
  pivot: readonly [number, number];
  hand: readonly [number, number];
  handZ: number;
  groundX: number;
  dx: readonly number[];
  /**
   * 공이 출발하는 높이·옆 자리 (m, 땅·홈 가운데 기준, 오른손 투수: 3루 쪽 −): 영상 각도 때문에
   * 그림 속 손이 실제 릴리스 포인트 (Statcast)와 어긋나는 폼만 (없으면 그림 속 손 자리 그대로)
   */
  releaseY?: number;
  releaseX?: number;
};

export const THREE_QUARTER_N = THREE_QUARTER_FRAMES.length;

export const VIDEO: Record<number, VideoPitcher> = {
  // 오버핸드 (불펜 정면 영상)
  0: { src: overhandSheet, ...OVERHAND_SHEET, setFrame: 0, fps: 30 },
  // 사이드암 (포수 헬멧 캠 영상, 철망 너머라 거칠음). 그림 속 손 (3루 쪽 1.37m)에서 그대로 출발:
  // 실제 옆 자리 (약 1.02m)로 옮기면 팔을 가로질러 공이 팔뚝 가운데에서 나와 보여서
  2: {
    src: sideSheet,
    ...SIDE_SHEET,
    count: SIDE_FRAMES.length,
    release: SIDE_RELEASE,
    setFrame: SIDE_SET,
    fps: 30,
  },
  // 언더핸드: 잠수함 투수 (고속 카메라가 따라가는 영상, 발 고정으로 맞춤). 그림 속 손은 0.44m라
  // 공은 실제 잠수함 투수의 릴리스 높이 (Statcast 약 0.31~0.37m)에서 출발
  3: {
    releaseY: 0.35,
    // 높이만 내리면 손끝 오른쪽 아래에 붙어 보여서 화면 두 점 (12cm) 왼쪽으로 (막 손을 떠난 공처럼)
    releaseX: -1.34,
    src: underSheet,
    ...UNDER_SHEET,
    count: UNDER_FRAMES.length,
    release: UNDER_RELEASE,
    setFrame: UNDER_SET,
    fps: 30,
    // 고속 촬영 (슬로 모션) 영상: 2배속이 제 속도에 가깝고, 놓은 뒤 줌아웃 구간은 더 느려서 추가 1.5배
    rate: 2,
    followRate: 1.5,
  },
  // 스리쿼터 (손 깊이는 관절 동작과 같게). 공은 던지는 장 (105) 그림 속 손에서 그대로 출발
  1: {
    src: threeQuarterSheet,
    ...THREE_QUARTER_SHEET,
    count: THREE_QUARTER_N,
    release: THREE_QUARTER_RELEASE,
    setFrame: THREE_QUARTER_SET,
    fps: 60,
    handZ:
      THREE_QUARTER_FRAMES[THREE_QUARTER_RELEASE][
        THREE_QUARTER_JOINTS.indexOf('haR')
      ][2],
  },
};

/** 이 폼을 영상 동작 (영상 시간)으로 보여 주는지 */
export const videoSlot = (slot: number) =>
  PITCHER_MODE === 'mocap' || (PITCHER_MODE === 'sprite' && slot in VIDEO);

/** 영상 투수 마무리의 가장 긴 길이 (ms): 영상 시간 그대로면 스리쿼터 투수의 다리 돌리기가 느리게 느껴짐 */
export const FOLLOW_MAX_MS = 900;

/** 던진 뒤 마무리 동작 길이 (ms): 영상 투수는 남은 장을 영상 시간대로 (장 수 / fps), 단 FOLLOW_MAX_MS까지 */
export const followMs = (slot: number) => {
  const v = VIDEO[slot];
  return videoSlot(slot) && v
    ? Math.min(
        FOLLOW_MAX_MS,
        Math.round(
          ((v.count - 1 - v.release) /
            v.fps /
            ((v.rate ?? 1) * (v.followRate ?? 1))) *
            1000
        )
      )
    : 350;
};

/** 영상 투수: 던지기를 고른 뒤 세트 자세로 가만히 서 있는 시간 (ms); 그 뒤 동작은 영상 속도 그대로 */
export const SET_HOLD_MS = 600;

/** 와인드업 길이 (ms): 던지기를 고른 때부터 공을 놓을 때까지. 영상 투수는 세트 정지 + (세트 → 놓는 장)을 영상 시간 그대로 */
export const windupMs = (slot: number) => {
  const v = VIDEO[slot];
  return videoSlot(slot) && v
    ? SET_HOLD_MS +
        Math.round(((v.release - v.setFrame) / v.fps / (v.rate ?? 1)) * 1000)
    : 1700;
};

/** 영상 투수의 와인드업 (t 0~1) → 동작 단계: 세트로 SET_HOLD_MS 동안 가만히 → 다리 들기 → 던지는 순간 (영상 속도) */
export function videoWindupPhase(t: number, slot: number) {
  const hold = SET_HOLD_MS / windupMs(slot);
  return Math.max(0, (t - hold) / (1 - hold)) * RELEASE_PHASE;
}

/**
 * 동작 단계 → 영상 장 (실수): 세트 자세 (start)에서 시작해 던지는 순간 (RELEASE_PHASE)이 공을 쥔 마지막 장.
 * 영상처럼 세트로 가만히 서 있다가 던짐
 */
export function videoFrame(
  p: number,
  count: number,
  release: number,
  start = 0
) {
  const q = Math.max(0, Math.min(1, p));
  return q <= RELEASE_PHASE
    ? start + (q / RELEASE_PHASE) * (release - start)
    : release +
        ((q - RELEASE_PHASE) / (1 - RELEASE_PHASE)) * (count - 1 - release);
}

export const threeQuarterFrame = (p: number) =>
  videoFrame(p, THREE_QUARTER_N, THREE_QUARTER_RELEASE, THREE_QUARTER_SET);

/** 영상 장 → 동작 단계 (threeQuarterFrame의 거꾸로) */
export function threeQuarterPhase(f: number) {
  return f <= THREE_QUARTER_RELEASE
    ? (Math.max(0, f - THREE_QUARTER_SET) /
        (THREE_QUARTER_RELEASE - THREE_QUARTER_SET)) *
        RELEASE_PHASE
    : RELEASE_PHASE +
        ((f - THREE_QUARTER_RELEASE) /
          (THREE_QUARTER_N - 1 - THREE_QUARTER_RELEASE)) *
          (1 - RELEASE_PHASE);
}

export function mocapPoseAt(p: number): Pose {
  const f = threeQuarterFrame(p);
  const i = Math.min(THREE_QUARTER_N - 2, Math.floor(f));
  const k = f - i;
  const out = {} as Pose;
  THREE_QUARTER_JOINTS.forEach((n, j) => {
    out[n] = add(
      MOUND_TOP,
      lerp(THREE_QUARTER_FRAMES[i][j], THREE_QUARTER_FRAMES[i + 1][j], k)
    );
  });
  return out;
}

/** 영상 도트 그림 (sprite 시험, 폼마다): 다 불러오기 전에는 원래 리그로 그림 */
export const sheets: Record<number, HTMLImageElement> =
  PITCHER_MODE === 'sprite' && typeof Image !== 'undefined'
    ? Object.fromEntries(
        Object.entries(VIDEO).map(([slot, v]) => [
          slot,
          Object.assign(new Image(), { src: v.src }),
        ])
      )
    : {};

/** 투수 영상 도트 그림을 다 불러왔는지 (영상 그림을 안 쓰면 늘 참): 그 전에는 대신 그린 투수라 크기가 다름 */
export const pitcherSpritesReady = () =>
  Object.values(sheets).every((s) => s.complete && s.naturalWidth > 0);

/**
 * 영상 도트 그림 한 장의 왼쪽 위 (화면 점): 디딤발 신발 바닥을 투수판 위에 맞추고,
 * 장마다 옆으로 옮김 (홈 쪽으로 곧게 · 마무리는 가운데로)
 */
/** 영상 투수의 디딤발 자리 (m, MOUND_TOP 기준 z): 투수판 위가 아니라 앞 끝 바로 앞 (실제처럼 투수판이 발 뒤에 보이게) */
export const SPRITE_SOLE_DZ = -0.16;

export function spriteOrigin(v: VideoPitcher, f: number) {
  const pv = project(add(MOUND_TOP, [v.groundX, 0, SPRITE_SOLE_DZ]));
  return {
    x: Math.round(pv.x - v.pivot[0] + v.dx[f]),
    y: Math.round(pv.y - v.pivot[1]),
  };
}

export function spriteAt(p: number, slot: number) {
  const v = VIDEO[slot];
  const sheet = sheets[slot];
  if (!v || !sheet?.complete || !sheet.naturalWidth) return null;
  const f = Math.round(videoFrame(p, v.count, v.release, v.setFrame));
  const key = `video${slot}:${f}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [fw, fh] = v.frame;
  const c = document.createElement('canvas');
  c.width = fw;
  c.height = fh;
  const col = f % v.cols;
  const row = Math.floor(f / v.cols);
  c.getContext('2d')!.drawImage(
    sheet,
    col * fw,
    row * fh,
    fw,
    fh,
    0,
    0,
    fw,
    fh
  );
  const out = { c, ...spriteOrigin(v, f) };
  cache.set(key, out);
  return out;
}

/** 영상 도트 그림의 던지는 손 → 3D (손 깊이의 면 위로) */
export function spriteHand(slot: number): V {
  const v = VIDEO[slot];
  const o = spriteOrigin(v, v.release);
  const z = MOUND_TOP[2] + SPRITE_SOLE_DZ + v.handZ;
  const q = onPlane(o.x + v.hand[0], o.y + v.hand[1], z);
  return [v.releaseX ?? q.x, v.releaseY ?? q.y, z];
}

/**
 * 투구 폼마다 자세 (팔을 뒤로 뺀 뒤부터 놓을 때까지 바뀌고, 마무리에서 기본 자세 스리쿼터로 돌아옴):
 * - turn: 던지는 팔 (어깨 → 팔꿈치·손)을 앞뒤 축으로 돌리는 각 (도, −는 위로 세움)
 * - lean: 허리를 앞으로 더 숙이는 각 (도), drop: 무릎을 굽혀 몸을 낮추는 정도 (m)
 * - arm: 놓을 때 곧게 뻗은 팔의 방향 (어깨에서): 사이드암은 지면과 수평, 언더핸드 (잠수함)는 땅 가까이로 쓸어 올림
 */
export const SLOT_POSE: {
  turn: number;
  lean: number;
  drop: number;
  arm?: V;
  /** 와인드업: 손을 머리 위로 올리는 정도 (1 머리 위 끝까지 · 0 가슴에 둠) */
  hands: number;
  /** 다리 드는 높이 (m, 기본보다 +높게 · −낮게) */
  kick: number;
  /** 팔을 뒤로 뺄 때 손 자리 옮김 (m) */
  back: V;
  /** 몸을 낮추기 시작하는 동작 단계 (낮은 폼일수록 일찍) */
  sink: number;
  /** 몸을 낮추며 앞으로 더 내딛는 거리 (m): 팔을 낮게 쓰는 폼도 공을 앞에서 놓게 (익스텐션) */
  fwd?: number;
  /** 사인을 볼 때부터 웅크린 자세 (낮추는 m, 숙이는 도): 다리를 들 즈음 본 동작으로 넘어감 */
  set?: [number, number];
  /** 팔을 뒤로 뺄 때 팔꿈치를 펴서 곧게 (창던지기처럼) */
  javelin?: boolean;
  /** 공을 놓으며 앞다리 무릎을 쭉 폄 (앞으로 온 힘을 받아 냄) */
  brace?: boolean;
  /** 내디디며 뒷다리를 깊게 굽혀 앉음 (m) */
  squat?: number;
  /** 마무리에 뒷발이 뒤로 높이 차올라감 (m) */
  kickUp?: number;
  /** 앞발을 몸 앞쪽으로 가로질러 내디딤 (크로스 스텝, m: 팔 쪽으로) */
  cross?: number;
}[] = [
  // 오버핸드: 다리는 낮게 살짝 들고 길게 미끄러지듯 내디딤, 몸을 곧게 세워 높이서 내리꽂음
  {
    turn: -26,
    lean: -4,
    drop: 0,
    hands: 0.35,
    kick: -0.3,
    back: [0.08, 0.2, 0],
    sink: 0.5,
    fwd: 0.16,
    javelin: true,
    brace: true,
  },
  // 스리쿼터: 무릎을 허리 위까지 높이 들고 (정강이는 늘어뜨림), 손은 머리 높이까지
  {
    turn: 0,
    lean: 0,
    drop: 0,
    hands: 0.55,
    kick: 0.08,
    back: [0, 0, 0],
    sink: 0.56,
    squat: 0.12,
    kickUp: 0.38,
  },
  // 사이드암: 손은 가슴에 둔 채 (세트), 다리는 낮게, 팔은 옆으로 낮고 넓게 뺌, 길게 내디딤
  {
    turn: 0,
    lean: 6,
    drop: 0.08,
    arm: norm([-0.7, 0, -0.71]),
    hands: 0,
    kick: -0.18,
    back: [-0.14, -0.42, 0.06],
    sink: 0.44,
    fwd: 0.3,
    cross: 0.22,
  },
  // 언더핸드 (잠수함): 처음부터 무릎을 굽혀 웅크림, 다리는 살짝, 일찍 깊게 숙이며 팔을 아래 뒤로 크게 돌림
  {
    turn: 0,
    lean: 35,
    drop: 0.3,
    arm: norm([-0.34, -0.8, -0.5]),
    hands: 0,
    kick: -0.3,
    back: [0.04, -0.82, 0.12],
    sink: 0.36,
    fwd: 0.36,
    set: [0.12, 14],
  },
];

/** 어깨에서 손까지 (곧게 뻗었을 때, m) */
export const ARM = 0.62;

export const ramp = (p: number, a: number, b: number) => {
  const k = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export const UPPER: (keyof Pose)[] = [
  'head',
  'neck',
  'shR',
  'elR',
  'haR',
  'shL',
  'elL',
  'haL',
];

export function poseAt(p: number, slot = 0): Pose {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
  const [pa, A] = KEYS[i];
  const [pb, B] = KEYS[i + 1];
  const k0 = Math.max(0, Math.min(1, (p - pa) / (pb - pa)));
  const k = k0 * k0 * (3 - 2 * k0);
  const out = {} as Pose;
  for (const n of Object.keys(A) as (keyof Pose)[]) {
    const r = lerp(A[n], B[n], k);
    if (r[2] < 0) r[2] *= STRIDE;
    out[n] = r;
  }
  const S = SLOT_POSE[slot];
  // 와인드업 (폼마다): 손 올림 (0.2에 가장 높이) · 다리 들기 (0.44) · 팔 뒤로 빼기 (0.54)
  const wHands = ramp(p, 0.02, 0.2) * (1 - ramp(p, 0.2, 0.44));
  if (wHands > 0 && S.hands < 1) {
    // 머리 위 (기본 열쇠 자세)에서 가슴 높이까지 덜 올림
    const down = (1 - S.hands) * 0.76 * wHands;
    for (const n of ['haR', 'haL', 'elR', 'elL'] as (keyof Pose)[])
      out[n] = add(out[n], [0, n.startsWith('ha') ? -down : -down * 0.5, 0]);
  }
  const wKick = ramp(p, 0.2, 0.44) * (1 - ramp(p, 0.5, 0.66));
  if (wKick > 0 && S.kick) {
    out.knL = add(out.knL, [0, S.kick * wKick, 0]);
    out.ftL = add(out.ftL, [0, S.kick * wKick, 0]);
  }
  const wBack = ramp(p, 0.44, 0.54) * (1 - ramp(p, 0.54, 0.68));
  if (wBack > 0) {
    out.haR = add(out.haR, mul(S.back, wBack));
    out.elR = add(out.elR, mul(S.back, wBack * 0.5));
    // 창던지기: 팔꿈치를 어깨~손 곧은 줄 위로 (팔을 쭉 펴서 뒤로)
    if (S.javelin) out.elR = lerp(out.elR, lerp(out.shR, out.haR, 0.5), wBack);
  }
  // 내디딜 때 뒷다리를 깊게 굽혀 앉았다가 (0.62쯤 가장 낮게) 놓으며 일어섬
  const wSquat = ramp(p, 0.5, 0.62) * (1 - ramp(p, 0.66, 0.8));
  if (wSquat > 0 && S.squat) {
    const d = S.squat * wSquat;
    for (const n of [...UPPER, 'pelvis', 'hipR', 'hipL'] as (keyof Pose)[])
      out[n] = add(out[n], [0, -d, 0]);
    out.knR = add(out.knR, [0, -d * 0.5, -d * 1.2]);
  }
  // 크로스 스텝: 앞발이 몸 앞을 가로질러 팔 쪽 (x−)으로 떨어짐
  const wStride = ramp(p, 0.5, 0.66);
  if (wStride > 0 && S.cross) {
    out.ftL = add(out.ftL, [-S.cross * wStride, 0, 0]);
    out.knL = add(out.knL, [-S.cross * 0.6 * wStride, 0, 0]);
  }
  // 앞다리 버티기: 놓을 때 무릎을 쭉 펴 엉덩이~발이 곧게
  const wBrace = ramp(p, 0.7, 0.8);
  if (wBrace > 0 && S.brace)
    out.knL = lerp(out.knL, lerp(out.hipL, out.ftL, 0.5), wBrace * 0.85);
  // 마무리: 뒷발이 뒤로 높이 차올라감
  const wKickUp = ramp(p, 0.8, 0.97);
  if (wKickUp > 0 && S.kickUp) {
    out.ftR = add(out.ftR, [0, S.kickUp * wKickUp, 0.22 * wKickUp]);
    out.knR = add(out.knR, [0, S.kickUp * 0.45 * wKickUp, 0.08 * wKickUp]);
  }
  // 놓기 쪽 (팔 각도·곧게 뻗기)과 몸 낮추기 (낮은 폼은 더 일찍)
  const w = ramp(p, 0.56, 0.7) * (1 - ramp(p, 0.82, 0.97));
  // 마무리에서도 몸은 반쯤 낮춘 채 (잠수함이 공을 놓자마자 벌떡 서지 않게)
  const wBody = ramp(p, S.sink, 0.7) * (1 - 0.55 * ramp(p, 0.82, 0.97));
  if (wBody > 0 && (S.drop || S.fwd)) {
    // 무릎을 굽혀 몸 전체 (골반·엉덩이부터 위)를 낮춤
    const drop = S.drop * wBody;
    const fwd = (S.fwd ?? 0) * wBody;
    // 몸 (골반부터 위)을 낮추며 앞 (z−)으로, 앞발도 그만큼 더 내디딤
    for (const n of [...UPPER, 'pelvis', 'hipR', 'hipL'] as (keyof Pose)[])
      out[n] = add(out[n], [0, -drop, -fwd]);
    out.knL = add(out.knL, [0, 0, -fwd]);
    out.ftL = add(out.ftL, [0, 0, -fwd]);
  }
  // 웅크린 세트 자세 (잠수함): 처음부터 무릎을 굽히고 조금 숙임, 다리를 들며 본 동작 (wBody)으로 넘어감
  const wSet = S.set ? 1 - ramp(p, 0.36, 0.5) : 0;
  if (wSet > 0 && S.set) {
    const d = S.set[0] * wSet;
    for (const n of [...UPPER, 'pelvis', 'hipR', 'hipL'] as (keyof Pose)[])
      out[n] = add(out[n], [0, -d, 0]);
    // 무릎은 앞으로 나와 굽힘
    out.knR = add(out.knR, [0, -d * 0.4, -d * 0.8]);
    out.knL = add(out.knL, [0, -d * 0.4, -d * 0.8]);
  }
  const leanDeg = S.lean * wBody + (S.set ? S.set[1] * wSet : 0);
  if (leanDeg) {
    // 골반을 축으로 상체를 앞 (포수 쪽, z−)으로 숙임 (−면 뒤로 세움)
    const an = (leanDeg * Math.PI) / 180;
    const [c, sn] = [Math.cos(an), Math.sin(an)];
    const o = out.pelvis;
    for (const n of UPPER) {
      const [x, y, z] = sub(out[n], o);
      out[n] = add(o, [x, y * c + z * sn, z * c - y * sn]);
    }
  }
  if (w > 0 && S.turn) {
    // 던지는 팔을 어깨를 축으로 돌림
    const an = (S.turn * w * Math.PI) / 180;
    const [c, sn] = [Math.cos(an), Math.sin(an)];
    const turn = (q: V): V => {
      const dx = q[0] - out.shR[0];
      const dy = q[1] - out.shR[1];
      return [
        out.shR[0] + dx * c - dy * sn,
        out.shR[1] + dx * sn + dy * c,
        q[2],
      ];
    };
    out.elR = turn(out.elR);
    out.haR = turn(out.haR);
  }
  if (w > 0 && S.arm) {
    // 팔을 그 방향으로 곧게 (팔꿈치는 가운데에서 살짝 굽힘)
    const hand = add(out.shR, mul(S.arm, ARM));
    const elbow = add(lerp(out.shR, hand, 0.5), [0, -0.03, 0.03]);
    out.haR = lerp(out.haR, hand, w);
    out.elR = lerp(out.elR, elbow, w);
  }
  for (const n of Object.keys(out) as (keyof Pose)[])
    out[n] = add(MOUND_TOP, out[n]);
  return out;
}

/** 투수 (동작 단계 0~1, 32단계로 나눠 그려 둠, 투구 폼마다) */
export function pitcherAt(phase: number, slot = 0) {
  if (PITCHER_MODE === 'sprite') {
    const s = spriteAt(phase, slot);
    if (s) return s;
  }
  const mocap = PITCHER_MODE === 'mocap';
  // mocap: 영상 장마다 한 번씩 그림 (32단계로는 영상 51장의 와인드업이 뭉개짐)
  const step = mocap
    ? Math.round(threeQuarterFrame(phase))
    : Math.round(Math.max(0, Math.min(1, phase)) * 32);
  const P = mocap
    ? mocapPoseAt(threeQuarterPhase(step))
    : poseAt(step / 32, slot);
  const cap = (a: V, b: V, ra: number, rb: number, m: Mat): Prim => ({
    k: 'c',
    a,
    b,
    ra,
    rb,
    m,
  });
  const sph = (c: V, r: number, m: Mat): Prim => ({ k: 's', c, r, m });
  // 몸이 향한 쪽 (가슴 앞): 목 → 골반 방향과 어깨 방향에서
  const up = norm(sub(P.neck, P.pelvis));
  const across = norm(sub(P.shL, P.shR));
  const front = norm(cross(up, across)); // 카메라 쪽 (z−)
  const chest = add(lerp(P.pelvis, P.neck, 0.72), mul(front, 0.02));
  const capTop = add(P.head, add(mul(up, 0.045), mul(front, -0.01)));
  const brim = add(P.head, add(mul(up, 0.035), mul(front, 0.088)));
  const eye = (side: number) =>
    add(
      P.head,
      add(add(mul(across, side * 0.04), mul(up, -0.01)), mul(front, 0.097))
    );
  const prims: Prim[] = [
    // 다리: 허벅지·무릎 (통 넓은 유니폼 바지) → 정강이 아래 (파란 양말) → 신발 (발끝이 앞으로)
    cap(P.hipR, P.knR, 0.082, 0.062, 'uniD'),
    cap(P.knR, lerp(P.knR, P.ftR, 0.45), 0.062, 0.052, 'uniD'),
    cap(lerp(P.knR, P.ftR, 0.45), P.ftR, 0.048, 0.036, 'sock'),
    cap(
      add(P.ftR, [0, -0.03, 0.04]),
      add(P.ftR, [0, -0.03, -0.13]),
      0.04,
      0.046,
      'shoe'
    ),
    cap(P.hipL, P.knL, 0.082, 0.062, 'uni'),
    cap(P.knL, lerp(P.knL, P.ftL, 0.45), 0.062, 0.052, 'uni'),
    cap(lerp(P.knL, P.ftL, 0.45), P.ftL, 0.048, 0.036, 'sock'),
    cap(
      add(P.ftL, [0, -0.03, 0.04]),
      add(P.ftL, [0, -0.03, -0.13]),
      0.04,
      0.046,
      'shoe'
    ),
    // 몸통: 골반 → 가슴 (어깨 쪽이 넓음), 허리띠, 가슴 로고
    // 허리는 가늘고 가슴·어깨 쪽이 넓은 운동선수 몸 (통통한 인형처럼 보이지 않게)
    sph(P.pelvis, 0.12, 'uniD'),
    cap(P.pelvis, chest, 0.12, 0.165, 'uni'),
    cap(chest, P.neck, 0.165, 0.1, 'uni'),
    cap(
      add(P.pelvis, mul(across, -0.1)),
      add(P.pelvis, mul(across, 0.1)),
      0.085,
      0.085,
      'belt'
    ),
    sph(add(chest, add(mul(front, 0.13), mul(across, 0.06))), 0.03, 'logo'),
    // 어깨 (둥글게)
    sph(P.shR, 0.068, 'uni'),
    sph(P.shL, 0.068, 'uni'),
    // 팔: 윗팔 (유니폼 반소매) → 아랫팔 (긴소매 언더셔츠) → 손
    cap(P.shR, P.elR, 0.054, 0.044, 'uni'),
    cap(P.elR, P.haR, 0.037, 0.03, 'sleeve'),
    sph(P.haR, 0.04, 'skin'),
    cap(P.shL, P.elL, 0.054, 0.044, 'uni'),
    cap(P.elL, P.haL, 0.037, 0.03, 'sleeve'),
    // 글러브: 크고 진한 갈색 (멀리서도 어느 손인지 보이게)
    sph(P.haL, 0.125, 'glove'),
    sph(add(P.haL, mul(front, 0.07)), 0.075, 'gloveIn'),
    // 목·머리·눈·모자 (챙은 앞으로)
    cap(P.neck, P.head, 0.045, 0.045, 'skin'),
    sph(P.head, 0.108, 'skin'),
    sph(eye(-1), 0.016, 'eye'),
    sph(eye(1), 0.016, 'eye'),
    sph(capTop, 0.112, 'cap'),
    cap(
      add(brim, mul(across, -0.075)),
      add(brim, mul(across, 0.075)),
      0.03,
      0.03,
      'cap'
    ),
  ];
  return render(prims, mocap ? `mocap:${step}` : `pitcher${slot}:${step}`);
}
