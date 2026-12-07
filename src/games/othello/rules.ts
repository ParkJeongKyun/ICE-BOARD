/*
 * 오셀로 (리버시) 규칙 (화면과 상관없는 순수 로직)
 * - 8×8 판, 칸 번호 = 줄 × 8 + 열, 가운데 넷 (흑 d5·e4, 백 d4·e5)에서 시작, 흑이 먼저
 * - 상대 돌을 내 돌 사이에 (가로·세로·대각선) 끼우게 두면 끼인 돌이 모두 뒤집힘, 뒤집을 수 있는 곳에만 둠
 * - 둘 곳이 없으면 넘김 (PASS, 둘 곳이 있으면 넘길 수 없음), 둘 다 둘 곳이 없으면 끝 → 돌이 많은 쪽 승리
 * - 수는 숫자 하나: 칸 번호 (0~63) 또는 PASS
 */

export type Stone = 'black' | 'white';
export type Othello = {
  board: (Stone | null)[];
  turn: Stone;
  moves: number[];
  result: Stone | 'draw' | null;
  /** 방금 수로 뒤집힌 칸 (연출용) */
  flipped: number[];
};

export const N = 8;
export const PASS = 64;
const DIRS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;

export const other = (s: Stone): Stone => (s === 'black' ? 'white' : 'black');

export function newOthello(): Othello {
  const board: (Stone | null)[] = Array(N * N).fill(null);
  board[3 * N + 3] = 'white';
  board[4 * N + 4] = 'white';
  board[3 * N + 4] = 'black';
  board[4 * N + 3] = 'black';
  return { board, turn: 'black', moves: [], result: null, flipped: [] };
}

/** 이 칸에 s가 두면 뒤집히는 칸들 (둘 수 없으면 빈 목록) */
export function flips(board: (Stone | null)[], s: Stone, i: number): number[] {
  if (i < 0 || i >= N * N || board[i]) return [];
  const r = Math.floor(i / N);
  const c = i % N;
  const out: number[] = [];
  for (const [dr, dc] of DIRS) {
    const line: number[] = [];
    let y = r + dr;
    let x = c + dc;
    while (
      y >= 0 &&
      y < N &&
      x >= 0 &&
      x < N &&
      board[y * N + x] === other(s)
    ) {
      line.push(y * N + x);
      y += dr;
      x += dc;
    }
    if (
      line.length &&
      y >= 0 &&
      y < N &&
      x >= 0 &&
      x < N &&
      board[y * N + x] === s
    )
      out.push(...line);
  }
  return out;
}

/** s가 둘 수 있는 칸 */
export function placesFor(board: (Stone | null)[], s: Stone): number[] {
  const out: number[] = [];
  for (let i = 0; i < N * N; i++) if (flips(board, s, i).length) out.push(i);
  return out;
}

/** 지금 둘 수 있는 수 (둘 곳이 없으면 [PASS], 끝났으면 []) */
export function legal(g: Othello): number[] {
  if (g.result) return [];
  const ps = placesFor(g.board, g.turn);
  return ps.length ? ps : [PASS];
}

export const count = (g: Othello, s: Stone) =>
  g.board.filter((x) => x === s).length;

export function play(g: Othello, m: number): Othello | null {
  if (g.result) return null;
  const ps = placesFor(g.board, g.turn);
  let n: Othello;
  if (m === PASS) {
    if (ps.length) return null;
    n = { ...g, turn: other(g.turn), moves: [...g.moves, m], flipped: [] };
  } else {
    const f = flips(g.board, g.turn, m);
    if (!f.length) return null;
    const board = g.board.slice();
    board[m] = g.turn;
    for (const i of f) board[i] = g.turn;
    n = {
      ...g,
      board,
      turn: other(g.turn),
      moves: [...g.moves, m],
      flipped: f,
    };
  }
  // 둘 다 둘 곳이 없으면 끝
  if (
    !placesFor(n.board, n.turn).length &&
    !placesFor(n.board, other(n.turn)).length
  ) {
    const b = count(n, 'black');
    const w = count(n, 'white');
    n.result = b === w ? 'draw' : b > w ? 'black' : 'white';
  }
  return n;
}

export function replay(moves: number[]): Othello {
  let g = newOthello();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`둘 수 없는 수: ${m}`);
    g = n;
  }
  return g;
}
