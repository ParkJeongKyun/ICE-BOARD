/*
 * 테트리스 그리기 (캔버스 도트): 판 배치 (넓은 화면·세로 화면), 얼음 블록 그림, 판 틀·고드름·눈, 점수 글자, 한 장면 그리기 (draw)
 */
import {
  COLS,
  HIDDEN,
  ROWS,
  cellsOf,
  dropY,
  type Kind,
  type Tetris,
} from '../../games/tetris';

export const CELL = 10;

/** 얼음 큐브 깊이 (윗면·옆면이 오른쪽 위로 보이는 도트 수) */
export const DEPTH = 3;

/** 판 얼음 테두리 · 위 눈 덮임 · 아래 고드름 (도트) */
export const FRAME = 3;

export const SNOW = 3;

export const ICICLE = 6;

export const PW = COLS * CELL;

export const PH = ROWS * CELL;

/** 판 바깥 크기: 안쪽 (앞면 + 깊이) + 테두리 */
export const BW = PW + DEPTH + FRAME * 2;

export const BH = PH + DEPTH + FRAME * 2;

/** 캔버스 배치: 넓은 화면 (보관 · 판 · 다음) / 휴대폰 (보관·다음 한 줄 위 + 판) */
export type Box = { x: number; y: number; w: number; h: number };

export type Layout = {
  w: number;
  h: number;
  /** 판 테두리 왼쪽 위 */
  bx: number;
  by: number;
  hold: Box;
  next: Box;
  /** 보관 블록 가운데 · 한 칸 크기 · 깊이 */
  holdAt: [number, number, number, number];
  /** 다음 블록 3개 가운데 · 한 칸 크기 · 깊이 */
  nextAt: [number, number, number, number][];
};

/** 판 안 앞면 (0, 0) 칸의 캔버스 자리 */
export const origin = (lay: Layout) =>
  [lay.bx + FRAME, lay.by + FRAME + DEPTH] as const;

export const SIDE = 52;

export const GAP = 7;

export const WIDE: Layout = {
  w: SIDE + GAP + BW + GAP + SIDE,
  h: SNOW + BH + ICICLE,
  bx: SIDE + GAP,
  by: SNOW,
  hold: { x: 0, y: SNOW, w: SIDE, h: 46 },
  next: { x: SIDE + GAP + BW + GAP, y: SNOW, w: SIDE, h: 118 },
  holdAt: [SIDE / 2, SNOW + 28, 8, 2],
  nextAt: [0, 1, 2].map((i) => [
    SIDE + GAP + BW + GAP + SIDE / 2,
    SNOW + 28 + i * 32,
    i === 0 ? 8 : 7,
    2,
  ]),
};

export const STRIP = 28;

export const STACK: Layout = {
  w: BW,
  h: SNOW + STRIP + ICICLE + SNOW + BH + ICICLE,
  bx: 0,
  by: SNOW + STRIP + ICICLE + SNOW,
  hold: { x: 0, y: SNOW, w: 33, h: STRIP },
  next: { x: 38, y: SNOW, w: BW - 38, h: STRIP },
  holdAt: [16, SNOW + 18, 5, 1],
  nextAt: [
    [53, SNOW + 18, 5, 1],
    [76, SNOW + 18, 4, 1],
    [96, SNOW + 18, 4, 1],
  ],
};

/** 두 색 섞기 (#rrggbb) */
export function mix(a: string, b: string, t: number) {
  const p = (s: string, i: number) =>
    parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) =>
    Math.round(p(a, i) * (1 - t) + p(b, i) * t)
      .toString(16)
      .padStart(2, '0')
  );
  return `#${c.join('')}`;
}

/** 블록 색: 색마다 얼음빛 (하늘색을 조금 섞은 투명한 색) */
export const HUE: Record<Kind, string> = {
  I: '#4cc8f0',
  O: '#f0d25a',
  T: '#a77cf0',
  S: '#4cd89c',
  Z: '#f07088',
  J: '#5a86f0',
  L: '#f0965a',
};

/** [테두리 빛, 윗면, 앞 밝음, 앞 기본, 앞 깊음, 옆면, 모서리 그늘] */
export const ICE: Record<Kind, string[]> = Object.fromEntries(
  (Object.keys(HUE) as Kind[]).map((k) => {
    const base = mix(HUE[k], '#bfe8ff', 0.22);
    return [
      k,
      [
        mix(base, '#ffffff', 0.75),
        mix(base, '#ffffff', 0.45),
        mix(base, '#ffffff', 0.25),
        base,
        mix(base, '#0b2a5a', 0.3),
        mix(base, '#0b2a5a', 0.48),
        mix(base, '#06142c', 0.65),
      ],
    ];
  })
) as Record<Kind, string[]>;

/** 얼음 큐브 그림 (색·크기·깊이·무늬마다 한 번 그려 두고 찍음) */
export const sprites = new Map<string, HTMLCanvasElement>();

export function cubeSprite(k: Kind, n: number, d: number, v: number) {
  const key = `${k}${n}.${d}.${v}`;
  let cv = sprites.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = n + d;
  cv.height = n + d;
  const g = cv.getContext('2d')!;
  const [rim, top, light, base, deep, side, edge] = ICE[k];
  const px = (x: number, y: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  // 윗면 (뒤로 갈수록 밝게, 맨 뒤 모서리는 빛)
  for (let s = 1; s <= d; s++)
    for (let i = 0; i < n; i++)
      px(i + s, d - s, s === d ? rim : i === 0 ? light : top);
  // 옆면 (오른쪽, 뒤로 갈수록 어둡게 + 세로 결)
  for (let s = 1; s <= d; s++)
    for (let j = 0; j < n; j++)
      px(n - 1 + s, d + j - s + 1, s === d ? edge : j % 4 === 1 ? deep : side);
  // 앞면: 왼쪽 위 밝고 오른쪽 아래로 깊어지는 얼음 + 빛 테두리
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const t = (i + j) / (2 * n - 2);
      let c = t < 0.3 ? light : t < 0.7 ? base : deep;
      if (i === 0 || j === 0) c = rim;
      else if (i === n - 1 || j === n - 1) c = edge;
      px(i, d + j, c);
    }
  if (n >= 7) {
    // 빛줄기 (왼쪽 위 대각선 둘: 진한 것 · 옅은 것) · 오른쪽 아래 안쪽 반사 · 기포 / 금
    for (let i = 1; i <= 4; i++) px(i, d + 5 - i, 'rgba(255, 255, 255, 0.9)');
    for (let i = 1; i <= 6; i++) px(i, d + 7 - i, 'rgba(255, 255, 255, 0.28)');
    px(n - 3, d + n - 3, top);
    px(n - 4, d + n - 2, light);
    const bubble = 'rgba(235, 250, 255, 0.75)';
    if (v === 1) {
      px(n - 4, d + 3, bubble);
      px(n - 3, d + 5, bubble);
    } else if (v === 2) px(4, d + n - 4, bubble);
    else if (v === 3) {
      g.fillStyle = edge;
      g.globalAlpha = 0.5;
      g.fillRect(n - 5, d + 3, 1, 1);
      g.fillRect(n - 4, d + 4, 1, 1);
      g.fillRect(n - 4, d + 5, 1, 1);
      g.globalAlpha = 1;
    }
  } else {
    px(1, d + 1, '#ffffff');
  }
  sprites.set(key, cv);
  return cv;
}

/** 얼음 큐브 하나 (x, y: 앞면 왼쪽 위), 윗면·옆면이 오른쪽 위로 */
export function cube(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: Kind,
  n = CELL,
  d = DEPTH,
  v = 0,
  alpha = 1
) {
  g.globalAlpha = alpha;
  g.drawImage(cubeSprite(k, n, d, v), x, y - d);
  g.globalAlpha = 1;
}

/** 작은 칸에 블록 하나 (보관·다음): 가운데 맞춤, 아래·왼쪽 칸부터 그려 위·오른쪽 칸 앞면이 옆면을 덮게 */
export function mini(
  g: CanvasRenderingContext2D,
  k: Kind,
  [cx, cy, n, d]: [number, number, number, number],
  alpha = 1
) {
  const cells = cellsOf(k, 0);
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = (Math.max(...xs) - x0 + 1) * n + d;
  const h = (Math.max(...ys) - y0 + 1) * n + d;
  const sorted = [...cells].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  for (const [x, y] of sorted)
    cube(
      g,
      Math.round(cx - w / 2 + (x - x0) * n),
      Math.round(cy - h / 2 + d + (y - y0) * n),
      k,
      n,
      d,
      (x * 3 + y) % 4,
      alpha
    );
}

/** 3×5 도트 글자 (보관·다음 이름표) */
export const GLYPH: Record<string, string> = {
  H: '101101111101101',
  O: '111101101101111',
  L: '100100100100111',
  D: '110101101101110',
  N: '110101101101101',
  E: '111100110100111',
  X: '101101010101101',
  T: '111010010010010',
};

export function label(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number
) {
  g.fillStyle = '#c4ebff';
  [...s].forEach((ch, i) => {
    const bits = GLYPH[ch];
    for (let k = 0; k < 15; k++)
      if (bits[k] === '1')
        g.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1);
  });
}

/** 판 바탕의 얼어붙은 점 (고정 무늬) */
export const SPECKS = Array.from({ length: 70 }, (_, i) => [
  (i * 37 + 11) % (COLS * CELL),
  (i * 53 + 7) % (ROWS * CELL),
  i % 3,
]);

export type Shard = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: string;
  s: number;
};

export type Fx = {
  flash: null | { rows: number[]; t0: number };
  shake: number;
  /** 바로 떨어뜨린 빛줄기: 칸 (열) · 위아래 (판 줄) */
  trail: null | { cols: number[]; y0: number; y1: number; k: Kind; t0: number };
  /** 지운 줄에서 튄 얼음 조각 */
  shards: Shard[];
  last: number;
};

/** 얼음 테두리 (바깥 짙은 선 · 빛 받는 얼음 · 안쪽 그늘) + 위 눈 덮임 + 아래 고드름 */
export function iceFrame(
  g: CanvasRenderingContext2D,
  { x, y, w, h }: Box,
  rim = '#7cbfe8',
  icicles = true
) {
  g.fillStyle = '#0b2440';
  g.fillRect(x, y, w, h);
  g.fillStyle = rim;
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = '#e4f8ff';
  g.fillRect(x + 1, y + 1, w - 2, 1);
  g.fillRect(x + 1, y + 1, 1, h - 2);
  g.fillStyle = '#3e6a9a';
  g.fillRect(x + 2, y + h - 2, w - 3, 1);
  g.fillRect(x + w - 2, y + 2, 1, h - 3);
  g.fillStyle = '#132a4a';
  g.fillRect(x + 2, y + 2, w - 4, h - 4);
  // 눈 덮임: 가장자리는 얇게, 가운데는 들쭉날쭉 두껍게
  const bump = [1, 2, 2, 3, 2, 2, 1, 2, 3, 3, 2, 1, 2];
  for (let i = 1; i < w - 1; i++) {
    const end = Math.min(i, w - 1 - i);
    const hs = Math.min(end, bump[(i * 7 + x) % bump.length]);
    if (hs <= 0) continue;
    g.fillStyle = '#f4fbff';
    g.fillRect(x + i, y + 1 - hs, 1, hs + 1);
    g.fillStyle = '#c4ebff';
    g.fillRect(x + i, y + 2, 1, 1);
  }
  if (!icicles) return;
  // 고드름: 띄엄띄엄, 길이 제각각, 위는 3도트 굵고 끝으로 갈수록 가늘게 (왼쪽 빛)
  const len = [5, 3, 6, 4, 5, 3, 6, 4];
  for (let i = 4, n = 0; i < w - 6; i += 7 + ((i + x) % 4), n++) {
    const L = Math.min(ICICLE, len[(n + x) % len.length]);
    for (let t = 0; t < L; t++) {
      const wide = Math.max(1, 3 - Math.floor((t * 3) / L));
      const left = x + i + Math.floor((3 - wide) / 2);
      g.fillStyle = '#7cbfe8';
      g.fillRect(left, y + h + t, wide, 1);
      g.fillStyle = t === L - 1 ? '#ffffff' : '#d8f4ff';
      g.fillRect(left, y + h + t, 1, 1);
    }
  }
}

/** 한 장면 그리기: 보관 · 판 (얼음 그릇·굳은 큐브·고스트·지금 블록) · 다음 3개 · 줄 지움 연출 */
export function draw(
  g: CanvasRenderingContext2D,
  lay: Layout,
  s: Tetris,
  now: number,
  fx: Fx
) {
  const dt = Math.min(50, now - (fx.last || now)) / 1000;
  fx.last = now;
  // 바탕은 비움 (화면 바탕색 그대로)
  g.clearRect(0, 0, lay.w, lay.h);
  // 바로 떨어뜨리면 판이 살짝 흔들림
  const sh = now - fx.shake < 90 ? 1 : 0;

  // 보관·다음: 얼음 상자 + 이름표
  for (const [b, name] of [
    [lay.hold, 'HOLD'],
    [lay.next, 'NEXT'],
  ] as const) {
    iceFrame(g, b, '#7cbfe8', lay === WIDE);
    g.fillStyle = '#0a1a34';
    g.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6);
    g.fillStyle = '#16305a';
    g.fillRect(b.x + 3, b.y + 3, b.w - 6, 1);
    label(g, name, b.x + 5, b.y + 5);
  }
  if (s.hold) mini(g, s.hold, lay.holdAt, s.held ? 0.35 : 1);
  s.next.slice(0, 3).forEach((k, i) => mini(g, k, lay.nextAt[i]));

  // 판: 얼음 테두리 (위까지 차면 빨갛게 깜빡임)
  let top = ROWS;
  for (let y = 0; y < ROWS && top === ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (s.board[(y + HIDDEN) * COLS + x]) {
        top = y;
        break;
      }
  const danger = !s.over && top < 5;
  const pulse = 0.5 + 0.5 * Math.sin(now / 140);
  const bx = lay.bx;
  const by = lay.by + sh;
  iceFrame(
    g,
    { x: bx, y: by, w: BW, h: BH },
    danger ? mix('#7cbfe8', '#ff5a6a', pulse) : '#7cbfe8'
  );
  // 테두리를 따라 도는 반짝임
  const per = (BW + BH) * 2;
  const run = (now / 25) % per;
  const spark = (d: number) => {
    const t = ((d % per) + per) % per;
    if (t < BW) return [bx + t, by];
    if (t < BW + BH) return [bx + BW - 1, by + t - BW];
    if (t < BW * 2 + BH) return [bx + BW - 1 - (t - BW - BH), by + BH - 1];
    return [bx, by + BH - 1 - (t - BW * 2 - BH)];
  };
  g.fillStyle = '#ffffff';
  for (const d of [run, run + per / 2]) {
    const [x, y] = spark(d);
    g.fillRect(x - 1, y, 3, 1);
    g.fillRect(x, y - 1, 1, 3);
  }

  // 얼음 그릇 안: 뒷벽 (깊이만큼 오른쪽 위로) · 왼쪽 벽 · 바닥 윗면
  const [ox, oy0] = origin(lay);
  const oy = oy0 + sh;
  g.fillStyle = '#0a1a32';
  g.fillRect(ox, oy - DEPTH, PW + DEPTH, PH + DEPTH);
  for (let y = 0; y < ROWS; y++) {
    g.fillStyle = mix('#071226', '#0f2648', y / (ROWS - 1));
    g.fillRect(ox + DEPTH, oy - DEPTH + y * CELL, PW, CELL);
  }
  if (danger) {
    g.fillStyle = `rgba(255, 80, 100, ${0.1 + 0.08 * pulse})`;
    g.fillRect(ox + DEPTH, oy - DEPTH, PW, 5 * CELL);
  }
  for (let k = 0; k < DEPTH; k++) {
    g.fillStyle = ['#050d1c', '#07122a', '#0a1934'][k];
    g.fillRect(ox + k, oy - k, 1, PH);
  }
  for (let k = 1; k <= DEPTH; k++) {
    g.fillStyle = ['#2a5486', '#21466f', '#1a385c'][k - 1];
    g.fillRect(ox + k, oy + PH - k, PW, 1);
  }
  // 뒷벽: 칸 모서리 점 · 서리 · 천천히 내리는 눈송이
  g.fillStyle = 'rgba(140, 190, 240, 0.22)';
  for (let y = 1; y < ROWS; y++)
    for (let x = 1; x < COLS; x++)
      g.fillRect(ox + DEPTH + x * CELL, oy - DEPTH + y * CELL, 1, 1);
  for (const [x, y, k] of SPECKS) {
    g.fillStyle = k ? 'rgba(160, 210, 255, 0.08)' : 'rgba(200, 235, 255, 0.14)';
    g.fillRect(ox + DEPTH + x, oy - DEPTH + y, 1, 1);
  }
  // 뒷벽 위 모서리 서리꽃
  g.fillStyle = 'rgba(220, 245, 255, 0.22)';
  for (const [fx0, dir] of [
    [ox + DEPTH, 1],
    [ox + DEPTH + PW - 1, -1],
  ])
    for (let i = 0; i < 9; i++) {
      g.fillRect(fx0 + dir * i, oy - DEPTH, 1, 1 + Math.max(0, 6 - i));
      if (i % 3 === 1) g.fillRect(fx0 + dir * i, oy - DEPTH + 7 - i, 1, 1);
    }
  for (let i = 0; i < 16; i++) {
    const sp = 0.004 + (i % 3) * 0.003;
    const fy = (i * 47 + now * sp) % (PH - 2);
    const fx1 = (i * 29 + 4 * Math.sin(now / 900 + i)) % PW;
    const x = Math.round(ox + DEPTH + ((fx1 + PW) % PW));
    const y = Math.round(oy - DEPTH + fy);
    g.fillStyle = `rgba(230, 248, 255, ${i % 4 === 0 ? 0.4 : 0.22})`;
    g.fillRect(x, y, 1, 1);
    if (i % 4 === 0) {
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
    }
  }

  const cells = cellsOf(s.piece.kind, s.piece.rot);
  if (!s.over) {
    // 바로 떨어뜨린 빛줄기 (0.15초)
    const tr = fx.trail;
    if (tr && now - tr.t0 < 150) {
      const a = 1 - (now - tr.t0) / 150;
      g.fillStyle = ICE[tr.k][1];
      for (const c of tr.cols)
        for (let y = Math.max(0, tr.y0); y <= tr.y1; y++) {
          g.globalAlpha = a * 0.4 * ((y - tr.y0 + 1) / (tr.y1 - tr.y0 + 1));
          g.fillRect(ox + c * CELL + 3, oy + y * CELL, CELL - 6, CELL);
        }
      g.globalAlpha = 1;
    }
    // 고스트 (떨어질 자리): 옅은 얼음 그림자 + 점선 테두리
    const gy = dropY(s);
    if (gy !== s.piece.y)
      for (const [cx, cy] of cells) {
        const y = gy + cy - HIDDEN;
        if (y < 0) continue;
        const x = ox + (s.piece.x + cx) * CELL;
        const yy = oy + y * CELL;
        g.fillStyle = ICE[s.piece.kind][3];
        g.globalAlpha = 0.14;
        g.fillRect(x, yy, CELL, CELL);
        g.globalAlpha = 0.75;
        g.fillStyle = ICE[s.piece.kind][1];
        for (let k = 0; k < CELL; k += 2) {
          g.fillRect(x + k, yy, 1, 1);
          g.fillRect(x + k + 1, yy + CELL - 1, 1, 1);
          g.fillRect(x, yy + k + 1, 1, 1);
          g.fillRect(x + CELL - 1, yy + k, 1, 1);
        }
        g.globalAlpha = 1;
      }
  }

  // 큐브: 굳은 것 + 지금 블록을 아래·왼쪽부터 (위·오른쪽 큐브의 앞면이 아래 큐브의 윗면·옆면을 덮게)
  const cubes: [number, number, Kind, number][] = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const k = s.board[(y + HIDDEN) * COLS + x];
      if (k) cubes.push([x, y, k, (x * 7 + y * 3) % 4]);
    }
  if (!s.over)
    cells.forEach(([cx, cy], i) => {
      const y = s.piece.y + cy - HIDDEN;
      if (y >= 0) cubes.push([s.piece.x + cx, y, s.piece.kind, i % 4]);
    });
  cubes.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  for (const [x, y, k, v] of cubes)
    cube(g, ox + x * CELL, oy + y * CELL, k, CELL, DEPTH, v);

  // 줄 지움: 하얗게 번쩍 (0.25초, 가운데부터 바깥으로 사라짐)
  const fl = fx.flash;
  if (fl && now - fl.t0 < 250) {
    const t = (now - fl.t0) / 250;
    const half = ((PW + DEPTH) / 2) * (1 - t);
    g.fillStyle = `rgba(255, 255, 255, ${0.9 * (1 - t * 0.6)})`;
    for (const r of fl.rows)
      if (r >= 0) {
        g.fillRect(
          ox + (PW + DEPTH) / 2 - half,
          oy + r * CELL - DEPTH,
          half * 2,
          CELL + DEPTH
        );
        g.fillRect(ox, oy + r * CELL + CELL / 2 - 1, PW + DEPTH, 2);
      }
  }
  if (s.over) {
    // 끝: 판이 얼어붙음
    g.fillStyle = 'rgba(180, 220, 255, 0.28)';
    g.fillRect(ox, oy - DEPTH, PW + DEPTH, PH + DEPTH);
  }

  // 튄 얼음 조각 (중력 받아 떨어지며 사라짐)
  if (fx.shards.length) {
    for (const p of fx.shards) {
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.fillStyle = p.c;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    fx.shards = fx.shards.filter((p) => p.y < lay.h + 4);
  }
}
