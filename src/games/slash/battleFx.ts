/** 점으로 그리는 전투 이펙트 (칼줄·칼금·파문·날리는 조각). 그림 파일·막수·게임 시간·판정과 무관 */
import {
  FX_DOT as D,
  FX_INK as C,
  crystal,
  contactStar,
  dot as point,
  line as stroke,
} from './combatFx';
import type { Fx } from '../../engine/iceFx';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
export type CombatRing = Extract<Fx, { kind: 'ring' }> & {
  tone?: 'ice' | 'ember' | 'gold';
};
export const ring = (
  t0: number,
  x: number,
  y: number,
  r: number,
  q: number,
  tone: CombatRing['tone'] = 'ice'
): CombatRing => ({ kind: 'ring', t0, x, y, r, q, tone });

/** 끊어진 두 겹 테의 파문: 인물을 덮지 않으면서 퍼지는 앞쪽이 또렷하게 */
export function drawPulse(
  g: CanvasRenderingContext2D,
  p: CombatRing,
  now: number,
  still = false
) {
  const age = now - p.t0,
    life = p.tone === 'ember' ? 410 : 480;
  if (age < 0) return true;
  if (age >= life) return false;
  const t = age / life,
    k = 1 - (1 - t) ** 3,
    r = p.r * (0.12 + 0.88 * k);
  const tint =
    p.tone === 'ember' ? C.ember : p.tone === 'gold' ? C.brass : C.teal;
  const fade = (1 - t) ** 1.7 * (still ? 0.42 : 0.72) * (p.r > 75 ? 0.6 : 1);
  const n = Math.min(128, Math.max(36, Math.ceil(r * 3)));
  g.save();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      group = Math.floor((i * 12) / n);
    if (((i * 12) / n) % 1 > 0.7) continue;
    g.globalAlpha = fade * (group % 3 === 0 ? 0.7 : 1);
    point(g, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * p.q, tint);
    if (age < 180) {
      g.globalAlpha = fade * 0.5;
      point(
        g,
        p.x + Math.cos(a) * r * 0.78,
        p.y + Math.sin(a) * r * p.q * 0.78,
        C.ivory
      );
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.18,
      rr = r * (0.65 + 0.25 * (i % 2));
    g.globalAlpha = fade * 0.65;
    stroke(
      g,
      p.x + Math.cos(a) * rr,
      p.y + Math.sin(a) * rr * p.q,
      p.x + Math.cos(a) * (rr + 2),
      p.y + Math.sin(a) * (rr + 2) * p.q,
      tint
    );
  }
  g.restore();
  return true;
}

/** 칼줄: 리본이 빠르게 열렸다가, 두 테가 벌어지며 짧은 조각으로 흩어짐 */
export function bladeWake(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  age: number,
  width = 1,
  stage = 1,
  still = false
) {
  const life = 270;
  if (age < 0 || age >= life) return;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1,
    ux = (x1 - x0) / len,
    uy = (y1 - y0) / len;
  const t = age / life,
    open = clamp(age / 42),
    fade = (1 - t) ** 1.4;
  const reach = Math.min(36, 10 + stage * 8),
    span = len + reach * 2;
  const startX = x0 - ux * reach,
    startY = y0 - 8 - uy * reach;
  const wide = Math.min(3.4, 1.5 + width * 0.8 + stage * 0.25) * (1 - t) ** 0.8;
  const samples = Math.min(520, Math.max(1, Math.ceil(span / D)));
  g.save();
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    if (u > open || u < t * 0.22) continue;
    const taper = Math.sin(Math.PI * u) ** 0.65;
    const bow =
      Math.sin(Math.PI * u) * (age < 65 ? 1.4 : 2.4) * Math.min(1, span / 45);
    const centerX = startX + ux * span * u - uy * bow,
      centerY = startY + uy * span * u + ux * bow;
    const half = wide * taper;
    g.globalAlpha = fade * (still ? 0.55 : 1);
    for (let v = -half; v <= half; v += D) {
      const rim = Math.abs(v) / Math.max(D, half);
      point(
        g,
        centerX - uy * v,
        centerY + ux * v,
        rim > 0.65 ? C.edge : rim > 0.27 ? C.teal : C.ivory
      );
    }
    if (age > 55 && age < 200 && i % 7 < 4) {
      g.globalAlpha = fade * 0.45;
      const gap = 1.5 + t * 3;
      point(g, centerX - uy * gap, centerY + ux * gap, C.teal);
    }
  }
  if (!still && age < 65)
    contactStar(g, x1, y1 - 8, 2.2 * (1 - age / 65), true);
  g.restore();
}

/** 적에 그어진 칼금: 방향이 있는 좁고 휜 줄, 이어서 드문드문 얼음 가시 (큰 별 대신) */
export function cutBloom(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  ux: number,
  uy: number,
  age: number,
  still = false
) {
  const life = 210;
  if (age < 0 || age >= life) return;
  const k = age / life,
    nx = -uy,
    ny = ux,
    half = 14 * clamp(age / 32),
    fade = (1 - k) ** 1.4;
  g.save();
  for (let d = -half; d <= half; d += D) {
    const profile = Math.max(0, 1 - (d / 14) ** 2),
      curve = profile * 2.4,
      wide = (1.8 - 1.2 * k) * profile;
    g.globalAlpha = fade;
    stroke(
      g,
      x + ux * d + nx * (curve - wide),
      y + uy * d + ny * (curve - wide),
      x + ux * d + nx * (curve + wide),
      y + uy * d + ny * (curve + wide),
      C.teal
    );
    point(g, x + ux * d + nx * curve, y + uy * d + ny * curve, C.ivory);
  }
  const spokes = still ? 3 : 5;
  for (let i = 0; i < spokes; i++) {
    const a = Math.atan2(uy, ux) + (i % 2 ? 1 : -1) * (0.45 + i * 0.41),
      r = 3 + k * (5 + i);
    g.globalAlpha = fade * 0.8;
    stroke(
      g,
      x + Math.cos(a) * r,
      y + Math.sin(a) * r * 0.7,
      x + Math.cos(a) * (r + 2 * (1 - k)),
      y + Math.sin(a) * (r + 2 * (1 - k)) * 0.7,
      i % 2 ? C.brass : C.teal
    );
  }
  if (age < 65) {
    g.globalAlpha = 1 - age / 80;
    contactStar(g, x, y, 3 * (1 - age / 80), true);
  }
  g.restore();
}

/** 깨질 때: 끊어진 작은 김 줄과 결정 면 몇 개 (여럿이 한꺼번에 깨져도 읽히게) */
export function fractureHalo(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  big: boolean,
  turn: number,
  still = false
) {
  if (age < 0 || age > 330) return;
  const t = age / 330,
    fade = (1 - t) ** 1.8,
    r = (big ? 8 : 4) + (big ? 25 : 14) * (1 - (1 - t) ** 2);
  g.save();
  g.globalAlpha = fade * (still ? 0.22 : 0.42);
  const n = big ? 30 : 18;
  for (let i = 0; i < n; i++) {
    if (i % 5 > 2) continue;
    const a = turn + (i / n) * Math.PI * 2;
    stroke(
      g,
      x + Math.cos(a) * r,
      y + Math.sin(a) * r * 0.45,
      x + Math.cos(a + 0.075) * r,
      y + Math.sin(a + 0.075) * r * 0.45,
      C.teal
    );
  }
  if (age < 190) {
    g.globalAlpha = fade * 0.85;
    for (let i = 0; i < (big ? 8 : 4); i++) {
      const a = turn + (i / (big ? 8 : 4)) * Math.PI * 2,
        from = 4 + t * 12,
        to = from + (big ? 8 : 5) * (1 - t);
      stroke(
        g,
        x + Math.cos(a) * from,
        y + Math.sin(a) * from * 0.7,
        x + Math.cos(a) * to,
        y + Math.sin(a) * to * 0.7,
        i % 3 ? C.ivory : C.brass
      );
    }
  }
  g.restore();
}

/** 날리는 조각: 가는 쪽으로 뻗은 가는 줄, 가장 큰 찬 조각만 결정 면으로 */
export function mote(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  color: string,
  age: number,
  life: number
) {
  const k = clamp(age / life),
    speed = Math.hypot(vx, vy),
    length = Math.min(4, 0.8 + speed * 0.018) * (1 - k * 0.65);
  const warm =
    color.startsWith('#ff') ||
    ['#e8bd74', '#c47b4f', '#a35b4f', '#ffd9a0'].includes(color);
  g.save();
  g.globalAlpha = Math.min(1, (1 - k) * 2) * 0.8;
  if (size > 1 && !warm && speed > 35)
    crystal(g, x, y, 2 + size * 0.65, 0.8, Math.atan2(vy, vx));
  else if (speed > 35)
    stroke(
      g,
      x,
      y,
      x - (vx / Math.max(1, speed)) * length,
      y - (vy / Math.max(1, speed)) * length,
      color
    );
  else point(g, x, y, color, D);
  g.restore();
}
