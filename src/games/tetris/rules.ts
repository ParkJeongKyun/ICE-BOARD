/*
 * 테트리스 (혼자 하기, 화면과 상관없는 순수 로직): 상태를 바꾸지 않고 새 상태를 돌려줌 (화면이 시간·입력을 넣어 줌)
 * - 판: 가로 10 × 세로 20 (+ 보이지 않는 위 2줄), 칸 번호 = 줄 × 10 + 열 (0이 맨 위)
 * - 블록 7가지 (I O T S Z J L), 7개 묶음을 섞어 차례로 (같은 블록이 오래 안 나오는 일 없게), 다음 3개 미리보기
 * - 회전: 표준 회전 규칙 (SRS)과 벽 차기 (벽·바닥에 붙어서도 돌아가게 옆·위로 비켜 봄)
 * - 떨어짐: 레벨마다 빨라짐, 바닥에 닿아도 0.5초는 움직일 수 있음 (움직이면 다시 0.5초, 15번까지)
 * - 보관 (홀드): 블록 하나를 넣어 두고 바꿈 (블록이 놓일 때까지 한 번)
 * - 점수: 1·2·3·4줄 100·300·500·800 × 레벨, 연속으로 지우면 +50 × 연속 × 레벨, 천천히 내리기 1칸 1점, 바로 떨어뜨리기 1칸 2점
 * - 레벨: 10줄마다 1씩 (1부터), 새 블록이 놓일 자리가 막히면 끝
 */

export const COLS = 10;
export const ROWS = 20;
/** 위 숨은 줄 (블록이 나오는 자리) */
export const HIDDEN = 2;
const H = ROWS + HIDDEN;

export type Kind = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export const KINDS: Kind[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

/** 블록 모양: 회전 0의 칸들 (x, y), 상자 크기 */
const SHAPE: Record<Kind, { size: number; cells: [number, number][] }> = {
  I: {
    size: 4,
    cells: [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
  },
  O: {
    size: 2,
    cells: [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
  },
  T: {
    size: 3,
    cells: [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  S: {
    size: 3,
    cells: [
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
    ],
  },
  Z: {
    size: 3,
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
    ],
  },
  J: {
    size: 3,
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  L: {
    size: 3,
    cells: [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
};

/** 회전 r (0~3, 시계 방향)일 때 칸들 */
export function cellsOf(kind: Kind, rot: number): [number, number][] {
  const { size, cells } = SHAPE[kind];
  return cells.map(([x, y]) => {
    let a = x;
    let b = y;
    for (let k = 0; k < ((rot % 4) + 4) % 4; k++) [a, b] = [size - 1 - b, a];
    return [a, b];
  });
}

/** 벽 차기 (SRS): 회전 전 → 후마다 시도할 비킴 (x 오른쪽 +, y 위 +: 표준 표 그대로) */
const KICK_JLSTZ: Record<string, [number, number][]> = {
  '01': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '10': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  '12': [
    [0, 0],
    [1, 0],
    [1, -1],
    [0, 2],
    [1, 2],
  ],
  '21': [
    [0, 0],
    [-1, 0],
    [-1, 1],
    [0, -2],
    [-1, -2],
  ],
  '23': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
  '32': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '30': [
    [0, 0],
    [-1, 0],
    [-1, -1],
    [0, 2],
    [-1, 2],
  ],
  '03': [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, -2],
    [1, -2],
  ],
};
const KICK_I: Record<string, [number, number][]> = {
  '01': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, -1],
    [1, 2],
  ],
  '10': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, 1],
    [-1, -2],
  ],
  '12': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, 2],
    [2, -1],
  ],
  '21': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, -2],
    [-2, 1],
  ],
  '23': [
    [0, 0],
    [2, 0],
    [-1, 0],
    [2, 1],
    [-1, -2],
  ],
  '32': [
    [0, 0],
    [-2, 0],
    [1, 0],
    [-2, -1],
    [1, 2],
  ],
  '30': [
    [0, 0],
    [1, 0],
    [-2, 0],
    [1, -2],
    [-2, 1],
  ],
  '03': [
    [0, 0],
    [-1, 0],
    [2, 0],
    [-1, 2],
    [2, -1],
  ],
};

export type Piece = { kind: Kind; x: number; y: number; rot: number };

export type Tetris = {
  /** 칸마다 굳은 블록 종류 (없으면 null), 위 숨은 줄 포함 */
  board: (Kind | null)[];
  piece: Piece;
  hold: Kind | null;
  /** 이번 블록에서 이미 보관했는지 */
  held: boolean;
  next: Kind[];
  score: number;
  lines: number;
  level: number;
  /** 연속으로 줄을 지운 횟수 (−1: 끊김) */
  combo: number;
  over: boolean;
  /** 떨어짐 시계 (ms): 쌓이면 한 칸 내려감 */
  fall: number;
  /** 바닥에 닿은 채 지난 시간 (ms), 움직여서 다시 센 횟수 */
  lock: number;
  resets: number;
  /** 섞어 둔 블록 묶음 (다음에 나올 것들) */
  bag: Kind[];
  /** 섞기 씨앗 (같은 씨앗이면 같은 순서) */
  seed: number;
  /** 마지막에 지운 줄 (화면 연출용): 줄 번호들, 몇 번째 놓임에서 */
  cleared: { rows: number[]; at: number } | null;
  /** 놓인 블록 수 */
  placed: number;
};

/** 씨앗 난수 (mulberry32) */
function rand(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [
    ((t ^ (t >>> 14)) >>> 0) / 4294967296,
    (seed + 0x6d2b79f5) | 0,
  ] as const;
}

/** 묶음이 모자라면 7개를 섞어 덧붙임 */
function fill(bag: Kind[], seed: number, need: number): [Kind[], number] {
  const out = bag.slice();
  let s = seed;
  while (out.length < need) {
    const b = KINDS.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const [r, ns] = rand(s);
      s = ns;
      const j = Math.floor(r * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    out.push(...b);
  }
  return [out, s];
}

/** 블록이 처음 나오는 자리 (가운데 위, 숨은 줄) */
const spawn = (kind: Kind): Piece => ({
  kind,
  x: kind === 'O' ? 4 : 3,
  y: kind === 'I' ? HIDDEN - 2 : HIDDEN - 1,
  rot: 0,
});

export function fits(board: Tetris['board'], p: Piece) {
  for (const [cx, cy] of cellsOf(p.kind, p.rot)) {
    const x = p.x + cx;
    const y = p.y + cy;
    if (x < 0 || x >= COLS || y >= H) return false;
    if (y >= 0 && board[y * COLS + x]) return false;
  }
  return true;
}

export function newTetris(seed = Math.floor(Math.random() * 2 ** 31)): Tetris {
  const [bag, s] = fill([], seed, 14);
  const g: Tetris = {
    board: new Array(COLS * H).fill(null),
    piece: spawn(bag[0]),
    hold: null,
    held: false,
    next: bag.slice(1, 4),
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    over: false,
    fall: 0,
    lock: 0,
    resets: 0,
    bag: bag.slice(4),
    seed: s,
    cleared: null,
    placed: 0,
  };
  return g;
}

/** 레벨마다 한 칸 내려가는 데 걸리는 시간 (ms): 표준 곡선 (레벨 1 1초 → 15 약 0.007초) */
export function gravityMs(level: number) {
  const l = Math.min(20, level) - 1;
  return Math.max(1000 * (0.8 - l * 0.007) ** l, 8);
}
const LOCK_MS = 500;
const MAX_RESETS = 15;

const onGround = (g: Tetris) =>
  !fits(g.board, { ...g.piece, y: g.piece.y + 1 });

/** 움직인 뒤: 바닥에 닿아 있으면 굳는 시계를 다시 (15번까지) */
function moved(g: Tetris, piece: Piece): Tetris {
  const next = { ...g, piece };
  if (onGround(next) && g.resets < MAX_RESETS)
    return { ...next, lock: 0, resets: g.resets + 1 };
  return next;
}

export function move(g: Tetris, dx: number): Tetris {
  if (g.over) return g;
  const p = { ...g.piece, x: g.piece.x + dx };
  return fits(g.board, p) ? moved(g, p) : g;
}

/** 회전 (dir 1 시계 · −1 반시계), 벽 차기 */
export function rotate(g: Tetris, dir: 1 | -1): Tetris {
  if (g.over || g.piece.kind === 'O') return g;
  const from = g.piece.rot;
  const to = (from + dir + 4) % 4;
  const table = g.piece.kind === 'I' ? KICK_I : KICK_JLSTZ;
  for (const [kx, ky] of table[`${from}${to}`]) {
    const p = { ...g.piece, rot: to, x: g.piece.x + kx, y: g.piece.y - ky };
    if (fits(g.board, p)) return moved(g, p);
  }
  return g;
}

/** 떨어질 자리 (고스트) */
export function dropY(g: Tetris) {
  let y = g.piece.y;
  while (fits(g.board, { ...g.piece, y: y + 1 })) y++;
  return y;
}

/** 블록을 굳히고 줄 지우기·점수·다음 블록 */
function lockPiece(g: Tetris, bonus = 0): Tetris {
  const board = g.board.slice();
  const ys = cellsOf(g.piece.kind, g.piece.rot).map(([, cy]) => g.piece.y + cy);
  for (const [cx, cy] of cellsOf(g.piece.kind, g.piece.rot)) {
    const y = g.piece.y + cy;
    if (y >= 0) board[y * COLS + g.piece.x + cx] = g.piece.kind;
  }
  // 꽉 찬 줄 지우기
  const full: number[] = [];
  for (let y = 0; y < H; y++)
    if (board.slice(y * COLS, y * COLS + COLS).every(Boolean)) full.push(y);
  let rows = board;
  if (full.length) {
    const keep: (Kind | null)[] = [];
    for (let y = 0; y < H; y++)
      if (!full.includes(y))
        keep.push(...board.slice(y * COLS, y * COLS + COLS));
    rows = [...new Array(full.length * COLS).fill(null), ...keep];
  }
  const n = full.length;
  const combo = n ? g.combo + 1 : -1;
  const gain =
    [0, 100, 300, 500, 800][n] * g.level +
    (n && combo > 0 ? 50 * combo * g.level : 0) +
    bonus;
  const lines = g.lines + n;
  const level = 1 + Math.floor(lines / 10);
  // 다음 블록
  const [bag, seed] = fill(g.bag, g.seed, 4);
  const kind = g.next[0];
  const piece = spawn(kind);
  const next = [...g.next.slice(1), bag[0]];
  const out: Tetris = {
    ...g,
    board: rows,
    piece,
    held: false,
    next,
    bag: bag.slice(1),
    seed,
    score: g.score + gain,
    lines,
    level,
    combo,
    fall: 0,
    lock: 0,
    resets: 0,
    placed: g.placed + 1,
    cleared: n
      ? { rows: full.map((y) => y - HIDDEN), at: g.placed + 1 }
      : g.cleared,
  };
  // 끝: 판 위로 삐져나가 굳었거나 (조각이 사라짐), 줄을 못 지우고 통째로 보이지 않는 위 칸에 굳었거나,
  // 새 블록이 놓일 자리가 막힘
  if (
    ys.some((y) => y < 0) ||
    (n === 0 && ys.every((y) => y < HIDDEN)) ||
    !fits(rows, piece)
  )
    return { ...out, over: true };
  return out;
}

/** 바로 떨어뜨리기 (1칸 2점) */
export function hardDrop(g: Tetris): Tetris {
  if (g.over) return g;
  const y = dropY(g);
  const dist = y - g.piece.y;
  return lockPiece({ ...g, piece: { ...g.piece, y } }, dist * 2);
}

/** 천천히 내리기 한 칸 (1점), 바닥이면 그대로 */
export function softDrop(g: Tetris): Tetris {
  if (g.over) return g;
  const p = { ...g.piece, y: g.piece.y + 1 };
  if (!fits(g.board, p)) return g;
  return { ...g, piece: p, score: g.score + 1, fall: 0 };
}

/** 보관 (블록이 놓일 때까지 한 번) */
export function hold(g: Tetris): Tetris {
  if (g.over || g.held) return g;
  if (g.hold) {
    const piece = spawn(g.hold);
    // 바꿔 넣을 자리가 막혔으면 끝 (겹친 채 굳어 판이 깨지지 않게)
    if (!fits(g.board, piece)) return { ...g, over: true };
    return {
      ...g,
      hold: g.piece.kind,
      piece,
      held: true,
      fall: 0,
      lock: 0,
      resets: 0,
    };
  }
  const [bag, seed] = fill(g.bag, g.seed, 4);
  const piece = spawn(g.next[0]);
  if (!fits(g.board, piece)) return { ...g, over: true };
  return {
    ...g,
    hold: g.piece.kind,
    piece,
    next: [...g.next.slice(1), bag[0]],
    bag: bag.slice(1),
    seed,
    held: true,
    fall: 0,
    lock: 0,
    resets: 0,
  };
}

/**
 * 시간이 흐름 (ms): 떨어짐 시계가 차면 한 칸씩 내려가고, 바닥에 닿은 채 0.5초면 굳음
 * soft: 천천히 내리기를 누르는 중이면 20배 빠르게 (1칸 1점)
 */
export function tick(g: Tetris, ms: number, soft = false): Tetris {
  if (g.over) return g;
  let s = g;
  const step = soft ? Math.min(gravityMs(s.level), 50) : gravityMs(s.level);
  let fall = s.fall + ms;
  while (fall >= step && !s.over) {
    if (onGround(s)) {
      fall = 0;
      break;
    }
    s = {
      ...s,
      piece: { ...s.piece, y: s.piece.y + 1 },
      score: s.score + (soft ? 1 : 0),
    };
    fall -= step;
  }
  s = { ...s, fall };
  if (onGround(s)) {
    const lock = s.lock + ms;
    if (lock >= LOCK_MS) return lockPiece(s);
    return { ...s, lock };
  }
  return { ...s, lock: 0 };
}

/** 보이는 판 (숨은 줄 뺌): 칸마다 종류 */
export const visible = (g: Tetris) => g.board.slice(HIDDEN * COLS);
