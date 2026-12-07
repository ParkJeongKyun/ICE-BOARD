/*
 * 체스 규칙 (화면과 상관없는 순수 로직)
 * - 칸 번호: 0 = a8 (왼쪽 위, 흑 진영) … 63 = h1 (오른쪽 아래, 백 진영), 줄 = 번호 >> 3, 열 = 번호 & 7
 * - 기물: 대문자 백, 소문자 흑 (P N B R Q K)
 * - 수는 숫자 하나: 출발 | 도착 << 6 | 승진 << 12 (승진 1 나이트, 2 비숍, 3 룩, 4 퀸)
 *   → 오목처럼 수 기록 (숫자 목록)만 주고받으면 두 쪽 판이 같아짐
 * - 캐슬링·앙파상·승진·체크메이트·스테일메이트·50수·3회 반복·기물 부족 무승부
 * 안쪽은 빠르게 (컴퓨터가 수를 읽을 때) 판을 직접 바꾸고 되돌리는 make/unmake, 바깥은 새 상태를 돌려주는 play
 */

export type Color = 'w' | 'b';
export type Piece =
  'P' | 'N' | 'B' | 'R' | 'Q' | 'K' | 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

/** 수를 읽을 때 쓰는 바뀌는 판 */
export type Pos = {
  b: (Piece | null)[];
  turn: Color;
  /** 캐슬링 권리: 1 백 킹 쪽, 2 백 퀸 쪽, 4 흑 킹 쪽, 8 흑 퀸 쪽 */
  castle: number;
  /** 앙파상으로 잡을 수 있는 칸 (없으면 -1) */
  ep: number;
  /** 50수 규칙 세기 (폰이 움직이거나 잡으면 0) */
  half: number;
};

export type Chess = Pos & {
  moves: number[];
  /** 지금까지의 판 모양 (3회 반복 확인) */
  keys: string[];
  result: Color | 'draw' | null;
  reason: string | null;
};

export const colorOf = (p: Piece): Color => (p === p.toUpperCase() ? 'w' : 'b');
export const kindOf = (p: Piece) => p.toLowerCase() as Kind;
export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const from = (m: number) => m & 63;
export const to = (m: number) => (m >> 6) & 63;
export const promoOf = (m: number) => m >> 12;
export const move = (f: number, t: number, promo = 0) =>
  f | (t << 6) | (promo << 12);
const PROMO: Kind[] = ['p', 'n', 'b', 'r', 'q'];
/** 승진 기물 번호 (move의 promo) */
export const PROMO_ID: Record<'n' | 'b' | 'r' | 'q', number> = {
  n: 1,
  b: 2,
  r: 3,
  q: 4,
};

export const squareName = (s: number) => 'abcdefgh'[s & 7] + (8 - (s >> 3));

/* ---------- FEN (시험·판 모양 기록) ---------- */

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function fromFen(fen: string): Pos {
  const [rows, turn, cas, ep, half] = fen.trim().split(/\s+/);
  const b: (Piece | null)[] = [];
  for (const ch of rows.replace(/\//g, ''))
    if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(null);
    else b.push(ch as Piece);
  if (b.length !== 64) throw new Error('FEN 판 모양이 틀림');
  let castle = 0;
  if (cas.includes('K')) castle |= 1;
  if (cas.includes('Q')) castle |= 2;
  if (cas.includes('k')) castle |= 4;
  if (cas.includes('q')) castle |= 8;
  const epSq =
    ep && ep !== '-' ? 'abcdefgh'.indexOf(ep[0]) + (8 - +ep[1]) * 8 : -1;
  return {
    b,
    turn: turn === 'b' ? 'b' : 'w',
    castle,
    ep: epSq,
    half: half ? +half : 0,
  };
}

/** 앙파상 칸: 실제로 잡을 폰이 옆에 있을 때만 (없으면 -1, 같은 판이 앙파상 칸 하나로 다른 판이 되지 않게) */
function liveEp(p: Pos) {
  if (p.ep < 0) return -1;
  // 방금 두 칸 나온 폰 자리, 그 양옆에 지금 둘 쪽의 폰
  const at = p.ep + (p.turn === 'w' ? 8 : -8);
  const mine = p.turn === 'w' ? 'P' : 'p';
  const c = at % 8;
  return (c > 0 && p.b[at - 1] === mine) || (c < 7 && p.b[at + 1] === mine)
    ? p.ep
    : -1;
}

/** 판 모양 열쇠 (같은 판인지: 기물 자리 + 차례 + 캐슬링 + 잡을 수 있는 앙파상) */
export const keyOf = (p: Pos) =>
  p.b.map((x) => x ?? '.').join('') + p.turn + p.castle + liveEp(p);

/* ---------- 공격·수 만들기 ---------- */

const KNIGHT = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];
const KING = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
const ROOK_DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];
const BISHOP_DIRS = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];
const on = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;

/** by 쪽 기물이 sq를 공격하는지 */
export function attacked(b: (Piece | null)[], sq: number, by: Color): boolean {
  const r = sq >> 3;
  const c = sq & 7;
  const up = by === 'w';
  // 폰: 백 폰은 아래 (줄 +1)에서 위로 공격
  const pr = r + (up ? 1 : -1);
  const pawn = up ? 'P' : 'p';
  if (on(pr, c - 1) && b[pr * 8 + c - 1] === pawn) return true;
  if (on(pr, c + 1) && b[pr * 8 + c + 1] === pawn) return true;
  const knight = up ? 'N' : 'n';
  for (const [dr, dc] of KNIGHT)
    if (on(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === knight) return true;
  const king = up ? 'K' : 'k';
  for (const [dr, dc] of KING)
    if (on(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === king) return true;
  const [rook, bishop, queen] = up ? ['R', 'B', 'Q'] : ['r', 'b', 'q'];
  for (const [dr, dc] of ROOK_DIRS)
    for (let k = 1; on(r + dr * k, c + dc * k); k++) {
      const x = b[(r + dr * k) * 8 + c + dc * k];
      if (!x) continue;
      if (x === rook || x === queen) return true;
      break;
    }
  for (const [dr, dc] of BISHOP_DIRS)
    for (let k = 1; on(r + dr * k, c + dc * k); k++) {
      const x = b[(r + dr * k) * 8 + c + dc * k];
      if (!x) continue;
      if (x === bishop || x === queen) return true;
      break;
    }
  return false;
}

export const kingSquare = (b: (Piece | null)[], c: Color) =>
  b.indexOf(c === 'w' ? 'K' : 'k');
export const inCheck = (p: Pos, c: Color = p.turn) =>
  attacked(p.b, kingSquare(p.b, c), other(c));

/** 규칙상 갈 수 있는 수 (킹이 체크에 남는지는 아직 안 봄) */
function pseudo(p: Pos, out: number[], capturesOnly = false) {
  const { b, turn } = p;
  const white = turn === 'w';
  for (let sq = 0; sq < 64; sq++) {
    const x = b[sq];
    if (!x || colorOf(x) !== turn) continue;
    const r = sq >> 3;
    const c = sq & 7;
    const k = kindOf(x);
    const enemy = (t: number) => {
      const y = b[t];
      return !!y && colorOf(y) !== turn;
    };
    if (k === 'p') {
      const dir = white ? -1 : 1;
      const last = white ? 0 : 7;
      const push = (t: number) => {
        if (t >> 3 === last)
          for (let pr = 4; pr >= 1; pr--) out.push(move(sq, t, pr));
        else out.push(move(sq, t));
      };
      const one = sq + dir * 8;
      if (!capturesOnly && on(r + dir, c) && !b[one]) {
        push(one);
        const start = white ? 6 : 1;
        const two = sq + dir * 16;
        if (r === start && !b[two]) out.push(move(sq, two));
      }
      for (const dc of [-1, 1]) {
        if (!on(r + dir, c + dc)) continue;
        const t = (r + dir) * 8 + c + dc;
        if (enemy(t)) push(t);
        else if (t === p.ep) out.push(move(sq, t));
      }
      continue;
    }
    if (k === 'n' || k === 'k') {
      for (const [dr, dc] of k === 'n' ? KNIGHT : KING) {
        if (!on(r + dr, c + dc)) continue;
        const t = (r + dr) * 8 + c + dc;
        if (enemy(t) || (!capturesOnly && !b[t])) out.push(move(sq, t));
      }
      if (k === 'k' && !capturesOnly) castles(p, sq, out);
      continue;
    }
    const dirs =
      k === 'r'
        ? ROOK_DIRS
        : k === 'b'
          ? BISHOP_DIRS
          : [...ROOK_DIRS, ...BISHOP_DIRS];
    for (const [dr, dc] of dirs)
      for (let n = 1; on(r + dr * n, c + dc * n); n++) {
        const t = (r + dr * n) * 8 + c + dc * n;
        if (!b[t]) {
          if (!capturesOnly) out.push(move(sq, t));
          continue;
        }
        if (enemy(t)) out.push(move(sq, t));
        break;
      }
  }
}

/** 캐슬링: 권리가 있고, 사이가 비었고, 킹이 체크가 아니고 지나는 칸이 공격받지 않을 때 */
function castles(p: Pos, sq: number, out: number[]) {
  const { b, turn, castle } = p;
  const white = turn === 'w';
  const home = white ? 60 : 4;
  if (sq !== home) return;
  const foe = other(turn);
  if (
    castle & (white ? 1 : 4) &&
    !b[home + 1] &&
    !b[home + 2] &&
    b[home + 3] === (white ? 'R' : 'r')
  )
    if (
      !attacked(b, home, foe) &&
      !attacked(b, home + 1, foe) &&
      !attacked(b, home + 2, foe)
    )
      out.push(move(home, home + 2));
  if (
    castle & (white ? 2 : 8) &&
    !b[home - 1] &&
    !b[home - 2] &&
    !b[home - 3] &&
    b[home - 4] === (white ? 'R' : 'r')
  )
    if (
      !attacked(b, home, foe) &&
      !attacked(b, home - 1, foe) &&
      !attacked(b, home - 2, foe)
    )
      out.push(move(home, home - 2));
}

/** 되돌리기 정보 */
export type Undo = {
  cap: Piece | null;
  capSq: number;
  castle: number;
  ep: number;
  half: number;
  moved: Piece;
};

/** 캐슬링 권리를 잃는 칸 (킹·룩 처음 자리): 그 칸에서 움직이거나 그 칸이 잡히면 */
const CASTLE_LOSS: Record<number, number> = {
  60: 1 | 2,
  63: 1,
  56: 2,
  4: 4 | 8,
  7: 4,
  0: 8,
};

/** 판에 수를 둠 (판을 직접 바꿈) */
export function make(p: Pos, m: number): Undo {
  const f = from(m);
  const t = to(m);
  const b = p.b;
  const moved = b[f]!;
  const k = kindOf(moved);
  const u: Undo = {
    cap: b[t],
    capSq: t,
    castle: p.castle,
    ep: p.ep,
    half: p.half,
    moved,
  };
  // 앙파상: 잡는 폰은 도착 칸 옆 (뒤)
  if (k === 'p' && t === p.ep && !b[t]) {
    u.capSq = t + (colorOf(moved) === 'w' ? 8 : -8);
    u.cap = b[u.capSq];
    b[u.capSq] = null;
  }
  b[t] = moved;
  b[f] = null;
  const pr = promoOf(m);
  if (pr)
    b[t] = (
      colorOf(moved) === 'w' ? PROMO[pr].toUpperCase() : PROMO[pr]
    ) as Piece;
  // 캐슬링: 룩도 옮김
  if (k === 'k' && Math.abs(t - f) === 2) {
    const kingSide = t > f;
    const rf = kingSide ? f + 3 : f - 4;
    const rt = kingSide ? f + 1 : f - 1;
    b[rt] = b[rf];
    b[rf] = null;
  }
  p.castle &= ~((CASTLE_LOSS[f] ?? 0) | (CASTLE_LOSS[t] ?? 0));
  p.ep = k === 'p' && Math.abs(t - f) === 16 ? (f + t) / 2 : -1;
  p.half = k === 'p' || u.cap ? 0 : p.half + 1;
  p.turn = other(p.turn);
  return u;
}

/** make를 되돌림 */
export function unmake(p: Pos, m: number, u: Undo) {
  const f = from(m);
  const t = to(m);
  const b = p.b;
  b[f] = u.moved;
  b[t] = null;
  if (u.cap) b[u.capSq] = u.cap;
  if (kindOf(u.moved) === 'k' && Math.abs(t - f) === 2) {
    const kingSide = t > f;
    const rf = kingSide ? f + 3 : f - 4;
    const rt = kingSide ? f + 1 : f - 1;
    b[rf] = b[rt];
    b[rt] = null;
  }
  p.castle = u.castle;
  p.ep = u.ep;
  p.half = u.half;
  p.turn = other(p.turn);
}

/** 둘 수 있는 수 (둔 뒤 내 킹이 체크에 남는 수는 뺌). capturesOnly: 잡는 수·승진만 (컴퓨터가 수를 더 읽을 때) */
export function legal(p: Pos, capturesOnly = false): number[] {
  const all: number[] = [];
  pseudo(p, all, capturesOnly);
  const me = p.turn;
  const out: number[] = [];
  for (const m of all) {
    const u = make(p, m);
    if (!attacked(p.b, kingSquare(p.b, me), other(me))) out.push(m);
    unmake(p, m, u);
  }
  return out;
}

/** 수를 세어 수 만들기가 맞는지 확인 (시험용) */
export function perft(p: Pos, depth: number): number {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of legal(p)) {
    const u = make(p, m);
    n += depth === 1 ? 1 : perft(p, depth - 1);
    unmake(p, m, u);
  }
  return n;
}

/* ---------- 바깥에서 쓰는 상태 ---------- */

const clonePos = (p: Pos): Pos => ({
  b: p.b.slice(),
  turn: p.turn,
  castle: p.castle,
  ep: p.ep,
  half: p.half,
});

export function newChess(fen = START): Chess {
  const p = fromFen(fen);
  return { ...p, moves: [], keys: [keyOf(p)], result: null, reason: null };
}

/** 이기는 데 기물이 모자라는지 (킹끼리, 킹 + 나이트·비숍 하나 대 킹) */
function insufficient(b: (Piece | null)[]) {
  const rest = b.filter((x) => x && kindOf(x) !== 'k') as Piece[];
  if (!rest.length) return true;
  return (
    rest.length === 1 && (kindOf(rest[0]) === 'n' || kindOf(rest[0]) === 'b')
  );
}

/** 수 두기: 둘 수 없는 수면 null */
export function play(g: Chess, m: number): Chess | null {
  if (g.result || !legal(g).includes(m)) return null;
  const p = clonePos(g);
  make(p, m);
  const keys = [...g.keys, keyOf(p)];
  const next: Chess = {
    ...p,
    moves: [...g.moves, m],
    keys,
    result: null,
    reason: null,
  };
  const replies = legal(p);
  if (!replies.length) {
    if (inCheck(p)) {
      next.result = g.turn;
      next.reason = '체크메이트';
    } else {
      next.result = 'draw';
      next.reason = '스테일메이트';
    }
  } else if (p.half >= 100) {
    next.result = 'draw';
    next.reason = '50수 규칙';
  } else if (keys.filter((k) => k === keys[keys.length - 1]).length >= 3) {
    next.result = 'draw';
    next.reason = '같은 국면 3번';
  } else if (insufficient(p.b)) {
    next.result = 'draw';
    next.reason = '기물 부족';
  } else if (next.moves.length >= MAX_PLIES) {
    // 온라인 기록 상한 (protocol MAX_MOVES 2000)보다 먼저 끝냄: 넘으면 수·판 맞추기가 거절돼 판이 멈춤
    next.result = 'draw';
    next.reason = '수 제한';
  }
  return next;
}

/** 한 판 최대 수 (양쪽 합): 50수 규칙·3회 반복으로도 거의 닿지 않지만, 온라인 기록 상한 아래로 */
export const MAX_PLIES = 1900;

export function replay(moves: number[], fen = START): Chess {
  let g = newChess(fen);
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`둘 수 없는 수: ${m}`);
    g = n;
  }
  return g;
}

/** 이 칸 기물이 갈 수 있는 수들 */
export const movesFrom = (g: Chess, sq: number) =>
  g.result ? [] : legal(g).filter((m) => from(m) === sq);

/** 잡힌 기물 (처음 판과 비교): 백이 잃은 것, 흑이 잃은 것 */
export function captured(g: Chess): { w: Kind[]; b: Kind[] } {
  const start: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const out = { w: [] as Kind[], b: [] as Kind[] };
  for (const c of ['w', 'b'] as Color[]) {
    const have: Record<string, number> = {};
    for (const x of g.b)
      if (x && colorOf(x) === c) have[kindOf(x)] = (have[kindOf(x)] ?? 0) + 1;
    // 승진으로 늘어난 기물은 폰이 줄어든 것으로 셈
    let extra = 0;
    for (const k of ['q', 'r', 'b', 'n'] as Kind[])
      extra += Math.max(0, (have[k] ?? 0) - start[k]);
    for (const k of ['q', 'r', 'b', 'n', 'p'] as Kind[]) {
      const lost =
        k === 'p'
          ? start.p - (have.p ?? 0) - extra
          : Math.max(0, start[k] - (have[k] ?? 0));
      for (let n = 0; n < lost; n++) out[c].push(k);
    }
  }
  return out;
}
