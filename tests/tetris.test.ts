import { describe, expect, it } from 'vitest';
import {
  COLS,
  HIDDEN,
  KINDS,
  cellsOf,
  dropY,
  fits,
  hardDrop,
  hold,
  move,
  newTetris,
  rotate,
  softDrop,
  tick,
  type Kind,
  type Tetris,
} from '../src/games/tetris/rules';

/** 바닥 n줄을 x열 하나만 비우고 채운 판 */
function withRows(g: Tetris, n: number, gap: number): Tetris {
  const board = g.board.slice();
  const H = board.length / COLS;
  for (let y = H - n; y < H; y++)
    for (let x = 0; x < COLS; x++) board[y * COLS + x] = x === gap ? null : 'O';
  return { ...g, board };
}
const withPiece = (g: Tetris, kind: Kind, x = 3, rot = 0): Tetris => ({
  ...g,
  piece: { kind, x, y: kind === 'I' ? 0 : 1, rot },
});

describe('테트리스', () => {
  it('7개 묶음: 처음 7개에 모든 블록이 한 번씩, 같은 씨앗이면 같은 순서', () => {
    const g = newTetris(42);
    let s = g;
    const seen: Kind[] = [s.piece.kind];
    for (let k = 0; k < 6; k++) {
      s = hardDrop(s);
      seen.push(s.piece.kind);
    }
    expect(new Set(seen).size).toBe(7);
    expect(newTetris(42).next).toEqual(g.next);
  });

  it('회전 넷이면 제자리, 모양 크기 그대로 (네 칸)', () => {
    for (const k of KINDS)
      for (let r = 0; r < 4; r++) {
        expect(cellsOf(k, r)).toHaveLength(4);
        expect(cellsOf(k, r + 4)).toEqual(cellsOf(k, r));
      }
  });

  it('벽에 붙어도 회전 (벽 차기)', () => {
    let g = withPiece(newTetris(1), 'T', 0, 1); // 세운 T를 왼쪽 벽에
    g = { ...g, piece: { ...g.piece, x: -1 } };
    expect(fits(g.board, g.piece)).toBe(true);
    const r = rotate(g, 1);
    expect(r.piece.rot).toBe(2);
    expect(fits(r.board, r.piece)).toBe(true);
  });

  it('벽 밖으로는 안 움직임', () => {
    let g = withPiece(newTetris(1), 'O', 4);
    for (let k = 0; k < 10; k++) g = move(g, -1);
    expect(g.piece.x).toBe(0);
    for (let k = 0; k < 10; k++) g = move(g, 1);
    expect(g.piece.x).toBe(COLS - 2);
  });

  it('바로 떨어뜨리기: 바닥에 굳고 1칸 2점, 다음 블록', () => {
    const g = withPiece(newTetris(3), 'O', 4);
    const y = dropY(g);
    const d = hardDrop(g);
    expect(d.score).toBe((y - g.piece.y) * 2);
    expect(d.placed).toBe(1);
    expect(d.piece.kind).toBe(g.next[0]);
  });

  it('한 줄 100 × 레벨, 네 줄 800, 연속 보너스', () => {
    // 바닥 4줄을 0열만 비우고 세운 I로 채우면 4줄 (800)
    let g = withPiece(withRows(newTetris(5), 4, 0), 'I', -2, 1);
    g = hardDrop(g);
    expect(g.lines).toBe(4);
    expect(g.cleared?.rows).toHaveLength(4);
    expect(g.score).toBeGreaterThanOrEqual(800);
    const base = g.score;
    // 이어서 한 줄 (연속 1): 100 + 50
    g = withPiece(withRows(g, 1, 0), 'I', -2, 1);
    const before = g.score;
    g = hardDrop(g);
    expect(g.lines).toBe(5);
    expect(g.score - before).toBeGreaterThanOrEqual(150);
    expect(base).toBeGreaterThan(0);
  });

  it('10줄마다 레벨 1씩', () => {
    let g = newTetris(9);
    g = { ...g, lines: 9 };
    g = withPiece(withRows(g, 1, 0), 'I', -2, 1);
    g = hardDrop(g);
    expect(g.lines).toBe(10);
    expect(g.level).toBe(2);
  });

  it('시간이 흐르면 떨어지고, 바닥에서 0.5초면 굳음', () => {
    let g = withPiece(newTetris(2), 'O', 4);
    const y0 = g.piece.y;
    g = tick(g, 1000);
    expect(g.piece.y).toBe(y0 + 1);
    g = { ...g, piece: { ...g.piece, y: dropY(g) } };
    g = tick(g, 300);
    expect(g.placed).toBe(0);
    g = tick(g, 250);
    expect(g.placed).toBe(1);
  });

  it('천천히 내리기 1칸 1점, 보관은 놓일 때까지 한 번', () => {
    let g = withPiece(newTetris(4), 'T');
    g = softDrop(g);
    expect(g.score).toBe(1);
    const first = g.piece.kind;
    g = hold(g);
    expect(g.hold).toBe(first);
    const again = hold(g);
    expect(again).toBe(g); // 한 번만
    g = hardDrop(g);
    g = hold(g);
    expect(g.piece.kind).toBe(first);
  });

  it('쌓여서 새 블록이 놓일 자리가 막히면 끝', () => {
    let g = newTetris(7);
    for (let k = 0; k < 200 && !g.over; k++) g = hardDrop(g);
    expect(g.over).toBe(true);
    expect(g.board.slice(0, (HIDDEN + 1) * COLS).some(Boolean)).toBe(true);
  });

  it('보관해서 나올 블록 자리가 막혔으면 끝 (겹친 채 굳지 않음)', () => {
    let g = newTetris(11);
    // 나오는 자리 (숨은 줄 + 맨 위 두 줄)를 지금 블록 칸만 빼고 채움
    const board = g.board.slice();
    const mine = new Set(
      cellsOf(g.piece.kind, g.piece.rot).map(
        ([x, y]) => (g.piece.y + y) * COLS + g.piece.x + x
      )
    );
    for (let i = 0; i < (HIDDEN + 2) * COLS; i++)
      if (!mine.has(i)) board[i] = 'O';
    g = { ...g, board };
    const h = hold(g);
    expect(h.over).toBe(true);
  });
});

describe('테트리스 끝 (위로 넘침)', () => {
  it('줄을 못 지우고 보이지 않는 위 칸에만 굳으면 끝', () => {
    let g = newTetris(5);
    // 보이는 판을 맨 위 줄까지 한 칸씩 비우며 채워 둠 (지울 줄 없음)
    const board = g.board.slice();
    for (let i = HIDDEN * COLS; i < board.length; i++)
      board[i] = i % COLS === 0 ? null : 'O';
    g = { ...g, board, piece: { kind: 'O', x: 4, y: 0, rot: 0 } };
    expect(hardDrop(g).over).toBe(true);
  });
});
