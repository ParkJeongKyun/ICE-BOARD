import { describe, expect, it } from 'vitest';
import {
  from,
  newChess,
  play,
  squareName,
  to,
  type Chess,
} from '../src/games/chess/rules';
import { chessMove } from '../src/games/chess/ai';
import type { Level } from '../src/games/omok/ai';

const uci = (m: number) => squareName(from(m)) + squareName(to(m));

describe('체스 컴퓨터', () => {
  it('한 수 메이트를 찾음 (보통·어려움)', () => {
    // 백: Qh5, Bc4 → Qxf7#
    const g = newChess(
      'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'
    );
    for (const l of ['normal', 'hard'] as Level[])
      expect(uci(chessMove(g, l))).toBe('h5f7');
  });

  it('공짜 퀸은 잡음', () => {
    const g = newChess('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
    for (const l of ['normal', 'hard'] as Level[])
      expect(uci(chessMove(g, l))).toBe('e4d5');
  });

  it('지키는 기물이 있는 걸 공짜로 착각해 퀸을 내주지 않음 (어려움)', () => {
    // 백 퀸이 d5 폰을 잡으면 c6 폰에게 잡힘
    const g = newChess('4k3/8/2p5/3p4/8/8/8/3QK3 w - - 0 1');
    expect(uci(chessMove(g, 'hard'))).not.toBe('d1d5');
  });

  it('늘 둘 수 있는 수, 한 판을 끝까지 둘 수 있음', () => {
    let g: Chess = newChess();
    for (let k = 0; k < 40 && !g.result; k++) {
      const m = chessMove(g, k % 2 ? 'easy' : 'normal');
      const next = play(g, m);
      expect(next).not.toBeNull();
      g = next!;
    }
    expect(g.moves.length).toBeGreaterThan(10);
  });
});
