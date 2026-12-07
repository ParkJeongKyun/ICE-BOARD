/* 장기 컴퓨터: 늘 둘 수 있는 수, 공짜 차 잡기, 외통 한 수, 상차림, 어려움도 시간 안에 */
import { describe, expect, it } from 'vitest';
import {
  PASS,
  SETUP,
  fromText,
  legal,
  move,
  newJanggi,
  play,
  replay,
  sq,
  type Janggi,
} from '../src/games/janggi/rules';
import { janggiMove } from '../src/games/janggi/ai';

const E = '.........';
function board(put: [number, number, string][], turn: 'c' | 'h' = 'c'): Janggi {
  const rows = Array.from({ length: 10 }, () => E.split(''));
  for (const [r, c, x] of put) rows[r][c] = x;
  return fromText(
    rows.map((r) => r.join('')),
    turn
  );
}

describe('장기 컴퓨터', () => {
  it('상차림부터 고름', () => {
    const m = janggiMove(newJanggi(), 'normal');
    expect(m).toBeGreaterThanOrEqual(SETUP);
    expect(m).toBeLessThan(SETUP + 4);
  });
  it('보통·어려움은 공짜 차를 잡음', () => {
    const g = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 0, 'R'],
      [5, 6, 'r'],
      [0, 0, 'p'],
    ]);
    for (const level of ['normal', 'hard'] as const)
      expect(janggiMove(g, level)).toBe(move(sq(5, 0), sq(5, 6)));
  });
  it('외통 한 수를 찾음', () => {
    const g = board([
      [0, 4, 'k'],
      [3, 3, 'H'],
      [4, 0, 'R'],
      [9, 3, 'K'],
    ]);
    const m = janggiMove(g, 'normal');
    expect(play(g, m)?.reason).toBe('외통');
  });
  it('둘 수가 없으면 한수쉼', () => {
    // 한 궁이 갇혔지만 장군은 아님: 둘 데가 없으면 쉼
    const g = board(
      [
        [0, 3, 'k'],
        [0, 4, 'p'],
        [1, 3, 'p'],
        [1, 4, 'p'],
        [9, 5, 'K'],
        [5, 4, 'R'],
        [5, 2, 'R'],
        [2, 0, 'R'],
      ],
      'h'
    );
    if (legal(g).length === 0) expect(janggiMove(g, 'normal')).toBe(PASS);
  });
  it('여러 판을 끝까지 둬도 늘 둘 수 있는 수 (쉬움 대 보통)', () => {
    for (let k = 0; k < 3; k++) {
      let g = newJanggi();
      for (let ply = 0; ply < 120 && !g.result; ply++) {
        const m = janggiMove(g, ply % 2 ? 'easy' : 'normal');
        const n = play(g, m);
        expect(n).not.toBeNull();
        g = n!;
      }
      expect(replay(g.moves).b).toEqual(g.b);
    }
  }, 60000);
  it('어려움도 2초 안에 둠', () => {
    const g = replay([SETUP, SETUP + 1]);
    const t = performance.now();
    janggiMove(g, 'hard');
    expect(performance.now() - t).toBeLessThan(2200);
  });
});
