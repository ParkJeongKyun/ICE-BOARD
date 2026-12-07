/*
 * 체스 도트 그림: 얼음 체스판 (8×8, 비스듬히 내려다봄) + 기물 6종 (직접 그린 실루엣, 백은 눈, 흑은 깊은 얼음)
 * 기물은 모양 (#: 몸, o: 무늬·눈)만 적고 명암은 계산: 가장자리 = 테두리, 줄마다 왼쪽은 밝게 오른쪽은 어둡게
 */
import type { Color, Kind } from './rules';
import { PAL, seeded, shadowAt } from '../../engine/pixel';
import { pieceSprite3d } from './pieces3d';

/** 판 배치 (캔버스 칸 단위) */
export type ChessLayout = {
  /** 칸 크기 */
  cw: number;
  ch: number;
  /** a8 칸 왼쪽 위 (뒤집으면 h1) */
  x0: number;
  y0: number;
  /** 얼음판 윗면 (테두리 포함) */
  top: { x: number; y: number; w: number; h: number };
  depth: number;
  w: number;
  h: number;
};

const RIM = 8;

export function chessLayout(flat: boolean): ChessLayout {
  const cw = 20;
  const ch = flat ? 20 : 15;
  const depth = flat ? 4 : 12;
  const marginX = 4;
  // 맨 윗줄 기물이 판 위로 솟는 자리
  const marginTop = 10;
  const top = {
    x: marginX,
    y: marginTop,
    w: cw * 8 + RIM * 2,
    h: ch * 8 + RIM * 2,
  };
  return {
    cw,
    ch,
    x0: top.x + RIM,
    y0: top.y + RIM,
    top,
    depth,
    w: top.w + marginX * 2,
    h: marginTop + top.h + depth + 14,
  };
}

/** 화면 칸 (줄·열, 0 = 위 왼쪽) → 판 칸 번호 (뒤집으면 흑이 아래) */
export const squareAt = (row: number, col: number, flip: boolean) =>
  flip ? (7 - row) * 8 + (7 - col) : row * 8 + col;
export const cellOf = (sq: number, flip: boolean) => {
  const r = sq >> 3;
  const c = sq & 7;
  return flip ? { row: 7 - r, col: 7 - c } : { row: r, col: c };
};

export function hitSquare(
  L: ChessLayout,
  x: number,
  y: number,
  flip: boolean
): number | null {
  const col = Math.floor((x - L.x0) / L.cw);
  const row = Math.floor((y - L.y0) / L.ch);
  if (col < 0 || row < 0 || col > 7 || row > 7) return null;
  return squareAt(row, col, flip);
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

/* ---------- 좌표 글자 (3×5 도트, 직접 만든 글꼴) ---------- */

const GLYPH: Record<string, string[]> = {
  a: ['.#.', '#.#', '###', '#.#', '#.#'],
  b: ['##.', '#.#', '##.', '#.#', '##.'],
  c: ['.##', '#..', '#..', '#..', '.##'],
  d: ['##.', '#.#', '#.#', '#.#', '##.'],
  e: ['###', '#..', '##.', '#..', '###'],
  f: ['###', '#..', '##.', '#..', '#..'],
  g: ['.##', '#..', '#.#', '#.#', '.##'],
  h: ['#.#', '#.#', '###', '#.#', '#.#'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['##.', '..#', '.#.', '#..', '###'],
  '3': ['##.', '..#', '.#.', '..#', '##.'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['.##', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
};

export function glyph(
  g: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  c: string
) {
  GLYPH[ch]?.forEach((row, ry) =>
    [...row].forEach((v, rx) => v === '#' && px(g, x + rx, y + ry, c))
  );
}

/* ---------- 판 ---------- */

const LIGHT = '#e2f3fc';
const DARK = '#9ccbe7';

/** 체스판 그림 (labels: 좌표 글자까지, 3D에서는 글자를 원근 자리에 또렷하게 따로 찍으므로 뺌) */
export function chessBoardSprite(
  L: ChessLayout,
  flip: boolean,
  labels = true
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = L.w;
  c.height = L.h;
  const g = c.getContext('2d')!;
  const rnd = seeded(64);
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
  // 앞면 + 고드름
  for (let k = 0; k < L.depth; k++)
    px(
      g,
      x,
      y + h + k,
      PAL.face[
        Math.min(
          PAL.face.length - 1,
          Math.floor((k / L.depth) * PAL.face.length)
        )
      ],
      w,
      1
    );
  for (let k = 0; k < w; k += 3 + Math.floor(rnd() * 5))
    px(
      g,
      x + k,
      y + h + 1 + Math.floor(rnd() * 3),
      'rgba(255,255,255,0.18)',
      1,
      2 + Math.floor(rnd() * Math.max(1, L.depth - 3))
    );
  px(g, x, y + h, '#c4e4f6', w, 1);
  for (let k = 3; k < w - 3; k += 4 + Math.floor(rnd() * 7)) {
    const len = 2 + Math.floor(rnd() * 6);
    for (let j = 0; j < len; j++)
      px(
        g,
        x + k,
        y + h + L.depth + j,
        j < len - 1 ? PAL.icicleDark : PAL.icicle,
        j < len - 2 ? 2 : 1,
        1
      );
  }

  // 테두리 (얼음 틀): 서리 얼룩
  px(g, x, y, PAL.ice2, w, h);
  for (let k = 0; k < (w * h) / 10; k++) {
    const r = rnd();
    px(
      g,
      x + Math.floor(rnd() * w),
      y + Math.floor(rnd() * h),
      r < 0.5 ? PAL.ice0 : PAL.ice3
    );
  }
  px(g, x, y, '#ffffff', w, 1);
  px(g, x, y, '#ffffff', 1, h);
  px(g, x + w - 1, y, PAL.ice3, 1, h);

  // 칸: 밝은 얼음 / 짙은 얼음, 칸마다 작은 서리
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const light = (row + col) % 2 === 0;
      const sx = L.x0 + col * L.cw;
      const sy = L.y0 + row * L.ch;
      px(g, sx, sy, light ? LIGHT : DARK, L.cw, L.ch);
      for (let k = 0; k < 6; k++)
        px(
          g,
          sx + Math.floor(rnd() * L.cw),
          sy + Math.floor(rnd() * L.ch),
          light ? '#f4fbff' : '#b4d9ef'
        );
      // 칸 아래쪽 한 줄 어둡게 (조금 파인 느낌)
      px(g, sx, sy + L.ch - 1, light ? '#cbe5f4' : '#89bcdb', L.cw, 1);
    }
  // 칸 둘레 홈
  px(g, L.x0 - 1, L.y0 - 1, PAL.groove, L.cw * 8 + 2, 1);
  px(g, L.x0 - 1, L.y0 + L.ch * 8, PAL.grooveLight, L.cw * 8 + 2, 1);
  px(g, L.x0 - 1, L.y0 - 1, PAL.groove, 1, L.ch * 8 + 2);
  px(g, L.x0 + L.cw * 8, L.y0 - 1, PAL.grooveLight, 1, L.ch * 8 + 2);

  // 좌표: 아래 a~h, 왼쪽 8~1 (뒤집으면 거꾸로)
  for (let k = 0; k < 8 && labels; k++) {
    const file = 'abcdefgh'[flip ? 7 - k : k];
    const rank = String(flip ? k + 1 : 8 - k);
    glyph(
      g,
      file,
      L.x0 + k * L.cw + L.cw / 2 - 1,
      L.y0 + L.ch * 8 + 2,
      PAL.groove
    );
    glyph(
      g,
      rank,
      x + 2,
      L.y0 + k * L.ch + Math.floor(L.ch / 2) - 2,
      PAL.groove
    );
  }

  // 모서리 눈
  const snowAt = (sx: number, sy: number, wide: number) => {
    px(g, sx, sy, PAL.snow, wide, 2);
    px(g, sx + 1, sy - 1, PAL.snow, wide - 2, 1);
    px(g, sx, sy + 2, PAL.snowShade, wide, 1);
  };
  snowAt(x - 1, y - 1, 9);
  snowAt(x + w - 8, y - 1, 9);
  return c;
}

/* ---------- 기물 ---------- */

/** 기물 기준 너비 (칸 너비 20일 때, 3D 도트 기물은 이 너비 × k로 그림) */
export const PIECE_W = 19;

/**
 * 기물 그리기 (크기 k배, 3D 판용): 밑동 가운데가 (x, y)에 서도록
 * under: 얼음에 비친 모습·밑동 그림자만, piece: 기물만, all: 둘 다
 */
export function drawPieceAt(
  g: CanvasRenderingContext2D,
  color: Color,
  kind: Kind,
  x: number,
  y: number,
  k: number,
  lift = 0,
  part: 'all' | 'under' | 'piece' = 'all',
  reflect = true,
  /** 판 위 동그라미가 세로로 눌려 보이는 정도 (그림자 타원) */
  squash = 0.45
) {
  // 3D 도트 기물 (입체를 비춰 그린 것): 너비만 정하면 높이는 기물마다
  const sprite = pieceSprite3d(
    color,
    kind,
    Math.max(8, Math.round(PIECE_W * k))
  );
  const w = sprite.width;
  const h = sprite.height;
  const left = Math.round(x - w / 2);
  const base = Math.round(y);
  const top = base - h + 1 - Math.round(lift);
  if (part !== 'piece') {
    if (reflect) {
      g.save();
      g.globalAlpha = 0.11 * Math.max(0.3, 1 - lift / (14 * k));
      g.translate(left, base + 1 + Math.round(lift * 0.6));
      g.scale(1, -0.45);
      g.drawImage(sprite, 0, -h);
      g.restore();
    }
    // 그림자: 받침 밑에 모인 눌린 타원, 빛 반대쪽 (오른쪽 뒤)으로 살짝
    const shrink = Math.max(0.55, 1 - lift / (26 * k));
    const rx = w * 0.44 * shrink;
    const ry = Math.max(1, rx * squash);
    shadowAt(
      g,
      x + w * 0.08,
      base - ry * 0.15,
      rx,
      ry,
      Math.max(0.12, 0.32 - lift / (28 * k))
    );
  }
  if (part !== 'under') g.drawImage(sprite, left, top);
  return { left, top, w, h, sprite };
}

/** 화면 칸에 쓰는 작은 킹 그림 (데이터 주소) */
/** 그림 주소는 한 번만 만듦 (그릴 때마다 PNG로 바꾸지 않게) */
const icons = new Map<string, string>();
const iconOf = (c: Color, k: Kind) => {
  const key = c + k;
  let v = icons.get(key);
  if (!v) icons.set(key, (v = pieceSprite3d(c, k, 18).toDataURL()));
  return v;
};
export const kingIcon = (c: Color) => iconOf(c, 'k');
export const pieceIcon = (c: Color, k: Kind) => iconOf(c, k);
