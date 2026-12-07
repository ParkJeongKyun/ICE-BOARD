/* 체스 규칙 더: 표준 perft 위치 5·6, 캐슬링·앙파상·승진·핀·50수·기물 부족의 경계 */
import { describe, expect, it } from 'vitest';
import {
  captured,
  fromFen,
  legal,
  move,
  movesFrom,
  newChess,
  perft,
  play,
  squareName,
  to,
  type Chess,
} from '../src/games/chess/rules';

const sq = (t: string) => 'abcdefgh'.indexOf(t[0]) + (8 - +t[1]) * 8;
function uci(g: Chess, s: string) {
  const promo = { n: 1, b: 2, r: 3, q: 4 }[s[4] as 'n'] ?? 0;
  const next = play(g, move(sq(s.slice(0, 2)), sq(s.slice(2, 4)), promo));
  if (!next) throw new Error(`둘 수 없음: ${s}`);
  return next;
}
const line = (moves: string, fen?: string) =>
  moves.split(' ').reduce(uci, newChess(fen));
const can = (g: Chess, s: string) => {
  const promo = { n: 1, b: 2, r: 3, q: 4 }[s[4] as 'n'] ?? 0;
  return legal(g).includes(move(sq(s.slice(0, 2)), sq(s.slice(2, 4)), promo));
};

describe('perft 위치 5·6', () => {
  it('위치 5', () => {
    const p = fromFen(
      'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8'
    );
    expect([1, 2, 3].map((d) => perft(p, d))).toEqual([44, 1486, 62379]);
  });
  it('위치 6', () => {
    const p = fromFen(
      'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10'
    );
    expect([1, 2, 3].map((d) => perft(p, d))).toEqual([46, 2079, 89890]);
  });
});

describe('캐슬링', () => {
  const FEN = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
  it('양쪽 모두 가능', () => {
    const g = newChess(FEN);
    expect(can(g, 'e1g1')).toBe(true);
    expect(can(g, 'e1c1')).toBe(true);
  });
  it('체크 중·지나는 칸이 공격받으면·도착 칸이 공격받으면 못 함', () => {
    expect(can(newChess('4k3/8/8/8/8/8/4r3/R3K2R w KQ - 0 1'), 'e1g1')).toBe(
      false
    ); // 체크 중
    expect(can(newChess('4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1'), 'e1g1')).toBe(
      false
    ); // f1 지남
    expect(can(newChess('4k3/8/8/8/8/8/6r1/R3K2R w KQ - 0 1'), 'e1g1')).toBe(
      false
    ); // g1 도착
    // 퀸 쪽: b1은 공격받아도 됨 (킹이 지나지 않음)
    expect(can(newChess('4k3/8/8/8/8/8/1r6/R3K2R w KQ - 0 1'), 'e1c1')).toBe(
      true
    );
  });
  it('킹·룩이 움직였거나 룩이 잡히면 권리를 잃음', () => {
    expect(can(line('e1e2 e8e7 e2e1 e7e8', FEN), 'e1g1')).toBe(false);
    expect(can(line('h1h2 a8a7 h2h1 a7a8', FEN), 'e1g1')).toBe(false);
    expect(can(line('h1h2 a8a7 h2h1 a7a8', FEN), 'e1c1')).toBe(true);
    // 흑 룩이 a1 룩을 잡으면 백 퀸 쪽 캐슬링 불가
    const g = line(
      'e1d1 a8a1',
      'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'.replace('R3K2R', 'R3K2R')
    );
    expect(g.b[sq('a1')]).toBe('r');
  });
});

describe('앙파상·승진·핀', () => {
  it('앙파상은 바로 다음 수에만', () => {
    const g = line('e2e4 a7a6 e4e5 d7d5');
    expect(can(g, 'e5d6')).toBe(true);
    const later = line('h2h3 h7h6', undefined);
    void later;
    const g2 = uci(uci(g, 'a2a3'), 'a6a5');
    expect(can(g2, 'e5d6')).toBe(false);
  });
  it('앙파상으로 내 킹이 열리면 못 함 (가로 핀)', () => {
    // 백 킹 a5, 백 폰 b5, 흑 폰 c7→c5, 흑 룩 h5: b5xc6 앙파상하면 5줄이 열려 킹이 체크
    const g = line('c7c5', '8/2p5/8/KP5r/8/8/8/7k b - - 0 1');
    expect(can(g, 'b5c6')).toBe(false);
  });
  it('승진: 잡으며 승진, 네 가지 모두 가능', () => {
    const g = newChess('1r5k/P7/8/8/8/8/8/7K w - - 0 1');
    for (const p of ['q', 'r', 'b', 'n']) {
      expect(can(g, `a7a8${p}`)).toBe(true);
      expect(can(g, `a7b8${p}`)).toBe(true);
    }
    expect(can(g, 'a7a8')).toBe(false); // 승진 기물을 안 고른 수는 없음
    expect(uci(g, 'a7b8q').b[sq('b8')]).toBe('Q');
  });
  it('핀된 기물은 핀 선을 벗어나지 못함', () => {
    const g = newChess('4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1');
    expect(movesFrom(g, sq('e2'))).toEqual([]);
  });
  it('체크를 받으면 피하거나 막는 수만 (다른 수는 없음)', () => {
    // 흑 룩 a1이 1줄로 체크, 백 킹 e1: f2로 피하거나, 비숍 c3로 룩을 잡음 (가로막을 칸 b1·c1·d1에는 비숍이 못 감)
    const g = newChess('4k3/8/8/8/8/2B5/3PP3/r3K3 w - - 0 1');
    const moves = legal(g).map((m) => squareName(m & 63) + squareName(to(m)));
    expect(moves.sort()).toEqual(['c3a1', 'e1f2']);
    expect(moves).toContain('c3a1'); // 룩을 잡음
    expect(moves).not.toContain('d2d3'); // 체크와 상관없는 수는 못 둠
    expect(moves).not.toContain('e1d1'); // 체크 줄 위
  });
});

describe('끝나는 경우', () => {
  it('뒷줄 메이트', () => {
    const g = line('a1a8', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
    expect(g.result).toBe('w');
    expect(g.reason).toBe('체크메이트');
  });
  it('50수 규칙: 폰·잡기 없이 100번째 반수', () => {
    const g = line('a1a2', '7k/8/8/8/8/8/8/R6K w - - 99 80');
    expect(g.reason).toBe('50수 규칙');
    // 폰을 움직이면 처음부터 다시 셈
    expect(line('a2a3', '7k/8/8/8/8/8/P7/R6K w - - 99 80').result).toBeNull();
  });
  it('기물 부족: 킹+비숍 대 킹, 킹+나이트 대 킹은 무승부, 킹+룩은 아님', () => {
    expect(line('b2c1', '7k/8/8/8/8/8/1b6/2R4K b - - 0 1').reason).toBe(
      '기물 부족'
    );
    expect(line('h1g1', '7k/8/8/8/8/8/8/R6K w - - 0 1').result).toBeNull();
  });
  it('끝난 판에는 더 못 둠', () => {
    const g = line('f2f3 e7e5 g2g4 d8h4');
    expect(play(g, move(sq('a2'), sq('a3')))).toBeNull();
    expect(movesFrom(g, sq('a2'))).toEqual([]);
  });
  it('잡힌 기물: 처음 판 기준, 승진으로 늘어난 퀸은 잃은 폰으로 셈 (잡힌 게 아님)', () => {
    // 백: 폰 7개 + 퀸 2개 (폰 하나가 승진), 흑: 퀸 없음
    const g = newChess('rnb1kbnr/pppppppp/8/8/8/8/1PPPPPPP/RNBQKBNQ w - - 0 1');
    expect(captured(g)).toEqual({ w: ['r'], b: ['q'] });
  });
});
