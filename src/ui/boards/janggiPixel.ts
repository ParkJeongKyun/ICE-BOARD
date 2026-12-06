/*
 * 장기 도트 그림
 * - 판: 오목판과 같은 얼음 덩어리 위에 가로 9줄 × 세로 10줄, 궁성 대각선, 포·졸 자리 표시
 * - 알: 팔각형 얼음 알 (윗면 + 두께), 위에 글자 (초는 짙은 파랑, 한은 빨강), 궁이 크고 사·졸이 작음
 *   글자는 갈무리11 도트 글꼴을 캔버스에 쓰고 반투명 칸을 0/1로 잘라 또렷하게
 *   비스듬히 봐도 글자가 읽히도록 윗면은 너무 눌리지 않게 (도트 게임식으로 살짝 세워 그림)
 */
import {
  COLS,
  ROWS,
  kindOf,
  sideOf,
  type Kind,
  type Piece,
  type Side,
} from '../../games/janggi';
import { PAL, boardSprite, shadowAt, type Layout } from './pixel';

/** 판 배치 (교차점 사이 cw·ch, 오목 Layout과 같은 모양) */
export function janggiLayout(): Layout {
  const cw = 25;
  const ch = 24;
  const pad = 16;
  const depth = 4;
  const w0 = (COLS - 1) * cw + pad * 2;
  const h0 = (ROWS - 1) * ch + pad * 2;
  const marginX = 6;
  const marginTop = 12;
  const top = { x: marginX, y: marginTop, w: w0, h: h0 };
  return {
    cw,
    ch,
    x0: top.x + pad,
    y0: top.y + pad,
    top,
    depth,
    w: w0 + marginX * 2,
    h: marginTop + h0 + depth + 14,
  };
}

/** 교차점 (화면 줄·열) → 캔버스 자리 */
export const jPoint = (L: Layout, row: number, col: number) => ({
  x: L.x0 + col * L.cw,
  y: L.y0 + row * L.ch,
});

/** 판 줄 (평면 판 그림 위): 바깥 테두리는 두 줄, 궁성 대각선, 포·졸 자리 꺾쇠 */
export function janggiLines(
  line: (x0: number, y0: number, x1: number, y1: number) => void,
  mark: (x: number, y: number, dx: number, dy: number) => void,
  L: Layout
) {
  const P = (r: number, c: number) => jPoint(L, r, c);
  for (let r = 0; r < ROWS; r++) {
    const a = P(r, 0);
    const b = P(r, COLS - 1);
    line(a.x, a.y, b.x, b.y);
  }
  for (let c = 0; c < COLS; c++) {
    const a = P(0, c);
    const b = P(ROWS - 1, c);
    line(a.x, a.y, b.x, b.y);
  }
  // 궁성 대각선
  for (const [r0, r1] of [
    [0, 2],
    [7, 9],
  ]) {
    const a = P(r0, 3);
    const b = P(r1, 5);
    line(a.x, a.y, b.x, b.y);
    const c = P(r0, 5);
    const d = P(r1, 3);
    line(c.x, c.y, d.x, d.y);
  }
  // 포·졸 자리: 교차점 네 귀에 작은 꺾쇠 (가장자리는 안쪽만)
  const spots: [number, number][] = [
    [2, 1],
    [2, 7],
    [7, 1],
    [7, 7],
  ];
  for (const c of [0, 2, 4, 6, 8]) spots.push([3, c], [6, c]);
  for (const [r, c] of spots)
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        if ((c === 0 && dx < 0) || (c === COLS - 1 && dx > 0)) continue;
        const p = P(r, c);
        mark(p.x, p.y, dx, dy);
      }
}

/** 평면 판 그림 (줄까지) */
export function janggiBoardSprite(L: Layout, lines: boolean) {
  const c = boardSprite(L, false);
  if (!lines) return c;
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, col: string, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };
  janggiLines(
    (x0, y0, x1, y1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let k = 0; k <= n; k++) {
        const x = x0 + ((x1 - x0) * k) / n;
        const y = y0 + ((y1 - y0) * k) / n;
        // 가로줄 아래 밝은 줄 (새긴 느낌)
        if (y0 === y1) px(x, y + 1, PAL.grooveLight);
        px(x, y, PAL.groove);
      }
    },
    (x, y, dx, dy) => {
      px(x + dx * 3, y + dy * 3, PAL.groove, 1, 1);
      px(x + dx * 3, y + dy * 4, PAL.groove, 1, 1);
      px(x + dx * 4, y + dy * 3, PAL.groove, 1, 1);
    },
    L
  );
  return c;
}

/* ---------- 알 ---------- */

/** 기물 크기 (판 그림 칸, 크기 1배일 때 너비): 궁 > 차·포·마·상 > 사·졸 */
const SIZE: Record<Kind, number> = {
  k: 25,
  r: 22,
  c: 22,
  h: 22,
  e: 22,
  a: 19,
  p: 19,
};
/** 너무 작아지면 한자가 윗면을 넘치므로 가장 작은 너비 */
const MIN: Record<Kind, number> = {
  k: 21,
  r: 19,
  c: 19,
  h: 19,
  e: 19,
  a: 17,
  p: 17,
};

/** 알에 새기는 한자 (궁은 楚·漢, 졸·병은 卒·兵) */
export const LABEL: Record<Side, Record<Kind, string>> = {
  c: { k: '楚', a: '士', e: '象', h: '馬', r: '車', c: '包', p: '卒' },
  h: { k: '漢', a: '士', e: '象', h: '馬', r: '車', c: '包', p: '兵' },
};

/** 얼음 알 명암 (어두움 → 밝음) */
const RAMP = [
  '#22446a',
  '#36608a',
  '#5582ad',
  '#79a6cb',
  '#9fc6e2',
  '#c4def0',
  '#e2f0fa',
  '#f7fcff',
];
const OUTLINE = '#142b45';
/** 쪽 빛깔: 글자, 옆면 띠 (밝음·어두움) */
const INK: Record<Side, { text: string; band: string; bandDark: string }> = {
  c: { text: '#1452a6', band: '#4f8fd6', bandDark: '#2d64a8' },
  h: { text: '#c0202f', band: '#e0606e', bandDark: '#a83442' },
};
/** 빛: 왼쪽 위 (조금 앞에서), (x 오른쪽, y 위, z 보는 사람 쪽) */
const LIGHT = (() => {
  const v = [-0.5, 0.72, 0.3];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l);
})();
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

let fontReady = false;
/** 글꼴을 이미 불러왔는지 */
export const isFontReady = () => fontReady;
/** 글꼴을 다 불러온 뒤 한 번 (그 전에 만든 알 그림은 버림) */
export function whenFontReady(done: () => void) {
  if (fontReady || typeof document === 'undefined') return;
  document.fonts
    ?.load('12px Galmuri11', '楚漢車包馬象士卒兵')
    .then(() => {
      fontReady = true;
      cache.clear();
      done();
    })
    .catch(() => {});
}

/** 도트 글자 (반투명 칸을 0/1로 잘라 또렷하게, 글자가 차지한 칸만) */
const glyphCache = new Map<string, HTMLCanvasElement>();
function glyphSprite(text: string, color: string) {
  const key = `${text}${color}${fontReady}`;
  const hit = glyphCache.get(key);
  if (hit) return hit;
  const N = 16;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  const g = c.getContext('2d')!;
  g.font = '12px Galmuri11';
  g.textBaseline = 'top';
  g.fillStyle = color;
  g.fillText(text, 2, 2);
  const img = g.getImageData(0, 0, N, N);
  let x0 = N;
  let x1 = -1;
  let y0 = N;
  let y1 = -1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4 + 3;
      img.data[i] = img.data[i] >= 110 ? 255 : 0;
      if (img.data[i]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
    }
  g.putImageData(img, 0, 0);
  const out = document.createElement('canvas');
  if (x1 < 0) out.width = out.height = 1;
  else {
    out.width = x1 - x0 + 1;
    out.height = y1 - y0 + 1;
    out.getContext('2d')!.drawImage(c, -x0, -y0);
  }
  glyphCache.set(key, out);
  return out;
}

/** 같은 그림의 다른 빛깔 (글자 새긴 자리의 밝은 턱) */
function recolor(src: HTMLCanvasElement, color: string) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

const cache = new Map<string, HTMLCanvasElement>();

/** 알 너비 (크기 k배) */
export const pieceWidth = (kind: Kind, k: number) =>
  Math.max(MIN[kind], Math.round(SIZE[kind] * k)) | 1;

/** 팔각형 모서리 깎은 정도 (0 네모 ~ 1 마름모) */
const CUT = 0.42;
/** 팔각형 '반지름' (1 이하면 안): 어느 변이 가장 가까운지도 (법선) */
function oct(nx: number, nz: number) {
  const ax = Math.abs(nx);
  const az = Math.abs(nz);
  const d = (ax + az) / (2 - CUT);
  if (d >= ax && d >= az)
    return {
      r: d,
      n: [Math.sign(nx) * Math.SQRT1_2, Math.sign(nz) * Math.SQRT1_2],
    };
  return ax >= az
    ? { r: ax, n: [Math.sign(nx), 0] }
    : { r: az, n: [0, Math.sign(nz)] };
}

/**
 * 알 그림: 너비 w, 비스듬한 정도 q (세로/가로)
 * 두꺼운 팔각기둥: 윗면 (가장자리 2칸은 깎은 면), 앞쪽 세 옆면, 빛 (왼쪽 위)에 따라 면마다 명암 + 디더링
 * 글자가 읽히도록 윗면은 너무 눌리지 않게 (q가 작아도 0.76 이상으로) 그리고 옆면은 그만큼 보이게
 */
export function janggiSprite(piece: Piece, w: number, q: number) {
  const tq = Math.max(0.76, Math.round(q * 20) / 20);
  const key = `${piece}${w}x${tq}${fontReady}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const side = sideOf(piece);
  const kind = kindOf(piece);
  const ink = INK[side];
  const T = Math.round(w * tq);
  const cos = Math.sqrt(1 - tq * tq);
  const S = Math.max(3, Math.round(w * 0.42 * cos));
  const H = T + S;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(w, H);
  const put = (x: number, y: number, hex: string) => {
    const i = (y * w + x) * 4;
    img.data[i] = parseInt(hex.slice(1, 3), 16);
    img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
    img.data[i + 2] = parseInt(hex.slice(5, 7), 16);
    img.data[i + 3] = 255;
  };
  const shade = (x: number, y: number, light: number) => {
    const v = Math.max(0, Math.min(0.999, light)) * (RAMP.length - 1);
    const lo = Math.floor(v);
    const t = BAYER[(y & 3) * 4 + (x & 3)] / 16;
    return RAMP[Math.min(RAMP.length - 1, lo + (v - lo > t ? 1 : 0))];
  };
  const lit = (n: number[]) =>
    0.28 +
    0.72 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
  const topAt = (x: number, y: number) =>
    oct((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - T / 2) / (T / 2));
  // 칸마다 윗면 앞쪽 끝 (옆면은 거기서 S칸 아래까지)
  const front: number[] = [];
  for (let x = 0; x < w; x++) {
    front[x] = -1;
    for (let y = T - 1; y >= 0; y--)
      if (topAt(x, y).r <= 1) {
        front[x] = y;
        break;
      }
  }
  const inTop = (x: number, y: number) =>
    x >= 0 && x < w && y >= 0 && y < T && topAt(x, y).r <= 1;
  const inSide = (x: number, y: number) =>
    x >= 0 &&
    x < w &&
    front[x] >= 0 &&
    y > front[x] &&
    y <= front[x] + S &&
    y < H;
  const inside = (x: number, y: number) => inTop(x, y) || inSide(x, y);
  // 깎은 면 너비: 가로 2칸 (세로는 눌린 만큼)
  const bevel = 2 / (w / 2);
  const band = Math.round(S * 0.42);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      if (
        !inside(x - 1, y) ||
        !inside(x + 1, y) ||
        !inside(x, y - 1) ||
        !inside(x, y + 1)
      ) {
        put(x, y, OUTLINE);
        continue;
      }
      if (inTop(x, y)) {
        const o = topAt(x, y);
        if (o.r > 1 - bevel) {
          // 깎은 면: 바깥으로 기운 면 (위 + 변 방향)
          const n = [o.n[0] * 0.75, 0.66, o.n[1] * 0.75];
          put(x, y, shade(x, y, lit(n) + 0.05));
        } else {
          // 윗면: 거의 평평, 왼쪽 위가 조금 더 밝게
          const nx = (x + 0.5 - w / 2) / (w / 2);
          const nz = (y + 0.5 - T / 2) / (T / 2);
          put(x, y, shade(x, y, lit([0, 1, 0]) - 0.03 - 0.06 * (nx + nz)));
        }
        continue;
      }
      // 옆면: 어느 면인지는 그 칸의 윗면 앞쪽 끝 변 (가운데 앞면, 양 끝 비스듬한 면)
      const nx = (x + 0.5 - w / 2) / (w / 2);
      const facet =
        Math.abs(nx) <= 1 - CUT
          ? [0, 0, 1]
          : [Math.sign(nx) * Math.SQRT1_2, 0, Math.SQRT1_2];
      const t = (y - front[x]) / S;
      if (y - front[x] === band) {
        // 쪽 빛깔 띠
        put(x, y, lit(facet) > 0.5 ? ink.band : ink.bandDark);
        continue;
      }
      // 위 모서리는 빛을 받고, 아래로 갈수록 바닥 그늘
      const edge = y - front[x] === 1 ? 0.16 : 0;
      put(x, y, shade(x, y, lit(facet) * (1 - 0.38 * t) + edge));
    }
  g.putImageData(img, 0, 0);
  // 반짝임: 깎은 면 왼쪽 위에 짧은 빛
  g.fillStyle = '#ffffff';
  const hx = Math.round(w * 0.26);
  const hy = Math.round(T * 0.16);
  if (inTop(hx, hy)) g.fillRect(hx, hy, Math.max(2, Math.round(w * 0.12)), 1);
  // 한자: 새긴 자리 (오른쪽 아래로 밝은 턱 + 글자)
  const gl = glyphSprite(LABEL[side][kind], ink.text);
  const gx = Math.round((w - gl.width) / 2);
  const gy = Math.round((T - gl.height) / 2);
  g.drawImage(recolor(gl, RAMP[7]), gx + 1, gy + 1);
  g.drawImage(gl, gx, gy);
  cache.set(key, c);
  return c;
}

/**
 * 알 그리기: 판 위 닿는 점 (x, y), 크기 k배, 비스듬한 정도 q
 * part: 'under' 비친 모습·그림자만, 'piece' 알만 (오목 돌·체스 기물과 같은 나눔)
 */
export function drawJanggiAt(
  g: CanvasRenderingContext2D,
  piece: Piece,
  x: number,
  y: number,
  k: number,
  q: number,
  lift = 0,
  part: 'all' | 'under' | 'piece' = 'all',
  reflect = true,
  alpha = 1
) {
  const w = pieceWidth(kindOf(piece), k);
  const sprite = janggiSprite(piece, w, q);
  const left = Math.round(x - w / 2);
  const bottom = Math.round(y + (w * Math.max(0.76, q)) / 2 + 1);
  const topY = bottom - sprite.height - Math.round(lift);
  if (part !== 'piece' && alpha === 1) {
    if (reflect) {
      g.save();
      g.globalAlpha = 0.11 * Math.max(0.3, 1 - lift / (12 * k));
      g.translate(left, bottom + Math.round(lift * 0.6));
      g.scale(1, -0.5);
      g.drawImage(sprite, 0, -sprite.height);
      g.restore();
    }
    const shrink = Math.max(0.55, 1 - lift / (24 * k));
    const rx = (w / 2) * 0.98 * shrink;
    shadowAt(
      g,
      x + w * 0.08,
      bottom - (w * q) / 2,
      rx,
      Math.max(1, rx * q),
      Math.max(0.12, 0.32 - lift / (25 * k))
    );
  }
  if (part !== 'under') {
    g.globalAlpha = alpha;
    g.drawImage(sprite, left, topY);
    g.globalAlpha = 1;
  }
  return { left, top: topY, w, h: sprite.height, sprite };
}

/** 화면 칸에 쓰는 작은 알 그림 (데이터 주소) */
const icons = new Map<string, string>();
export function janggiIcon(piece: Piece) {
  // 글꼴을 불러오기 전 그림은 저장하지 않음 (글자가 흐림)
  const key = piece + fontReady;
  let v = icons.get(key);
  if (!v) {
    v = janggiSprite(piece, pieceWidth(kindOf(piece), 0.85), 0.9).toDataURL();
    if (fontReady) icons.set(key, v);
  }
  return v;
}
