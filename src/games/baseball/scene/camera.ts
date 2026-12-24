/*
 * 카메라와 화면: 경기장 그림 크기 (W×H 점), 포수 뒤 카메라 원근 투영, 스트라이크 존·칸 자리 (9×9), 투수판·홈 축
 */
import { V, add, cross, dot, mul, norm, sub } from './math';
import { gridRow, gridCol, GRID, clampG } from '../rules/moves';

export const W = 240;

export const H = 180;

/* ---------- 카메라 ---------- */
// 포수 뒤 조금 높은 곳에서 망원으로 (중계 화면처럼): 투수와 존이 함께 크게 보임
export const CAM: V = [0.08, 1.95, -6.6];

export const LOOK: V = [0, 0.55, 14];

export const F = 560;

export const CX = W / 2;

// 존 아래 볼 칸 (낮은 볼)까지 화면에 들어오게 조금 위로
export const CY = H * 0.36;

export const FWD = norm(sub(LOOK, CAM));

export const RIGHT = norm(cross([0, 1, 0], FWD));

export const UP = cross(FWD, RIGHT);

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
export function ray(sx: number, sy: number): V {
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

export const RUBBER_Z = 18.44 - PLATE;

export const MOUND_C = RUBBER_Z - 0.46;

/** 마운드 높이 (m): 투수판 둘레는 0.254로 평평, 가장자리 (반지름 2.745)로 갈수록 부드럽게 0 */
export function moundH(x: number, z: number) {
  const r = Math.hypot(x, z - MOUND_C);
  const k = Math.max(0, Math.min(1, (r - 0.9) / (2.745 - 0.9)));
  return 0.254 * (1 - k * k * (3 - 2 * k));
}

/**
 * 코스·배트 자리 칸: 9×9 (가운데 5×5가 존, 둘레 두 겹이 볼). 존을 5로 나눈 칸 크기 그대로 바깥으로 두 칸씩
 * (옆 두 칸 ≈ 17cm, 위아래 두 칸 ≈ 24cm)
 */
export const G = GRID;

export const CW = (2 * ZONE.x) / 5;

export const CH = (ZONE.y1 - ZONE.y0) / 5;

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
  return [cellX(gridCol(zone)), cellY(gridRow(zone)), ZONE.z];
}

/** 화면 점 → 칸 (9×9, 멀면 null, clamp면 가장 가까운 칸) */
export function zoneAt(sx: number, sy: number, clamp = false) {
  const p = onPlane(sx, sy, ZONE.z);
  const c = Math.floor((p.x + OUTER.x) / CW);
  const r = Math.floor((OUTER.y1 - p.y) / CH);
  if (!clamp && (c < 0 || c >= G || r < 0 || r >= G)) return null;
  return clampG(r) * G + clampG(c);
}

/**
 * 화면 점 → 칸 자리 (칸 단위 실수 [칸, 줄]): 배트를 칸 사이까지 부드럽게 옮길 때
 * 9×9 바깥 끝까지 (−0.5 ~ 8.5): 배트 막대 가운데는 판정 칸에서 반 칸 비켜 있어 좌우 끝 칸을 고르려면 끝 칸 바깥 절반도 필요
 */
export function cellPosAt(sx: number, sy: number): [number, number] {
  const p = onPlane(sx, sy, ZONE.z);
  const k = (v: number) => Math.max(-0.5, Math.min(G - 0.5, v));
  return [k((p.x + OUTER.x) / CW - 0.5), clampG((OUTER.y1 - p.y) / CH - 0.5)];
}

/** 왼손 그림은 오른손 그림을 이 화면 x 줄을 축으로 뒤집어 그림: 투수 (투수판 가운데)·타자 (홈 플레이트 가운데) */
export const pitcherAxisX = () => project([0, 1.2, RUBBER_Z]).x;

export const plateAxisX = () => project([0, 0.8, ZONE.z]).x;

/** 좌타의 배트 자리 ↔ 뒤집어 그릴 오른손 배트 자리 (좌우 칸을 거울처럼) */
export const mirrorAim = (aim: number) =>
  gridRow(aim) * G + (G - 1 - gridCol(aim));
