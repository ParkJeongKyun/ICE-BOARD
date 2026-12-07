/* 공통 규칙 틀·오목 무승부·컴퓨터가 늘 둘 수 있는 수를 고르는지·화면 좌표 */
import { describe, expect, it } from 'vitest';
import { legal, newChess, play, type Chess } from '../src/games/chess/rules';
import { chessMove } from '../src/games/chess/ai';
import {
  SIZE,
  lineThrough,
  newOmok,
  place,
  type Omok,
} from '../src/games/omok/rules';
import { aiMove, type Level } from '../src/games/omok/ai';
import { RULES, isGameId, undoMoves } from '../src/games/rules';
import {
  cellOf,
  chessLayout,
  hitSquare,
  squareAt,
} from '../src/games/chess/pixel';
import { hit, layout, pointOf } from '../src/engine/pixel';

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

describe('공통 규칙 틀', () => {
  it('오목·체스 모두: 처음 판, 둘 수 없는 수는 null, 차례·승패, 기록으로 같은 판, 무르기', () => {
    for (const id of ['omok', 'chess', 'janggi'] as const) {
      const R = RULES[id];
      const g = R.init();
      expect(R.toMove(g)).toBe(0);
      expect(R.winner(g)).toBeNull();
      expect(R.play(g, -1)).toBeNull();
      expect(R.play(g, 999999)).toBeNull();
      // 장기는 첫 수가 상차림
      const first =
        id === 'omok' ? 112 : id === 'janggi' ? 1 << 14 : 52 | (36 << 6);
      const g1 = R.play(g, first)!;
      expect(R.toMove(g1)).toBe(1);
      expect(R.replay(g1.moves)).toEqual(g1);
      expect(undoMoves(R, g1, 1)).toEqual(g);
      expect(R.sides.length).toBe(2);
    }
    expect(isGameId('go')).toBe(false);
    expect(isGameId('chess')).toBe(true);
    expect(isGameId('janggi')).toBe(true);
  });
  it('승패를 쪽 번호로 (오목 흑 = 0, 체스 백 = 0)', () => {
    const o = [112, 0, 113, 1, 114, 2, 115, 3, 116].reduce(
      (g, i) => place(g, i),
      newOmok()
    );
    expect(RULES.omok.winner(o)).toBe(0);
    const c = ['f2f3', 'e7e5', 'g2g4', 'd8h4'].reduce((g: Chess, s) => {
      const sq = (t: string) => 'abcdefgh'.indexOf(t[0]) + (8 - +t[1]) * 8;
      return play(g, sq(s.slice(0, 2)) | (sq(s.slice(2, 4)) << 6))!;
    }, newChess());
    expect(RULES.chess.winner(c)).toBe(1);
  });
});

describe('오목 더', () => {
  it('판이 다 차면 무승부 (다섯이 없을 때)', () => {
    // 마지막 한 칸만 남긴 판: 어느 방향으로도 다섯이 안 되는 무늬 ((x + 2y) / 2 의 홀짝)
    const board: Omok['board'] = Array.from({ length: SIZE * SIZE }, (_, i) => {
      const x = i % SIZE;
      const y = Math.floor(i / SIZE);
      return Math.floor((x + 2 * y) / 2) % 2 ? 'white' : 'black';
    });
    for (let i = 0; i < board.length; i++)
      expect(lineThrough(board, i).length, `칸 ${i}`).toBeLessThan(5);
    const last = SIZE * SIZE - 1;
    const turn = board[last]!;
    board[last] = null;
    const g: Omok = {
      board,
      turn,
      moves: Array.from({ length: SIZE * SIZE - 1 }, (_, k) => k),
      result: null,
      line: null,
    };
    const end = place(g, last);
    expect(end.result).toBe('draw');
  });
});

describe('컴퓨터는 늘 둘 수 있는 수를 고름', () => {
  it('체스: 무작위로 진행한 여러 판의 여러 자리에서', () => {
    const r = rng(7);
    for (let game = 0; game < 12; game++) {
      let g = newChess();
      for (let ply = 0; ply < 60 && !g.result; ply++) {
        const ms = legal(g);
        if (ply % 9 === 4) {
          const level: Level = (['easy', 'normal'] as Level[])[ply % 2];
          const m = chessMove(g, level, r);
          expect(ms).toContain(m);
        }
        g = play(g, ms[Math.floor(r() * ms.length)])!;
      }
    }
  }, 60000);
  it('체스 어려움도 (몇 자리만, 시간이 걸려서)', () => {
    const g = play(play(newChess(), 52 | (36 << 6))!, 12 | (28 << 6))!;
    expect(legal(g)).toContain(chessMove(g, 'hard'));
  }, 10000);
  it('오목: 무작위로 채운 판에서', () => {
    const r = rng(11);
    for (let game = 0; game < 20; game++) {
      let g = newOmok();
      for (let k = 0; k < 60 && !g.result; k++) {
        const level: Level = (['easy', 'normal', 'hard'] as Level[])[k % 3];
        const i = k % 2 ? aiMove(g, level, r) : Math.floor(r() * SIZE * SIZE);
        if (g.board[i]) continue;
        expect(i).toBeGreaterThanOrEqual(0);
        g = place(g, i);
      }
    }
  }, 60000);
});

describe('화면 좌표 (누른 자리 ↔ 칸)', () => {
  it('오목판: 모든 교차점, 칸 반쯤 벗어나도 같은 교차점', () => {
    for (const flat of [false, true]) {
      const L = layout(flat);
      for (let i = 0; i < SIZE * SIZE; i++) {
        const p = pointOf(L, i);
        expect(hit(L, p.x, p.y)).toBe(i);
        expect(hit(L, p.x + L.cw * 0.4, p.y - L.ch * 0.4)).toBe(i);
      }
      expect(hit(L, 0, 0)).toBeNull();
      expect(hit(L, L.w, L.h)).toBeNull();
    }
  });
  it('체스판: 칸 가운데를 누르면 그 칸, 뒤집어도', () => {
    for (const flat of [false, true])
      for (const flip of [false, true]) {
        const L = chessLayout(flat);
        for (let s = 0; s < 64; s++) {
          const { row, col } = cellOf(s, flip);
          expect(squareAt(row, col, flip)).toBe(s);
          const x = L.x0 + col * L.cw + L.cw / 2;
          const y = L.y0 + row * L.ch + L.ch / 2;
          expect(hitSquare(L, x, y, flip)).toBe(s);
        }
        expect(hitSquare(L, 0, 0, flip)).toBeNull();
      }
  });
  it('체스판 뒤집기: 흑이 아래면 a1이 오른쪽 위', () => {
    const a1 = 56;
    expect(cellOf(a1, false)).toEqual({ row: 7, col: 0 });
    expect(cellOf(a1, true)).toEqual({ row: 0, col: 7 });
  });
});

describe('한국어 조사', () => {
  it('받침에 맞춰 이/가 · 으로/로, 한글이 아니면 둘 다', async () => {
    const { josa } = await import('../src/app/i18n');
    expect(josa('상대', '이가')).toBe('상대가');
    expect(josa('방장', '이가')).toBe('방장이');
    expect(josa('오셀로', '으로')).toBe('오셀로로');
    expect(josa('장기', '으로')).toBe('장기로');
    expect(josa('원카드', '으로')).toBe('원카드로');
    expect(josa('배틀십', '으로')).toBe('배틀십으로');
    expect(josa('체스', '으로')).toBe('체스로');
    expect(josa('오목', '으로')).toBe('오목으로');
    expect(josa('Kim', '이가')).toBe('Kim이(가)');
  });
});
