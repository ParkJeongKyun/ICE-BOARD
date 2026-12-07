import { describe, expect, it } from 'vitest';
import {
  START,
  captured,
  fromFen,
  legal,
  move,
  movesFrom,
  newChess,
  perft,
  play,
  replay,
  squareName,
  type Chess,
} from '../src/games/chess/rules';

/** 'e2e4' → 수 (승진은 'e7e8q') */
function uci(g: Chess, s: string) {
  const sq = (t: string) => 'abcdefgh'.indexOf(t[0]) + (8 - +t[1]) * 8;
  const promo = { n: 1, b: 2, r: 3, q: 4 }[s[4] as 'n'] ?? 0;
  const m = move(sq(s.slice(0, 2)), sq(s.slice(2, 4)), promo);
  const next = play(g, m);
  if (!next) throw new Error(`둘 수 없음: ${s}`);
  return next;
}
const line = (moves: string, fen?: string) =>
  moves.split(' ').reduce(uci, newChess(fen));

describe('체스 수 만들기 (perft: 알려진 수의 개수와 같아야 함)', () => {
  it('처음 판', () => {
    const p = fromFen(START);
    expect([1, 2, 3].map((d) => perft(p, d))).toEqual([20, 400, 8902]);
  });
  it('Kiwipete (캐슬링·앙파상·승진이 섞인 판)', () => {
    const p = fromFen(
      'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
    );
    expect([1, 2, 3].map((d) => perft(p, d))).toEqual([48, 2039, 97862]);
  });
  it('위치 3 (앙파상으로 생기는 체크 등)', () => {
    const p = fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
    expect([1, 2, 3, 4].map((d) => perft(p, d))).toEqual([
      14, 191, 2812, 43238,
    ]);
  });
  it('위치 4 (승진·캐슬링 권리)', () => {
    const p = fromFen(
      'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1'
    );
    expect([1, 2, 3].map((d) => perft(p, d))).toEqual([6, 264, 9467]);
  });
});

describe('체스 규칙', () => {
  it('바보의 메이트: 흑 승리', () => {
    const g = line('f2f3 e7e5 g2g4 d8h4');
    expect(g.result).toBe('b');
    expect(g.reason).toBe('체크메이트');
    expect(legal(g)).toEqual([]);
  });

  it('캐슬링: 킹과 룩이 같이 움직이고, 지나는 칸이 공격받으면 못 함', () => {
    const g = line('e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1');
    expect(g.b[62]).toBe('K');
    expect(g.b[61]).toBe('R');
    // 흑 비숍이 f1을 노리면 백은 킹 쪽 캐슬링 못 함
    const blocked = newChess('4k3/8/8/8/2b5/8/8/4K2R w K - 0 1');
    expect(
      movesFrom(blocked, 60).map((m) => squareName((m >> 6) & 63))
    ).not.toContain('g1');
  });

  it('앙파상', () => {
    const g = line('e2e4 a7a6 e4e5 d7d5 e5d6');
    expect(g.b[19]).toBe('P'); // d6
    expect(g.b[27]).toBeNull(); // d5 흑 폰이 잡힘
  });

  it('승진: 고른 기물로', () => {
    const g = line('a7a8n', '7k/P7/8/8/8/8/8/K7 w - - 0 1');
    expect(g.b[0]).toBe('N');
  });

  it('스테일메이트·기물 부족은 무승부', () => {
    const sm = line('d6c7', 'k7/8/1K1Q4/8/8/8/8/8 w - - 0 1');
    expect(sm.result).toBe('draw');
    expect(sm.reason).toBe('스테일메이트');
    const bare = line('a2c1', '7k/8/8/8/8/8/n7/2R4K b - - 0 1');
    expect(bare.reason).toBe('기물 부족');
  });

  it('3회 반복: 잡을 폰이 없는 앙파상 칸은 다른 판으로 치지 않음', () => {
    // e2e4 직후 (앙파상 칸 e3, 잡을 흑 폰 없음)와 말이 돌아온 뒤가 같은 판
    const g = line('e2e4 g8f6 g1f3 f6g8 f3g1 g8f6 g1f3 f6g8 f3g1');
    expect(g.result).toBe('draw');
    expect(g.reason).toBe('같은 국면 3번');
  });

  it('3회 반복은 무승부', () => {
    const g = line('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');
    expect(g.result).toBe('draw');
    expect(g.reason).toBe('같은 국면 3번');
  });

  it('체크를 못 피하는 수·남의 차례 수는 못 둠, 기록으로 같은 판', () => {
    const g = line('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6');
    expect(play(g, move(52, 36))).toBeNull(); // e2는 비었음
    const mate = uci(g, 'h5f7');
    expect(mate.result).toBe('w');
    expect(replay(mate.moves)).toEqual(mate);
  });

  it('잡힌 기물 세기', () => {
    const g = line('e2e4 d7d5 e4d5 d8d5');
    expect(captured(g)).toEqual({ w: ['p'], b: ['p'] });
  });
});
