/*
 * 3D 도트 체스 기물: 기물을 실제 입체로 만들어 (거리 함수, SDF) 빛을 비춰 그린 뒤 도트로 줄임
 * - 폰·룩·비숍·퀸·킹: 옆선 (높이마다 반지름)을 돌린 입체 + 깎기·붙이기 (룩 성벽 홈, 비숍 비스듬한 홈, 퀸 왕관 끝·구슬, 킹 십자가)
 * - 나이트: 말 머리 옆모습을 두께 있게 뽑아낸 입체 (가장자리 둥글게) + 받침
 * - 판과 같은 각도로 조금 위에서 내려다봄 (받침 윗면·룩 꼭대기 안쪽이 보임), 빛은 왼쪽 위 앞에서
 * - 명암을 몇 단계 빛깔로 줄이고 단계 사이는 점박이 (4×4 바이어 무늬), 바깥 테두리 + 부품 경계의 안쪽 선
 * 모든 모양은 이 게임용으로 직접 정한 것
 */
import type { Color, Kind } from '../../games/chess';

type P3 = [number, number, number];

/** 높이 (y) → 반지름: [y, r] 점들을 이은 꺾은선 */
function profile(points: [number, number][]) {
  return (y: number) => {
    if (y < points[0][0] || y > points[points.length - 1][0]) return -1;
    for (let k = 1; k < points.length; k++) {
      const [y1, r1] = points[k];
      if (y <= y1) {
        const [y0, r0] = points[k - 1];
        return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0);
      }
    }
    return -1;
  };
}

/** 돌린 입체까지의 거리 (어림): 옆으로는 반지름과의 차, 위아래로는 끝을 넘은 만큼 */
function lathe(p: P3, r: (y: number) => number, y0: number, y1: number) {
  const rho = Math.hypot(p[0], p[2]);
  const yy = Math.min(y1, Math.max(y0, p[1]));
  const rr = r(yy);
  const side = rho - rr;
  const cap = Math.max(y0 - p[1], p[1] - y1);
  return cap > 0 ? Math.hypot(Math.max(side, 0), cap) : side;
}
const sphere = (p: P3, c: P3, r: number) =>
  Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
function box(p: P3, c: P3, h: P3) {
  const q = [
    Math.abs(p[0] - c[0]) - h[0],
    Math.abs(p[1] - c[1]) - h[1],
    Math.abs(p[2] - c[2]) - h[2],
  ];
  const out = Math.hypot(
    Math.max(q[0], 0),
    Math.max(q[1], 0),
    Math.max(q[2], 0)
  );
  return out + Math.min(Math.max(q[0], q[1], q[2]), 0);
}
/** 2D 다각형까지의 거리 (안은 음수) */
function poly2(x: number, y: number, pts: [number, number][]) {
  let d = Infinity;
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    const ex = xi - xj;
    const ey = yi - yj;
    const t = Math.min(
      1,
      Math.max(0, ((x - xj) * ex + (y - yj) * ey) / (ex * ex + ey * ey))
    );
    d = Math.min(d, Math.hypot(x - xj - ex * t, y - yj - ey * t));
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside ? -d : d;
}

/* ---------- 기물 모양 (판 너비 1 = 칸 너비 기준, 받침 반지름 0.44) ---------- */

/** 모든 기물이 같이 쓰는 받침 (두 단 + 목) */
const BASE: [number, number][] = [
  [0, 0.44],
  [0.07, 0.44],
  [0.09, 0.39],
  [0.12, 0.36],
  [0.15, 0.38],
  [0.19, 0.31],
];

/** 폰: 받침이 좁고 몸통이 긴 날씬한 모양 */
const PAWN = profile([
  [0, 0.37],
  [0.06, 0.37],
  [0.08, 0.32],
  [0.11, 0.3],
  [0.14, 0.32],
  [0.18, 0.25],
  [0.5, 0.12],
  [0.53, 0.21],
  [0.58, 0.21],
  [0.61, 0.1],
  [0.66, 0.1],
]);
const ROOK = profile([
  ...BASE,
  [0.24, 0.28],
  [0.82, 0.24],
  [0.86, 0.32],
  [1.12, 0.32],
]);
const KNIGHT_BASE = profile([...BASE, [0.26, 0.28], [0.3, 0.27]]);
const BISHOP = profile([
  ...BASE,
  [0.24, 0.26],
  [0.74, 0.14],
  [0.79, 0.23],
  [0.83, 0.23],
  [0.87, 0.13],
  [0.9, 0.13],
]);
const QUEEN = profile([
  ...BASE,
  [0.24, 0.27],
  [0.9, 0.15],
  [0.94, 0.25],
  [0.98, 0.25],
  [1.02, 0.16],
  [1.1, 0.19],
  [1.32, 0.31],
]);
const KING = profile([
  ...BASE,
  [0.24, 0.27],
  [0.92, 0.15],
  [0.96, 0.26],
  [1.0, 0.26],
  [1.04, 0.17],
  [1.14, 0.21],
  [1.34, 0.28],
  [1.4, 0.27],
  [1.43, 0.17],
]);

/**
 * 말 머리 옆모습 (왼쪽을 봄, x: 음수가 앞)
 * 갈기 쪽이 불룩한 목 → 귀 → 이마 → 콧등 → 주둥이 → 입 모서리 홈 → 턱 → 목 아래 → 가슴
 */
const HORSE: [number, number][] = [
  [0.28, 0.3],
  [0.31, 0.55],
  [0.31, 0.8],
  [0.25, 0.98],
  [0.16, 1.12],
  [0.15, 1.35],
  [0.05, 1.22],
  [-0.02, 1.2],
  [-0.14, 1.14],
  [-0.3, 1.0],
  [-0.42, 0.88],
  [-0.47, 0.8],
  [-0.45, 0.74],
  [-0.36, 0.73],
  [-0.41, 0.68],
  [-0.32, 0.63],
  [-0.16, 0.67],
  [-0.06, 0.6],
  [-0.12, 0.5],
  [-0.25, 0.3],
];

/** 기물마다: 거리 함수, 높이, 무늬 (그 자리를 테두리 빛깔로: 눈 등) */
const PIECES: Record<
  Kind,
  { h: number; sdf: (p: P3) => number; mark?: (p: P3) => boolean }
> = {
  p: {
    h: 0.98,
    sdf: (p) => Math.min(lathe(p, PAWN, 0, 0.66), sphere(p, [0, 0.8, 0], 0.17)),
  },
  r: {
    h: 1.12,
    sdf(p) {
      let d = lathe(p, ROOK, 0, 1.12);
      // 꼭대기 안쪽을 파냄 (위에서 보면 성벽 고리)
      d = Math.max(d, -lathe(p, () => 0.22, 1.04, 1.3));
      // 성벽 홈: 네 방향 (십자로 깎음)
      if (p[1] > 0.98)
        d = Math.max(
          d,
          -Math.min(
            box(p, [0, 1.15, 0], [0.07, 0.17, 0.5]),
            box(p, [0, 1.15, 0], [0.5, 0.17, 0.07])
          )
        );
      return d;
    },
  },
  n: {
    h: 1.36,
    sdf(p) {
      // 두께: 목 쪽은 두껍고 주둥이 쪽은 가늘게, 볼은 볼록하게, 귀는 얇게
      const back = Math.min(1, Math.max(0, (p[0] + 0.45) / 0.7));
      const cheek =
        0.035 * Math.exp(-((p[0] + 0.1) ** 2 + (p[1] - 0.86) ** 2) / 0.012);
      let t = 0.075 + 0.07 * back + cheek;
      if (p[1] > 1.2) t *= 0.55;
      const head =
        Math.max(poly2(p[0], p[1], HORSE), Math.abs(p[2]) - t) - 0.03;
      return Math.min(lathe(p, KNIGHT_BASE, 0, 0.3), head);
    },
    mark(p) {
      const side = Math.abs(p[2]) > 0.04;
      // 콧구멍 (눈은 작게 그려지면 점처럼 보여 뺌)
      if (side && Math.hypot(p[0] + 0.42, p[1] - 0.83) < 0.026) return true;
      // 갈기: 목 뒤 가장자리를 따라 결 (가장자리와 거의 직각으로)
      if (
        p[0] > 0.12 &&
        p[1] > 0.5 &&
        p[1] < 1.1 &&
        poly2(p[0], p[1], HORSE) > -0.06
      ) {
        const f = (p[1] - p[0] * 0.5) * 8;
        return f - Math.floor(f) < 0.22;
      }
      return false;
    },
  },
  b: {
    h: 1.4,
    sdf(p) {
      // 주교관: 위가 뾰족한 달걀꼴 (돌린 입체), 꼭대기 구슬
      const mitre = lathe(
        p,
        (y) =>
          0.19 *
          Math.pow(Math.max(0, Math.sin((Math.PI * (y - 0.88)) / 0.46)), 0.75),
        0.88,
        1.32
      );
      return Math.min(
        lathe(p, BISHOP, 0, 0.9),
        mitre,
        sphere(p, [0, 1.36, 0], 0.07)
      );
    },
    // 주교관 앞의 비스듬한 홈
    mark: (p) =>
      p[2] > 0.04 &&
      p[1] > 0.98 &&
      p[1] < 1.22 &&
      Math.abs(p[0] * 0.9 + (p[1] - 1.1)) < 0.05,
  },
  q: {
    h: 1.52,
    sdf(p) {
      let d = lathe(p, QUEEN, 0, 1.32);
      // 왕관 끝: 여덟 갈래, 위로 갈수록 가늘게 (갈래 사이를 깎음)
      if (p[1] > 1.18) {
        const a = Math.atan2(p[2], p[0]) + Math.PI / 6;
        const near = Math.abs(((((a / (Math.PI / 3)) % 1) + 1) % 1) - 0.5) * 2; // 0: 갈래 가운데, 1: 갈래 사이
        const keep = 1 - (p[1] - 1.18) / 0.15;
        if (near > keep) d = Math.max(d, 0.02);
      }
      // 갈래 끝 구슬 여섯 개, 가운데 둥근 덮개와 꼭대기 구슬
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3 - Math.PI / 6;
        d = Math.min(
          d,
          sphere(p, [Math.cos(a) * 0.28, 1.36, Math.sin(a) * 0.28], 0.065)
        );
      }
      return Math.min(
        d,
        sphere(p, [0, 1.28, 0], 0.17),
        sphere(p, [0, 1.47, 0], 0.07)
      );
    },
  },
  k: {
    h: 1.72,
    sdf(p) {
      const body = Math.min(
        lathe(p, KING, 0, 1.43),
        sphere(p, [0, 1.42, 0], 0.13)
      );
      // 십자가: 세로 막대 + 가로 막대
      const cross = Math.min(
        box(p, [0, 1.6, 0], [0.07, 0.13, 0.06]),
        box(p, [0, 1.63, 0], [0.16, 0.055, 0.06])
      );
      return Math.min(body, cross);
    },
  },
};

/* ---------- 그리기 ---------- */

/** 내려다보는 각도 (판과 비슷하게) */
const PITCH = (28 * Math.PI) / 180;
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);
/** 보는 방향 (화면 안쪽) */
const DIR: P3 = [0, -SIN, -COS];
const LIGHT = (() => {
  const l: P3 = [-0.55, 0.75, 0.45];
  const n = Math.hypot(...l);
  return l.map((v) => v / n) as P3;
})();
const HALF = (() => {
  const h: P3 = [LIGHT[0] - DIR[0], LIGHT[1] - DIR[1], LIGHT[2] - DIR[2]];
  const n = Math.hypot(...h);
  return h.map((v) => v / n) as P3;
})();

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);

/** 테두리, 어두움 → 밝음 6단계, 반짝임 (백: 눈·얼음, 흑: 깊은 얼음) */
const TONES: Record<Color, string[]> = {
  w: [
    '#2b4e6c',
    '#4f7898',
    '#7499b8',
    '#9cbdd6',
    '#c4dcee',
    '#e6f2fb',
    '#ffffff',
    '#ffffff',
  ],
  b: [
    '#02050b',
    '#060e1b',
    '#0c1a2f',
    '#142946',
    '#1d3b63',
    '#2a5585',
    '#3d77b3',
    '#9fe6ff',
  ],
};

/** 화면 칸 (sx, sy: 기물 너비 1 단위)에서 기물에 닿는 자리 (없으면 null) */
function trace(
  sdf: (p: P3) => number,
  sx: number,
  sy: number,
  h: number
): P3 | null {
  // 화면 칸에서 보는 방향으로 나아감: 시작은 기물 앞 위 바깥
  const o: P3 = [sx, sy * COS + 2 * SIN, -sy * SIN + 2 * COS];
  let t = 0;
  for (let k = 0; k < 90; k++) {
    const p: P3 = [o[0] + DIR[0] * t, o[1] + DIR[1] * t, o[2] + DIR[2] * t];
    if (p[1] < -0.02 || t > 4 + h) return null;
    const d = sdf(p);
    if (d < 0.0015) return p;
    t += Math.max(d * 0.8, 0.003);
  }
  return null;
}

function normal(sdf: (p: P3) => number, p: P3): P3 {
  const e = 0.004;
  const n: P3 = [
    sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]),
    sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]),
    sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e]),
  ];
  const l = Math.hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * 3D 도트 기물 그림: 너비 w칸 (기물 너비 1 = w-2칸, 양옆 테두리 자리), 높이는 기물 높이에 맞춤
 * 밑동 가운데가 그림 맨 아래 줄 가운데
 */
export function pieceSprite3d(
  color: Color,
  kind: Kind,
  w: number
): HTMLCanvasElement {
  const key = `${color}${kind}${w}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const P = PIECES[kind];
  const unit = (w - 2) / 0.92;
  // 화면에 보이는 높이: 기물 높이 × cos + 받침 앞뒤 깊이 × sin
  const h = Math.ceil((P.h * COS + 0.9 * SIN) * unit) + 3;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, h);
  const T = TONES[color];
  const rgb = T.map((x) =>
    [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16))
  );

  // 칸마다: 닿는 자리, 깊이, 빛 → 단계 (0: 비었음)
  const tone = new Int8Array(w * h);
  const depth = new Float32Array(w * h).fill(Infinity);
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const sx = (px + 0.5 - w / 2) / unit;
      // 맨 아래 줄 = 받침 앞 끝 (y = 0, z = 0.44)
      const sy = (h - 1.5 - py) / unit - 0.44 * SIN;
      const p = trace(P.sdf, sx, sy, P.h);
      if (!p) continue;
      const i = py * w + px;
      depth[i] = p[0] * DIR[0] + p[1] * DIR[1] + p[2] * DIR[2];
      if (P.mark?.(p)) {
        tone[i] = -1;
        continue;
      }
      const n = normal(P.sdf, p);
      const diff = Math.max(
        0,
        n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]
      );
      const spec = Math.pow(
        Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]),
        28
      );
      // 가장자리 빛 (보는 방향과 거의 직각인 면): 흑 기물은 얼음빛 테두리
      const rim = Math.pow(
        1 - Math.abs(n[0] * DIR[0] + n[1] * DIR[1] + n[2] * DIR[2]),
        3
      );
      // 바닥 가까이 어둡게 (닿는 곳 그늘)
      const ao = 0.75 + 0.25 * Math.min(1, p[1] / 0.18);
      const v =
        (0.1 + 0.9 * diff) * ao + (color === 'b' ? rim * 0.35 : rim * 0.08);
      // 단계 1~6 + 점박이, 반짝임은 7
      const lv = Math.min(5.999, Math.max(0, v * 5.6));
      let level = 1 + Math.floor(lv);
      // 점박이는 단계가 바뀌는 언저리에서만 (넓은 면이 격자무늬로 거칠어 보이지 않게)
      const frac = lv - Math.floor(lv);
      if (
        Math.abs(frac - 0.5) < 0.22 &&
        frac > BAYER[(py % 4) * 4 + (px % 4)] &&
        level < 6
      )
        level++;
      else if (frac >= 0.72 && level < 6) level++;
      if (spec > 0.55) level = 7;
      tone[i] = level;
    }
  // 바깥 테두리, 깊이가 크게 바뀌는 곳 (부품 경계)은 안쪽 선
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= w || y >= h ? 0 : tone[y * w + x];
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      let t = tone[i];
      if (t === 0) continue;
      const edge =
        !at(px - 1, py) ||
        !at(px + 1, py) ||
        !at(px, py - 1) ||
        !at(px, py + 1);
      let inner = false;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const j = (py + dy) * w + px + dx;
        if (
          px + dx < w &&
          py + dy < h &&
          tone[j] !== 0 &&
          Math.abs(depth[j] - depth[i]) > 0.09 &&
          depth[j] < depth[i]
        )
          inner = true;
      }
      if (t === -1 || edge) t = 0;
      else if (inner) t = Math.max(1, t - 3);
      const k = i * 4;
      const col = rgb[t];
      img.data[k] = col[0];
      img.data[k + 1] = col[1];
      img.data[k + 2] = col[2];
      img.data[k + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  cache.set(key, c);
  return c;
}
