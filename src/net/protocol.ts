/*
 * P2P 메시지: 두 브라우저가 주고받는 것 (JSON 한 줄)
 * - 방장이 기준: 판이 어긋나면 상대가 sync를 청하고 방장이 기록 전체를 보냄
 * - 받은 것은 모양을 꼭 확인 (상대 브라우저가 이상한 값을 보내도 판이 깨지지 않게)
 */
import { isGameId, type GameId } from '../games/rules';

/** 9: 야구 타격 규칙이 바뀜 (당겨치기·밀어치기·번트, 타구 속도·발사각), 10: 야구 병살·희생플라이, 11: 야구 번트 좌우 범위, 12: 야구 스친 파울, 13: 야구 실책, 14: 야구 비거리·펜스를 실제에 맞춤, 펜스를 넘는 공은 늘 홈런, 15: 야구 폭투·포일·낫아웃, 16: 홈런더비 1대1 (새 게임 duel), 19: 야구 포수가 놓칠 확률 (변화구·자리), 타이밍이 많이 어긋난 타구는 파울, 20: 야구 번트 좌우 세 칸, 21: 야구 번트 위아래 두 줄, 22: 야구 배트 가로 4칸 (배트 끝 쪽 한 칸 더)·아웃은 수비 자리로, 23: 야구 구속을 메이저리그 평균에 맞춤·전력투구, 24: 야구 구속 폭을 좁힘 (한 단계 2km/h)·전력투구는 하늘색 한가운데 */
export const PROTOCOL = 24;
/** 감정 표현 가짓수 (그림은 화면 쪽 match/Emotes.tsx) */
export const EMOTE_COUNT = 8;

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
      ask: {
        what: 'undo' | 'rematch';
        by: 'host' | 'guest';
        game?: GameId;
      } | null;
      e: number;
    }
  /** 무르기·새 판 요청과 답 */
  /** r: 몇 번째 판, n: 청할 때 둔 수 (그사이 판이 바뀌었으면 무시), game: 새 판을 다른 게임으로 (같은 방에서 게임 바꾸기) */
  | {
      t: 'ask';
      what: 'undo' | 'rematch';
      r: number;
      n: number;
      e: number;
      game?: GameId;
    }
  | {
      t: 'answer';
      what: 'undo' | 'rematch';
      ok: boolean;
      r: number;
      n: number;
      e: number;
    }
  | { t: 'resign'; r: number; e: number }
  /** 채팅 한 줄 (CHAT_MAX자까지) */
  | { t: 'chat'; text: string }
  /** 판 그림이 상대에게 미리 알리는 작은 값 (r: 몇 번째 판, v: 게임마다 뜻이 다름, 야구: 내 타격 손 0 우타 · 1 좌타) */
  | { t: 'tell'; r: number; v: number }
  /** 감정 표현 (id: EMOTE_COUNT개 중 하나, 이름표 위에 잠깐) */
  | { t: 'emote'; id: number };

const isWhat = (x: unknown): x is 'undo' | 'rematch' =>
  x === 'undo' || x === 'rematch';
const isRole = (x: unknown): x is 'host' | 'guest' =>
  x === 'host' || x === 'guest';
const isInt = (x: unknown, lo: number, hi: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
/** 게임 바꾸기 (없어도 됨): 있으면 아는 게임이어야 */
const okGame = (x: unknown) => x === undefined || isGameId(x);
const gameOf = (x: unknown) => (isGameId(x) ? { game: x } : {});
/** 수 하나의 최대 값 (모든 게임의 수 번호가 이 안이어야 함: 규칙 적합성 시험에서 확인) */
export const MAX_MOVE = 1 << 21;
/** 판 하나의 최대 수 */
export const MAX_MOVES = 2000;

/** 한 메시지 글자 수 상한 (상대가 아주 큰 글을 보내 화면이 멈추지 않게) */
export const MAX_TEXT = 64 * 1024;
/** 채팅 한 줄 최대 길이 */
export const CHAT_MAX = 120;
/** 채팅 글 다듬기: 제어 문자 빼고, 앞뒤 빈칸 빼고, 길이 제한 (빈 글이면 '') */
export const cleanChat = (text: string) =>
  text
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ')
    .trim()
    .slice(0, CHAT_MAX);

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
            isRole((o.ask as { by?: unknown }).by) &&
            okGame((o.ask as { game?: unknown }).game)))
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
                  ...gameOf((o.ask as { game?: unknown }).game),
                }
              : null,
            e: o.e,
          }
        : null;
    case 'ask':
      return isWhat(o.what) &&
        isInt(o.r, 1, 1e6) &&
        isInt(o.n, 0, MAX_MOVES) &&
        isInt(o.e, 0, 1e9) &&
        okGame(o.game)
        ? {
            t: 'ask',
            what: o.what,
            r: o.r,
            n: o.n,
            e: o.e,
            ...gameOf(o.game),
          }
        : null;
    case 'answer':
      return isWhat(o.what) &&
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
    case 'chat': {
      const text = typeof o.text === 'string' ? cleanChat(o.text) : '';
      return text ? { t: 'chat', text } : null;
    }
    case 'tell':
      return isInt(o.r, 1, 1e6) && isInt(o.v, 0, 255)
        ? { t: 'tell', r: o.r, v: o.v }
        : null;
    case 'emote':
      return isInt(o.id, 0, EMOTE_COUNT - 1) ? { t: 'emote', id: o.id } : null;
  }
  return null;
}
