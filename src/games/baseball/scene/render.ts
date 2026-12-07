/*
 * 입체 도트 그리기: 구·캡슐 (거리장)을 빛 방향대로 명암 단계로 칠하고 테두리, 그린 그림은 cache에 둠
 */
import { CAM, H, W, project, ray } from './camera';
import { V, add, dot, len, mul, norm, sub } from './math';
import { Mat, OUTLINE, RAMP } from '../art/palette';

/* ---------- 경기장 (한 번) ---------- */
export const cache = new Map<
  string,
  { c: HTMLCanvasElement; x: number; y: number }
>();

export const LIGHT = norm([-0.55, 0.75, -0.4]);

export type Prim =
  | { k: 's'; c: V; r: number; m: Mat }
  | { k: 'c'; a: V; b: V; ra: number; rb: number; m: Mat };

/** 점 p에서 가장 가까운 면까지 거리와 재질 */
export function field(prims: Prim[], p: V): [number, Mat] {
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
export function render(prims: Prim[], key: string) {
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
