/*
 * 원카드 (1대1, 화면과 상관없는 순수 로직)
 * - 카드 번호: 0~51 = 무늬 × 13 + (숫자 - 1) (무늬 0 ♠ · 1 ♥ · 2 ♦ · 3 ♣, 숫자 1 A … 13 K), 52 흑백 조커, 53 컬러 조커
 * - 수는 숫자 하나: 카드 내기 = 카드 | (7로 바꿀 무늬 + 1) << 6, 카드 받기 = DRAW, 처음 섞어 나누기 = DEAL + 씨앗
 *   → 섞기도 씨앗 난수라 수 기록만 주고받으면 두 쪽 판이 같아짐 (온라인에서는 상대 패를 숨기지 못함: 친구끼리용)
 *
 * 흔히 쓰는 규칙
 * - 7장씩 나누고 한 장을 뒤집어 시작, 바닥 카드와 무늬나 숫자가 같으면 냄 (조커는 언제나)
 * - 공격: 2 = +2, A = +3 (♠A = +5), 흑백 조커 = +5, 컬러 조커 = +7. 공격을 받으면 공격 카드로 맞받거나 쌓인 만큼 받음
 * - 7: 무늬 바꾸기, J·Q·K: 한 번 더 (1대1이라 건너뛰기·방향 바꾸기·한 장 더가 같음), 조커 다음엔 아무 카드나
 * - 낼 카드가 없거나 내기 싫으면 한 장 받고 차례를 넘김
 * - 먼저 다 내면 승리, 20장을 넘게 들면 파산 (패배), 500수가 넘으면 적게 든 쪽이 승리
 * - 더미가 떨어지면 바닥 맨 위만 남기고 섞어 더미로
 */

export type Side = 0 | 1;
export type OneCard = {
  /** 받을 더미 (끝이 맨 위) */
  deck: number[];
  hands: [number[], number[]];
  /** 바닥 (끝이 맨 위) */
  pile: number[];
  turn: Side;
  /** 쌓인 공격 (받아야 할 장 수) */
  attack: number;
  /** 7로 바꾼 무늬 (없으면 null) */
  suit: number | null;
  /** 조커 다음: 아무 카드나 */
  free: boolean;
  /** 섞기 난수 상태 */
  rng: number;
  dealt: boolean;
  moves: number[];
  result: Side | 'draw' | null;
  reason: string | null;
};

export const DRAW = 1000;
export const DEAL = 2048;
export const SEEDS = 30000;
export const HAND = 7;
export const BUST = 20;
export const MAX_MOVES = 500;
export const BLACK_JOKER = 52;
export const COLOR_JOKER = 53;
export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const RANKS = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

export const isJoker = (c: number) => c >= 52;
export const suitOf = (c: number) => (isJoker(c) ? -1 : Math.floor(c / 13));
/** 1 A … 13 K, 조커 0 */
export const rankOf = (c: number) => (isJoker(c) ? 0 : (c % 13) + 1);
export const cardOf = (m: number) => m & 63;
export const suitChoice = (m: number) => (m >> 6) - 1;
export const playMove = (card: number, suit = -1) => card | ((suit + 1) << 6);
export const isRed = (c: number) =>
  c === COLOR_JOKER || suitOf(c) === 1 || suitOf(c) === 2;

/** 공격 장 수 (공격 카드가 아니면 0) */
export function attackOf(c: number) {
  if (c === BLACK_JOKER) return 5;
  if (c === COLOR_JOKER) return 7;
  if (rankOf(c) === 2) return 2;
  if (rankOf(c) === 1) return suitOf(c) === 0 ? 5 : 3;
  return 0;
}
/** J·Q·K: 한 번 더 */
export const again = (c: number) => rankOf(c) >= 11;

export function cardName(c: number) {
  if (c === BLACK_JOKER) return '흑백 조커';
  if (c === COLOR_JOKER) return '컬러 조커';
  return SUITS[suitOf(c)] + RANKS[rankOf(c) - 1];
}

/** 섞기 난수 (mulberry32): 상태 → [0,1) 값과 다음 상태 */
function next(s: number): [number, number] {
  const n = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), n | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, n];
}
function shuffle(cards: number[], rng: number): [number[], number] {
  const a = cards.slice();
  let s = rng;
  for (let k = a.length - 1; k > 0; k--) {
    const [r, n] = next(s);
    s = n;
    const j = Math.floor(r * (k + 1));
    [a[k], a[j]] = [a[j], a[k]];
  }
  return [a, s];
}

export function newOneCard(): OneCard {
  return {
    deck: [],
    hands: [[], []],
    pile: [],
    turn: 0,
    attack: 0,
    suit: null,
    free: false,
    rng: 0,
    dealt: false,
    moves: [],
    result: null,
    reason: null,
  };
}

export const top = (g: OneCard) => g.pile[g.pile.length - 1];

/** 이 카드를 지금 낼 수 있는지 */
export function canPlay(g: OneCard, c: number) {
  if (!g.dealt || g.result !== null) return false;
  if (!g.hands[g.turn].includes(c)) return false;
  if (g.attack > 0 && !attackOf(c)) return false;
  if (isJoker(c) || g.free) return true;
  const t = top(g);
  if (isJoker(t)) return true;
  const suit = g.suit ?? suitOf(t);
  return suitOf(c) === suit || (g.suit === null && rankOf(c) === rankOf(t));
}

/** 둘 수 있는 수 (7은 무늬 넷으로 나뉨, 받기는 늘 됨) */
export function legal(g: OneCard): number[] {
  if (g.result !== null) return [];
  if (!g.dealt) return [DEAL];
  const out: number[] = [];
  for (const c of new Set(g.hands[g.turn]))
    if (canPlay(g, c)) {
      if (rankOf(c) === 7) for (let s = 0; s < 4; s++) out.push(playMove(c, s));
      else out.push(playMove(c));
    }
  out.push(DRAW);
  return out;
}

/** n장 받기 (더미가 모자라면 바닥을 섞어 채움) */
function draw(g: OneCard, who: Side, n: number) {
  for (let k = 0; k < n; k++) {
    if (!g.deck.length) {
      if (g.pile.length <= 1) return;
      const keep = g.pile.pop()!;
      [g.deck, g.rng] = shuffle(g.pile, g.rng);
      g.pile = [keep];
    }
    g.hands[who].push(g.deck.pop()!);
  }
}

const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** 수 두기 (둘 수 없으면 null) */
export function play(g: OneCard, m: number): OneCard | null {
  if (g.result !== null) return null;
  const n: OneCard = {
    ...g,
    deck: g.deck.slice(),
    hands: [g.hands[0].slice(), g.hands[1].slice()],
    pile: g.pile.slice(),
    moves: [...g.moves, m],
  };
  if (!g.dealt) {
    if (m < DEAL || m >= DEAL + SEEDS) return null;
    const all = Array.from({ length: 54 }, (_, i) => i);
    [n.deck, n.rng] = shuffle(all, (m - DEAL) * 2654435761);
    for (let k = 0; k < HAND; k++) {
      n.hands[0].push(n.deck.pop()!);
      n.hands[1].push(n.deck.pop()!);
    }
    n.pile = [n.deck.pop()!];
    n.free = isJoker(n.pile[0]);
    n.dealt = true;
    return n;
  }
  const me = g.turn;
  if (m === DRAW) {
    draw(n, me, g.attack > 0 ? g.attack : 1);
    n.attack = 0;
    n.turn = other(me);
    if (n.hands[me].length > BUST)
      return { ...n, result: other(me), reason: `파산 (${BUST}장 넘음)` };
    return limit(n);
  }
  // 카드 내기는 카드 | 무늬 << 6 (그보다 큰 수 = 나누기 등은 이미 나눈 판에서 받지 않음)
  if (m < 0 || m >= 5 << 6) return null;
  const c = cardOf(m);
  const pick = suitChoice(m);
  if (c > 53 || !canPlay(g, c)) return null;
  if (rankOf(c) === 7 ? pick < 0 || pick > 3 : pick !== -1) return null;
  n.hands[me].splice(n.hands[me].indexOf(c), 1);
  n.pile.push(c);
  n.suit = rankOf(c) === 7 ? pick : null;
  n.free = isJoker(c);
  n.attack = g.attack + attackOf(c);
  if (!n.hands[me].length)
    return { ...n, result: me, reason: '카드를 다 냈어요' };
  n.turn = again(c) ? me : other(me);
  return limit(n);
}

/** 너무 길어지면 적게 든 쪽이 이김 */
function limit(n: OneCard): OneCard {
  if (n.moves.length < MAX_MOVES) return n;
  const [a, b] = [n.hands[0].length, n.hands[1].length];
  return {
    ...n,
    result: a === b ? 'draw' : a < b ? 0 : 1,
    reason: '수 제한 (적게 든 쪽 승리)',
  };
}

export function replay(moves: number[]): OneCard {
  let g = newOneCard();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`둘 수 없는 수: ${m}`);
    g = n;
  }
  return g;
}
