/*
 * 오목 컴퓨터 (화면과 상관없는 순수 로직)
 * - 점수: 빈 자리에 돌을 놓았다 치고, 그 자리를 지나는 5칸 창 (가로·세로·대각선) 중 상대 돌이 없는 창마다
 *   내 돌 수에 따라 점수를 더함 (창이 많이 겹치는 열린 줄일수록 높음). 공격 점수 + 막기 점수
 * - 쉬움: 좋은 자리 몇 곳 중 아무거나 (가끔 막기를 놓침)
 * - 보통: 가장 좋은 자리
 * - 어려움: 좋은 자리 몇 곳을 두 수 앞까지 읽음
 *   (막을 수 없는 쌍사: 이길 자리가 둘 생기는 수를 노리고, 상대에게 쌍사를 내주는 수는 피함)
 */
import { SIZE, canPlace, inside, other, type Omok, type Stone } from './rules';

export type Level = 'easy' | 'normal' | 'hard';

/** 5칸 창에 든 내 돌 수 → 점수 (5개면 이김) */
const WEIGHT = [0, 1, 12, 160, 3000, 1_000_000];
const WIN = WEIGHT[5];
const DIRS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
] as const;

type Board = Omok['board'];

/** board[i]에 s를 놓았다 칠 때 그 자리를 지나는 창 점수 합 */
function scoreAt(board: Board, i: number, s: Stone) {
  const x0 = i % SIZE;
  const y0 = Math.floor(i / SIZE);
  let total = 0;
  for (const [dx, dy] of DIRS)
    // 이 자리를 품은 5칸 창: 시작이 -4 … 0칸 앞
    for (let k = -4; k <= 0; k++) {
      let mine = 0;
      let blocked = false;
      for (let j = 0; j < 5; j++) {
        const x = x0 + (k + j) * dx;
        const y = y0 + (k + j) * dy;
        if (!inside(x, y)) {
          blocked = true;
          break;
        }
        const c = x === x0 && y === y0 ? s : board[y * SIZE + x];
        if (c === s) mine++;
        else if (c) {
          blocked = true;
          break;
        }
      }
      if (!blocked) total += WEIGHT[mine];
    }
  return total;
}

/** 둘 만한 자리: 놓인 돌에서 2칸 안의 빈 자리 (판이 비었으면 가운데) */
function nearby(board: Board): number[] {
  const out: number[] = [];
  let any = false;
  for (let i = 0; i < board.length; i++) {
    if (board[i]) {
      any = true;
      continue;
    }
    const x0 = i % SIZE;
    const y0 = Math.floor(i / SIZE);
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++)
      for (let dx = -2; dx <= 2 && !near; dx++) {
        const x = x0 + dx;
        const y = y0 + dy;
        if (inside(x, y) && board[y * SIZE + x]) near = true;
      }
    if (near) out.push(i);
  }
  return any ? out : [Math.floor((SIZE * SIZE) / 2)];
}

/** 자리마다 점수 (공격 + 막기), 높은 순 */
function ranked(board: Board, me: Stone, defense = 0.92) {
  const foe = other(me);
  return nearby(board)
    .map((i) => {
      const attack = scoreAt(board, i, me);
      const block = scoreAt(board, i, foe);
      // 내가 이기는 자리가 막는 자리보다 먼저
      return { i, v: attack >= WIN ? WIN * 2 : attack + block * defense };
    })
    .sort((a, b) => b.v - a.v);
}

/** s가 다음 수에 이길 수 있는 자리 수 (2 이상이면 쌍사: 한 번에 다 막을 수 없음) */
function wins(board: Board, s: Stone, limit = 2) {
  let n = 0;
  for (const i of nearby(board))
    if (scoreAt(board, i, s) >= WIN && ++n >= limit) break;
  return n;
}

/** 이 수를 두고 상대가 가장 아프게 받았을 때의 덤 점수 (쌍사를 만들면 +, 내주면 −) */
function lookahead(board: Board, me: Stone, i: number): number {
  const foe = other(me);
  board[i] = me;
  let bonus = 0;
  const mine = wins(board, me);
  if (mine >= 2) bonus = WIN;
  else {
    // 상대 응수: 내가 넷이면 그 자리를 막을 수밖에 없고, 아니면 상대에게 가장 좋은 자리
    const reply =
      mine === 1
        ? nearby(board).find((k) => scoreAt(board, k, me) >= WIN)
        : ranked(board, foe)[0]?.i;
    if (reply !== undefined) {
      board[reply] = foe;
      if (wins(board, foe) >= 2) bonus -= WIN / 2;
      else if (wins(board, foe, 1) === 1) bonus -= WEIGHT[4];
      else
        // 그다음 내가 쌍사를 만들 수 있으면 좋은 수
        for (const n of ranked(board, me).slice(0, 5)) {
          board[n.i] = me;
          const double = wins(board, me) >= 2;
          board[n.i] = null;
          if (double) {
            bonus += WIN / 4;
            break;
          }
        }
      board[reply] = null;
    }
  }
  board[i] = null;
  return bonus;
}

/** 컴퓨터가 둘 자리 (rand: 0~1 난수, 쉬움에서 고를 때) */
export function aiMove(
  g: Omok,
  level: Level,
  rand: () => number = Math.random
): number {
  const me = g.turn;
  const board = g.board.slice();
  const list = ranked(board, me);
  const legal = list.filter((c) => canPlace(g, c.i));
  if (!legal.length) return -1;
  // 이길 수 있으면 이김, 상대가 다음에 이기면 막음 (쉬움은 가끔 놓침)
  if (legal[0].v >= WIN * 2) return legal[0].i;
  const mustBlock = legal.find((c) => scoreAt(board, c.i, other(me)) >= WIN);
  if (mustBlock && !(level === 'easy' && rand() < 0.35)) return mustBlock.i;

  if (level === 'easy') {
    const pool = legal.slice(0, 6);
    return pool[Math.floor(rand() * pool.length)].i;
  }
  if (level === 'normal') return legal[0].i;

  // 어려움: 좋은 자리 10곳을 두 수 앞까지
  let best = legal[0];
  let bestScore = -Infinity;
  for (const c of legal.slice(0, 10)) {
    const score = c.v + lookahead(board, me, c.i);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best.i;
}
