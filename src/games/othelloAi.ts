/*
 * 오셀로 컴퓨터: 알파-베타로 몇 수 앞까지 (둘 쪽 입장 negamax)
 * - 판 점수: 자리 점수 (귀퉁이 아주 좋음, 귀퉁이 옆 나쁨, 가장자리 좋음) + 둘 곳 수 차이 (상대를 묶기)
 *   판이 거의 차면 (빈칸 12 이하) 돌 개수로
 * - 쉬움: 1수 + 가끔 아무 수, 보통: 3수, 어려움: 시간 안에서 6수까지
 */
import {
  N,
  PASS,
  flips,
  other,
  placesFor,
  type Othello,
  type Stone,
} from './othello';
import type { Level } from './omokAi';

const W = [
  120, -20, 20, 5, 5, 20, -20, 120, -20, -40, -5, -5, -5, -5, -40, -20, 20, -5,
  15, 3, 3, 15, -5, 20, 5, -5, 3, 3, 3, 3, -5, 5, 5, -5, 3, 3, 3, 3, -5, 5, 20,
  -5, 15, 3, 3, 15, -5, 20, -20, -40, -5, -5, -5, -5, -40, -20, 120, -20, 20, 5,
  5, 20, -20, 120,
];

type B = (Stone | null)[];

function evaluate(b: B, s: Stone): number {
  let empty = 0;
  let mine = 0;
  let theirs = 0;
  let pos = 0;
  for (let i = 0; i < N * N; i++) {
    const x = b[i];
    if (!x) empty++;
    else if (x === s) {
      mine++;
      pos += W[i];
    } else {
      theirs++;
      pos -= W[i];
    }
  }
  if (empty <= 12) return (mine - theirs) * 10 + pos / 4;
  const mob = placesFor(b, s).length - placesFor(b, other(s)).length;
  return pos + mob * 8;
}

const WIN = 100_000;
type Search = { nodes: number; deadline: number; stop: boolean };

function negamax(
  b: B,
  s: Stone,
  depth: number,
  alpha: number,
  beta: number,
  S: Search,
  passed: boolean
): number {
  if ((++S.nodes & 255) === 0 && performance.now() > S.deadline) S.stop = true;
  if (S.stop) return 0;
  const ps = placesFor(b, s);
  if (!ps.length) {
    // 둘 곳이 없음: 상대도 없으면 끝 (돌 개수로), 아니면 넘김
    if (passed) {
      const d =
        b.filter((x) => x === s).length -
        b.filter((x) => x === other(s)).length;
      return d > 0 ? WIN + d : d < 0 ? -WIN + d : 0;
    }
    return -negamax(b, other(s), depth, -beta, -alpha, S, true);
  }
  if (depth === 0) return evaluate(b, s);
  // 자리 점수 높은 칸부터 (가지치기 잘 되게)
  ps.sort((x, y) => W[y] - W[x]);
  let best = -Infinity;
  for (const i of ps) {
    const f = flips(b, s, i);
    b[i] = s;
    for (const j of f) b[j] = s;
    const v = -negamax(b, other(s), depth - 1, -beta, -alpha, S, false);
    b[i] = null;
    for (const j of f) b[j] = other(s);
    if (S.stop) return best === -Infinity ? 0 : best;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

const LIMIT: Record<Level, { depth: number; ms: number }> = {
  easy: { depth: 1, ms: 200 },
  normal: { depth: 3, ms: 500 },
  hard: { depth: 6, ms: 900 },
};

export function othelloMove(
  g: Othello,
  level: Level,
  rand: () => number = Math.random
): number {
  const ps = placesFor(g.board, g.turn);
  if (!ps.length) return PASS;
  if (level === 'easy' && rand() < 0.35)
    return ps[Math.floor(rand() * ps.length)];
  const { depth, ms } = LIMIT[level];
  const S: Search = { nodes: 0, deadline: performance.now() + ms, stop: false };
  const b = g.board.slice();
  // 같은 점수면 매번 같은 수가 되지 않게 섞어 둠
  const root = ps.slice().sort(() => rand() - 0.5);
  let best = root[0];
  for (let d = 1; d <= depth; d++) {
    let bestHere = root[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    for (const i of [best, ...root.filter((x) => x !== best)]) {
      const f = flips(b, g.turn, i);
      b[i] = g.turn;
      for (const j of f) b[j] = g.turn;
      const v = -negamax(b, other(g.turn), d - 1, -Infinity, -alpha, S, false);
      b[i] = null;
      for (const j of f) b[j] = other(g.turn);
      if (S.stop) break;
      if (v > bestScore) {
        bestScore = v;
        bestHere = i;
      }
      if (v > alpha) alpha = v;
    }
    if (S.stop) break;
    best = bestHere;
  }
  return best;
}
