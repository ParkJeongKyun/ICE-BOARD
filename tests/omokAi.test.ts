import { describe, expect, it } from 'vitest';
import { SIZE, at, newOmok, place, type Omok } from '../src/games/omok/rules';
import { aiMove, type Level } from '../src/games/omok/ai';

const play = (cells: [number, number][]) =>
  cells.reduce((g, [x, y]) => place(g, at(x, y)), newOmok());
const LEVELS: Level[] = ['easy', 'normal', 'hard'];

describe('오목 컴퓨터', () => {
  it('빈 판이면 가운데', () => {
    for (const l of LEVELS) expect(aiMove(newOmok(), l)).toBe(at(7, 7));
  });

  it('이길 수 있으면 이김 (막기보다 먼저)', () => {
    // 흑 4개 (가로 2..5, 3줄), 백 4개 (세로) → 백 차례가 아니라 흑 차례로 맞춤
    const g = play([
      [2, 3],
      [9, 0],
      [3, 3],
      [9, 1],
      [4, 3],
      [9, 2],
      [5, 3],
      [9, 3],
    ]);
    expect(g.turn).toBe('black');
    for (const l of LEVELS)
      expect([at(1, 3), at(6, 3)]).toContain(aiMove(g, l));
  });

  it('상대의 넷을 막음 (보통·어려움은 늘)', () => {
    // 흑 넷 (가로 4..7, 7줄, 한쪽은 막힘), 백 차례
    const g = play([
      [4, 7],
      [3, 7],
      [5, 7],
      [0, 0],
      [6, 7],
      [0, 2],
      [7, 7],
    ]);
    expect(g.turn).toBe('white');
    for (const l of ['normal', 'hard'] as Level[])
      expect(aiMove(g, l)).toBe(at(8, 7));
  });

  it('열린 셋은 막음 (보통·어려움)', () => {
    // 흑 열린 셋 (가로 6..8, 7줄), 백 차례
    const g = play([
      [6, 7],
      [6, 9],
      [7, 7],
      [12, 12],
      [8, 7],
    ]);
    for (const l of ['normal', 'hard'] as Level[])
      expect([at(5, 7), at(9, 7)]).toContain(aiMove(g, l));
  });

  it('늘 둘 수 있는 자리를 고르고, 판이 꽤 차도 빠름', () => {
    let g: Omok = newOmok();
    const t = performance.now();
    for (let k = 0; k < 40 && !g.result; k++) {
      const i = aiMove(g, k % 2 ? 'hard' : 'normal');
      expect(g.board[i]).toBeNull();
      g = place(g, i);
    }
    expect(performance.now() - t).toBeLessThan(6000);
    expect(g.moves.length).toBeGreaterThan(8);
  });

  it('쉬움끼리 두면 대체로 어려움에게 짐', () => {
    let hardWins = 0;
    for (let seed = 1; seed <= 4; seed++) {
      let r = seed * 9973;
      const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
      let g = newOmok();
      while (!g.result && g.moves.length < SIZE * SIZE) {
        const level: Level = g.turn === 'black' ? 'easy' : 'hard';
        g = place(g, aiMove(g, level, rand));
      }
      if (g.result === 'white') hardWins++;
    }
    expect(hardWins).toBeGreaterThanOrEqual(3);
  });
});
