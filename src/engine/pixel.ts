/*
 * 도트 그림: 캔버스에 칸 (1×1 사각형) 단위로 그림, 화면에는 정수 배로 키워 또렷하게 (image-rendering: pixelated)
 * - 돌: 공 모양을 계산으로 칠함 (왼쪽 위에서 빛, 5단계 명암 + 테두리), 흑은 얼음 결정, 백은 눈뭉치
 * - 판: 비스듬히 내려다본 얼음 덩어리 (윗면 서리 무늬·새긴 줄, 앞면 두께·고드름, 모서리 눈)
 * 같은 판은 늘 같은 무늬가 되도록 정해진 씨앗의 난수를 씀
 */
import { SIZE, type Stone } from '../games/omok/rules';
import { loadBuzz } from '../app/store';

/** 판 배치 (캔버스 칸 단위) */
export type Layout = {
  /** 줄 사이 (가로·세로: 세로를 줄이면 비스듬히 내려다본 모양) */
  cw: number;
  ch: number;
  /** 첫 줄 자리 */
  x0: number;
  y0: number;
  /** 얼음판 윗면 사각형 */
  top: { x: number; y: number; w: number; h: number };
  /** 앞면 두께 */
  depth: number;
  /** 캔버스 크기 */
  w: number;
  h: number;
};

export function layout(flat: boolean): Layout {
  const cw = 14;
  const ch = flat ? 14 : 10;
  const pad = 9;
  const depth = flat ? 4 : 12;
  const w0 = (SIZE - 1) * cw + pad * 2;
  const h0 = (SIZE - 1) * ch + pad * 2;
  // 위쪽은 돌이 판 위로 솟아도 잘리지 않게, 아래는 두께·고드름·그림자 자리
  const marginX = 6;
  const marginTop = 10;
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

/** 칸 번호 → 교차점 (캔버스 칸) */
export const pointOf = (L: Layout, i: number) => ({
  x: L.x0 + (i % SIZE) * L.cw,
  y: L.y0 + Math.floor(i / SIZE) * L.ch,
});

/** 캔버스 자리 → 가장 가까운 교차점 (판 밖이면 null) */
export function hit(L: Layout, x: number, y: number): number | null {
  const c = Math.round((x - L.x0) / L.cw);
  const r = Math.round((y - L.y0) / L.ch);
  if (c < 0 || r < 0 || c >= SIZE || r >= SIZE) return null;
  // | 0: 가장자리에서 반올림이 -0을 만들지 않게
  return (r * SIZE + c) | 0;
}

/* ---------- 빛깔 ---------- */

export const PAL = {
  // 얼음판 윗면
  ice0: '#eaf7ff',
  ice1: '#d3ecfa',
  ice2: '#bddff3',
  ice3: '#a6d0ea',
  groove: '#6f9cc0',
  grooveLight: '#f4fbff',
  // 앞면 (위 → 아래)
  face: ['#9bc9e6', '#82b5d8', '#6a9fc7', '#5585b0', '#43709a'],
  icicle: '#cfeaf9',
  icicleDark: '#8dbadb',
  snow: '#ffffff',
  snowShade: '#cfe3f2',
  shadow: 'rgba(2, 8, 20, 0.55)',
  mark: '#ff5f6d',
  cursor: '#ffe27a',
};

/* ---------- 난수 (같은 씨앗이면 같은 무늬) ---------- */

export function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const px = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  c: string,
  w = 1,
  h = 1
) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

/* ---------- 돌 ---------- */

/** 평면 판의 새긴 줄 (어두운 줄 + 오른쪽·아래 밝은 줄)·화점 */
function drawGrid(g: CanvasRenderingContext2D, L: Layout) {
  const x1 = L.x0 + (SIZE - 1) * L.cw;
  const y1 = L.y0 + (SIZE - 1) * L.ch;
  for (let k = 0; k < SIZE; k++) {
    const gy = L.y0 + k * L.ch;
    const gx = L.x0 + k * L.cw;
    px(g, L.x0, gy + 1, PAL.grooveLight, x1 - L.x0 + 1, 1);
    px(g, gx + 1, L.y0, PAL.grooveLight, 1, y1 - L.y0 + 1);
  }
  for (let k = 0; k < SIZE; k++) {
    const gy = L.y0 + k * L.ch;
    const gx = L.x0 + k * L.cw;
    px(g, L.x0, gy, PAL.groove, x1 - L.x0 + 1, 1);
    px(g, gx, L.y0, PAL.groove, 1, y1 - L.y0 + 1);
  }
  // 화점
  for (const sy of [3, 7, 11])
    for (const sx of [3, 7, 11])
      px(g, L.x0 + sx * L.cw - 1, L.y0 + sy * L.ch - 1, PAL.groove, 3, 3);
}

/** 판 그림 (lines: 줄·화점까지) */
export function boardSprite(L: Layout, lines = true): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = L.w;
  c.height = L.h;
  const g = c.getContext('2d')!;
  const rnd = seeded(1225);
  const { x, y, w, h } = L.top;

  // 바닥 그림자
  for (let k = 0; k < 4; k++) {
    g.globalAlpha = 0.18 + k * 0.08;
    px(
      g,
      x + 4 + k * 2,
      y + h + L.depth + 3 + k,
      '#020810',
      w - 8 - k * 4,
      4 - k
    );
  }
  g.globalAlpha = 1;

  // 앞면: 아래로 갈수록 짙은 띠 + 세로 결
  for (let k = 0; k < L.depth; k++) {
    const band =
      PAL.face[
        Math.min(
          PAL.face.length - 1,
          Math.floor((k / L.depth) * PAL.face.length)
        )
      ];
    px(g, x, y + h + k, band, w, 1);
  }
  for (let k = 0; k < w; k += 3 + Math.floor(rnd() * 5)) {
    const len = 2 + Math.floor(rnd() * (L.depth - 3));
    px(
      g,
      x + k,
      y + h + 1 + Math.floor(rnd() * 3),
      'rgba(255,255,255,0.18)',
      1,
      len
    );
  }
  // 앞면 모서리 밝은 줄
  px(g, x, y + h, '#c4e4f6', w, 1);

  // 고드름: 앞면 아래에 매달림
  for (let k = 3; k < w - 3; k += 4 + Math.floor(rnd() * 7)) {
    const len = 2 + Math.floor(rnd() * 6);
    for (let j = 0; j < len; j++) {
      const width = j < len - 2 ? 2 : 1;
      px(
        g,
        x + k,
        y + h + L.depth + j,
        j === 0 ? PAL.icicle : j < len - 1 ? PAL.icicleDark : PAL.icicle,
        width,
        1
      );
    }
  }

  // 윗면: 바탕 + 서리 무늬 (밝은·어두운 얼룩을 칸 단위로)
  px(g, x, y, PAL.ice1, w, h);
  for (let k = 0; k < (w * h) / 9; k++) {
    const fx = x + Math.floor(rnd() * w);
    const fy = y + Math.floor(rnd() * h);
    const r = rnd();
    px(
      g,
      fx,
      fy,
      r < 0.45 ? PAL.ice0 : r < 0.85 ? PAL.ice2 : PAL.ice3,
      r < 0.2 ? 2 : 1,
      1
    );
  }
  // 갈라진 금 몇 줄 (짧게 꺾이며)
  for (let k = 0; k < 5; k++) {
    let cx = x + 4 + Math.floor(rnd() * (w - 8));
    let cy = y + 4 + Math.floor(rnd() * (h - 8));
    for (let j = 0; j < 7 + Math.floor(rnd() * 8); j++) {
      px(g, cx, cy, PAL.ice3);
      cx += rnd() < 0.5 ? 1 : -1;
      cy += rnd() < 0.6 ? 1 : 0;
      if (cx < x + 2 || cx > x + w - 3 || cy > y + h - 3) break;
    }
  }
  // 윗면 테두리: 위·왼쪽 밝게, 오른쪽 조금 어둡게
  px(g, x, y, '#ffffff', w, 1);
  px(g, x, y, '#ffffff', 1, h);
  px(g, x + w - 1, y, PAL.ice3, 1, h);

  // 새긴 줄·화점 (3D 판에서는 원근으로 따로 그리므로 뺌)
  if (lines) drawGrid(g, L);

  // 모서리 눈더미
  const snowAt = (sx: number, sy: number, wide: number) => {
    px(g, sx, sy, PAL.snow, wide, 2);
    px(g, sx + 1, sy - 1, PAL.snow, wide - 2, 1);
    px(g, sx, sy + 2, PAL.snowShade, wide, 1);
  };
  snowAt(x - 1, y - 1, 9);
  snowAt(x + w - 8, y - 1, 9);
  snowAt(x + Math.floor(w * 0.42), y - 1, 6);
  // 앞면 위 모서리 눈
  for (let k = 0; k < w; k += 9 + Math.floor(rnd() * 12))
    px(g, x + k, y + h - 1, PAL.snow, 3 + Math.floor(rnd() * 4), 1);
  return c;
}

/** 반짝이 (이긴 줄 둘레): 십자 모양 */
export function drawGlint(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  big: boolean
) {
  px(g, x, y, '#ffffff');
  if (!big) return;
  px(g, x - 1, y, '#bfe9ff');
  px(g, x + 1, y, '#bfe9ff');
  px(g, x, y - 1, '#bfe9ff');
  px(g, x, y + 1, '#bfe9ff');
}

/** 화면 칸에 쓰는 작은 돌 그림 (데이터 주소) */
const stoneIcons = new Map<Stone, string>();
export function stoneIcon(s: Stone) {
  let v = stoneIcons.get(s);
  if (!v) stoneIcons.set(s, (v = discSprite(s, 11, 0.6).toDataURL()));
  return v;
}

/**
 * 도트 그림을 화면에 키울 배율 (CSS 픽셀 기준)
 * 기기 픽셀의 정수 배로 키워 도트가 고르게 보이게, 단 픽셀이 촘촘한 화면 (휴대폰 등)에서는 1/4 단위도 허용 (티가 안 나고 판이 커짐)
 */
export function fitScale(
  w: number,
  h: number,
  availW: number,
  availH: number,
  /** 정수 배로 끊지 않고 자리에 딱 맞춤 (도트가 조금 고르지 않아도 꽉 차게: 야구 경기장) */
  exact = false
) {
  const dpr = devicePixelRatio || 1;
  const raw = Math.min((availW * dpr) / w, (availH * dpr) / h);
  // (자리가 아주 좁으면 기기 픽셀 한 개보다 작게도: 경기장이 둘레의 점수판·단추를 덮지 않게)
  if (exact) return Math.max(0.25, raw) / dpr;
  // 픽셀이 촘촘하면 (기기 픽셀 2배 이상) 1/4 단위도: 도트 한 칸이 기기 픽셀 2~3개라 크기 차이가 눈에 띄지 않음
  const k = dpr >= 2 ? Math.floor(raw * 4) / 4 : Math.floor(raw);
  return Math.max(1, k) / dpr;
}

/** 키보드 자리 표시 (크기 k배): 교차점 둘레 네 모서리 */
export function drawCursorAt(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: number,
  c = PAL.cursor
) {
  const r = Math.max(4, Math.round(6 * k));
  const len = Math.max(2, Math.round(2 * k));
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const cx = Math.round(x + sx * r);
      const cy = Math.round(y + sy * r * 0.75);
      px(g, sx < 0 ? cx : cx - len + 1, cy, c, len, 1);
      px(g, cx, sy < 0 ? cy : cy - len + 1, c, 1, len);
    }
}

/** 미리 칠해 둔 돌 그림 (돌 색 × 크기마다 한 번) */
const cache = new Map<string, HTMLCanvasElement>();

/* ---------- 원반 돌 (바둑·오목 돌: 납작하고 위가 살짝 볼록) ---------- */

/** 돌 빛깔 (테두리, 옆면 어두움, 옆면, 윗면 어두움, 윗면, 윗면 밝음, 반짝임) */
const DISC: Record<Stone, string[]> = {
  black: [
    '#04080f',
    '#0a1424',
    '#13233b',
    '#1a304f',
    '#24426a',
    '#3a6a98',
    '#9fe6ff',
  ],
  white: [
    '#5c84a6',
    '#8fb0cb',
    '#b9d2e6',
    '#d6e7f4',
    '#ecf5fc',
    '#ffffff',
    '#ffffff',
  ],
};

/**
 * 원반 돌 그림: 지름 w, squash (세로/가로: 비스듬할수록 작음), 옆면 두께는 squash가 작을수록 잘 보임
 * 윗면은 살짝 볼록한 면 (왼쪽 위에서 빛, 가장자리로 갈수록 어둡게), 아래는 옆면 띠
 */
export function discSprite(
  s: Stone,
  w: number,
  squash: number
): HTMLCanvasElement {
  const q = Math.round(squash * 20) / 20;
  const key = `disc${s}${w}x${q}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const P = DISC[s];
  const rx = w / 2;
  const ry = Math.max(2, (w * q) / 2);
  // 옆면 두께: 돌 두께 (지름의 1/7쯤)가 비스듬한 만큼 보임
  const thick =
    q >= 0.95 ? 0 : Math.max(1, Math.round(w * 0.15 * Math.sqrt(1 - q * q)));
  const h = Math.ceil(ry * 2) + thick;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const inTop = (x: number, y: number) =>
    ((x + 0.5 - rx) / rx) ** 2 + ((y + 0.5 - ry) / ry) ** 2 <= 1;
  const inBottom = (x: number, y: number) =>
    ((x + 0.5 - rx) / rx) ** 2 + ((y + 0.5 - ry - thick) / ry) ** 2 <= 1;
  const inBand = (x: number, y: number) =>
    y + 0.5 >= ry && y + 0.5 <= ry + thick && Math.abs(x + 0.5 - rx) <= rx;
  const inside = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < w &&
    y < h &&
    (inTop(x, y) || inBottom(x, y) || inBand(x, y));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const edge =
        !inside(x - 1, y) ||
        !inside(x + 1, y) ||
        !inside(x, y - 1) ||
        !inside(x, y + 1);
      if (edge) {
        px(g, x, y, P[0]);
        continue;
      }
      if (inTop(x, y)) {
        // 윗면: 볼록한 면 (가운데가 높음), 왼쪽 위에서 빛
        const nx = (x + 0.5 - rx) / rx;
        const ny = (y + 0.5 - ry) / ry;
        const d = nx * nx + ny * ny;
        const light = -0.45 * nx - 0.55 * ny + 0.6 * (1 - d);
        px(g, x, y, P[light > 0.55 ? 5 : light > 0.15 ? 4 : 3]);
      } else {
        // 옆면 띠: 가운데 밝게, 양 끝 어둡게 (둥근 옆면)
        const t = Math.abs(x + 0.5 - rx) / rx;
        px(g, x, y, P[t > 0.75 ? 1 : 2]);
      }
    }
  // 반짝임: 윗면 왼쪽 위 짧은 빛
  const hx = Math.round(rx - rx * 0.45);
  const hy = Math.round(ry - ry * 0.5);
  px(g, hx, hy, P[6], Math.max(1, Math.round(w * 0.18)), 1);
  if (w >= 11) px(g, hx - 1, hy + 1, P[6], 1, 1);
  cache.set(key, c);
  return c;
}

/**
 * 원반 돌 그리기: 판 위 닿는 점 (x, y), 크기 k배, squash (비스듬한 정도)
 * part·reflect는 drawStoneAt과 같음 (비친 모습·그림자는 판 윗면 안으로 잘라 그릴 수 있게 나눔)
 */
export function drawDiscAt(
  g: CanvasRenderingContext2D,
  s: Stone,
  x: number,
  y: number,
  k: number,
  squash: number,
  lift = 0,
  alpha = 1,
  part: 'all' | 'under' | 'stone' = 'all',
  reflect = true
) {
  const w = Math.max(5, Math.round(13 * k)) | 1;
  const sprite = discSprite(s, w, squash);
  const left = Math.round(x - w / 2);
  // 돌 아래 면의 가운데가 교차점에 오도록
  const bottom = Math.round(y + (w * squash) / 2);
  const top = bottom - sprite.height - Math.round(lift);
  if (part !== 'stone' && alpha === 1) {
    if (reflect) {
      g.save();
      g.globalAlpha = 0.16 * Math.max(0.3, 1 - lift / (12 * k));
      g.translate(left, bottom + Math.round(lift * 0.6));
      g.scale(1, -0.6);
      g.drawImage(sprite, 0, -sprite.height);
      g.restore();
    }
    // 그림자: 돌 아래, 빛 반대쪽 (오른쪽 뒤)으로 살짝 (떠 있으면 작고 옅게)
    const shrink = Math.max(0.55, 1 - lift / (24 * k));
    const rx = (w / 2) * 1.02 * shrink;
    shadowAt(
      g,
      x + w * 0.08,
      bottom - (w * squash) / 2,
      rx,
      Math.max(1, rx * squash),
      Math.max(0.12, 0.36 - lift / (25 * k))
    );
  }
  if (part !== 'under') {
    g.globalAlpha = alpha;
    g.drawImage(sprite, left, top);
    g.globalAlpha = 1;
  }
  return { top, d: w };
}

/**
 * 판이 쓸 수 있는 세로 자리 (화면 높이에서 위 정보·아래 단추 몫을 뺌)
 * 휴대폰 가로 화면은 판이 왼쪽에 따로 서므로 거의 다 씀
 */
export function boardHeight() {
  const landscapePhone =
    typeof matchMedia !== 'undefined' &&
    matchMedia('(orientation: landscape) and (max-height: 540px)').matches;
  return Math.max(200, innerHeight - (landscapePhone ? 24 : 250));
}

/** 휴대폰 진동 (지원하는 기기만, 짧게, 첫 화면에서 끌 수 있음): 상대가 둔 것을 알림, 길이 (ms) 또는 패턴 (울림·쉼·울림…) */
export function buzz(ms: number | number[] = 12) {
  if (!loadBuzz()) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    // 진동을 막은 브라우저
  }
}

/**
 * 바닥 그림자: 판 위에 눌린 타원 (가운데 진하고 가장자리 옅게, 도트 줄 단위)
 * (cx, cy) 가운데, rx 가로 반지름, ry 세로 반지름 (원근으로 눌린 만큼), alpha 진하기
 */
export function shadowAt(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number
) {
  const layer = (sx: number, a: number) => {
    const r1 = Math.max(1, rx * sx);
    const r2 = Math.max(0.6, ry * sx);
    g.globalAlpha = a;
    g.fillStyle = PAL.shadow;
    for (let y = Math.floor(-r2); y <= Math.ceil(r2); y++) {
      const t = (y + 0.5) / r2;
      if (Math.abs(t) > 1) continue;
      const half = Math.round(r1 * Math.sqrt(1 - t * t));
      if (half > 0)
        g.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2, 1);
    }
  };
  layer(1, alpha * 0.45);
  layer(0.68, alpha * 0.6);
  g.globalAlpha = 1;
}
