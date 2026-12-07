/* 오셀로 규칙: 처음 판·첫 수 넷·뒤집기 (여러 방향)·넘김·끝·컴퓨터 */
import { describe, expect, it } from 'vitest';
import {
  N,
  PASS,
  count,
  flips,
  legal,
  newOthello,
  play,
  replay,
  type Othello,
} from '../src/games/othello/rules';
import { othelloMove } from '../src/games/othello/ai';

const sq = (r: number, c: number) => r * N + c;

describe('오셀로 규칙', () => {
  it('처음: 가운데 넷, 흑이 둘 곳은 넷', () => {
    const g = newOthello();
    expect(count(g, 'black')).toBe(2);
    expect(count(g, 'white')).toBe(2);
    expect(legal(g).sort((a, b) => a - b)).toEqual([
      sq(2, 3),
      sq(3, 2),
      sq(4, 5),
      sq(5, 4),
    ]);
    expect(play(g, sq(0, 0))).toBeNull();
    expect(play(g, PASS)).toBeNull(); // 둘 곳이 있으면 못 넘김
  });
  it('끼운 돌이 뒤집힘 (여러 방향 한꺼번에)', () => {
    const g = play(newOthello(), sq(2, 3))!;
    expect(g.board[sq(3, 3)]).toBe('black');
    expect(g.flipped).toEqual([sq(3, 3)]);
    expect(g.turn).toBe('white');
    // 여러 방향: 가운데에 백 돌로 둘러싼 판
    const b = newOthello().board.map(() => null) as Othello['board'];
    b[sq(3, 3)] = 'white';
    b[sq(3, 4)] = 'white';
    b[sq(4, 3)] = 'white';
    b[sq(3, 5)] = 'black';
    b[sq(5, 3)] = 'black';
    b[sq(5, 5)] = 'black';
    b[sq(4, 4)] = 'white';
    expect(flips(b, 'black', sq(3, 2)).sort()).toEqual(
      [sq(3, 3), sq(3, 4)].sort()
    );
    expect(flips(b, 'black', sq(2, 2)).sort((x, y) => x - y)).toEqual([
      sq(3, 3),
      sq(4, 4),
    ]);
  });
  it('둘 곳이 없으면 넘기고, 둘 다 없으면 끝 (돌이 많은 쪽 승리)', () => {
    // 흑 돌 하나만 남게: 백이 둘 곳 없음 → 끝
    const g: Othello = {
      ...newOthello(),
      board: newOthello().board.map(() => null),
    };
    g.board[0] = 'black';
    g.board[1] = 'white';
    g.board[2] = 'white';
    // 흑이 (0,3)에 두면 백 둘을 뒤집고 판에 흑만 남음 → 둘 다 둘 곳 없음
    const n = play(g, sq(0, 3))!;
    expect(n.result).toBe('black');
    expect(legal(n)).toEqual([]);
  });
  it('여러 판을 끝까지 (컴퓨터끼리): 늘 둘 수 있는 수, 기록으로 같은 판, 돌 수 = 칸 수 이하', () => {
    for (let k = 0; k < 20; k++) {
      let g = newOthello();
      while (!g.result) {
        const m = othelloMove(g, (['easy', 'normal'] as const)[k % 2]);
        expect(legal(g)).toContain(m);
        g = play(g, m)!;
      }
      expect(replay(g.moves)).toEqual(g);
      expect(count(g, 'black') + count(g, 'white')).toBeLessThanOrEqual(64);
    }
  }, 60000);
  it('컴퓨터는 귀퉁이를 잡을 수 있으면 잡음 (보통)', () => {
    const g: Othello = {
      ...newOthello(),
      board: newOthello().board.map(() => null),
    };
    // 흑이 (0,0)을 잡을 수 있는 판: (0,1) 백, (0,2) 흑 / 다른 수도 하나 둠
    g.board[sq(0, 1)] = 'white';
    g.board[sq(0, 2)] = 'black';
    g.board[sq(4, 4)] = 'white';
    g.board[sq(4, 5)] = 'black';
    expect(othelloMove(g, 'normal')).toBe(sq(0, 0));
  });
});

describe('오셀로 무르기', () => {
  it('저절로 넘긴 수에서 멈추지 않음 (그 앞 내 수까지 무름)', async () => {
    const { RULES, undoFor } = await import('../src/games/rules');
    const R = RULES.othello;
    // 흑이 넘겨야 하는 판을 찾을 때까지 컴퓨터끼리 둠
    for (let seed = 1; seed < 400; seed++) {
      let g = newOthello();
      let r = seed;
      const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
      let found = -1;
      while (!g.result) {
        const ms = legal(g);
        if (ms[0] === PASS && g.turn === 'black' && g.moves.length > 4)
          found = g.moves.length;
        g = play(g, ms[Math.floor(rand() * ms.length)])!;
        if (found >= 0 && g.moves.length > found + 1) break;
      }
      if (found < 0) continue;
      const cut = replay(g.moves.slice(0, found + 2)); // 흑 넘김, 백 둠
      const back = undoFor(R, cut, 0);
      // 넘김 자리 (흑이 둘 곳 없음)에서 멈추면 안 됨: 무른 뒤 흑이 둘 곳이 있어야 함
      expect(back.turn).toBe('black');
      expect(legal(back)[0]).not.toBe(PASS);
      return;
    }
    throw new Error('넘김이 나오는 판을 못 찾음');
  });
});
