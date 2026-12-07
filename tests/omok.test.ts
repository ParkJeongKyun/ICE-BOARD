import { describe, expect, it } from 'vitest';
import {
  SIZE,
  at,
  canPlace,
  newOmok,
  place,
  replay,
  undo,
} from '../src/games/omok/rules';

const play = (cells: [number, number][]) =>
  cells.reduce((g, [x, y]) => place(g, at(x, y)), newOmok());

describe('오목', () => {
  it('흑부터 번갈아 두고, 둔 칸에는 다시 못 둠', () => {
    let g = place(newOmok(), at(7, 7));
    expect(g.board[at(7, 7)]).toBe('black');
    expect(g.turn).toBe('white');
    expect(place(g, at(7, 7))).toBe(g);
    g = place(g, at(8, 8));
    expect(g.board[at(8, 8)]).toBe('white');
  });

  it('가로·세로·대각선 5개를 이으면 승리, 이긴 줄을 알려 줌', () => {
    // 흑: (0..4, 0) 가로, 백은 아래 줄
    const g = play([
      [0, 0],
      [0, 5],
      [1, 0],
      [1, 5],
      [2, 0],
      [2, 5],
      [3, 0],
      [3, 5],
      [4, 0],
    ]);
    expect(g.result).toBe('black');
    expect(g.line).toEqual([0, 1, 2, 3, 4].map((x) => at(x, 0)));
    expect(canPlace(g, at(9, 9))).toBe(false);

    const diag = play([
      [10, 4],
      [0, 0],
      [9, 5],
      [0, 1],
      [8, 6],
      [0, 2],
      [7, 7],
      [0, 3],
      [6, 8],
    ]);
    expect(diag.result).toBe('black');
    expect(diag.line?.length).toBe(5);
  });

  it('4개로는 아직, 6개 이상도 승리 (자유 규칙)', () => {
    const four = play([
      [0, 0],
      [0, 5],
      [1, 0],
      [1, 5],
      [2, 0],
      [2, 5],
      [3, 0],
    ]);
    expect(four.result).toBeNull();
    // 흑 0,1,2 _ 4,5 를 깔고 3에 두면 6목
    const six = play([
      [0, 0],
      [0, 9],
      [1, 0],
      [1, 9],
      [2, 0],
      [2, 9],
      [4, 0],
      [9, 3],
      [5, 0],
      [9, 5],
      [3, 0],
    ]);
    expect(six.result).toBe('black');
    expect(six.line?.length).toBe(6);
  });

  it('판 가장자리를 넘어 이어 세지 않음', () => {
    // 흑 (11..14, 0) + (0, 1): 줄 번호로는 붙어 있지만 판에서는 떨어져 있음
    const g = play([
      [11, 0],
      [5, 5],
      [12, 0],
      [5, 6],
      [13, 0],
      [5, 8],
      [14, 0],
      [5, 9],
      [0, 1],
    ]);
    expect(g.result).toBeNull();
  });

  it('무르기·다시 두기: 기록으로 같은 판을 만듦, 둘 수 없는 기록은 오류', () => {
    const g = play([
      [7, 7],
      [8, 8],
      [9, 9],
    ]);
    expect(replay(g.moves)).toEqual(g);
    const u = undo(g);
    expect(u.moves).toEqual(g.moves.slice(0, 2));
    expect(u.turn).toBe('black');
    expect(() => replay([0, 0])).toThrow();
    expect(() => replay([SIZE * SIZE])).toThrow();
  });
});
