/*
 * 배틀십 도트 3D 그림: 얼어붙은 바다판 (원근, 앞면 두께·고드름) + 상자를 이어 붙인 군함 + 맞음 (불꽃·연기)·빗나감 (물보라)
 * - 바다 칸 자리 (열 x, 줄 y: 칸 단위 실수) → 판 위 (u, v) → 화면 (view.project, 높이 포함)
 * - 배: 선체 (뱃머리가 뾰족한 다각기둥) + 함교 (창문) + 포탑 (3칸 이상) + 굴뚝 (4칸 이상)
 *   면마다 빛깔을 달리 (윗면 밝게, 앞쪽 옆면 중간, 옆쪽 옆면 어둡게), 도트가 번지지 않게 줄 단위로 칠함
 * - 가라앉은 배: 얼음빛으로 물들고 반쯤 잠김
 */
import { SIZE } from './rules';
import { PAL, seeded } from '../../engine/pixel';
import {
  line3d,
  makeView,
  renderBoard3d,
  type View,
} from '../../engine/view3d';

export const CELL = 16;
const PAD = 7;
const SEA = SIZE * CELL + PAD * 2;

/** 바다 그림 (윗면): 짙은 얼음물 + 잔물결 + 떠다니는 얼음 조각, 가장자리 얼음 테 */
function seaSprite() {
  const c = document.createElement('canvas');
  c.width = SEA + 12;
  c.height = SEA + 30;
  const g = c.getContext('2d')!;
  const rnd = seeded(77);
  const x0 = 6;
  const y0 = 10;
  g.fillStyle = '#123a62';
  g.fillRect(x0, y0, SEA, SEA);
  for (let k = 0; k < (SEA * SEA) / 7; k++) {
    const r = rnd();
    g.fillStyle = r < 0.5 ? '#16446f' : r < 0.85 ? '#1c4f80' : '#2a6396';
    g.fillRect(
      x0 + Math.floor(rnd() * SEA),
      y0 + Math.floor(rnd() * SEA),
      r < 0.3 ? 2 : 1,
      1
    );
  }
  // 떠다니는 얼음 조각
  for (let k = 0; k < 14; k++) {
    const x = x0 + PAD + Math.floor(rnd() * (SEA - PAD * 2));
    const y = y0 + PAD + Math.floor(rnd() * (SEA - PAD * 2));
    g.fillStyle = '#cfe6f6';
    g.fillRect(x, y, 2 + Math.floor(rnd() * 3), 1);
    g.fillStyle = '#8fb8d8';
    g.fillRect(x, y + 1, 2, 1);
  }
  // 얼음 테 (판 가장자리)
  g.fillStyle = '#dff1fb';
  g.fillRect(x0, y0, SEA, 3);
  g.fillRect(x0, y0, 3, SEA);
  g.fillRect(x0 + SEA - 3, y0, 3, SEA);
  g.fillRect(x0, y0 + SEA - 3, SEA, 3);
  return { canvas: c, top: { x: x0, y: y0, w: SEA, h: SEA } };
}

export type SeaProj = {
  view: View;
  w: number;
  h: number;
  image: HTMLCanvasElement;
  /** 칸 단위 자리 (열 x, 줄 y) + 높이 → 화면 */
  at(x: number, y: number, z?: number): { x: number; y: number };
  /** 그 자리의 칸 한 개 화면 너비 */
  scaleAt(x: number, y: number): number;
  /** 화면 → 칸 번호 (바다 밖이면 null) */
  hit(px: number, py: number): number | null;
};

let cached: SeaProj | null = null;
export function seaProjector(): SeaProj {
  if (cached) return cached;
  const { canvas, top } = seaSprite();
  const view = makeView(top.w, top.h, Math.round(top.w * 1.42), 18, 24);
  const uv = (x: number, y: number) => ({
    u: (PAD + x * CELL) / top.w,
    v: (PAD + y * CELL) / top.h,
  });
  const image = renderBoard3d(
    view,
    canvas,
    top,
    ['#dff1fb'],
    ['#3b6f9c', '#2f5f8a', '#245079', '#1b4066', '#143352'],
    [PAL.icicle, PAL.icicleDark],
    (g) => {
      // 칸 줄: 얼음 금 (원근, 1칸 굵기)
      for (let k = 0; k <= SIZE; k++) {
        const a = uv(0, k);
        const b = uv(SIZE, k);
        line3d(g, view, a.u, a.v, b.u, b.v, '#2f6591');
        const c = uv(k, 0);
        const d = uv(k, SIZE);
        line3d(g, view, c.u, c.v, d.u, d.v, '#2f6591');
      }
    }
  );
  cached = {
    view,
    w: view.w,
    h: view.h,
    image,
    at(x, y, z = 0) {
      const p = uv(x, y);
      return view.project(p.u, p.v, z);
    },
    scaleAt(x, y) {
      const p = uv(x, y);
      return view.scaleAt(p.u, p.v) * CELL;
    },
    hit(px, py) {
      const q = view.unproject(px, py);
      if (!q) return null;
      const x = Math.floor((q.u * top.w - PAD) / CELL);
      const y = Math.floor((q.v * top.h - PAD) / CELL);
      return x < 0 || y < 0 || x >= SIZE || y >= SIZE ? null : y * SIZE + x;
    },
  };
  return cached;
}

/** 볼록 다각형을 줄 단위로 칠함 (도트가 번지지 않게) */
export function fillPoly(
  g: CanvasRenderingContext2D,
  pts: { x: number; y: number }[],
  color: string
) {
  const ys = pts.map((p) => p.y);
  const y0 = Math.round(Math.min(...ys));
  const y1 = Math.round(Math.max(...ys));
  g.fillStyle = color;
  for (let y = y0; y <= y1; y++) {
    const yc = y + 0.5;
    let l = Infinity;
    let r = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a.y <= yc && b.y > yc) || (b.y <= yc && a.y > yc)) {
        const x = a.x + ((yc - a.y) / (b.y - a.y)) * (b.x - a.x);
        l = Math.min(l, x);
        r = Math.max(r, x);
      }
    }
    if (r > l)
      g.fillRect(
        Math.round(l),
        y,
        Math.max(1, Math.round(r) - Math.round(l)),
        1
      );
  }
}

/** 화면 위 1칸 굵기 선 */
function pixelLine(
  g: CanvasRenderingContext2D,
  a: { x: number; y: number },
  b: { x: number; y: number },
  color: string
) {
  const n = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)))
  );
  g.fillStyle = color;
  for (let k = 0; k <= n; k++)
    g.fillRect(
      Math.round(a.x + ((b.x - a.x) * k) / n),
      Math.round(a.y + ((b.y - a.y) * k) / n),
      1,
      1
    );
}

type Paint = { top: string; side: string; dark: string; line: string };

/** 다각기둥 하나: 바닥 다각형 (칸 단위 점들), 아래·위 높이 */
function prism(
  P: SeaProj,
  g: CanvasRenderingContext2D,
  poly: [number, number][],
  z0: number,
  z1: number,
  c: Paint
) {
  const base = poly.map(([x, y]) => P.at(x, y, z0));
  const top = poly.map(([x, y]) => P.at(x, y, z1));
  // 옆면: 먼 것부터 (화면 아래쪽 = 가까운 면이 나중에)
  const walls = poly.map((_, i) => {
    const j = (i + 1) % poly.length;
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    // 바깥 방향 (다각형은 시계 방향): 아래 (+y)를 보면 앞면, 옆을 보면 옆면
    const nx = by - ay;
    const ny = -(bx - ax);
    return { i, j, nx, ny, depth: (base[i].y + base[j].y) / 2 };
  });
  walls.sort((a, b) => a.depth - b.depth);
  for (const w of walls) {
    if (w.ny < 0 && Math.abs(w.ny) >= Math.abs(w.nx)) continue; // 뒤쪽 면 (안 보임)
    fillPoly(
      g,
      [base[w.i], base[w.j], top[w.j], top[w.i]],
      Math.abs(w.nx) > Math.abs(w.ny) ? c.dark : c.side
    );
  }
  fillPoly(g, top, c.top);
  for (let i = 0; i < top.length; i++)
    pixelLine(g, top[i], top[(i + 1) % top.length], c.line);
}

const STEEL: Paint = {
  top: '#e3edf4',
  side: '#8fa9bf',
  dark: '#647f96',
  line: '#1b2b3d',
};
const CABIN: Paint = {
  top: '#f6fbff',
  side: '#b7cad9',
  dark: '#8ea6ba',
  line: '#1b2b3d',
};
const GUN: Paint = {
  top: '#a9bdcd',
  side: '#6e879c',
  dark: '#536b80',
  line: '#152433',
};
const FROZEN: Paint = {
  top: '#bfe6fb',
  side: '#6fa6cf',
  dark: '#4d84b0',
  line: '#173a5c',
};

/** 배 그리기 (칸 번호들), sunk면 얼음빛으로 반쯤 잠김 */
export function drawShip(
  P: SeaProj,
  g: CanvasRenderingContext2D,
  cells: number[],
  sunk: boolean,
  alpha = 1
) {
  const xs = cells.map((i) => i % SIZE);
  const ys = cells.map((i) => Math.floor(i / SIZE));
  const across = new Set(ys).size === 1;
  const len = cells.length;
  // 배 방향 좌표계: s = 길이 방향 (0 → len, len 쪽이 뱃머리), t = 폭 (0~1)
  const s0 = across ? Math.min(...xs) : Math.min(...ys);
  const fixed = across ? ys[0] : xs[0];
  const pt = (s: number, t: number): [number, number] =>
    // 가로 배는 오른쪽이 뱃머리, 세로 배는 위 (먼 쪽)가 뱃머리
    across ? [s0 + s, fixed + t] : [fixed + t, s0 + len - s];
  const z = sunk ? -0.012 : 0;
  const hull = sunk ? FROZEN : STEEL;
  const cabin = sunk ? FROZEN : CABIN;
  const gun = sunk ? FROZEN : GUN;
  g.globalAlpha = alpha;
  // 선체: 뒤는 반듯, 앞은 뾰족 (시계 방향)
  const m = 0.1;
  const hullPoly: [number, number][] = [
    pt(m, 0.2),
    pt(len - 0.55, 0.2),
    pt(len - m, 0.5),
    pt(len - 0.55, 0.8),
    pt(m, 0.8),
  ];
  // 가로·세로 모두 이 순서가 화면에서 시계 방향 (옆면 앞뒤 가리기에 씀)
  prism(P, g, hullPoly, z - 0.004, z + 0.016, hull);
  const box = (
    a: number,
    b: number,
    t0: number,
    t1: number,
    z0: number,
    z1: number,
    c: Paint
  ) => {
    const poly: [number, number][] = [
      pt(a, t0),
      pt(b, t0),
      pt(b, t1),
      pt(a, t1),
    ];
    prism(P, g, poly, z0, z1, c);
  };
  const deck = z + 0.016;
  // 함교 (뒤쪽), 굴뚝 (4칸 이상), 포탑 (3칸 이상: 앞, 5칸이면 뒤에도)
  const bridge = Math.min(1.3, len * 0.32);
  box(0.45, 0.45 + bridge, 0.3, 0.7, deck, deck + 0.022, cabin);
  if (len >= 4)
    box(
      0.45 + bridge * 0.25,
      0.45 + bridge * 0.55,
      0.38,
      0.62,
      deck + 0.022,
      deck + 0.04,
      gun
    );
  if (len >= 3) box(len - 1.45, len - 1.0, 0.36, 0.64, deck, deck + 0.012, gun);
  if (len >= 5) box(len - 2.45, len - 2.0, 0.36, 0.64, deck, deck + 0.012, gun);
  // 함교 창문 (앞쪽에 짙은 점 줄)
  if (!sunk) {
    const a = P.at(...pt(0.45 + bridge, 0.4), deck + 0.016);
    const b = P.at(...pt(0.45 + bridge, 0.6), deck + 0.016);
    pixelLine(g, a, b, '#24425f');
  }
  g.globalAlpha = 1;
}

/** 맞은 자리: 일렁이는 불꽃 + 올라가는 연기 (z: 배 갑판 높이, 바다면 0) */
export function drawFire(
  P: SeaProj,
  g: CanvasRenderingContext2D,
  cell: number,
  z: number,
  t: number,
  frozen: boolean
) {
  const x = (cell % SIZE) + 0.5;
  const y = Math.floor(cell / SIZE) + 0.5;
  const p = P.at(x, y, z);
  if (frozen) {
    // 가라앉은 배: 불 대신 얼어붙은 금
    g.fillStyle = '#ffffff';
    g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 1);
    g.fillRect(Math.round(p.x), Math.round(p.y) - 2, 1, 3);
    return;
  }
  // 맞은 칸: 그을린 붉은 자국 (칸 안쪽 네모) + 금
  const cx = cell % SIZE;
  const cy = Math.floor(cell / SIZE);
  const inset = 0.16;
  fillPoly(
    g,
    [
      P.at(cx + inset, cy + inset, z),
      P.at(cx + 1 - inset, cy + inset, z),
      P.at(cx + 1 - inset, cy + 1 - inset, z),
      P.at(cx + inset, cy + 1 - inset, z),
    ],
    '#5a1a24'
  );
  pixelLine(
    g,
    P.at(cx + 0.25, cy + 0.3, z),
    P.at(cx + 0.75, cy + 0.7, z),
    '#ff8a5c'
  );
  pixelLine(
    g,
    P.at(cx + 0.7, cy + 0.25, z),
    P.at(cx + 0.35, cy + 0.72, z),
    '#ff8a5c'
  );
  // 불꽃: 칸 크기에 맞춰 (칸 높이의 반쯤까지 일렁임)
  const cellPx = P.scaleAt(x, y);
  const seed = cell * 13.7;
  for (let n = 0; n < 12; n++) {
    const ph = (t * 2.6 + n * 0.29 + seed) % 1;
    const dx = Math.sin(seed + n * 2.1 + t * 5) * 0.22 * cellPx;
    const dy = -ph * 0.6 * cellPx;
    const size = Math.max(1, Math.round((1 - ph) * 0.16 * cellPx));
    g.fillStyle = ph < 0.3 ? '#fff3b0' : ph < 0.6 ? '#ff9f43' : '#e0483e';
    g.fillRect(
      Math.round(p.x + dx - size / 2),
      Math.round(p.y + dy - size),
      size,
      size
    );
  }
  // 연기
  for (let n = 0; n < 4; n++) {
    const ph = (t * 0.8 + n * 0.25 + seed) % 1;
    g.globalAlpha = 0.6 * (1 - ph);
    g.fillStyle = n % 2 ? '#8a9aa8' : '#6b7a87';
    // 칸 크기에 맞춰 불꽃 위로 피어오름
    const size = Math.max(2, Math.round(0.14 * cellPx * (0.6 + ph)));
    g.fillRect(
      Math.round(
        p.x + Math.sin(seed + n + t) * 0.15 * cellPx + ph * 0.25 * cellPx
      ),
      Math.round(p.y - (0.55 + ph * 0.7) * cellPx),
      size,
      size
    );
  }
  g.globalAlpha = 1;
}

/** 빗나간 자리: 물보라 고리 + 가운데 흰 물방울 */
export function drawSplash(
  P: SeaProj,
  g: CanvasRenderingContext2D,
  cell: number,
  t: number
) {
  const x = (cell % SIZE) + 0.5;
  const y = Math.floor(cell / SIZE) + 0.5;
  const c = P.at(x, y);
  g.fillStyle = 'rgba(223, 241, 251, 0.8)';
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const p = P.at(x + Math.cos(a) * 0.28, y + Math.sin(a) * 0.28);
    g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  const bob = Math.round(Math.sin(t * 3 + cell) * 0.6);
  g.fillStyle = '#ffffff';
  g.fillRect(Math.round(c.x), Math.round(c.y) - 1 + bob, 1, 2);
}

/** 칸 테두리 (원근, 조준·커서) */
export function drawCellFrame(
  P: SeaProj,
  g: CanvasRenderingContext2D,
  cell: number,
  color: string
) {
  const x = cell % SIZE;
  const y = Math.floor(cell / SIZE);
  const c = [P.at(x, y), P.at(x + 1, y), P.at(x + 1, y + 1), P.at(x, y + 1)];
  for (let k = 0; k < 4; k++) pixelLine(g, c[k], c[(k + 1) % 4], color);
}
