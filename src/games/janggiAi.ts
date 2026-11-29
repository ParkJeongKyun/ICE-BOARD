/*
 * 장기 컴퓨터 (화면과 상관없는 순수 로직)
 * - 판 점수: 기물 값 (차 13 · 포 7 · 마 5 · 상 3 · 사 3 · 졸 2, ×100) + 자리 점수, 둘 쪽 입장에서 (negamax)
 *   자리 점수: 졸은 앞으로 나갈수록 (상대 궁성 가까이 더), 마·상은 가운데 쪽, 포는 판에 기물이 많을수록 값어치
 * - 알파-베타로 몇 수 앞까지 읽고, 끝에서는 잡는 수만 더 읽음 (체스 컴퓨터와 같은 틀)
 * - 상차림은 고를 것 넷 중 아무것이나
 * - 쉬움: 1수 + 가끔 아무 수, 보통: 2수 + 잡기, 어려움: 시간 안에서 3~4수 + 잡기
 */
import {
  PASS,
  SETUP,
  VALUE,
  colOf,
  facing,
  from,
  inCheck,
  kindOf,
  legal,
  make,
  rowOf,
  settingUp,
  sideOf,
  to,
  unmake,
  type Janggi,
  type Pos,
} from './janggi';
import type { Level } from './omokAi';

/** 자리 점수 (초 쪽에서 본 줄 = 상대 궁성까지 얼마나 나왔는지) */
function placeScore(k: string, row: number, col: number, count: number) {
  // 초 기준 앞으로 나온 정도 (0 = 자기 끝 줄, 9 = 상대 끝 줄)
  const adv = 9 - row;
  const center = 4 - Math.abs(col - 4);
  switch (k) {
    case 'p':
      // 강 건너 (5줄 이후) 더 좋고, 상대 궁성 앞 (7~8줄 가운데)이면 더
      return (
        (adv >= 4 ? 15 + (adv - 4) * 8 : 0) +
        (adv >= 7 && col >= 3 && col <= 5 ? 20 : 0)
      );
    case 'h':
      return (
        center * 6 - (col === 0 || col === 8 ? 15 : 0) + (adv >= 2 ? 10 : 0)
      );
    case 'e':
      return center * 4 + (adv >= 2 ? 6 : 0);
    case 'r':
      return (adv >= 5 ? 15 : 0) + (col === 4 ? 5 : 0);
    case 'c':
      // 포는 넘을 것이 많을 때 강함 (기물이 줄면 값이 떨어짐)
      return (count - 20) * 3 + (adv >= 1 ? 8 : 0);
    default:
      return 0;
  }
}

/** 판 점수 (지금 둘 쪽 입장) */
function evaluate(p: Pos): number {
  let count = 0;
  for (const x of p.b) if (x) count++;
  let score = 0;
  for (let s = 0; s < p.b.length; s++) {
    const x = p.b[s];
    if (!x) continue;
    const k = kindOf(x);
    const cho = sideOf(x) === 'c';
    // 한은 판을 위아래로 뒤집어 초처럼 봄
    const row = cho ? rowOf(s) : 9 - rowOf(s);
    const v = VALUE[k] * 100 + placeScore(k, row, colOf(s), count);
    score += cho ? v : -v;
  }
  // 한은 나중에 두는 덤 1.5
  score -= 150;
  return p.turn === 'c' ? score : -score;
}

/** 읽는 순서: 잡는 수 (싼 기물로 비싼 기물), 나머지 */
function order(p: Pos, moves: number[]) {
  const val = (m: number) => {
    const cap = p.b[to(m)];
    return cap ? VALUE[kindOf(cap)] * 100 - VALUE[kindOf(p.b[from(m)]!)] : 0;
  };
  return moves
    .map((m) => [m, val(m)] as const)
    .sort((a, b) => b[1] - a[1])
    .map(([m]) => m);
}

const MATE = 100_000;

type Search = { nodes: number; deadline: number; stop: boolean };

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
    const v = facing(p) ? 0 : -quiesce(p, -beta, -alpha, s, depth - 1);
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
    // 외통 (빨리 이길수록·늦게 질수록 좋게), 둘 수가 없으면 쉬어야 하니 판 점수로
    return inCheck(p) ? -MATE + ply : evaluate(p);
  }
  if (depth === 0) return quiesce(p, alpha, beta, s, 4);
  let best = -Infinity;
  for (const m of order(p, moves)) {
    const u = make(p, m);
    // 빅장은 비김 (0)
    const v = facing(p) ? 0 : -negamax(p, depth - 1, -beta, -alpha, s, ply + 1);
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
  normal: { depth: 2, ms: 700 },
  hard: { depth: 4, ms: 1600 },
};

/** 컴퓨터가 둘 수 (상차림이면 상차림, 둘 수가 없으면 한수쉼) */
export function janggiMove(
  g: Janggi,
  level: Level,
  rand: () => number = Math.random
): number {
  if (settingUp(g)) return SETUP + Math.floor(rand() * 4);
  const p: Pos = { b: g.b.slice(), turn: g.turn };
  const moves = legal(p);
  if (!moves.length) return PASS;
  if (level !== 'hard')
    for (let k = moves.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [moves[k], moves[j]] = [moves[j], moves[k]];
    }
  const root = order(p, moves);
  if (level === 'easy' && rand() < 0.3)
    return root[Math.floor(rand() * root.length)];
  const { depth, ms } = LIMIT[level];
  const s: Search = { nodes: 0, deadline: performance.now() + ms, stop: false };
  let best = root[0];
  for (let d = 1; d <= depth; d++) {
    let bestHere = root[0];
    let bestScore = -Infinity;
    let alpha = -Infinity;
    const list = [best, ...root.filter((m) => m !== best)];
    for (const m of list) {
      const u = make(p, m);
      const v = facing(p) ? 0 : -negamax(p, d - 1, -Infinity, -alpha, s, 1);
      unmake(p, m, u);
      if (s.stop) break;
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
export function rootScores(g: Janggi, d: number): [number, number][] {
  const p: Pos = { b: g.b.slice(), turn: g.turn };
  const s: Search = { nodes: 0, deadline: Infinity, stop: false };
  return legal(p).map((m) => {
    const u = make(p, m);
    const v = facing(p) ? 0 : -negamax(p, d - 1, -Infinity, Infinity, s, 1);
    unmake(p, m, u);
    return [m, v];
  });
}
