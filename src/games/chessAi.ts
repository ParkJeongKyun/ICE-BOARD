/*
 * 체스 컴퓨터 (화면과 상관없는 순수 로직)
 * - 판 점수: 기물 값 + 자리 점수 (가운데 폰·나이트, 숨은 킹 …), 둘 쪽 입장에서 (negamax)
 * - 알파-베타로 몇 수 앞까지 읽고, 끝에서는 잡는 수만 더 읽음 (잡히는 걸 못 보는 실수 줄이기)
 * - 잡는 수부터 (싼 기물로 비싼 기물을 잡는 순) 읽어 가지를 많이 쳐냄
 * - 쉬움: 1수만 읽고 가끔 아무 수, 보통: 2수 + 잡기, 어려움: 시간 안에서 3~4수 + 잡기
 */
import {
  colorOf,
  from,
  inCheck,
  kindOf,
  legal,
  make,
  promoOf,
  to,
  unmake,
  type Chess,
  type Kind,
  type Pos,
} from './chess';
import type { Level } from './omokAi';

const VALUE: Record<Kind, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

/** 자리 점수 (백 기준, 0 = a8). 흑은 위아래를 뒤집어 씀 */
const PST: Record<Kind, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30,
    20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5,
    -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0,
    0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30,
    0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20,
    20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20,
    -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0,
    5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10,
    0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20,
    -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0,
    -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0,
    0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5,
    5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5,
    5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10,
    -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40,
    -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40,
    -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20,
    -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

/** 판 점수 (지금 둘 쪽 입장) */
function evaluate(p: Pos): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const x = p.b[sq];
    if (!x) continue;
    const k = kindOf(x);
    const white = colorOf(x) === 'w';
    const v = VALUE[k] + PST[k][white ? sq : (7 - (sq >> 3)) * 8 + (sq & 7)];
    score += white ? v : -v;
  }
  return p.turn === 'w' ? score : -score;
}

/** 읽는 순서: 승진·잡는 수 (싼 기물로 비싼 기물), 나머지 */
function order(p: Pos, moves: number[]) {
  const val = (m: number) => {
    const cap = p.b[to(m)];
    let v = promoOf(m) * 1000;
    if (cap) v += VALUE[kindOf(cap)] * 10 - VALUE[kindOf(p.b[from(m)]!)];
    return v;
  };
  return moves
    .map((m) => [m, val(m)] as const)
    .sort((a, b) => b[1] - a[1])
    .map(([m]) => m);
}

const MATE = 100_000;

type Search = { nodes: number; deadline: number; stop: boolean };

/** 잡는 수만 더 읽기 (조용한 판에서 멈춤) */
function quiesce(
  p: Pos,
  alpha: number,
  beta: number,
  s: Search,
  depth: number
): number {
  s.nodes++;
  const stand = evaluate(p);
  if (stand >= beta || depth === 0) return stand;
  if (stand > alpha) alpha = stand;
  for (const m of order(p, legal(p, true))) {
    const u = make(p, m);
    const v = -quiesce(p, -beta, -alpha, s, depth - 1);
    unmake(p, m, u);
    if (v >= beta) return v;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

function negamax(
  p: Pos,
  depth: number,
  alpha: number,
  beta: number,
  s: Search,
  ply: number
): number {
  if ((++s.nodes & 1023) === 0 && performance.now() > s.deadline) s.stop = true;
  if (s.stop) return 0;
  const moves = legal(p);
  if (!moves.length) {
    // 체크메이트 (빨리 이길수록·늦게 질수록 좋게), 스테일메이트는 0
    return inCheck(p) ? -MATE + ply : 0;
  }
  if (p.half >= 100) return 0;
  if (depth === 0) return quiesce(p, alpha, beta, s, 4);
  let best = -Infinity;
  for (const m of order(p, moves)) {
    const u = make(p, m);
    const v = -negamax(p, depth - 1, -beta, -alpha, s, ply + 1);
    unmake(p, m, u);
    if (s.stop) return best === -Infinity ? 0 : best;
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

const LIMIT: Record<Level, { depth: number; ms: number }> = {
  easy: { depth: 1, ms: 300 },
  normal: { depth: 2, ms: 600 },
  hard: { depth: 4, ms: 1400 },
};

/** 컴퓨터가 둘 수 (둘 수 없으면 -1) */
export function chessMove(
  g: Chess,
  level: Level,
  rand: () => number = Math.random
): number {
  const p: Pos = {
    b: g.b.slice(),
    turn: g.turn,
    castle: g.castle,
    ep: g.ep,
    half: g.half,
  };
  // 쉬움·보통: 같은 급의 수끼리 순서를 섞어 매번 같은 수만 두지 않게 (읽는 순서만 바뀌고 점수는 그대로)
  const moves = legal(p);
  if (level !== 'hard')
    for (let k = moves.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [moves[k], moves[j]] = [moves[j], moves[k]];
    }
  const root = order(p, moves);
  if (!root.length) return -1;
  // 쉬움: 셋에 하나는 아무 수 (잡히는 걸 놓치는 사람처럼)
  if (level === 'easy' && rand() < 0.3)
    return root[Math.floor(rand() * root.length)];
  const { depth, ms } = LIMIT[level];
  const s: Search = { nodes: 0, deadline: performance.now() + ms, stop: false };
  let best = root[0];
  // 한 수씩 깊이를 늘려 가며 (시간이 다 되면 마지막으로 다 읽은 깊이의 수)
  for (let d = 1; d <= depth; d++) {
    let bestHere = root[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    // 이전 깊이의 가장 좋은 수부터
    const list = [best, ...root.filter((m) => m !== best)];
    for (const m of list) {
      const u = make(p, m);
      const v = -negamax(p, d - 1, -Infinity, -alpha, s, 1);
      unmake(p, m, u);
      if (s.stop) break;
      // 더 좋을 때만 바꿈 (좁힌 창에서 나온 점수는 '이보다 나쁨'이라는 뜻이라 같다고 바꾸면 안 됨)
      if (v > bestScore) {
        bestScore = v;
        bestHere = m;
      }
      if (v > alpha) alpha = v;
    }
    if (s.stop) break;
    best = bestHere;
  }
  return best;
}

/** 첫 수마다 점수 (깊이 d, 시험·확인용) */
export function rootScores(g: Chess, d: number): [number, number][] {
  const p: Pos = {
    b: g.b.slice(),
    turn: g.turn,
    castle: g.castle,
    ep: g.ep,
    half: g.half,
  };
  const s: Search = { nodes: 0, deadline: Infinity, stop: false };
  return legal(p).map((m) => {
    const u = make(p, m);
    const v = -negamax(p, d - 1, -Infinity, Infinity, s, 1);
    unmake(p, m, u);
    return [m, v];
  });
}
