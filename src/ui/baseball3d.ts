/*
 * 야구 3D 장면 (도트로 비춤): 실제 크기의 3차원 좌표 (m)에 경기장·투수·배트·공을 두고 포수 뒤 카메라로 원근 투영
 * - 좌표: x 오른쪽 (1루 쪽), y 위, z 투수 쪽. 홈 플레이트 앞 끝 z = 0, 마운드 z = 18.4
 * - 경기장: 화면 점마다 땅을 거꾸로 찾아 (광선 → 바닥) 잔디 결·내야 흙·파울 라인·베이스·마운드를 칠함 → 진짜 원근
 * - 투수·배트: 구·캡슐 (거리장, SDF)로 만든 입체를 광선으로 비춰 빛 방향대로 4단계 명암 + 테두리 → 입체 도트
 *   투수는 동작 단계 (0 서 있음 → 와인드업 → 던짐 → 마무리)마다, 배트는 높이·휘두른 정도마다 한 번 그려 둠
 * - 공: 실제 물리 (중력 + 회전으로 생기는 힘)로 날아옴, 목표 지점·도착 시간에서 처음 속도를 거꾸로 구함
 *   직구는 떠오르는 힘으로 거의 일직선, 커브는 아래로 강한 힘 (위로 던져 크게 떨어짐), 슬라이더는 바깥쪽으로 휨,
 *   체인지업은 느리게 팔 쪽으로 가라앉고, 커터는 끝에서 살짝 꺾임 (왼손 투수는 좌우 거울)
 */
import { KNUCKLE, MIDDLE, kmhOf, pitchKmh, slotOf } from '../games/baseball';
import threeQuarterSheet from './threequarter-sheet.png';
import underSheet from './under-sheet.png';
import {
  UNDER_SET,
  UNDER_SHEET,
  UNDER_RELEASE,
  UNDER_FRAMES,
} from './underMocap';
import sideSheet from './side-sheet.png';
import { SIDE_SET, SIDE_SHEET, SIDE_RELEASE, SIDE_FRAMES } from './sideMocap';
import overhandSheet from './overhand-sheet.png';
import {
  THREE_QUARTER_FRAMES,
  THREE_QUARTER_JOINTS,
  THREE_QUARTER_RELEASE,
  THREE_QUARTER_SET,
  THREE_QUARTER_SHEET,
} from './threeQuarterMocap';
import { OVERHAND_SHEET } from './overhandSprite';
import {
  STADIUM_PALETTE,
  STADIUM_WALL,
  STADIUM_STANDS,
  STADIUM_GROUND,
  STADIUM_GROUND_PALETTE,
} from './stadiumBackdrop';
import batterSheet from './batter-sheet.png';
import batterBodySheet from './batter-body-sheet.png';
import { BATTER_SHEET } from './batterSprite';
import buntSheet from './bunt-sheet.png';
import { BUNT_SHEET } from './buntSprite';

export const W = 240;
export const H = 180;

type V = [number, number, number];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V) => Math.sqrt(dot(a, a));
const norm = (a: V): V => mul(a, 1 / len(a));
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const lerp = (a: V, b: V, k: number): V => add(a, mul(sub(b, a), k));

/* ---------- 카메라 ---------- */
// 포수 뒤 조금 높은 곳에서 망원으로 (중계 화면처럼): 투수와 존이 함께 크게 보임
const CAM: V = [0.08, 1.95, -6.6];
const LOOK: V = [0, 0.55, 14];
const F = 560;
const CX = W / 2;
// 존 아래 볼 칸 (낮은 볼)까지 화면에 들어오게 조금 위로
const CY = H * 0.36;
const FWD = norm(sub(LOOK, CAM));
const RIGHT = norm(cross([0, 1, 0], FWD));
const UP = cross(FWD, RIGHT);

/** 3D → 화면 (x, y, 깊이, 1m가 몇 점인지) */
export function project(p: V) {
  const d = sub(p, CAM);
  const z = dot(d, FWD);
  return {
    x: CX + (F * dot(d, RIGHT)) / z,
    y: CY - (F * dot(d, UP)) / z,
    z,
    s: F / z,
  };
}
/** 화면 점 → 광선 방향 */
function ray(sx: number, sy: number): V {
  return norm(add(add(FWD, mul(RIGHT, (sx - CX) / F)), mul(UP, (CY - sy) / F)));
}
/** 화면 점 → z = 평면 위 (x, y) */
export function onPlane(sx: number, sy: number, z: number) {
  const d = ray(sx, sy);
  const t = (z - CAM[2]) / d[2];
  return { x: CAM[0] + d[0] * t, y: CAM[1] + d[1] * t };
}

/* ---------- 존·공 목표 ---------- */
/**
 * 실제 규격 (m): 홈 플레이트 폭 0.432 (앞 네모 0.216 + 뒤 뾰족 0.216, 앞 끝 z = 0, 뾰족한 끝 z = −0.432)
 * 존: 플레이트 폭, 높이는 무릎 아래 (0.46) ~ 가슴과 허리띠 사이 (1.07) (보통 키 타자), 플레이트 가운데 (z = −0.1)
 * 투수판 앞 끝은 플레이트 뾰족한 끝에서 18.44 (→ z 18.0), 마운드 지름 5.49 · 높이 0.254, 가운데는 투수판보다 0.46 앞
 */
export const PLATE = 0.432;
export const ZONE = { x: PLATE / 2, y0: 0.46, y1: 1.07, z: -0.1 };
const RUBBER_Z = 18.44 - PLATE;
const MOUND_C = RUBBER_Z - 0.46;
/** 마운드 높이 (m): 투수판 둘레는 0.254로 평평, 가장자리 (반지름 2.745)로 갈수록 부드럽게 0 */
function moundH(x: number, z: number) {
  const r = Math.hypot(x, z - MOUND_C);
  const k = Math.max(0, Math.min(1, (r - 0.9) / (2.745 - 0.9)));
  return 0.254 * (1 - k * k * (3 - 2 * k));
}
/**
 * 코스·배트 자리 칸: 9×9 (가운데 5×5가 존, 둘레 두 겹이 볼). 존을 5로 나눈 칸 크기 그대로 바깥으로 두 칸씩
 * (옆 두 칸 ≈ 17cm, 위아래 두 칸 ≈ 24cm)
 */
const G = 9;
const CW = (2 * ZONE.x) / 5;
const CH = (ZONE.y1 - ZONE.y0) / 5;
/** 칸 가운데 (m): 칸 0 왼쪽 · 8 오른쪽, 줄 0 위 · 8 아래 */
export const cellX = (c: number) => -ZONE.x + (c - 2 + 0.5) * CW;
export const cellY = (r: number) => ZONE.y1 - (r - 2 + 0.5) * CH;
/** 9×9 바깥 테두리 (그리기용) */
export const OUTER = {
  x: ZONE.x + 2 * CW,
  y0: ZONE.y0 - 2 * CH,
  y1: ZONE.y1 + 2 * CH,
};
/** 코스 (9×9 칸) → 공이 존을 지나는 3D 자리 */
export function targetOf(zone: number): V {
  return [cellX(zone % G), cellY(Math.floor(zone / G)), ZONE.z];
}
/** 화면 점 → 칸 (9×9, 멀면 null, clamp면 가장 가까운 칸) */
export function zoneAt(sx: number, sy: number, clamp = false) {
  const p = onPlane(sx, sy, ZONE.z);
  const c = Math.floor((p.x + OUTER.x) / CW);
  const r = Math.floor((OUTER.y1 - p.y) / CH);
  if (!clamp && (c < 0 || c >= G || r < 0 || r >= G)) return null;
  const k = (v: number) => Math.max(0, Math.min(G - 1, v));
  return k(r) * G + k(c);
}
/** 화면 점 → 칸 자리 (칸 단위 실수 [칸, 줄], 0~8로 자름): 배트를 칸 사이까지 부드럽게 옮길 때 */
export function cellPosAt(sx: number, sy: number): [number, number] {
  const p = onPlane(sx, sy, ZONE.z);
  const k = (v: number) => Math.max(0, Math.min(G - 1, v));
  return [k((p.x + OUTER.x) / CW - 0.5), k((OUTER.y1 - p.y) / CH - 0.5)];
}

/* ---------- 공의 날아옴 (물리) ---------- */
/**
 * 구종마다 구속 (도착 시간은 거리 ÷ 구속, 스리쿼터 기준)과 회전으로 생기는 가속 (중력 포함, m/s²): 실제보다 휨을 키워 화면에서 확실히 구별되게
 * - 직구 (148km/h, 약 0.41초): 역회전이 띄우는 힘으로 중력이 덜 먹어 거의 일직선, 가장 빠름
 * - 커브 (118km/h, 약 0.51초): 앞으로 도는 회전이 누름 → 처음엔 높이 떠오르다 끝에서 뚝 떨어짐 (관중석까지 솟지 않게)
 * - 슬라이더 (134km/h, 약 0.45초): 옆으로 도는 회전 → 처음엔 몸쪽으로 오다가 끝에서 바깥쪽 (1루 쪽, x+)으로 크게 휨 + 조금 떨어짐
 * - 체인지업 (130km/h, 약 0.46초): 직구처럼 던지지만 느리고, 팔 쪽 (3루 쪽, x−)으로 흐르며 떨어짐 (타자 타이밍을 뺏음)
 * - 커터 (142km/h, 약 0.42초): 직구처럼 빠르다가 끝에서 살짝 글러브 쪽 (x+)으로 꺾임
 * - 스위퍼 (130km/h, 약 0.46초): 슬라이더보다 느리고 옆으로 훨씬 크게 쓸고 나감 (떨어짐은 적음)
 * - 이퓨스볼 (82km/h, 약 0.73초): 아주 느리게 높이 떠서 무지개처럼 떨어짐 (회전이 거의 없어 중력만)
 * - 포크볼 (132km/h, 약 0.45초): 직구처럼 오다가 회전이 적어 끝에서 뚝 떨어짐 (체인지업보다 세로로 크게)
 * - 투심 (145km/h, 약 0.41초): 직구만큼 빠르지만 팔 쪽 (x−)으로 흐르며 가라앉음
 * - 너클볼 (110km/h, 약 0.54초): 회전이 거의 없어 날아오는 동안 이리저리 흔들림 (흔들림은 그 공의 코스로 정해 두 화면이 같음)
 * - 스플리터 (140km/h, 약 0.43초): 포크볼보다 빠르고 덜 떨어짐 (직구와 구별이 어려움)
 * - 슬러브 (124km/h, 약 0.48초): 슬라이더와 커브 사이, 대각선으로 크게 휨
 * - 너클 커브 (124km/h, 약 0.48초): 커브보다 빠르고 세로로 더 날카롭게 뚝
 * 투구 폼마다 같은 구종도 다르게 (팔 각도가 회전축을 바꿈):
 * - 오버핸드: 위에서 내리꽂음 → 세로 움직임이 큼 (직구는 덜 떨어지고, 커브·포크·체인지업은 더 떨어짐, 옆으로는 덜 휨)
 * - 스리쿼터: 비스듬히 위에서 → 세로·가로가 고루 (커브도 대각선으로)
 * - 사이드암: 옆에서 → 가로 움직임이 큼 (직구가 팔 쪽으로 흐르며 가라앉음, 슬라이더·스위퍼는 옆으로 크게 쓸고 나감)
 * - 언더핸드: 아래에서 떠오르듯 → 직구·커터·스위퍼가 떠오르고, 커브는 위로 휘어 오르는 듯, 옆으로 흐름
 * (오른손 투수 기준: 왼손 투수는 좌우가 반대 → x를 뒤집음)
 */
/** 폼 × 구종 가속 (직구 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 이퓨스볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브) */
const ACC: V[][] = [
  // 오버핸드
  [
    [0, -2.2, 0],
    [0.5, -17, 0],
    [10, -15, 0],
    [-4, -14, 0],
    [3, -8, 0],
    [19, -10, 0],
    [0, -10, 0],
    [0, -20, 0],
    [-5, -6, 0],
    [0, -9, 0],
    [-1, -15, 0],
    [6, -16, 0],
    [0, -22, 0],
  ],
  // 스리쿼터
  [
    [-5, -3.8, 0],
    [6, -13, 0],
    [16, -11, 0],
    [-8, -11, 0],
    [8, -4, 0],
    [27, -6, 0],
    [2, -10, 0],
    [-3, -16, 0],
    [-10, -7, 0],
    [0, -9, 0],
    [-5, -12, 0],
    [11, -14, 0],
    [3, -19, 0],
  ],
  // 사이드암
  [
    [-8, -6.5, 0],
    [13, -7, 0],
    [22, -5, 0],
    [-13, -8, 0],
    [12, -1.5, 0],
    [33, -2.5, 0],
    [2.5, -9, 0],
    [-6, -13, 0],
    [-14, -9, 0],
    [0, -9, 0],
    [-6, -11, 0],
    [17, -10, 0],
    [8, -15, 0],
  ],
  // 언더핸드
  [
    [-6, 1.5, 0],
    [8, 2.5, 0],
    [17, -1, 0],
    [-11, -5, 0],
    [9, 2, 0],
    [27, 2.5, 0],
    [2, -8, 0],
    [-7, -10, 0],
    [-12, -3, 0],
    [0, -8, 0],
    [-6, -8, 0],
    [13, -2, 0],
    [6, -3, 0],
  ],
];
/** 공을 놓는 곳: 던지는 순간 투수 손 (투수판 앞 약 1.5m, 높이는 폼마다: 오버핸드 가장 높게 · 스리쿼터 약 1.85m · 사이드암 옆으로 넓게 · 언더핸드 낮게), 왼손 투수는 좌우 반대 */
const released: (V | undefined)[] = [];
export const releasePoint = (hand = 0, slot = 0): V => {
  const r = (released[slot] ??=
    PITCHER_MODE === 'mocap'
      ? mocapPoseAt(RELEASE_PHASE).haR
      : videoSlot(slot)
        ? spriteHand(slot)
        : poseAt(RELEASE_PHASE, slot).haR);
  return hand ? [-r[0], r[1], r[2]] : r;
};
/**
 * 날아오는 시간 (초): 놓는 곳에서 홈 (존 한가운데)까지 거리 ÷ 화면에 보이는 구속 (표시와 실제 빠르기가 같게)
 * 휘는 정도 (가속)는 같아서, 빠르면 덜 휘고 느리면 더 휨
 */
export function flightTime(kmh: number, slot = 0) {
  const from = releasePoint(0, slot);
  const to = targetOf(MIDDLE);
  return Math.hypot(...sub(to, from)) / (kmh / 3.6);
}
/** 투구 하나가 날아오는 시간 (초): 구종·구속·투구 폼 그대로 */
export const flightOf = (pitch: number) =>
  flightTime(pitchKmh(pitch), slotOf(pitch));
/** t초 뒤 공 자리 (목표에 정확히 닿게 처음 속도를 거꾸로 구함), T: 날아오는 시간 (없으면 그 구종·폼의 가운데 구속) */
export function pitchAt(
  type: number,
  zone: number,
  t: number,
  T?: number,
  hand = 0,
  slot = 0
): V {
  T ??= flightTime(kmhOf(type, 2, slot), slot);
  const acc = ACC[slot][type];
  const a: V = hand ? [-acc[0], acc[1], acc[2]] : acc;
  const to = targetOf(zone);
  const from = releasePoint(hand, slot);
  const v0 = mul(sub(sub(to, from), mul(a, 0.5 * T * T)), 1 / T);
  const p = add(add(from, mul(v0, t)), mul(a, 0.5 * t * t));
  if (type !== KNUCKLE) return p;
  // 너클볼: 가운데쯤에서 가장 크게 흔들리고 처음·끝 (손·목표)은 그대로, 흔들림의 결은 코스로 정함
  // 손을 떠날 때·도착할 때는 흔들림이 부드럽게 0에서 시작·끝 (sin²): 손에서 곧게 나왔다가 날아오며 흔들림
  const u = Math.max(0, Math.min(1, t / T));
  const env = Math.sin(Math.PI * u) ** 2;
  const ph = (zone * 0.618) % 1;
  return add(p, [
    0.2 * env * Math.sin(2 * Math.PI * (1.7 * u + ph)),
    0.15 * env * Math.sin(2 * Math.PI * (2.3 * u + ph * 0.7 + 0.25)),
    0,
  ]);
}

/* ---------- 경기장 (한 번) ---------- */
const cache = new Map<string, { c: HTMLCanvasElement; x: number; y: number }>();

function hex(c: string): V {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 고정 잡음 (0~1): 땅·관중 결을 자리마다 같게 (그릴 때마다 바뀌지 않게) */
function hash2(a: number, b: number) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** 부드러운 잡음 (0~1): 칸 꼭짓점의 고정 잡음을 이어 섞음 (얼룩이 네모로 보이지 않게) */
function vnoise(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = x - i;
  const v = z - j;
  const a = hash2(i, j) + (hash2(i + 1, j) - hash2(i, j)) * u;
  const b = hash2(i, j + 1) + (hash2(i + 1, j + 1) - hash2(i, j + 1)) * u;
  return a + (b - a) * v;
}
/** 4×4 순서 점무늬 (0~1): 색 사이를 도트답게 섞음 */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);
const tint = (c: V, k: number): V =>
  c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))) as V;
const mixC = (a: V, b: V, k: number): V => lerp(a, b, k).map(Math.round) as V;

/**
 * 경기장 (실제 구장, 포수 뒤 망원): 땅은 광선 → 바닥 (마운드는 솟음), 위는 높이각·방위각으로
 * - 잔디: 홈에서 중견수 쪽으로 깎은 줄무늬 (1.5m), 가까운 곳은 풀결, 멀수록 어둡게
 * - 흙: 알갱이·얼룩, 잔디와 닿는 가장자리는 짙게, 마운드는 언덕 명암 (투수판은 디딤발 바로 뒤)
 * - 투수 뒤: 실제 영상에서 딴 구장 펜스·가운데 외야 관중석과 배터스 아이 (stadiumBackdrop: 심판 캠이 홈에서 본 방향 그대로)
 */
export function stadium() {
  const hit = cache.get('stadium');
  if (hit) return hit.c;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  const put = (x: number, y: number, col: V) => {
    const i = (y * W + x) * 4;
    img.data[i] = col[0];
    img.data[i + 1] = col[1];
    img.data[i + 2] = col[2];
    img.data[i + 3] = 255;
  };
  const MOUND: V = [0, 0, MOUND_C];
  const FENCE = 98;
  const GRASS_L = hex('#5aa84a');
  const GRASS_D = hex('#489340');
  const FOG = hex('#2a5e33');
  const DIRT = hex('#b9784a');
  const DIRT_D = hex('#9a6038');
  const MOUND_L = hex('#cc915e');
  const CHALK = hex('#f4f2ea');
  // 위쪽 (펜스·관중석) 높이각: 카메라 높이에서 그 높이·거리를 보는 각
  const elevOf = (h: number, dist: number) => Math.atan2(h - CAM[1], dist);
  /** 내야 흙인지: 홈 둘레·베이스 길·내야 둥근 띠 (그 안쪽 다이아몬드는 잔디), 파울 지역은 잔디 */
  const isDirt = (x: number, z: number) => {
    if (Math.abs(x) > z + 0.3) return false;
    const fromMound = Math.hypot(x, z - MOUND_C);
    if (fromMound < 2.745 || Math.hypot(x, z) < 4) return true;
    if (
      Math.hypot(x - 19.4, z - 19.4) < 2.2 ||
      Math.hypot(x + 19.4, z - 19.4) < 2.2 ||
      Math.hypot(x, z - 38.8) < 2.2
    )
      return true;
    return fromMound < 29 && Math.abs(x) + Math.abs(z - 19.4) >= 17.2;
  };
  // 언덕 명암: 위·앞 (카메라 쪽)에서 비추는 조명
  const LAMP = norm([0.25, 0.9, -0.45]);
  const moundLight = (x: number, z: number) => {
    const e = 0.05;
    const dx = (moundH(x + e, z) - moundH(x - e, z)) / (2 * e);
    const dz = (moundH(x, z + e) - moundH(x, z - e)) / (2 * e);
    return 0.82 + 0.3 * dot(norm([-dx, 1, -dz]), LAMP);
  };
  // 실제 구장 먼 배경 (펜스·외야 관중석 도트 그림): 화면 가로 = 방위각, 세로 = 펜스 높이 / 펜스 위 높이각
  const pal = STADIUM_PALETTE.map(hex);
  const unpack = (b64: string) =>
    Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const wallTex = unpack(STADIUM_WALL.data);
  const groundTex = unpack(STADIUM_GROUND.data);
  const groundPal = STADIUM_GROUND_PALETTE.map(hex);
  // 영상에서 딴 칸 (바닥·펜스·관중석): 그 자체에 낮 햇빛이 있어 밤 조명 (가장자리 어둡게)을 안 씀
  let fromVideo = false;
  const standTex = unpack(STADIUM_STANDS.data);
  const azOf = (q: V) => Math.atan2(q[0], q[2]);
  const elOf = (q: V) => Math.atan2(q[1], Math.hypot(q[0], q[2]));
  const AZ0 = azOf(ray(0, 20));
  const AZ1 = azOf(ray(W, 20));
  const EL_TOP = elOf(ray(W / 2, 0));
  const tex = (t: Uint8Array, tw: number, th: number, u: number, v: number) =>
    pal[
      t[
        Math.min(th - 1, Math.max(0, Math.floor(v * th))) * tw +
          Math.min(tw - 1, Math.max(0, Math.floor(u * tw)))
      ]
    ];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = ray(x + 0.5, y + 0.5);
      const bay = BAYER[(y & 3) * 4 + (x & 3)];
      let col: V;
      if (d[1] < -0.0005) {
        let t = -CAM[1] / d[1];
        // 마운드는 솟아 있음 (투수판 높이 0.254): 광선이 그 높이로 내려온 곳부터 땅에 닿을 때까지 따라가며
        // 언덕에 먼저 닿는지 찾음 (투수가 평평하게 칠한 마운드 위에 떠 보이지 않게)
        const t1 = (MOUND_TOP[1] - CAM[1]) / d[1];
        for (let i = 0; i <= 48; i++) {
          const s = t1 + ((t - t1) * i) / 48;
          const q = add(CAM, mul(d, s));
          if (q[1] <= moundH(q[0], q[2])) {
            t = s;
            break;
          }
        }
        const p = add(CAM, mul(d, t));
        const [gx, , gz] = p;
        const fromMound = Math.hypot(gx - MOUND[0], gz - MOUND[2]);
        const fromHome = Math.hypot(gx, gz);
        const foul = Math.abs(gx) > gz + 0.3;
        // 가까운 곳만 결 (한 칸이 화면 점 하나보다 클 때): 멀리서 반짝이지 않게
        const near = t < 45;
        const grain = (cell: number) =>
          near ? hash2(Math.floor(gx / cell), Math.floor(gz / cell)) : 0.5;
        if (fromHome > FENCE) {
          // 수평선 아래로 보이는 펜스 아랫부분: 위쪽과 같은 실제 구장 펜스 그림
          const az = Math.atan2(d[0], d[2]);
          const el = Math.atan2(d[1], Math.hypot(d[0], d[2]));
          const w0 = elevOf(0, FENCE);
          col = tex(
            wallTex,
            STADIUM_WALL.w,
            STADIUM_WALL.h,
            (az - AZ0) / (AZ1 - AZ0),
            1 - Math.max(0, (el - w0) / (elevOf(3.2, FENCE) - w0))
          );
        } else if (Math.abs(Math.abs(gx) - gz) < 0.06 + t * 0.0016 && gz > 0) {
          col = CHALK; // 파울 라인
        } else if (fromMound < 2.745) {
          // 마운드 (지름 5.49m) + 투수판 (61×15cm): 꼭대기는 밝은 흙, 비탈은 빛 방향대로, 가장자리는 짙게
          const rubber =
            Math.abs(gx) < 0.305 && gz > RUBBER_Z && gz < RUBBER_Z + 0.152;
          const base = fromMound < 1.5 ? MOUND_L : DIRT;
          col = tint(base, moundLight(gx, gz) * (0.96 + 0.08 * grain(0.07)));
          if (fromMound > 2.55) col = mixC(col, DIRT_D, 0.55);
          if (rubber) col = CHALK;
        } else {
          const base =
            Math.max(Math.abs(gx - 19.4), Math.abs(gz - 19.4)) < 0.25 ||
            Math.max(Math.abs(gx + 19.4), Math.abs(gz - 19.4)) < 0.25 ||
            Math.max(Math.abs(gx), Math.abs(gz - 38.8)) < 0.25;
          if (base) col = CHALK;
          else if (isDirt(gx, gz)) {
            // 알갱이 (5cm) + 부드러운 얼룩 (1.2m), 잔디와 닿는 곳 (0.2m 안에 잔디가 있으면)은 짙음
            const n = grain(0.05);
            const blot = vnoise(gx / 1.2, gz / 1.2);
            col = tint(
              DIRT,
              0.94 + 0.08 * blot + (n > 0.86 ? 0.06 : n < 0.1 ? -0.07 : 0)
            );
            const e = 0.2;
            if (
              !isDirt(gx + e, gz) ||
              !isDirt(gx - e, gz) ||
              !isDirt(gx, gz + e) ||
              !isDirt(gx, gz - e)
            )
              col = mixC(col, DIRT_D, 0.45);
          } else {
            // 잔디: 홈에서 중견수 쪽으로 깎은 줄무늬 (1.5m), 가까운 곳은 풀결, 멀수록 어둡게 (점무늬로 섞음)
            const stripe = Math.floor((gx + 100.75) / 1.5) % 2;
            col = stripe ? GRASS_L : GRASS_D;
            const n = grain(0.09);
            if (n > 0.82) col = tint(col, 1.07);
            else if (n < 0.14) col = tint(col, 0.93);
            const fog = Math.min(1, t / 130) * 0.6;
            col = mixC(col, FOG, fog + (bay - 0.5) * 0.08);
            if (foul) col = tint(col, 0.9);
          }
        }
        // 홈 플레이트: 앞 (z 0 ~ −0.216) 네모, 뒤 (~ −0.432) 뾰족
        const ax = Math.abs(gx);
        if (
          gz <= 0 &&
          gz >= -PLATE &&
          ax <= PLATE / 2 &&
          (gz >= -PLATE / 2 || ax <= gz + PLATE)
        )
          col = hex('#ffffff');
        // 타석: 1.22 × 1.83m, 플레이트에서 0.152 떨어짐 (흰 분필 테두리 5cm)
        const bx0 = PLATE / 2 + 0.152;
        const inBox =
          ax >= bx0 && ax <= bx0 + 1.22 && Math.abs(gz + PLATE / 2) <= 0.915;
        const edge =
          inBox &&
          (ax - bx0 < 0.05 ||
            bx0 + 1.22 - ax < 0.05 ||
            0.915 - Math.abs(gz + PLATE / 2) < 0.05);
        if (edge) col = CHALK;
      } else {
        // 위: 방위각 (0 = 중견수)·높이각으로 펜스 → 관중석 → 하늘
        const az = Math.atan2(d[0], d[2]);
        const el = Math.atan2(d[1], Math.hypot(d[0], d[2]));
        const wallTop = elevOf(3.2, FENCE);
        const wallK = (el - elevOf(0, FENCE)) / (wallTop - elevOf(0, FENCE));
        if (wallK < 1) {
          // 실제 구장 외야 펜스 (파란 쿠션 + 실제 광고판)
          col = tex(
            wallTex,
            STADIUM_WALL.w,
            STADIUM_WALL.h,
            (az - AZ0) / (AZ1 - AZ0),
            1 - Math.max(0, wallK)
          );
        } else if (el < EL_TOP + 0.01) {
          // 실제 구장 외야 관중석 (파빌리온 지붕·간판·관중)
          crowdAt.push(y * W + x);
          col = tex(
            standTex,
            STADIUM_STANDS.w,
            STADIUM_STANDS.h,
            (az - AZ0) / (AZ1 - AZ0),
            1 - (el - wallTop) / (EL_TOP - wallTop)
          );
        } else {
          col = hex('#8fc3ea'); // 화면 위 바깥 (하늘)
        }
      }
      // 바닥: 실제 구장 영상 그림 (게임 카메라로 옮김), 단 분필 (파울 선·타석·홈·베이스)은 게임 그대로
      const gi = groundTex[y * STADIUM_GROUND.w + x];
      fromVideo = col !== CHALK && gi !== 255;
      if (fromVideo) col = groundPal[gi];
      else if (y < 40 && d[1] >= -0.0005) fromVideo = true; // 펜스·관중석도 영상 그림
      // 원래 그림만 밤 조명: 가운데가 밝고 가장자리는 조금 어둡게 (점무늬로)
      const vx = (x - W / 2) / (W / 2);
      const vy = (y - H * 0.45) / H;
      const vig = fromVideo
        ? 1
        : 1 - 0.13 * (vx * vx + vy * vy * 0.8) + (bay - 0.5) * 0.03;
      put(x, y, tint(col, vig));
    }
  g.putImageData(img, 0, 0);
  // 관중 자리 (밝은 사람 칸만: 지붕·배터스 아이 같은 어두운 칸은 움직이지 않게)
  crowd = crowdAt
    .filter((i) => {
      const k = i * 4;
      return img.data[k] + img.data[k + 1] + img.data[k + 2] > 330;
    })
    .map((i) => [
      i % W,
      Math.floor(i / W),
      img.data[i * 4],
      img.data[i * 4 + 1],
      img.data[i * 4 + 2],
    ]);
  cache.set('stadium', { c, x: 0, y: 0 });
  return c;
}
/** 관중석 칸 [x, y, r, g, b] (stadium()이 채움) */
let crowd: number[][] = [];
const crowdAt: number[] = [];
/**
 * 관중이 조금씩 움직이는 느낌: 0.18초마다 관중 칸의 2%쯤을 조금 밝게·어둡게 (배경 위에 덧그림, 과하지 않게)
 */
export function drawCrowd(g: CanvasRenderingContext2D, now: number) {
  const tick = Math.floor(now / 180);
  for (let i = 0; i < crowd.length; i++) {
    const h = hash2(i, tick);
    if (h > 0.02) continue;
    const [x, y, r, gg, b] = crowd[i];
    const k = h < 0.01 ? 0.82 : 1.12;
    g.fillStyle = `rgb(${Math.min(255, r * k) | 0},${Math.min(255, gg * k) | 0},${Math.min(255, b * k) | 0})`;
    g.fillRect(x, y, 1, 1);
  }
}

/* ---------- 입체 (거리장) 그리기 ---------- */
type Mat =
  | 'uni'
  | 'uniD'
  | 'cap'
  | 'skin'
  | 'glove'
  | 'belt'
  | 'sock'
  | 'shoe'
  | 'wood'
  | 'grip'
  | 'batGlove'
  | 'jersey'
  | 'logo'
  | 'sleeve'
  | 'eye'
  | 'gloveIn';
/** 재질마다 명암 5단계 (어두움 → 밝음) */
const RAMP: Record<Mat, string[]> = {
  uni: ['#6a84a2', '#9cb4cc', '#c8dae9', '#e6f0f8', '#ffffff'],
  uniD: ['#56708e', '#8aa2bc', '#b4c8dc', '#d6e4f0', '#eef5fb'],
  cap: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#5a94e0'],
  logo: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#5a94e0'],
  sleeve: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#4a84d8'],
  skin: ['#94583e', '#c4805e', '#e2a684', '#f6c8a8', '#ffe2cc'],
  eye: ['#0a1426', '#0a1426', '#14213a', '#14213a', '#22304e'],
  glove: ['#3e2210', '#64381a', '#8a5428', '#ac713a', '#c98e52'],
  gloveIn: ['#5a3418', '#7e4c24', '#a06432', '#bc7e42', '#d49a5a'],
  belt: ['#0c1628', '#152440', '#1f3456', '#2c4670', '#3a5684'],
  sock: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#4a84d8'],
  shoe: ['#080f1e', '#111c32', '#1c2a46', '#2a3c5e', '#3a5078'],
  wood: ['#5e3618', '#8e5a30', '#b8824e', '#d8a670', '#f0c890'],
  grip: ['#0c1628', '#18263e', '#26385a', '#34497a', '#46609a'],
  batGlove: ['#7a1a2a', '#a82a3e', '#d03e54', '#ee5e72', '#ff8a9a'],
  jersey: ['#56708e', '#8aa2bc', '#b4c8dc', '#d6e4f0', '#eef5fb'],
};
const OUTLINE = '#081428';
const LIGHT = norm([-0.55, 0.75, -0.4]);

type Prim =
  | { k: 's'; c: V; r: number; m: Mat }
  | { k: 'c'; a: V; b: V; ra: number; rb: number; m: Mat };

/** 점 p에서 가장 가까운 면까지 거리와 재질 */
function field(prims: Prim[], p: V): [number, Mat] {
  let best = 1e9;
  let mat: Mat = 'uni';
  for (const q of prims) {
    let d: number;
    if (q.k === 's') d = len(sub(p, q.c)) - q.r;
    else {
      const ab = sub(q.b, q.a);
      const t = Math.max(0, Math.min(1, dot(sub(p, q.a), ab) / dot(ab, ab)));
      d = len(sub(p, add(q.a, mul(ab, t)))) - (q.ra + (q.rb - q.ra) * t);
    }
    if (d < best) {
      best = d;
      mat = q.m;
    }
  }
  return [best, mat];
}

/** 입체들을 비춰 도트 그림으로 (화면에서 차지하는 네모만 계산), 테두리 둘러 줌 */
function render(prims: Prim[], key: string) {
  const hit = cache.get(key);
  if (hit) return hit;
  // 화면 네모: 모든 입체의 끝점을 투영 + 여유
  let x0 = W,
    y0 = H,
    x1 = 0,
    y1 = 0;
  let near = 1e9;
  let far = 0;
  for (const q of prims) {
    const pts =
      q.k === 's'
        ? [[q.c, q.r] as const]
        : [[q.a, q.ra] as const, [q.b, q.rb] as const];
    for (const [p, r] of pts) {
      const s = project(p);
      const pad = r * s.s + 2;
      x0 = Math.min(x0, s.x - pad);
      x1 = Math.max(x1, s.x + pad);
      y0 = Math.min(y0, s.y - pad);
      y1 = Math.max(y1, s.y + pad);
      near = Math.min(near, len(sub(p, CAM)) - r - 0.05);
      far = Math.max(far, len(sub(p, CAM)) + r + 0.05);
    }
  }
  x0 = Math.floor(Math.max(-40, x0));
  y0 = Math.floor(Math.max(-40, y0));
  x1 = Math.ceil(Math.min(W + 40, x1));
  y1 = Math.ceil(Math.min(H + 40, y1));
  const w = Math.max(1, x1 - x0 + 2);
  const h = Math.max(1, y1 - y0 + 2);
  const mats: (Mat | null)[] = new Array(w * h).fill(null);
  const tone: number[] = new Array(w * h).fill(0);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const d = ray(x0 + i + 0.5 - 1, y0 + j + 0.5 - 1);
      let t = near;
      for (let step = 0; step < 64 && t < far; step++) {
        const p = add(CAM, mul(d, t));
        const [dist, mat] = field(prims, p);
        if (dist < 0.002) {
          const e = 0.004;
          const n = norm([
            field(prims, add(p, [e, 0, 0]))[0] -
              field(prims, add(p, [-e, 0, 0]))[0],
            field(prims, add(p, [0, e, 0]))[0] -
              field(prims, add(p, [0, -e, 0]))[0],
            field(prims, add(p, [0, 0, e]))[0] -
              field(prims, add(p, [0, 0, -e]))[0],
          ]);
          const lam = Math.max(0, dot(n, LIGHT));
          const rim = Math.max(0, 1 - Math.abs(dot(n, d)));
          const v = 0.22 + 0.78 * lam - rim * 0.12;
          // 5단계로 (도트 느낌): 경계 근처는 바둑판 점무늬로 섞어 부드럽게
          const q = Math.max(0, Math.min(0.999, v)) * 5;
          const f = q % 1;
          const dither = f > 0.35 && f < 0.65 ? ((i + j) % 2 ? 0.5 : -0.5) : 0;
          const lvl = Math.min(4, Math.max(0, Math.floor(q + dither)));
          mats[j * w + i] = mat;
          tone[j * w + i] = lvl;
          break;
        }
        t += Math.max(dist * 0.85, 0.0015);
      }
    }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const m = mats[j * w + i];
      if (m) {
        g.fillStyle = RAMP[m][tone[j * w + i]];
        g.fillRect(i, j, 1, 1);
      } else {
        const nb =
          (i > 0 && mats[j * w + i - 1]) ||
          (i < w - 1 && mats[j * w + i + 1]) ||
          (j > 0 && mats[(j - 1) * w + i]) ||
          (j < h - 1 && mats[(j + 1) * w + i]);
        if (nb) {
          g.fillStyle = OUTLINE;
          g.fillRect(i, j, 1, 1);
        }
      }
    }
  const out = { c, x: x0 - 1, y: y0 - 1 };
  cache.set(key, out);
  return out;
}

/* ---------- 투수 ---------- */
/** 투수 발 기준: 투수판 위 (마운드 높이 0.254) */
const MOUND_TOP: V = [0, 0.254, RUBBER_Z + 0.08];
/** 앞으로 내딛는 보폭·팔 뻗음을 실제처럼 늘림 (열쇠 자세의 앞쪽 z에 곱함): 공을 투수판 앞 약 1.6m에서 놓게 */
const STRIDE = 1.9;
type Pose = Record<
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
const KEYS: [number, Pose][] = [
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
type VideoPitcher = {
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
const THREE_QUARTER_N = THREE_QUARTER_FRAMES.length;
const VIDEO: Record<number, VideoPitcher> = {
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
const FOLLOW_MAX_MS = 900;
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
function videoFrame(p: number, count: number, release: number, start = 0) {
  const q = Math.max(0, Math.min(1, p));
  return q <= RELEASE_PHASE
    ? start + (q / RELEASE_PHASE) * (release - start)
    : release +
        ((q - RELEASE_PHASE) / (1 - RELEASE_PHASE)) * (count - 1 - release);
}
const threeQuarterFrame = (p: number) =>
  videoFrame(p, THREE_QUARTER_N, THREE_QUARTER_RELEASE, THREE_QUARTER_SET);
/** 영상 장 → 동작 단계 (threeQuarterFrame의 거꾸로) */
function threeQuarterPhase(f: number) {
  return f <= THREE_QUARTER_RELEASE
    ? (Math.max(0, f - THREE_QUARTER_SET) /
        (THREE_QUARTER_RELEASE - THREE_QUARTER_SET)) *
        RELEASE_PHASE
    : RELEASE_PHASE +
        ((f - THREE_QUARTER_RELEASE) /
          (THREE_QUARTER_N - 1 - THREE_QUARTER_RELEASE)) *
          (1 - RELEASE_PHASE);
}
function mocapPoseAt(p: number): Pose {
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
const sheets: Record<number, HTMLImageElement> =
  PITCHER_MODE === 'sprite' && typeof Image !== 'undefined'
    ? Object.fromEntries(
        Object.entries(VIDEO).map(([slot, v]) => [
          slot,
          Object.assign(new Image(), { src: v.src }),
        ])
      )
    : {};
/** 그 폼의 영상 도트 그림을 다 불러오면 cb (이미 됐거나 영상 그림을 안 쓰면 바로), 돌려준 함수로 그만 기다림 */
export function whenPitcherSprite(slot: number, cb: () => void) {
  const s = sheets[slot];
  if (!s || (s.complete && s.naturalWidth)) {
    cb();
    return () => {};
  }
  s.addEventListener('load', cb);
  return () => s.removeEventListener('load', cb);
}
/**
 * 영상 도트 그림 한 장의 왼쪽 위 (화면 점): 디딤발 신발 바닥을 투수판 위에 맞추고,
 * 장마다 옆으로 옮김 (홈 쪽으로 곧게 · 마무리는 가운데로)
 */
/** 영상 투수의 디딤발 자리 (m, MOUND_TOP 기준 z): 투수판 위가 아니라 앞 끝 바로 앞 (실제처럼 투수판이 발 뒤에 보이게) */
const SPRITE_SOLE_DZ = -0.16;
function spriteOrigin(v: VideoPitcher, f: number) {
  const pv = project(add(MOUND_TOP, [v.groundX, 0, SPRITE_SOLE_DZ]));
  return {
    x: Math.round(pv.x - v.pivot[0] + v.dx[f]),
    y: Math.round(pv.y - v.pivot[1]),
  };
}
function spriteAt(p: number, slot: number) {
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
function spriteHand(slot: number): V {
  const v = VIDEO[slot];
  const o = spriteOrigin(v, v.release);
  const z = MOUND_TOP[2] + SPRITE_SOLE_DZ + v.handZ;
  const q = onPlane(o.x + v.hand[0], o.y + v.hand[1], z);
  return [v.releaseX ?? q.x, v.releaseY ?? q.y, z];
}

/*
 * 타자 그림 (기본 video, 주소에 ?batter=body 면 몸만 영상 + 게임 배트, ?batter=none 이면 원래 배트·장갑만)
 * - video: 타자 연습 영상의 몸 + 배트 (게임 배트는 안 그림: 노리는 칸은 존 표시로)
 * - body: 몸만 영상, 배트는 원래 게임 배트 (노리는 칸을 따라 움직임)
 * 장: 세트 (기다림) → 공이 오는 동안 내딛음 → 휘두름 (k 0~1, 맞히는 장이 k 0.48) → 마무리 (k 1~1.8)
 */
export const BATTER_MODE: 'none' | 'video' | 'body' = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get(
    'batter'
  );
  return q === 'none' || q === 'body' ? q : 'video';
})();
const batterImg: HTMLImageElement | null =
  BATTER_MODE !== 'none' && typeof Image !== 'undefined'
    ? Object.assign(new Image(), {
        src: BATTER_MODE === 'video' ? batterSheet : batterBodySheet,
      })
    : null;
type BatterSheet = typeof BATTER_SHEET | typeof BUNT_SHEET;
const buntImg: HTMLImageElement | null =
  BATTER_MODE !== 'none' && typeof Image !== 'undefined'
    ? Object.assign(new Image(), { src: buntSheet })
    : null;
/** 스윙 k 가운데 맞히는 때 (배트 그림과 같음) */
export const SWING_CONTACT_K = 0.48;
/** 기다리는 동안 살짝 왔다 갔다 하는 구간 (내딛기 끝 무렵, 스윙 직전 준비 자세: 손만 조금 움직임) 과 그 속도 (영상 속도의 몇 배) */
const IDLE_PART: readonly [number, number] = [0.5, 0.55];
const IDLE_RATE = 0.08;
/** 번트 대고 기다리는 장 범위 (번트 시트) */
const BUNT_HOLD: readonly [number, number] = [52, 58];
/**
 * 타자 기다리는 장 (투구와 무관하게 타자 쪽 시간으로만): 번트 자세면 배트를 댄 장을 고정,
 * 아니면 준비 자세 구간을 천천히 왔다 갔다 (가만히 서 있지 않으면서, 스윙 시작 장과 가깝게). 스윙은 이 장에서 바로 이어짐
 */
export function batterIdleFrame(now: number, bunt = false) {
  const B: BatterSheet = bunt ? BUNT_SHEET : BATTER_SHEET;
  if (bunt) {
    // 번트를 대고 기다리는 동안도 살짝 (시트 52~58: 배트를 댄 자세, 60부터는 뒷발이 갈라져 안 씀)
    const n = BUNT_HOLD[1] - BUNT_HOLD[0];
    const t = Math.floor((now / 1000) * B.fps * IDLE_RATE) % (2 * n);
    return BUNT_HOLD[0] + (t < n ? t : 2 * n - t);
  }
  const len = B.stride[1] - B.stride[0];
  const a = Math.round(B.stride[0] + len * IDLE_PART[0]);
  const n = Math.max(1, Math.round(len * (IDLE_PART[1] - IDLE_PART[0])));
  const t = Math.floor((now / 1000) * B.fps * IDLE_RATE) % (2 * n);
  return a + (t < n ? t : 2 * n - t);
}
/**
 * 휘두르는 장: 스윙이 시작된 순간의 장 start에서 이어서 맞히는 장까지 (k 0~0.48), 스윙 끝 (~1), 마무리 (1~1.8),
 * 그 뒤엔 마무리 마지막 장에 멈춤 — 일찍 휘둘러도 장이 건너뛰지 않음
 */
export function batterSwingFrame(k: number, start: number, bunt = false) {
  const B: BatterSheet = bunt ? BUNT_SHEET : BATTER_SHEET;
  let f: number;
  if (k <= SWING_CONTACT_K)
    f = Math.round(start + (B.contact - start) * (k / SWING_CONTACT_K));
  else if (k <= 1)
    // 맞힌 다음 장은 B.follow부터
    f = Math.round(
      B.follow +
        (B.swing[1] - B.follow) *
          ((k - SWING_CONTACT_K) / (1 - SWING_CONTACT_K))
    );
  else
    f = Math.round(
      B.finish[0] + (B.finish[1] - B.finish[0]) * Math.min(1, (k - 1) / 0.8)
    );
  // 팔·배트가 한 덩어리 블러인 장은 건너뜀: 바로 다음 쓸 수 있는 장으로
  const skip: readonly number[] = B.skip;
  while (skip.includes(f)) f++;
  return f;
}
/** 영상 타자의 발 자리 (m): 실제 타석 (원래 타자와 같은 자리, 실제 크기) */
const VIDEO_BATTER_X = -1.0;
/** 영상 타자 투명도: 실제 크기라 존을 조금 가리므로 비쳐 보이게 */
export const VIDEO_BATTER_ALPHA = 0.7;
/** 오른손 타자 그림 (장): 세트 자세의 발 가운데를 타석의 발 자리에 (좌타는 그리는 쪽에서 뒤집음) */
export function batterAt(f: number, bunt = false) {
  const img = bunt ? buntImg : batterImg;
  const B: BatterSheet = bunt ? BUNT_SHEET : BATTER_SHEET;
  if (!img?.complete || !img.naturalWidth) return null;
  const key = `batter${bunt ? 'B' : ''}:${f}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [fw, fh] = B.frame;
  const c = document.createElement('canvas');
  c.width = fw;
  c.height = fh;
  c.getContext('2d')!.drawImage(
    img,
    (f % B.cols) * fw,
    Math.floor(f / B.cols) * fh,
    fw,
    fh,
    0,
    0,
    fw,
    fh
  );
  const feet = project([VIDEO_BATTER_X, 0, -0.3]);
  const out = {
    c,
    x: Math.round(feet.x - B.feet[0]),
    y: Math.round(feet.y - B.feet[1]),
  };
  cache.set(key, out);
  return out;
}

/**
 * 투구 폼마다 자세 (팔을 뒤로 뺀 뒤부터 놓을 때까지 바뀌고, 마무리에서 기본 자세 스리쿼터로 돌아옴):
 * - turn: 던지는 팔 (어깨 → 팔꿈치·손)을 앞뒤 축으로 돌리는 각 (도, −는 위로 세움)
 * - lean: 허리를 앞으로 더 숙이는 각 (도), drop: 무릎을 굽혀 몸을 낮추는 정도 (m)
 * - arm: 놓을 때 곧게 뻗은 팔의 방향 (어깨에서): 사이드암은 지면과 수평, 언더핸드 (잠수함)는 땅 가까이로 쓸어 올림
 */
const SLOT_POSE: {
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
const ARM = 0.62;
const ramp = (p: number, a: number, b: number) => {
  const k = Math.max(0, Math.min(1, (p - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const UPPER: (keyof Pose)[] = [
  'head',
  'neck',
  'shR',
  'elR',
  'haR',
  'shL',
  'elL',
  'haL',
];

function poseAt(p: number, slot = 0): Pose {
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

/* ---------- 배트 (앞쪽 타자의 손과 배트) ---------- */
/** 배트가 존을 가로지를 때 가장 잘 맞는 자리 (배럴, 손에서 0.62m)가 오는 x (손이 x = −0.49쯤일 때) */
const SWEET_X = 0.13;
/** 왼손 그림은 오른손 그림을 이 화면 x 줄을 축으로 뒤집어 그림: 투수 (투수판 가운데)·타자 (홈 플레이트 가운데) */
export const pitcherAxisX = () => project([0, 1.2, RUBBER_Z]).x;
export const plateAxisX = () => project([0, 0.8, ZONE.z]).x;
/** 좌타의 배트 자리 ↔ 뒤집어 그릴 오른손 배트 자리 (좌우 칸을 거울처럼) */
export const mirrorAim = (aim: number) =>
  Math.floor(aim / G) * G + (G - 1 - (aim % G));

/**
 * 타격 방식마다 스윙 궤도 (오른손 타자, 포수 뒤에서 본 모습: 투수 쪽이 z+), 순서는 엔진의 방식 번호 (0 당겨치기 · 1 밀어치기)
 * - 당겨치기: 공을 앞 (투수 쪽)에서 맞힘. 배트 끝이 손보다 먼저 돌아 나와 3루 쪽을 향하고, 크게 감아 돎
 * - 밀어치기: 공을 끝까지 붙여 깊은 곳에서 맞힘. 손이 앞서고 배트 끝은 뒤처져 (인사이드아웃) 1루 쪽을 향하고, 높게 뻗어 마무리
 * (번트는 휘두르지 않고 배트를 눕혀 댐: batAt에서 따로)
 */
const SWING_PATH: {
  /** 맞히는 자리의 손 (기다리는 자리 → 이곳) */
  hand: V;
  /** 맞히는 순간의 배트 방향 */
  hit: V;
  /** 맞히는 때 (휘두름 0~1 중) */
  at: number;
  /** 마무리 배트 방향 */
  finish: V;
}[] = [
  {
    hand: [-0.44, 0.04, 0.26],
    hit: [1, 0.02, 0.75],
    at: 0.48,
    finish: [-0.35, 0.32, -0.88],
  },
  {
    hand: [-0.28, -0.01, -0.06],
    hit: [1, 0.05, -0.6],
    at: 0.64,
    finish: [0.62, 0.7, -0.35],
  },
];

/**
 * 배트: 자리 (9×9 칸: 높이·좌우), 휘두름 k (−1 기다림, 0~1 휘두름), 타격 방식 (0 당겨치기 · 1 밀어치기 · 2 번트), 20단계
 * 번트는 기다릴 때부터 배트를 눕혀 존 앞에 대고, 공에 댈 때 앞으로 살짝 밀어 줌 (윗손은 배트 가운데 쪽으로)
 */
export function batAt(aim: number, k: number, intent = 0) {
  const step = k < 0 ? -1 : Math.round(Math.min(1, k) * 20);
  const kk = step < 0 ? -1 : step / 20;
  // 휘두르는 스윙의 기다리는 자세는 방식과 상관없이 같음 (그림도 하나만), 번트 자세는 따로
  const it = step < 0 && intent !== 2 ? 0 : intent;
  const bunt = it === 2;
  const path = SWING_PATH[it] ?? SWING_PATH[0];
  const y = cellY(Math.floor(aim / G));
  // 좌우: 배럴이 그 칸을 지나게 손·배트를 통째로 옮김
  const dx = cellX(aim % G) - SWEET_X;
  // 손: 타석 (왼쪽)에서 앞으로 나오며 휘두름
  const e = kk < 0 ? 0 : kk < 0.5 ? 2 * kk * kk : 1 - (-2 * kk + 2) ** 2 / 2;
  const hand: V = bunt
    ? [-0.49 + dx, y + 0.03, 0.1 + (kk < 0 ? 0 : 0.07 * Math.sin(Math.PI * kk))]
    : lerp(
        [-0.62 + dx, y + 0.34, 0.22],
        [path.hand[0] + dx, y + path.hand[1], path.hand[2]],
        e
      );
  // 배트 방향: 기다림 (어깨 위로 비스듬히 세움) → 존을 가로지름 (노림마다 각도) → 마무리 (노림마다)
  const idle: V = norm([0.1, 0.82, 0.52]);
  const hitDir: V = norm(path.hit);
  const finish: V = norm(path.finish);
  const dir = bunt
    ? norm([1, 0.1, 0.12])
    : kk < 0
      ? idle
      : kk < path.at
        ? norm(lerp(idle, hitDir, kk / path.at))
        : norm(lerp(hitDir, finish, (kk - path.at) / (1 - path.at)));
  const knob = add(hand, mul(dir, -0.06));
  const barrel = add(hand, mul(dir, 0.78));
  const mid = add(hand, mul(dir, 0.36));
  const prims: Prim[] = [
    // 실제 배트: 길이 84cm, 손잡이 지름 약 2.5cm → 배럴 최대 6.6cm (끝에서 조금 안쪽이 가장 굵음)
    {
      k: 'c',
      a: knob,
      b: add(hand, mul(dir, 0.16)),
      ra: 0.013,
      rb: 0.013,
      m: 'grip',
    },
    {
      k: 'c',
      a: add(hand, mul(dir, 0.16)),
      b: mid,
      ra: 0.013,
      rb: 0.024,
      m: 'wood',
    },
    {
      k: 'c',
      a: mid,
      b: add(hand, mul(dir, 0.72)),
      ra: 0.024,
      rb: 0.033,
      m: 'wood',
    },
    {
      k: 'c',
      a: add(hand, mul(dir, 0.72)),
      b: barrel,
      ra: 0.033,
      rb: 0.03,
      m: 'wood',
    },
    { k: 's', c: knob, r: 0.021, m: 'grip' },
    // 장갑 낀 두 손
    { k: 's', c: hand, r: 0.05, m: 'batGlove' },
    {
      k: 's',
      c: add(hand, mul(dir, bunt ? 0.34 : 0.08)),
      r: 0.05,
      m: 'batGlove',
    },
  ];
  return render(prims, `bat${aim}:${step}:${it}`);
}

/** 배트를 칸 가운데에서 (fx, fy)칸만큼 옮긴 화면 거리: 칸마다 만든 그림을 이만큼 밀어 칸 사이도 부드럽게 그림 */
export function batShift(aim: number, fx: number, fy: number) {
  const c = aim % G;
  const r = Math.floor(aim / G);
  const a = project([cellX(c), cellY(r), ZONE.z]);
  const b = project([cellX(c + fx), cellY(r + fy), ZONE.z]);
  return { x: b.x - a.x, y: b.y - a.y };
}

/** 그림 일감을 조금씩 나눠서 (한 장면에 12ms까지) 돌림: 멈추기 함수를 돌려줌 */
function runJobs(jobs: (() => void)[], onDone?: () => void) {
  let alive = true;
  const run = () => {
    if (!alive) return;
    const t0 = performance.now();
    while (jobs.length && performance.now() - t0 < 12) jobs.shift()!();
    if (jobs.length) setTimeout(run, 16);
    else onDone?.();
  };
  setTimeout(run, 30);
  return () => {
    alive = false;
  };
}

/** 투수 동작·배트 (한가운데 칸의 휘두름 전부, 존 칸들의 기다리는 자세)를 미리 만들어 둠 (처음 휘두를 때 끊기지 않게) */
export function warm(onDone?: () => void) {
  const jobs: (() => void)[] = [];
  if (PITCHER_MODE === 'mocap')
    for (let f = 0; f < THREE_QUARTER_N; f++)
      jobs.push(() => pitcherAt(threeQuarterPhase(f)));
  else
    for (let a = 0; a < SLOT_POSE.length; a++)
      for (let s = 0; s <= 32; s++) jobs.push(() => pitcherAt(s / 32, a));
  const mid = 4 * G + 4;
  for (const kind of [0, 1])
    for (let s = 0; s <= 20; s++) jobs.push(() => batAt(mid, s / 20, kind));
  for (let r = 2; r <= 6; r++)
    for (let c = 2; c <= 6; c++) jobs.push(() => batAt(r * G + c, -1));
  return runJobs(jobs, onDone);
}

/**
 * 배트를 다른 칸으로 옮기거나 번트 자세를 바꾸면 그 칸의 휘두름을 미리 (스윙 순간 끊기지 않게):
 * 당겨치기·밀어치기는 휘두르는 순간 고르니 둘 다, 번트 자세면 번트만
 */
export function warmBat(aim: number, bunt = false) {
  const kinds = bunt ? [2] : [0, 1];
  const jobs: (() => void)[] = [() => batAt(aim, -1, bunt ? 2 : 0)];
  for (const kind of kinds)
    for (let s = 0; s <= 20; s++) jobs.push(() => batAt(aim, s / 20, kind));
  return runJobs(jobs);
}

/* ---------- 타구 (맞은 공이 날아감) ---------- */
/** 타구 길 한 점의 간격 (초) */
export const PATH_DT = 1 / 60;
/**
 * 맞은 공이 날아가는 길 (PATH_DT마다 3D 자리, 맞은 자리에서 시작): 엔진이 정한 타구 속도·발사각·방향·비거리 그대로
 * - 뜬 공: 비거리 (dist)에 떨어지도록 포물선 (공기 저항을 줄인 중력으로 맞춤), 그 뒤 튀고 굴러감
 * - 땅볼: 바로 땅에 닿아 낮게 튀며 굴러가다 멈춤 (세게 맞을수록 멀리)
 * - 방향: 오른손 타자의 당겨치기 (+)는 3루 쪽 (x−), 왼손은 거울
 * - 아웃이면 잡힌 곳에서 멈춤 (수비수는 안 그리지만 결과와 맞게): 뜬 공 ('air')은 땅에 닿기 직전, 땅볼 ('ground')은 내야 끝 (35m)
 * - 굴러가는 공은 펜스 (fence: 방향 → 거리)에서 멈춤
 */
export function battedPath(
  b: { ev: number; la: number; spray: number; dist: number },
  hand: number,
  from: V,
  caught: 'air' | 'ground' | 'pitcher' | null = null,
  fence?: (spray: number) => number
): V[] {
  const sp = b.ev / 3.6;
  const la = (b.la * Math.PI) / 180;
  const side = hand === 1 ? 1 : -1;
  const th = (b.spray * Math.PI) / 180;
  const horiz = sp * Math.cos(la);
  let vx = horiz * Math.sin(th) * side;
  let vz = horiz * Math.cos(th);
  let vy = sp * Math.sin(la);
  // 뜬 공은 비거리에 맞춘 중력 (v² sin2θ / 거리), 땅볼·낮은 공은 보통 중력
  const range = (horiz * 2 * vy) / 9.8;
  const g = b.la > 5 && b.dist > 0 && range > 0 ? (9.8 * range) / b.dist : 9.8;
  let [x, y, z] = from;
  let landed = false;
  const out: V[] = [];
  for (let i = 0; i < 300; i++) {
    out.push([x, y, z]);
    x += vx * PATH_DT;
    z += vz * PATH_DT;
    vy -= g * PATH_DT;
    y += vy * PATH_DT;
    // 잡힌 공: 뜬 공은 땅에 닿기 직전, 땅볼은 내야 끝에서
    if (caught === 'air' && y <= 0.3 && vy < 0) break;
    if (caught === 'ground' && Math.hypot(x, z) >= 35) break;
    // 투수 앞 직선타: 마운드 (18.4m) 바로 앞에서 투수가 잡음
    if (caught === 'pitcher' && Math.hypot(x, z) >= 17) break;
    // 땅에 닿은 뒤 굴러가는 공은 펜스 앞에서 멈춤 (넘어가는 건 날아가는 공만)
    if (fence && landed && Math.hypot(x, z) >= fence(b.spray)) break;
    if (y <= 0) {
      // 땅에 닿음: 튀고 (반발 0.4), 마찰로 느려짐
      landed = true;
      y = 0;
      vy = Math.abs(vy) > 1.2 ? -vy * 0.4 : 0;
      const f =
        vy === 0
          ? Math.max(0, 1 - (6 * PATH_DT) / Math.max(0.5, Math.hypot(vx, vz)))
          : 0.72;
      vx *= f;
      vz *= f;
      if (Math.hypot(vx, vz) < 0.3 && vy === 0) break;
    }
    // 관중석 너머로 사라지면 그만
    if (Math.hypot(x, z) > 170) break;
  }
  return out;
}

/* ---------- 공 ---------- */
/**
 * 공 (화면 반지름 r): 빛 받은 명암 + 회전하는 실밥 (spin: 0 역회전 (직구·체인지업) · 1 앞회전 (커브) · 2 옆회전 (슬라이더·커터), a: 돈 각)
 */
export function drawBall(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin = -1,
  a = 0
) {
  const R = Math.max(0.8, r);
  const x0 = Math.floor(x - R - 1);
  const y0 = Math.floor(y - R - 1);
  const n = Math.ceil(R * 2 + 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = x0 + i + 0.5 - x;
      const dy = y0 + j + 0.5 - y;
      const d2 = dx * dx + dy * dy;
      if (d2 > (R + 0.9) * (R + 0.9)) continue;
      if (d2 > R * R) {
        g.fillStyle = OUTLINE;
        g.fillRect(x0 + i, y0 + j, 1, 1);
        continue;
      }
      const nz = Math.sqrt(Math.max(0, 1 - d2 / (R * R)));
      const nx = dx / R;
      const ny = dy / R;
      const lam = Math.max(0, -nx * 0.55 - ny * 0.6 + nz * 0.58);
      let col =
        lam > 0.75
          ? '#ffffff'
          : lam > 0.45
            ? '#e8f2fa'
            : lam > 0.2
              ? '#c4d6e8'
              : '#93aac4';
      if (R > 2.4 && spin >= 0) {
        // 실밥: 공 표면의 두 곡선 (회전 축에 따라 돌아감)
        let u: number;
        if (spin === 2) u = Math.atan2(ny, nz) + a;
        else
          u =
            Math.atan2(nx, nz) * 0 +
            Math.atan2(ny * (spin === 0 ? -1 : 1), nz) +
            a;
        const v = spin === 2 ? nx : nx;
        const seam = Math.abs(Math.sin(u * 2) * 0.55 - v);
        if (seam < 0.12 && nz > 0.2) col = (i + j) % 2 ? '#e04050' : '#b02a3c';
      }
      g.fillStyle = col;
      g.fillRect(x0 + i, y0 + j, 1, 1);
    }
}

/** 땅 그림자 (공 바로 아래 땅) */
export function shadowOf(p: V) {
  const s = project([p[0], 0, p[2]]);
  return { x: s.x, y: s.y, w: Math.max(2, 0.08 * s.s) };
}
