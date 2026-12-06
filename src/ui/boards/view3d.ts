/*
 * 3D 원근 (모드 7처럼): 평평한 판 그림을 비스듬히 내려다본 3D 판으로 그림 + 그 위 말·돌의 화면 자리·크기
 * - 판 윗면 자리 (u: 왼쪽 0 → 오른쪽 1, v: 먼 쪽 0 → 가까운 쪽 1), 높이 y (판 너비 = 1)
 * - 카메라는 판 앞 위에서 판 가운데쯤을 내려다봄 → 먼 줄일수록 작고 좁음
 * - 판 그림은 낮은 해상도에서 칸마다 판 그림을 찾아 칠함 (도트 그대로), 가는 줄은 끊기지 않게 3×3으로 살펴 줄 빛깔을 살림
 * - 누른 자리는 거꾸로 계산해 판 위 자리로 (unproject)
 */

type V3 = [number, number, number];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

export type View = {
  /** 캔버스 크기 */
  w: number;
  h: number;
  /** 판 윗면 자리 (u, v)와 높이 y → 화면 */
  project(u: number, v: number, y?: number): { x: number; y: number };
  /** 이 자리에서 판 그림 1칸이 화면 몇 칸으로 보이는지 (말·돌 크기) */
  scaleAt(u: number, v: number): number;
  /** 이 자리에서 판 위 동그라미가 세로로 얼마나 눌려 보이는지 (세로/가로, 원반 돌을 타원으로) */
  squashAt(u: number, v: number): number;
  /** 화면 → 판 윗면 자리 (판 밖이면 null) */
  unproject(x: number, y: number): { u: number; v: number } | null;
  /** 판 두께 (판 너비 1 기준) */
  thick: number;
};

/**
 * texW·texH: 판 윗면 그림 크기, near: 가까운 모서리의 화면 너비 (칸),
 * marginTop: 먼 줄 말이 판 위로 솟는 자리, marginBottom: 앞면·고드름·그림자 자리
 */
export function makeView(
  texW: number,
  texH: number,
  near: number,
  marginTop: number,
  marginBottom: number
): View {
  const D = texH / texW;
  const thick = 0.045;
  // 카메라: 판 앞 (z < 0) 위에서 판 가운데보다 조금 앞을 봄
  const C: V3 = [0, 1.05 * D + 0.25, -0.62];
  const T: V3 = [0, 0, D * 0.42];
  const f = norm(sub(T, C));
  const r: V3 = [1, 0, 0];
  const up: V3 = [0, f[2], -f[1]];
  const raw = (u: number, v: number, y: number) => {
    const p = sub([u - 0.5, y, (1 - v) * D], C);
    const zc = dot(p, f);
    return { x: dot(p, r) / zc, y: -dot(p, up) / zc };
  };
  // 가까운 모서리 너비로 배율, 위아래 여백으로 자리 잡기
  const F = near / (raw(1, 1, 0).x - raw(0, 1, 0).x);
  const minY = raw(0, 0, 0).y * F;
  const maxY = raw(0, 1, -thick).y * F;
  const w = Math.ceil(near + 8);
  const h = Math.ceil(maxY - minY + marginTop + marginBottom);
  const ox = w / 2;
  const oy = marginTop - minY;

  const project = (u: number, v: number, y = 0) => {
    const q = raw(u, v, y);
    return { x: ox + q.x * F, y: oy + q.y * F };
  };
  return {
    w,
    h,
    thick,
    project,
    scaleAt: (u, v) =>
      project(u + 0.5 / texW, v).x - project(u - 0.5 / texW, v).x,
    squashAt(u, v) {
      // 판 위 반지름 r인 동그라미: 가로 u ± r, 세로 v ± r / D (판 깊이 D)
      const r = 0.02;
      const w = project(u + r, v).x - project(u - r, v).x;
      const h = project(u, v + r / D).y - project(u, v - r / D).y;
      return Math.min(1, Math.max(0.2, h / w));
    },
    unproject(x, y) {
      const xn = (x - ox) / F;
      const yn = -(y - oy) / F;
      const dir: V3 = [
        f[0] + xn * r[0] + yn * up[0],
        f[1] + xn * r[1] + yn * up[1],
        f[2] + xn * r[2] + yn * up[2],
      ];
      if (dir[1] >= 0) return null;
      const t = -C[1] / dir[1];
      const px = C[0] + t * dir[0];
      const pz = C[2] + t * dir[2];
      const u = px + 0.5;
      const v = 1 - pz / D;
      return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? { u, v } : null;
    },
  };
}

/** 빛깔 #rrggbb → [r, g, b] */
const rgb = (c: string) =>
  [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));

/**
 * 3D 판 그림 (한 번만 만들어 둠): 윗면 (판 그림을 원근으로), 앞면 두께·고드름, 바닥 그림자
 * tex: 판 그림 캔버스, area: 그 안의 윗면 사각형, lines: 끊기지 않게 살릴 줄 빛깔들
 */
export function renderBoard3d(
  view: View,
  tex: HTMLCanvasElement,
  area: { x: number; y: number; w: number; h: number },
  lines: string[],
  face: string[],
  icicle: [string, string],
  /** 윗면 위에 원근으로 따로 그릴 것 (오목 줄처럼 1칸 굵기가 고르게 보여야 하는 것) */
  overlay?: (g: CanvasRenderingContext2D) => void
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = view.w;
  out.height = view.h;
  const g = out.getContext('2d')!;
  const src = tex
    .getContext('2d')!
    .getImageData(0, 0, tex.width, tex.height).data;
  const img = g.createImageData(view.w, view.h);
  const px = img.data;
  const lineSet = new Set(lines.map((c) => rgb(c).join(',')));
  const texel = (u: number, v: number) => {
    const tx =
      Math.min(area.w - 1, Math.max(0, Math.floor(u * area.w))) + area.x;
    const ty =
      Math.min(area.h - 1, Math.max(0, Math.floor(v * area.h))) + area.y;
    const k = (ty * tex.width + tx) * 4;
    return [src[k], src[k + 1], src[k + 2]];
  };

  // 바닥 그림자 (판 아래로 퍼진 어둠)
  const nl = view.project(0, 1, -view.thick);
  const nr = view.project(1, 1, -view.thick);
  for (let k = 0; k < 6; k++) {
    g.globalAlpha = 0.08 + k * 0.05;
    g.fillStyle = '#020810';
    const inset = k * 3;
    g.fillRect(
      Math.round(nl.x + inset),
      Math.round(nl.y + 2 + k),
      Math.round(nr.x - nl.x - inset * 2),
      3
    );
  }
  g.globalAlpha = 1;
  const shadow = g.getImageData(0, 0, view.w, view.h).data;
  px.set(shadow);

  // 윗면: 화면 칸마다 판 위 자리를 거꾸로 찾아 칠함
  const far = view.project(0, 0);
  const top = Math.floor(far.y);
  const bottom = Math.ceil(view.project(0, 1).y);
  const sub3 = [0.2, 0.5, 0.8];
  for (let y = top; y <= bottom; y++)
    for (let x = 0; x < view.w; x++) {
      const c = view.unproject(x + 0.5, y + 0.5);
      if (!c) continue;
      // 3×3 살펴보기: 줄 빛깔이 두 곳 이상이면 줄로 (먼 쪽에서 가는 줄이 끊기지 않게)
      let lineHits = 0;
      let lineColor: number[] | null = null;
      for (const dy of sub3)
        for (const dx of sub3) {
          const q = view.unproject(x + dx, y + dy);
          if (!q) continue;
          const t = texel(q.u, q.v);
          if (lineSet.has(t.join(','))) {
            lineHits++;
            lineColor = t;
          }
        }
      const t = lineHits >= 2 && lineColor ? lineColor : texel(c.u, c.v);
      // 먼 쪽은 살짝 어둡게 (깊이감)
      const shade = 0.9 + 0.1 * c.v;
      const k = (y * view.w + x) * 4;
      px[k] = t[0] * shade;
      px[k + 1] = t[1] * shade;
      px[k + 2] = t[2] * shade;
      px[k + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  overlay?.(g);

  // 앞면 (두께): 아래로 갈수록 짙은 띠, 위 모서리는 밝게
  const nearTop = view.project(0, 1).y;
  const rows = Math.max(2, Math.round(nl.y - nearTop));
  for (let k = 0; k <= rows; k++) {
    const yy = -view.thick * (k / rows);
    const a = view.project(0, 1, yy);
    const b = view.project(1, 1, yy);
    g.fillStyle =
      k === 0
        ? '#d4edfb'
        : face[
            Math.min(
              face.length - 1,
              Math.floor((k / (rows + 1)) * face.length)
            )
          ];
    g.fillRect(Math.round(a.x), Math.round(a.y), Math.round(b.x - a.x), 1);
  }
  // 앞면 세로 결
  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let u = 0.01; u < 0.99; u += 0.012 + rnd() * 0.03) {
    const a = view.project(u, 1, -view.thick * 0.2);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(
      Math.round(a.x),
      Math.round(a.y),
      1,
      Math.max(1, Math.round(rows * (0.3 + rnd() * 0.6)))
    );
  }
  // 고드름: 앞면 아래에 매달림 (가운데가 길고 끝이 가늘게)
  for (let u = 0.02; u < 0.98; u += 0.02 + rnd() * 0.045) {
    const a = view.project(u, 1, -view.thick);
    const len = 2 + Math.floor(rnd() * 7);
    for (let j = 0; j < len; j++) {
      g.fillStyle = j < len - 1 ? icicle[1] : icicle[0];
      g.fillRect(Math.round(a.x), Math.round(a.y) + j, j < len - 2 ? 2 : 1, 1);
    }
    g.fillStyle = icicle[0];
    g.fillRect(Math.round(a.x), Math.round(a.y), 1, Math.max(1, len - 2));
  }
  // 먼 모서리·옆 모서리 밝은 선 (얼음 모서리에 빛)
  for (let k = 0; k <= 60; k++) {
    const u = k / 60;
    const p = view.project(u, 0);
    g.fillStyle = '#ffffff';
    g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  for (let k = 0; k <= 80; k++) {
    const v = k / 80;
    const l = view.project(0, v);
    const r2 = view.project(1, v);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(Math.round(l.x), Math.round(l.y), 1, 1);
    g.fillStyle = 'rgba(120,170,210,0.9)';
    g.fillRect(Math.round(r2.x) - 1, Math.round(r2.y), 1, 1);
  }
  // 네 모서리 눈더미 (가까운 쪽이 더 크게)
  const snow = (u: number, v: number) => {
    const p = view.project(u, v);
    const s = Math.max(4, Math.round(view.scaleAt(u, v) * 7));
    g.fillStyle = '#ffffff';
    g.fillRect(Math.round(p.x - s / 2), Math.round(p.y) - 1, s, 2);
    g.fillRect(Math.round(p.x - s / 2) + 1, Math.round(p.y) - 2, s - 2, 1);
    g.fillStyle = '#cfe3f2';
    g.fillRect(Math.round(p.x - s / 2), Math.round(p.y) + 1, s, 1);
  };
  snow(0.02, 0.01);
  snow(0.98, 0.01);
  snow(0.02, 0.995);
  snow(0.98, 0.995);
  return out;
}

/** 판 위 두 점 (u, v)를 잇는 1칸 굵기 선 (원근으로) */
export function line3d(
  g: CanvasRenderingContext2D,
  view: View,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  color: string
) {
  const a = view.project(u0, v0);
  const b = view.project(u1, v1);
  g.fillStyle = color;
  if (Math.abs(b.y - a.y) < 0.5) {
    g.fillRect(
      Math.round(Math.min(a.x, b.x)),
      Math.round(a.y),
      Math.round(Math.abs(b.x - a.x)) + 1,
      1
    );
    return;
  }
  const n = Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    g.fillRect(
      Math.round(a.x + (b.x - a.x) * t),
      Math.round(a.y + (b.y - a.y) * t),
      1,
      1
    );
  }
}
