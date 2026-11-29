/*
 * P2P 메시지: 두 브라우저가 주고받는 것 (JSON 한 줄)
 * - 방장이 기준: 판이 어긋나면 상대가 sync를 청하고 방장이 기록 전체를 보냄
 * - 받은 것은 모양을 꼭 확인 (상대 브라우저가 이상한 값을 보내도 판이 깨지지 않게)
 */
import { isGameId, type GameId } from '../games/rules';

export const PROTOCOL = 5;

export type Msg =
  /** 연결되자마자 서로 인사 (같은 판본인지 확인) */
  | { t: 'hello'; v: number; name: string }
  /** 새 판 시작 (방장이 보냄): 어떤 게임인지, 상대가 먼저 두는지, 몇 번째 판인지, 판 맞추기 번호 */
  | { t: 'start'; game: GameId; guestFirst: boolean; round: number; e: number }
  /** 수 두기 (n: 이 수를 두기 전까지 둔 수, r: 몇 번째 판, e: 보낸 쪽이 아는 판 맞추기 번호) */
  | { t: 'move'; i: number; n: number; r: number; e: number }
  /** 판 전체 맞추기: 상대가 청하면 (syncReq) 방장이 기록을 보냄 */
  | { t: 'syncReq' }
  | {
      t: 'sync';
      game: GameId;
      moves: number[];
      guestFirst: boolean;
      round: number;
      /** 기권한 쪽 (방장·상대) */
      resigned: 'host' | 'guest' | null;
      /** 기다리는 요청 (누가 청했는지: 방장·상대) */
      ask: { what: 'undo' | 'rematch'; by: 'host' | 'guest' } | null;
      e: number;
    }
  /** 무르기·새 판 요청과 답 */
  /** r: 몇 번째 판, n: 청할 때 둔 수 (그사이 판이 바뀌었으면 무시) */
  | { t: 'ask'; what: 'undo' | 'rematch'; r: number; n: number; e: number }
  | {
      t: 'answer';
      what: 'undo' | 'rematch';
      ok: boolean;
      r: number;
      n: number;
      e: number;
    }
  | { t: 'resign'; r: number; e: number }
  /** 짧은 감정 표현 (정해진 것만) */
  | { t: 'emote'; id: Emote };

export const EMOTES = [
  '좋은 수!',
  '흠…',
  '잘 부탁해요',
  '한 판 더?',
  'GG',
] as const;
export type Emote = (typeof EMOTES)[number];

const isWhat = (x: unknown): x is 'undo' | 'rematch' =>
  x === 'undo' || x === 'rematch';
const isRole = (x: unknown): x is 'host' | 'guest' =>
  x === 'host' || x === 'guest';
const isInt = (x: unknown, lo: number, hi: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
/** 수 번호의 상한 (오목 칸 번호, 체스 출발|도착|승진) — 둘 수 있는지는 게임 규칙이 따로 확인 */
const MAX_MOVE = 1 << 15;
/** 한 판 수 기록의 상한 */
const MAX_MOVES = 2000;

/** 한 메시지 글자 수 상한 (상대가 아주 큰 글을 보내 화면이 멈추지 않게) */
export const MAX_TEXT = 64 * 1024;

/** 받은 글 → 메시지 (모양이 틀리면 null) */
export function parse(text: string): Msg | null {
  if (text.length > MAX_TEXT) return null;
  let m: unknown;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  switch (o.t) {
    case 'hello':
      return isInt(o.v, 0, 1e6) && typeof o.name === 'string'
        ? {
            t: 'hello',
            v: o.v,
            name: o.name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 16),
          }
        : null;
    case 'start':
      return isGameId(o.game) &&
        typeof o.guestFirst === 'boolean' &&
        isInt(o.round, 1, 1e6) &&
        isInt(o.e, 0, 1e9)
        ? {
            t: 'start',
            game: o.game,
            guestFirst: o.guestFirst,
            round: o.round,
            e: o.e,
          }
        : null;
    case 'move':
      return isInt(o.i, 0, MAX_MOVE) &&
        isInt(o.n, 0, MAX_MOVES) &&
        isInt(o.r, 1, 1e6) &&
        isInt(o.e, 0, 1e9)
        ? { t: 'move', i: o.i, n: o.n, r: o.r, e: o.e }
        : null;
    case 'syncReq':
      return { t: 'syncReq' };
    case 'sync':
      return isGameId(o.game) &&
        Array.isArray(o.moves) &&
        o.moves.length <= MAX_MOVES &&
        o.moves.every((i) => isInt(i, 0, MAX_MOVE)) &&
        typeof o.guestFirst === 'boolean' &&
        isInt(o.round, 1, 1e6) &&
        (o.resigned === null || isRole(o.resigned)) &&
        isInt(o.e, 0, 1e9) &&
        (o.ask === null ||
          (typeof o.ask === 'object' &&
            isWhat((o.ask as { what?: unknown }).what) &&
            isRole((o.ask as { by?: unknown }).by)))
        ? {
            t: 'sync',
            game: o.game,
            moves: o.moves as number[],
            guestFirst: o.guestFirst,
            round: o.round,
            resigned: o.resigned,
            ask: o.ask
              ? {
                  what: (o.ask as { what: 'undo' | 'rematch' }).what,
                  by: (o.ask as { by: 'host' | 'guest' }).by,
                }
              : null,
            e: o.e,
          }
        : null;
    case 'ask':
      return isWhat(o.what) &&
        isInt(o.r, 1, 1e6) &&
        isInt(o.n, 0, MAX_MOVES) &&
        isInt(o.e, 0, 1e9)
        ? { t: 'ask', what: o.what, r: o.r, n: o.n, e: o.e }
        : null;
    case 'answer':
      return (o.what === 'undo' || o.what === 'rematch') &&
        typeof o.ok === 'boolean' &&
        isInt(o.r, 1, 1e6) &&
        isInt(o.n, 0, MAX_MOVES) &&
        isInt(o.e, 0, 1e9)
        ? { t: 'answer', what: o.what, ok: o.ok, r: o.r, n: o.n, e: o.e }
        : null;
    case 'resign':
      return isInt(o.r, 1, 1e6) && isInt(o.e, 0, 1e9)
        ? { t: 'resign', r: o.r, e: o.e }
        : null;
    case 'emote':
      return EMOTES.includes(o.id as Emote)
        ? { t: 'emote', id: o.id as Emote }
        : null;
  }
  return null;
}
