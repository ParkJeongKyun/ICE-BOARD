/*
 * 장기 규칙 (화면과 상관없는 순수 로직)
 * - 판: 가로 9줄 × 세로 10줄의 교차점, 칸 번호 = 줄 × 9 + 열 (0 = 왼쪽 위), 한이 위·초가 아래, 초가 먼저 둠
 * - 기물: 대문자 초, 소문자 한 (K 궁, A 사, E 상, H 마, R 차, C 포, P 졸·병)
 * - 수는 숫자 하나: 출발 | 도착 << 7, 상차림 SETUP + 번호 (0~3), 한수쉼 PASS
 *   → 오목·체스처럼 수 기록 (숫자 목록)만 주고받으면 두 쪽 판이 같아짐
 * - 처음 두 수는 상차림: 초가 먼저 고르고 한이 고른 뒤 초부터 둠 (상차림도 수 기록에 들어감)
 *
 * 흔히 쓰는 규칙으로 정함
 * - 궁·사는 궁성 안에서 한 칸 (궁성 대각선 줄을 따라서도), 차·포·졸도 궁성 대각선 줄을 씀
 * - 포는 꼭 하나를 넘어서 가고, 포는 넘지도 잡지도 못함
 * - 마·상은 가는 길 (멱)이 막히면 못 감
 * - 장군을 받은 채로 둘 수 없음, 피할 수가 없으면 외통 (짐)
 * - 한수쉼: 장군이 아닐 때 차례를 넘길 수 있음
 * - 빅장 (두 궁이 사이에 아무것도 없이 마주 봄): 비김
 * - 같은 판이 세 번 나오거나 상차림 뒤 200수, 또는 둘 다 잇달아 쉬면 점수로 가름
 *   (차 13, 포 7, 마 5, 상 3, 사 3, 졸 2, 한은 나중에 두는 덤 1.5)
 * 안쪽은 빠르게 (컴퓨터가 수를 읽을 때) 판을 직접 바꾸고 되돌리는 make/unmake, 바깥은 새 상태를 돌려주는 play
 */

export type Side = 'c' | 'h';
export type Kind = 'k' | 'a' | 'e' | 'h' | 'r' | 'c' | 'p';
export type Piece =
  | 'K'
  | 'A'
  | 'E'
  | 'H'
  | 'R'
  | 'C'
  | 'P'
  | 'k'
  | 'a'
  | 'e'
  | 'h'
  | 'r'
  | 'c'
  | 'p';

export const COLS = 9;
export const ROWS = 10;
export const SQUARES = COLS * ROWS;

/** 수를 읽을 때 쓰는 바뀌는 판 */
export type Pos = { b: (Piece | null)[]; turn: Side };

export type Janggi = Pos & {
  moves: number[];
  /** 상차림 번호 [초, 한] (아직 안 골랐으면 null) */
  setup: [number | null, number | null];
  /** 지금까지의 판 모양 (세 번 반복 확인) */
  keys: string[];
  /** 잇달아 쉰 수 */
  passes: number;
  /** 상차림 뒤 둔 수 */
  plies: number;
  result: Side | 'draw' | null;
  reason: string | null;
  /** 점수로 갈랐을 때 [초, 한] */
  score: [number, number] | null;
};

export const SETUP = 1 << 14;
export const PASS = SETUP + 8;
export const MAX_PLIES = 200;
export const DUM = 1.5;

/** 상차림 (자기 쪽에서 보아 왼쪽부터 바깥 마·상 자리 넷) */
export const SETUPS = ['마상마상', '상마상마', '마상상마', '상마마상'] as const;
const SETUP_KINDS: Kind[][] = [
  ['h', 'e', 'h', 'e'],
  ['e', 'h', 'e', 'h'],
  ['h', 'e', 'e', 'h'],
  ['e', 'h', 'h', 'e'],
];

export const VALUE: Record<Kind, number> = {
  k: 0,
  a: 3,
  e: 3,
  h: 5,
  r: 13,
  c: 7,
  p: 2,
};
export const KIND_NAME: Record<Kind, string> = {
  k: '궁',
  a: '사',
  e: '상',
  h: '마',
  r: '차',
  c: '포',
  p: '졸',
};

export const sideOf = (p: Piece): Side => (p === p.toUpperCase() ? 'c' : 'h');
export const kindOf = (p: Piece) => p.toLowerCase() as Kind;
export const other = (s: Side): Side => (s === 'c' ? 'h' : 'c');
const pieceOf = (s: Side, k: Kind) =>
  (s === 'c' ? k.toUpperCase() : k) as Piece;
export const from = (m: number) => m & 127;
export const to = (m: number) => (m >> 7) & 127;
export const move = (f: number, t: number) => f | (t << 7);
export const isSetup = (m: number) => m >= SETUP && m < SETUP + 4;
export const rowOf = (sq: number) => Math.floor(sq / COLS);
export const colOf = (sq: number) => sq % COLS;
const at = (r: number, c: number) =>
  r >= 0 && r < ROWS && c >= 0 && c < COLS ? r * COLS + c : -1;

/* ---------- 궁성 ---------- */

/** 궁성 안인지 (어느 쪽이든) */
export const inPalace = (r: number, c: number) =>
  c >= 3 && c <= 5 && ((r >= 0 && r <= 2) || (r >= 7 && r <= 9));
const samePalace = (r1: number, r2: number) =>
  (r1 <= 2 && r2 <= 2) || (r1 >= 7 && r2 >= 7);
/** 궁성 대각선 줄 위의 한 칸 걸음인지 (한쪽 끝이 궁성 가운데) */
function diagStep(r1: number, c1: number, r2: number, c2: number) {
  if (!inPalace(r1, c1) || !inPalace(r2, c2) || !samePalace(r1, r2))
    return false;
  const center = (r: number, c: number) => c === 4 && (r === 1 || r === 8);
  return center(r1, c1) || center(r2, c2);
}
/** 이 쪽 궁성 안인지 (궁·사가 다닐 곳) */
const ownPalace = (s: Side, r: number, c: number) =>
  c >= 3 && c <= 5 && (s === 'h' ? r >= 0 && r <= 2 : r >= 7 && r <= 9);

/* ---------- 처음 판 ---------- */

/** 상차림 전 판 (마·상 자리는 비어 있음) */
function emptyStart(): (Piece | null)[] {
  const b: (Piece | null)[] = Array(SQUARES).fill(null);
  const back = (s: Side, r: number) => {
    b[at(r, 0)] = pieceOf(s, 'r');
    b[at(r, 8)] = pieceOf(s, 'r');
    b[at(r, 3)] = pieceOf(s, 'a');
    b[at(r, 5)] = pieceOf(s, 'a');
  };
  back('h', 0);
  back('c', 9);
  b[at(1, 4)] = 'k';
  b[at(8, 4)] = 'K';
  for (const c of [1, 7]) {
    b[at(2, c)] = 'c';
    b[at(7, c)] = 'C';
  }
  for (const c of [0, 2, 4, 6, 8]) {
    b[at(3, c)] = 'p';
    b[at(6, c)] = 'P';
  }
  return b;
}

/** 상차림을 판에 놓음 (자기 쪽에서 보아 왼쪽부터: 초는 1·2·6·7열, 한은 7·6·2·1열) */
export function placeSetup(b: (Piece | null)[], s: Side, k: number) {
  const cols = s === 'c' ? [1, 2, 6, 7] : [7, 6, 2, 1];
  const r = s === 'c' ? 9 : 0;
  SETUP_KINDS[k].forEach((kind, j) => (b[at(r, cols[j])] = pieceOf(s, kind)));
}

export function newJanggi(): Janggi {
  return {
    b: emptyStart(),
    turn: 'c',
    moves: [],
    setup: [null, null],
    keys: [],
    passes: 0,
    plies: 0,
    result: null,
    reason: null,
    score: null,
  };
}

/** 상차림을 고르는 중인지 */
export const settingUp = (g: Janggi) =>
  g.setup[0] === null || g.setup[1] === null;

/** 시험용: 글자 판 (10줄 × 9글자, '.' 빈 곳)으로 */
export function fromText(rows: string[], turn: Side = 'c'): Janggi {
  const b = rows.join('').split('') as (Piece | '.')[];
  if (b.length !== SQUARES) throw new Error('판 모양이 틀림');
  const g = newJanggi();
  return {
    ...g,
    b: b.map((x) => (x === '.' ? null : x)),
    turn,
    setup: [0, 0],
    keys: [],
  };
}

/* ---------- 수 만들기 ---------- */

const ORTH = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;
const DIAG = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
] as const;

/** 한 쪽이 둘 수 있는 수 (궁이 잡히는지는 따지지 않음) */
function pseudo(p: Pos, s: Side, out: number[], capturesOnly = false) {
  const b = p.b;
  const mine = (x: Piece | null) => x !== null && sideOf(x) === s;
  const add = (f: number, t: number) => {
    const x = b[t];
    if (mine(x)) return;
    if (capturesOnly && !x) return;
    out.push(move(f, t));
  };
  for (let f = 0; f < SQUARES; f++) {
    const x = b[f];
    if (!x || sideOf(x) !== s) continue;
    const r = rowOf(f);
    const c = colOf(f);
    switch (kindOf(x)) {
      case 'k':
      case 'a':
        for (const [dr, dc] of ORTH)
          if (ownPalace(s, r + dr, c + dc)) add(f, at(r + dr, c + dc));
        for (const [dr, dc] of DIAG)
          if (ownPalace(s, r + dr, c + dc) && diagStep(r, c, r + dr, c + dc))
            add(f, at(r + dr, c + dc));
        break;
      case 'r':
        for (const [dr, dc] of ORTH)
          for (let k = 1; ; k++) {
            const t = at(r + dr * k, c + dc * k);
            if (t < 0) break;
            add(f, t);
            if (b[t]) break;
          }
        if (inPalace(r, c))
          for (const [dr, dc] of DIAG)
            for (let k = 1; ; k++) {
              const pr = r + dr * (k - 1);
              const pc = c + dc * (k - 1);
              if (!diagStep(pr, pc, pr + dr, pc + dc)) break;
              const t = at(pr + dr, pc + dc);
              add(f, t);
              if (b[t]) break;
            }
        break;
      case 'c': {
        // 하나 (포가 아닌 것)를 넘은 뒤 빈 곳은 가고, 처음 만난 것은 (포가 아니고 상대 것이면) 잡음
        const jump = (t: number, screened: boolean) => {
          const y = b[t];
          if (!screened)
            return y ? (kindOf(y) === 'c' ? 'stop' : 'screen') : 'go';
          if (!y) {
            if (!capturesOnly) out.push(move(f, t));
            return 'go';
          }
          if (!mine(y) && kindOf(y) !== 'c') out.push(move(f, t));
          return 'stop';
        };
        for (const [dr, dc] of ORTH) {
          let screened = false;
          for (let k = 1; ; k++) {
            const t = at(r + dr * k, c + dc * k);
            if (t < 0) break;
            const v = jump(t, screened);
            if (v === 'stop') break;
            if (v === 'screen') screened = true;
          }
        }
        if (inPalace(r, c))
          for (const [dr, dc] of DIAG) {
            let screened = false;
            for (let k = 1; ; k++) {
              const pr = r + dr * (k - 1);
              const pc = c + dc * (k - 1);
              if (!diagStep(pr, pc, pr + dr, pc + dc)) break;
              const v = jump(at(pr + dr, pc + dc), screened);
              if (v === 'stop') break;
              if (v === 'screen') screened = true;
            }
          }
        break;
      }
      case 'h':
        for (const [dr, dc] of ORTH) {
          const block = at(r + dr, c + dc);
          if (block < 0 || b[block]) continue;
          for (const side of [-1, 1]) {
            const t = at(r + 2 * dr + side * dc, c + 2 * dc + side * dr);
            if (t >= 0) add(f, t);
          }
        }
        break;
      case 'e':
        for (const [dr, dc] of ORTH) {
          const b1 = at(r + dr, c + dc);
          if (b1 < 0 || b[b1]) continue;
          for (const side of [-1, 1]) {
            const pr = side * dc;
            const pc = side * dr;
            const b2 = at(r + 2 * dr + pr, c + 2 * dc + pc);
            if (b2 < 0 || b[b2]) continue;
            const t = at(r + 3 * dr + 2 * pr, c + 3 * dc + 2 * pc);
            if (t >= 0) add(f, t);
          }
        }
        break;
      case 'p': {
        const fwd = s === 'c' ? -1 : 1;
        for (const [dr, dc] of [
          [fwd, 0],
          [0, -1],
          [0, 1],
        ]) {
          const t = at(r + dr, c + dc);
          if (t >= 0) add(f, t);
        }
        for (const dc of [-1, 1])
          if (diagStep(r, c, r + fwd, c + dc)) add(f, at(r + fwd, c + dc));
        break;
      }
    }
  }
}

/** 시험용: 궁이 잡히는지 따지지 않은 수 */
export function pseudoMoves(p: Pos, s: Side) {
  const out: number[] = [];
  pseudo(p, s, out);
  return out;
}

/** 궁 자리 (궁성 아홉 칸만 봄) */
export function kingSq(p: Pos, s: Side) {
  const k = pieceOf(s, 'k');
  const rows = s === 'c' ? [7, 8, 9] : [0, 1, 2];
  for (const r of rows)
    for (let c = 3; c <= 5; c++)
      if (p.b[r * COLS + c] === k) return r * COLS + c;
  return -1;
}

/**
 * 이 자리를 by 쪽이 잡을 수 있는지 (궁이 장군을 받는지 볼 때)
 * 궁·사는 자기 궁성을 못 나가 상대 궁에 닿지 않으므로 뺌
 */
export function attacked(p: Pos, sq: number, by: Side): boolean {
  const b = p.b;
  const r = rowOf(sq);
  const c = colOf(sq);
  const is = (t: number, k: Kind) => {
    const x = b[t];
    return x !== null && sideOf(x) === by && kindOf(x) === k;
  };
  // 차·포: 곧은 줄
  for (const [dr, dc] of ORTH) {
    let screen = false;
    for (let k = 1; ; k++) {
      const t = at(r + dr * k, c + dc * k);
      if (t < 0) break;
      const x = b[t];
      if (!x) continue;
      if (!screen) {
        if (is(t, 'r')) return true;
        if (kindOf(x) === 'c') break;
        screen = true;
      } else {
        if (is(t, 'c')) return true;
        break;
      }
    }
  }
  // 차·포: 궁성 대각선
  if (inPalace(r, c))
    for (const [dr, dc] of DIAG) {
      let screen = false;
      for (let k = 1; ; k++) {
        const pr = r + dr * (k - 1);
        const pc = c + dc * (k - 1);
        if (!diagStep(pr, pc, pr + dr, pc + dc)) break;
        const t = at(pr + dr, pc + dc);
        const x = b[t];
        if (!x) continue;
        if (!screen) {
          if (is(t, 'r')) return true;
          if (kindOf(x) === 'c') break;
          screen = true;
        } else {
          if (is(t, 'c')) return true;
          break;
        }
      }
    }
  // 마: 출발 S, 멱 S + d, 도착 S + 2d + 옆
  for (const [dr, dc] of ORTH)
    for (const side of [-1, 1]) {
      const sr = r - 2 * dr - side * dc;
      const sc = c - 2 * dc - side * dr;
      const s = at(sr, sc);
      if (s < 0 || !is(s, 'h')) continue;
      if (!b[at(sr + dr, sc + dc)]) return true;
    }
  // 상: 출발 S, 멱 S + d·S + 2d + 옆, 도착 S + 3d + 2옆
  for (const [dr, dc] of ORTH)
    for (const side of [-1, 1]) {
      const pr = side * dc;
      const pc = side * dr;
      const sr = r - 3 * dr - 2 * pr;
      const sc = c - 3 * dc - 2 * pc;
      const s = at(sr, sc);
      if (s < 0 || !is(s, 'e')) continue;
      if (
        !b[at(sr + dr, sc + dc)] &&
        !b[at(sr + 2 * dr + pr, sc + 2 * dc + pc)]
      )
        return true;
    }
  // 졸: 앞·옆 한 칸, 궁성 대각선 앞
  const fwd = by === 'c' ? -1 : 1;
  for (const [sr, sc] of [
    [r - fwd, c],
    [r, c - 1],
    [r, c + 1],
  ]) {
    const s = at(sr, sc);
    if (s >= 0 && is(s, 'p')) return true;
  }
  for (const dc of [-1, 1]) {
    const s = at(r - fwd, c - dc);
    if (s >= 0 && is(s, 'p') && diagStep(r - fwd, c - dc, r, c)) return true;
  }
  return false;
}

/** 지금 둘 쪽이 장군을 받고 있는지 */
export const inCheck = (p: Pos) => {
  const k = kingSq(p, p.turn);
  return k >= 0 && attacked(p, k, other(p.turn));
};

/** 판을 직접 바꿈 (되돌릴 때 쓸 잡힌 기물을 돌려줌) */
export function make(p: Pos, m: number): Piece | null {
  const f = from(m);
  const t = to(m);
  const cap = p.b[t];
  p.b[t] = p.b[f];
  p.b[f] = null;
  p.turn = other(p.turn);
  return cap;
}
export function unmake(p: Pos, m: number, cap: Piece | null) {
  const f = from(m);
  const t = to(m);
  p.b[f] = p.b[t];
  p.b[t] = cap;
  p.turn = other(p.turn);
}

/** 둘 수 있는 수 (한수쉼·상차림은 빼고, 궁이 장군을 받게 되는 수도 뺌) */
export function legal(p: Pos, capturesOnly = false): number[] {
  const s = p.turn;
  const list: number[] = [];
  pseudo(p, s, list, capturesOnly);
  const out: number[] = [];
  for (const m of list) {
    const cap = make(p, m);
    const k = kingSq(p, s);
    if (k >= 0 && !attacked(p, k, other(s))) out.push(m);
    unmake(p, m, cap);
  }
  return out;
}

/** 빅장: 두 궁이 같은 세로줄에서 사이에 아무것도 없이 마주 봄 */
export function facing(p: Pos) {
  const a = kingSq(p, 'h');
  const z = kingSq(p, 'c');
  if (a < 0 || z < 0 || colOf(a) !== colOf(z)) return false;
  for (let t = a + COLS; t < z; t += COLS) if (p.b[t]) return false;
  return true;
}

/** 남은 기물 점수 [초, 한] (한은 덤 포함) */
export function points(p: Pos): [number, number] {
  const s: [number, number] = [0, DUM];
  for (const x of p.b) if (x) s[sideOf(x) === 'c' ? 0 : 1] += VALUE[kindOf(x)];
  return s;
}

/** 잡힌 기물 (처음 판과 견주어, 상차림이 끝난 뒤) */
export function captured(g: Janggi): { c: Kind[]; h: Kind[] } {
  const start: Record<Kind, number> = {
    k: 1,
    a: 2,
    e: 2,
    h: 2,
    r: 2,
    c: 2,
    p: 5,
  };
  const left = { c: { ...start }, h: { ...start } };
  if (settingUp(g)) return { c: [], h: [] };
  for (const x of g.b) if (x) left[sideOf(x)][kindOf(x)]--;
  const out = { c: [] as Kind[], h: [] as Kind[] };
  const order: Kind[] = ['r', 'c', 'h', 'e', 'a', 'p'];
  for (const s of ['c', 'h'] as const)
    for (const k of order) for (let n = 0; n < left[s][k]; n++) out[s].push(k);
  return out;
}

const keyOf = (p: Pos) => p.b.map((x) => x ?? '.').join('') + p.turn;

/** 한수쉼을 할 수 있는지 */
export const canPass = (g: Janggi) => !g.result && !settingUp(g) && !inCheck(g);

/** 점수로 가름 */
function byPoints(g: Janggi, reason: string): Janggi {
  const score = points(g);
  return {
    ...g,
    result: score[0] > score[1] ? 'c' : 'h',
    reason,
    score,
  };
}

/** 수 두기 (둘 수 없는 수면 null) */
export function play(g: Janggi, m: number): Janggi | null {
  if (g.result) return null;
  if (settingUp(g)) {
    if (!isSetup(m)) return null;
    const k = m - SETUP;
    const b = g.b.slice();
    const s = g.turn;
    placeSetup(b, s, k);
    const setup: [number | null, number | null] =
      s === 'c' ? [k, g.setup[1]] : [g.setup[0], k];
    const n: Janggi = {
      ...g,
      b,
      setup,
      turn: other(s),
      moves: [...g.moves, m],
    };
    if (!settingUp(n)) n.keys = [keyOf(n)];
    return n;
  }
  if (m === PASS) {
    if (inCheck(g)) return null;
    const n: Janggi = {
      ...g,
      turn: other(g.turn),
      moves: [...g.moves, m],
      passes: g.passes + 1,
      plies: g.plies + 1,
    };
    n.keys = [...g.keys, keyOf(n)];
    if (n.passes >= 2) return byPoints(n, '둘 다 쉼');
    return finish(n);
  }
  if (!legal(g).includes(m)) return null;
  const b = g.b.slice();
  const n: Janggi = {
    ...g,
    b,
    moves: [...g.moves, m],
    passes: 0,
    plies: g.plies + 1,
  };
  make(n, m);
  n.keys = [...g.keys, keyOf(n)];
  return finish(n);
}

/** 수를 둔 뒤 판이 끝났는지 (외통·빅장·반복·수 제한) */
function finish(n: Janggi): Janggi {
  if (!legal(n).length && inCheck(n))
    return { ...n, result: other(n.turn), reason: '외통' };
  if (facing(n)) return { ...n, result: 'draw', reason: '빅장' };
  const key = n.keys[n.keys.length - 1];
  if (n.keys.filter((k) => k === key).length >= 3)
    return byPoints(n, '같은 수 반복');
  if (n.plies >= MAX_PLIES) return byPoints(n, '수 제한');
  return n;
}

export function replay(moves: number[]): Janggi {
  let g = newJanggi();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`둘 수 없는 수: ${m}`);
    g = n;
  }
  return g;
}

/** 자리 이름 (시험·확인용): 줄 0~9 (위부터), 열 0~8 */
export const squareName = (sq: number) => `${rowOf(sq)}${colOf(sq)}`;
export const sq = (r: number, c: number) => r * COLS + c;
