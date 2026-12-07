/* 장기 규칙: 상차림, 기물마다 가는 법 (포·마·상의 멱·궁성 대각선), 장군·외통·빅장·한수쉼·반복·점수, 무작위 판 교차 확인 */
import { describe, expect, it } from 'vitest';
import {
  PASS,
  SETUP,
  attacked,
  canPass,
  captured,
  facing,
  fromText,
  inCheck,
  kingSq,
  kindOf,
  legal,
  move,
  newJanggi,
  other,
  play,
  points,
  pseudoMoves,
  replay,
  sideOf,
  sq,
  to,
  from,
  type Janggi,
} from '../src/games/janggi/rules';

const E = '.........';
/** 빈 판에 기물 몇 개 (나머지 줄은 빈 줄) */
function board(put: [number, number, string][], turn: 'c' | 'h' = 'c'): Janggi {
  const rows = Array.from({ length: 10 }, () => E.split(''));
  for (const [r, c, x] of put) rows[r][c] = x;
  return fromText(
    rows.map((r) => r.join('')),
    turn
  );
}
/** 이 자리 기물이 갈 수 있는 곳 (줄·열) */
const dests = (g: Janggi, r: number, c: number) =>
  legal(g)
    .filter((m) => from(m) === sq(r, c))
    .map((m) => [Math.floor(to(m) / 9), to(m) % 9])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const go = (g: Janggi, a: [number, number], b: [number, number]) => {
  const n = play(g, move(sq(...a), sq(...b)));
  if (!n) throw new Error(`둘 수 없음 ${a} → ${b}`);
  return n;
};
const started = (c = 0, h = 0) => replay([SETUP + c, SETUP + h]);

describe('상차림', () => {
  it('초 → 한 순서로 고르고, 다 고르기 전에는 다른 수를 못 둠', () => {
    const g = newJanggi();
    expect(g.turn).toBe('c');
    expect(play(g, move(sq(6, 0), sq(5, 0)))).toBeNull();
    expect(play(g, PASS)).toBeNull();
    const a = play(g, SETUP + 2)!;
    expect(a.turn).toBe('h');
    const b = play(a, SETUP + 1)!;
    expect(b.turn).toBe('c');
    expect(b.setup).toEqual([2, 1]);
    expect(play(b, SETUP)).toBeNull();
  });
  it('자기 쪽에서 보아 왼쪽부터 놓임 (한은 거울)', () => {
    // 초 마상상마: 1열 마, 2열 상, 6열 상, 7열 마
    const g = started(2, 0);
    expect([1, 2, 6, 7].map((c) => g.b[sq(9, c)])).toEqual([
      'H',
      'E',
      'E',
      'H',
    ]);
    // 한 마상마상: 한 쪽 왼쪽 = 8열 쪽 → 7열 마, 6열 상, 2열 마, 1열 상
    expect([7, 6, 2, 1].map((c) => g.b[sq(0, c)])).toEqual([
      'h',
      'e',
      'h',
      'e',
    ]);
  });
  it('처음 둘 수 있는 수가 상차림마다 정해진 수만큼', () => {
    for (let c = 0; c < 4; c++)
      for (let h = 0; h < 4; h++) {
        const n = legal(started(c, h)).length;
        expect(n).toBeGreaterThan(25);
        expect(n).toBeLessThan(40);
      }
  });
});

describe('기물마다 가는 법', () => {
  it('포는 하나를 넘어야 하고, 포는 넘지도 잡지도 못함', () => {
    let g = board([
      [9, 4, 'K'],
      [1, 4, 'k'],
      [5, 0, 'C'],
      [5, 2, 'P'],
      [5, 6, 'p'],
    ]);
    // (5,0) → 오른쪽: (5,1)은 못 감 (넘을 것이 없음), (5,2) 졸을 넘어 (5,3)~(5,5), (5,6) 한 졸 잡기
    expect(dests(g, 5, 0).filter(([r]) => r === 5)).toEqual([
      [5, 3],
      [5, 4],
      [5, 5],
      [5, 6],
    ]);
    // 넘을 것이 포면 못 넘음
    g = board([
      [9, 4, 'K'],
      [1, 4, 'k'],
      [5, 0, 'C'],
      [5, 2, 'c'],
      [5, 6, 'p'],
    ]);
    expect(dests(g, 5, 0).filter(([r]) => r === 5)).toEqual([]);
    // 포는 포를 잡지 못함
    g = board([
      [9, 4, 'K'],
      [1, 4, 'k'],
      [5, 0, 'C'],
      [5, 2, 'P'],
      [5, 4, 'c'],
    ]);
    expect(dests(g, 5, 0).filter(([r]) => r === 5)).toEqual([[5, 3]]);
  });
  it('마는 멱이 막히면 그쪽으로 못 감', () => {
    const free = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 4, 'H'],
    ]);
    expect(dests(free, 5, 4)).toHaveLength(8);
    const blocked = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 4, 'H'],
      [4, 4, 'p'],
    ]);
    // 위쪽 멱이 막혀 (3,3)·(3,5)를 못 감
    expect(dests(blocked, 5, 4)).toHaveLength(6);
    expect(dests(blocked, 5, 4)).not.toContainEqual([3, 3]);
  });
  it('상은 두 멱 중 하나라도 막히면 못 감', () => {
    const free = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 4, 'E'],
    ]);
    expect(dests(free, 5, 4)).toHaveLength(8);
    expect(dests(free, 5, 4)).toContainEqual([2, 2]);
    // 두 번째 멱 (3,3)이 막힘 → (2,2) 못 감, (2,6)은 감
    const b2 = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 4, 'E'],
      [3, 3, 'p'],
    ]);
    expect(dests(b2, 5, 4)).not.toContainEqual([2, 2]);
    expect(dests(b2, 5, 4)).toContainEqual([2, 6]);
  });
  it('궁·사는 궁성 안에서만, 대각선은 궁성 줄을 따라서만', () => {
    const g = board([
      [8, 4, 'K'],
      [9, 3, 'A'],
      [0, 3, 'k'],
    ]);
    // 가운데 궁: 사방 + 대각선 넷 (9,3)은 내 사가 있음
    expect(dests(g, 8, 4)).toHaveLength(7);
    // 모서리 사: (8,3), (9,4), 대각선 (8,4)는 궁 → 2곳
    expect(dests(g, 9, 3)).toEqual([
      [8, 3],
      [9, 4],
    ]);
    // 변 가운데 (9,4)에서는 대각선이 없음
    const e = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
    ]);
    expect(dests(e, 9, 4)).toEqual([
      [8, 4],
      [9, 3],
      [9, 5],
    ]);
  });
  it('차는 궁성 대각선을 따라 모서리 → 가운데 → 모서리', () => {
    const g = board([
      [9, 5, 'K'],
      [0, 5, 'k'],
      [7, 3, 'R'],
      [6, 3, 'P'],
      [7, 2, 'P'],
      [7, 4, 'P'],
    ]);
    expect(dests(g, 7, 3)).toEqual([
      [8, 3],
      [8, 4],
      [9, 3],
    ]);
  });
  it('포도 궁성 대각선으로 가운데를 넘어 모서리로 (가운데가 포면 못 넘음)', () => {
    const g = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [7, 5, 'C'],
      [8, 4, 'P'],
    ]);
    expect(dests(g, 7, 5)).toContainEqual([9, 3]);
    const h = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [7, 5, 'C'],
      [8, 4, 'C'],
    ]);
    expect(dests(h, 7, 5)).not.toContainEqual([9, 3]);
  });
  it('졸은 앞·옆으로 한 칸, 뒤로 못 감, 상대 궁성에서는 대각선 앞으로', () => {
    const g = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 4, 'P'],
      [2, 3, 'P'],
    ]);
    expect(dests(g, 5, 4)).toEqual([
      [4, 4],
      [5, 3],
      [5, 5],
    ]);
    // (2,3) 궁성 모서리 → 대각선 앞 (1,4) 가능
    expect(dests(g, 2, 3)).toContainEqual([1, 4]);
    const h = board(
      [
        [9, 3, 'K'],
        [0, 4, 'k'],
        [4, 4, 'p'],
      ],
      'h'
    );
    expect(dests(h, 4, 4)).toEqual([
      [4, 3],
      [4, 5],
      [5, 4],
    ]);
  });
});

describe('장군·외통·빅장·한수쉼', () => {
  it('장군을 받은 채로 둘 수 없고, 막아야 함', () => {
    const g = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [2, 4, 'r'],
      [6, 0, 'R'],
    ]);
    expect(inCheck(g)).toBe(true);
    for (const m of legal(g)) {
      const n = { ...g, b: g.b.slice() };
      n.b[to(m)] = n.b[from(m)];
      n.b[from(m)] = null;
      expect(attacked(n, kingSq(n, 'c'), 'h')).toBe(false);
    }
    // 차가 (6,0) → (6,4)로 막기
    expect(legal(g)).toContain(move(sq(6, 0), sq(6, 4)));
    expect(canPass(g)).toBe(false);
  });
  it('외통이면 이김', () => {
    const g = board([
      [0, 4, 'k'],
      [3, 3, 'H'],
      [4, 0, 'R'],
      [9, 3, 'K'],
    ]);
    const n = go(g, [4, 0], [0, 0]);
    expect(n.result).toBe('c');
    expect(n.reason).toBe('외통');
  });
  it('빅장이면 비김', () => {
    const g = board([
      [1, 4, 'k'],
      [8, 3, 'K'],
    ]);
    expect(facing(g)).toBe(false);
    const n = go(g, [8, 3], [8, 4]);
    expect(n.result).toBe('draw');
    expect(n.reason).toBe('빅장');
  });
  it('한수쉼: 둘 다 잇달아 쉬면 점수로 (같은 기물이면 덤으로 한)', () => {
    const g = started();
    expect(canPass(g)).toBe(true);
    const a = play(g, PASS)!;
    expect(a.turn).toBe('h');
    expect(a.result).toBeNull();
    const b = play(a, PASS)!;
    expect(b.result).toBe('h');
    expect(b.reason).toBe('둘 다 한 수 쉼');
    expect(b.score).toEqual([72, 73.5]);
  });
  it('같은 판이 세 번이면 점수로', () => {
    let g = started();
    for (let k = 0; k < 2; k++) {
      g = go(g, [9, 1], [7, 2]);
      g = go(g, [0, 7], [2, 6]);
      g = go(g, [7, 2], [9, 1]);
      g = go(g, [2, 6], [0, 7]);
    }
    expect(g.result).toBe('h');
    expect(g.reason).toBe('같은 국면 3번');
  });
  it('점수와 잡힌 기물', () => {
    const g = board([
      [9, 4, 'K'],
      [0, 3, 'k'],
      [5, 5, 'R'],
      [5, 6, 'c'],
    ]);
    expect(points(g)).toEqual([13, 7 + 1.5]);
    const s = started();
    expect(captured(s)).toEqual({ c: [], h: [] });
  });
});

describe('무작위 판 교차 확인', () => {
  it('장군 판정 = 상대 수 중 궁을 잡는 수가 있는지, 둔 뒤 내 궁은 늘 안전, 판은 끝까지 감', () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    let ended = 0;
    for (let game = 0; game < 60; game++) {
      let g = replay([SETUP + (game % 4), SETUP + ((game >> 2) % 4)]);
      for (let ply = 0; ply < 260 && !g.result; ply++) {
        for (const s of ['c', 'h'] as const) {
          const k = kingSq(g, s);
          const viaMoves = pseudoMoves(g, other(s)).some((m) => to(m) === k);
          expect(attacked(g, k, other(s))).toBe(viaMoves);
        }
        const ms = legal(g);
        const m = ms.length
          ? rnd() < 0.6 && ms.some((x) => g.b[to(x)])
            ? ms.filter((x) => g.b[to(x)])[0]
            : ms[Math.floor(rnd() * ms.length)]
          : PASS;
        const n = play(g, m);
        expect(n).not.toBeNull();
        g = n!;
        if (!g.result) {
          // 방금 둔 쪽 궁은 안전
          const mover = other(g.turn);
          expect(attacked(g, kingSq(g, mover), g.turn)).toBe(false);
        }
      }
      if (g.result) ended++;
      // 기록으로 다시 만들면 같은 판
      const again = replay(g.moves);
      expect(again.b).toEqual(g.b);
      expect(again.result).toBe(g.result);
    }
    expect(ended).toBeGreaterThan(50);
  }, 30000); // 무작위 판 여러 개: 다른 시험과 함께 돌 때 기본 5초를 넘을 수 있음
  it('기물 종류·쪽 도우미', () => {
    expect(sideOf('K')).toBe('c');
    expect(sideOf('p')).toBe('h');
    expect(kindOf('R')).toBe('r');
  });
});
