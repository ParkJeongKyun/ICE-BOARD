/*
 * 오목 규칙 (화면과 상관없는 순수 로직)
 * - 15×15 판, 흑이 먼저, 가로·세로·대각선으로 같은 색 5개 이상 이으면 승리 (자유 규칙)
 * - 판이 다 차면 무승부
 * - 상태는 바꾸지 않고 새 상태를 돌려줌 → 한 화면 2인·P2P 모두 같은 함수로 수를 둠
 */

export const SIZE = 15;
/** 이만큼 이으면 승리 */
export const WIN = 5;

export type Stone = 'black' | 'white';
export type Cell = Stone | null;

export type Omok = {
  /** 줄 우선 (y * SIZE + x) */
  board: Cell[];
  turn: Stone;
  /** 둔 순서 (무르기·마지막 수 표시) */
  moves: number[];
  /** 승자, 무승부면 'draw', 아직이면 null */
  result: Stone | 'draw' | null;
  /** 이긴 줄 (칸 번호들) */
  line: number[] | null;
};

export const newOmok = (): Omok => ({
  board: Array(SIZE * SIZE).fill(null),
  turn: 'black',
  moves: [],
  result: null,
  line: null,
});

export const other = (s: Stone): Stone => (s === 'black' ? 'white' : 'black');
export const at = (x: number, y: number) => y * SIZE + x;
export const inside = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < SIZE && y < SIZE;

/** 이 칸에 지금 둘 수 있는지 */
export const canPlace = (g: Omok, i: number) =>
  !g.result &&
  Number.isInteger(i) &&
  i >= 0 &&
  i < SIZE * SIZE &&
  g.board[i] === null;

const DIRS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
] as const;

/** i에 놓인 돌을 지나는 가장 긴 같은 색 줄 (WIN 이상이면 승리) */
export function lineThrough(board: Cell[], i: number): number[] {
  const s = board[i];
  if (!s) return [];
  const x0 = i % SIZE;
  const y0 = Math.floor(i / SIZE);
  let best: number[] = [i];
  for (const [dx, dy] of DIRS) {
    const line = [i];
    for (const sign of [1, -1]) {
      let x = x0 + dx * sign;
      let y = y0 + dy * sign;
      while (inside(x, y) && board[at(x, y)] === s) {
        line.push(at(x, y));
        x += dx * sign;
        y += dy * sign;
      }
    }
    if (line.length > best.length) best = line;
  }
  return best.sort((a, b) => a - b);
}

/** 수 두기: 둘 수 없으면 그대로 돌려줌 */
export function place(g: Omok, i: number): Omok {
  if (!canPlace(g, i)) return g;
  const board = g.board.slice();
  board[i] = g.turn;
  const moves = [...g.moves, i];
  const line = lineThrough(board, i);
  if (line.length >= WIN)
    return { board, turn: g.turn, moves, result: g.turn, line };
  if (moves.length === SIZE * SIZE)
    return { board, turn: other(g.turn), moves, result: 'draw', line: null };
  return { board, turn: other(g.turn), moves, result: null, line: null };
}

/** 수 목록으로 판을 다시 만듦 (P2P에서 받은 기록 확인, 무르기) */
export function replay(moves: number[]): Omok {
  let g = newOmok();
  for (const i of moves) {
    const next = place(g, i);
    if (next === g) throw new Error(`둘 수 없는 수: ${i}`);
    g = next;
  }
  return g;
}

/** 마지막 n수 무르기 */
export const undo = (g: Omok, n = 1): Omok =>
  replay(g.moves.slice(0, Math.max(0, g.moves.length - n)));
