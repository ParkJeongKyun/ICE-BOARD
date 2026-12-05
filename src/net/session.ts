/*
 * 온라인 대전 진행 (화면과 상관없는 순수 로직): 메시지를 받거나 내가 행동하면 새 상태 + 보낼 메시지
 * - 게임 (오목·체스 …)은 방장이 고르고 start로 알림, 게임마다 다른 일은 rules (수 두기·차례·승패)가 맡음
 * - 방장이 기준: 판이 어긋나면 상대가 syncReq, 방장이 sync로 기록 전체를 보냄
 * - 새 판마다 먼저 두는 쪽을 바꿈 (방장이 start를 보냄)
 * - 무르기: 청한 사람의 차례가 다시 올 때까지 (1수 또는 2수) 무름
 * - 수·기권에는 몇 번째 판인지를 붙임 (새 판이 시작되는 순간 늦게 도착한 이전 판 메시지를 새 판에 쓰지 않게)
 * - 둘이 동시에 청하면: 둘 다 새 판이면 바로 새 판, 아니면 방장이 정함 (방장은 상대 요청을 거절, 상대는 판 맞추기로 방장의 요청 상태를 받음)
 * - 게임 바꾸기: 새 판 요청에 다른 게임을 실어 청함 (받으면 방장이 그 게임으로 start, 같은 방·연결 그대로)
 * - 다시 연결: 저장해 둔 판 (snapshot)으로 세션을 만들면, 연결되자마자 방장이 기록 전체를 보내 이어 둠
 * - 알림 (tell): 판 그림이 상대에게 미리 알리는 작은 값 (야구: 내 타격 손). 판 번호를 붙여 지난 판 값은 안 씀,
 *   상대가 (다시) 인사하면 내 값을 다시 보냄
 * - 판 맞추기 번호 (epoch): 방장이 start·sync를 보낼 때마다 올림. 상대의 수·요청·답에는 상대가 아는 번호를 붙이고,
 *   방장은 옛 번호가 붙은 것을 받지 않음 (판을 맞추는 기록이 오가는 사이에 상대가 둔 수가 한쪽에만 남지 않게)
 *   sync에는 요청 상태도 실어 두 쪽 요청까지 같게 함
 */
import {
  RULES,
  canUndo,
  isGameId,
  ruleVer,
  undoFor,
  type AnyGame,
  type GameId,
  type Side,
} from '../games/rules';
import { PROTOCOL, cleanChat, type Msg } from './protocol';

export type Role = 'host' | 'guest';
export type Ask = 'undo' | 'rematch';

export type Session = {
  role: Role;
  /** 어떤 게임인지 (상대는 방장의 start를 받기 전까지 모름) */
  kind: GameId | null;
  /** 몇 번째 판 (새 판마다 먼저 두는 쪽이 바뀜) */
  round: number;
  /** 상대 (참가한 쪽)가 먼저 두는지 */
  guestFirst: boolean;
  game: AnyGame | null;
  peerName: string | null;
  /** 판이 시작됐는지 (방장의 start를 받기 전에는 기다림) */
  started: boolean;
  /** 기다리는 요청: 내가 청함 (me) 또는 상대가 청함 (peer), game: 새 판을 이 게임으로 (게임 바꾸기) */
  ask: { what: Ask; by: 'me' | 'peer'; game?: GameId } | null;
  /** 기권한 쪽 */
  resigned: 'me' | 'peer' | null;
  /** 잠깐 보여 줄 알림 (요청 거절 등) */
  notice: string | null;
  /** 채팅 (최근 CHAT_KEEP줄) */
  chat: { text: string; by: 'me' | 'peer'; at: number }[];
  /** 상대 판본이 달라 대전을 못 함 */
  mismatch: boolean;
  /** 판 맞추기 번호 (방장이 start·sync마다 올림) */
  epoch: number;
  /** 내가·상대가 알린 값 (그 판 번호와 함께) */
  myTell: { r: number; v: number } | null;
  peerTell: { r: number; v: number } | null;
  /** 쪽마다 마지막 감정 표현 (무엇·언제: 이름표 위에 잠깐) */
  emote: { me: Emote | null; peer: Emote | null };
};

export type Out = { s: Session; send: Msg[] };
export type Emote = { id: number; at: number };

/** 방장은 게임을 정해서, 상대는 null로 (start를 받으면 정해짐) */
export const newSession = (
  role: Role,
  kind: GameId | null = null
): Session => ({
  role,
  kind,
  round: 1,
  guestFirst: false,
  game: kind ? RULES[kind].init() : null,
  peerName: null,
  started: false,
  ask: null,
  resigned: null,
  notice: null,
  chat: [],
  mismatch: false,
  epoch: 0,
  myTell: null,
  peerTell: null,
  emote: { me: null, peer: null },
});

/** 이 판에서 상대가 알린 값 (지난 판 값·아직 모르면 null) */
export const peerTell = (s: Session) =>
  s.peerTell && s.peerTell.r === s.round ? s.peerTell.v : null;

/** 내 쪽 (0: 먼저 두는 쪽) */
export const mySide = (s: Session): Side =>
  (s.role === 'guest') === s.guestFirst ? 0 : 1;

const rules = (s: Session) => RULES[s.kind!];
const toMove = (s: Session) => rules(s).toMove(s.game!);

/** 판이 끝났는지 (승패·무승부·기권) */
export const over = (s: Session) =>
  !!s.resigned || (!!s.game && rules(s).winner(s.game) !== null);

/** 내 차례인지 (판이 진행 중이고 내 쪽이 둘 차례) */
export const myTurn = (s: Session) =>
  s.started && !!s.game && !over(s) && toMove(s) === mySide(s);

/** 지금 둘 수 있는지: 내 차례이고, 내가 청한 무르기의 답을 기다리는 중이 아님 (무르기가 엇갈리지 않게) */
export const canMove = (s: Session) =>
  myTurn(s) && !(s.ask?.by === 'me' && s.ask.what === 'undo');

const startMsg = (s: Session): Msg => ({
  t: 'start',
  game: s.kind!,
  guestFirst: s.guestFirst,
  round: s.round,
  e: s.epoch,
});
/** 나·상대 → 방장·상대 (메시지에 실을 때) */
const wire = (s: Session, who: 'me' | 'peer'): 'host' | 'guest' =>
  (who === 'me') === (s.role === 'host') ? 'host' : 'guest';

/** 방장: 판 맞추기 번호를 올리고 기록 전체 (요청·기권 상태 포함)를 보냄 */
function hostSync(s: Session): Out {
  const n = { ...s, epoch: s.epoch + 1 };
  return {
    s: n,
    send: [
      {
        t: 'sync',
        game: n.kind!,
        moves: n.game!.moves,
        guestFirst: n.guestFirst,
        round: n.round,
        resigned: n.resigned ? wire(n, n.resigned) : null,
        ask: n.ask
          ? {
              what: n.ask.what,
              by: wire(n, n.ask.by),
              ...(n.ask.game ? { game: n.ask.game } : {}),
            }
          : null,
        e: n.epoch,
      },
    ],
  };
}
/** 판이 어긋났을 때: 방장은 기록을 보내고, 상대는 기록을 청함 */
const resync = (s: Session): Out =>
  s.role === 'host' ? hostSync(s) : { s, send: [{ t: 'syncReq' }] };

/** 새 판 (방장만): 먼저 두는 쪽을 바꾸고 start (game: 다른 게임으로 바꿈) */
function rematch(s: Session, game: GameId = s.kind!): Out {
  const n: Session = {
    ...s,
    kind: game,
    round: s.round + 1,
    guestFirst: !s.guestFirst,
    game: RULES[game].init(),
    started: true,
    ask: null,
    resigned: null,
    epoch: s.epoch + 1,
  };
  return { s: n, send: [startMsg(n)] };
}

/** 무르기: 청한 쪽 (by)이 마지막으로 둔 수부터 끝까지 무름 → 다시 청한 쪽 차례 */
function takeBack(s: Session, by: 'me' | 'peer'): Session {
  const g = s.game!;
  const who = by === 'me' ? mySide(s) : ((1 - mySide(s)) as Side);
  return { ...s, game: undoFor(rules(s), g, who) };
}

const CHAT_KEEP = 30;
const addChat = (
  log: Session['chat'],
  text: string,
  by: 'me' | 'peer'
): Session['chat'] => [...log, { text, by, at: Date.now() }].slice(-CHAT_KEEP);

/** 연결되자마자 */
export const hello = (name: string): Msg => ({ t: 'hello', v: PROTOCOL, name });

/** 상대 메시지 받기 */
export function receive(s: Session, m: Msg): Out {
  const keep = (n: Session = s, send: Msg[] = []): Out => ({ s: n, send });
  switch (m.t) {
    case 'hello': {
      if (m.v !== PROTOCOL)
        return keep({ ...s, peerName: m.name, mismatch: true });
      const n = { ...s, peerName: m.name };
      // 다시 이어진 상대에게 내가 알린 값을 다시 (새로 고침하면 상대는 잊었으니)
      const tell: Msg[] = s.myTell ? [{ t: 'tell', ...s.myTell }] : [];
      // 방장: 인사를 받으면 첫 판 시작 (이미 진행 중이면 판을 맞춰 줌)
      if (s.role === 'host') {
        const o = s.started
          ? hostSync(n)
          : keep({ ...n, started: true }, [startMsg(n)]);
        return { s: o.s, send: [...o.send, ...tell] };
      }
      return keep(n, tell);
    }
    case 'start':
      if (s.role !== 'guest') return keep();
      return keep({
        ...s,
        kind: m.game,
        round: m.round,
        guestFirst: m.guestFirst,
        game: RULES[m.game].init(),
        started: true,
        ask: null,
        resigned: null,
        epoch: m.e,
      });
    case 'move': {
      const peerSide = (1 - mySide(s)) as Side;
      const next =
        s.started &&
        s.game &&
        m.r === s.round &&
        // 방장: 상대가 내 마지막 판 맞추기를 보기 전에 둔 수는 받지 않음
        (s.role === 'guest' || m.e === s.epoch) &&
        !over(s) &&
        toMove(s) === peerSide &&
        m.n === s.game.moves.length
          ? rules(s).play(s.game, m.i)
          : null;
      if (!next) return resync(s);
      // 상대가 두면 내가 청했던 무르기는 없던 일
      return keep({
        ...s,
        game: next,
        ask: s.ask?.what === 'undo' ? null : s.ask,
      });
    }
    case 'syncReq':
      return s.role === 'host' && s.started ? hostSync(s) : keep();
    case 'sync': {
      if (s.role !== 'guest') return keep();
      try {
        const game = RULES[m.game].replay(m.moves);
        const mine = (x: 'host' | 'guest') => (x === 'guest' ? 'me' : 'peer');
        return keep({
          ...s,
          kind: m.game,
          game,
          round: m.round,
          guestFirst: m.guestFirst,
          started: true,
          // 요청·기권도 방장 것으로 (내가 보낸 요청이 아직 가는 중이면 방장이 옛 번호라 버리므로 여기서도 지움)
          ask: m.ask
            ? {
                what: m.ask.what,
                by: mine(m.ask.by),
                ...(m.ask.game ? { game: m.ask.game } : {}),
              }
            : null,
          resigned: m.resigned ? mine(m.resigned) : null,
          epoch: m.e,
        });
      } catch {
        return keep();
      }
    }
    case 'ask': {
      // 그사이 판이 바뀌었으면 (새 판이 시작됐거나, 무르기를 청한 뒤 내가 둠) 없던 요청
      // (청한 쪽도 새 판 start·내 수를 받으면 자기 요청을 접으므로 두 쪽이 같아짐)
      if (
        !s.started ||
        !s.game ||
        m.r !== s.round ||
        (s.role === 'host' && m.e !== s.epoch) ||
        // 무르기: 그사이 판이 바뀌었거나 판이 끝났으면 없던 요청 (새 판 요청은 끝난 판에서도)
        (m.what === 'undo' && (m.n !== s.game.moves.length || over(s)))
      )
        return keep();
      // 둘이 동시에 청함
      if (s.ask?.by === 'me') {
        // 둘 다 새 판: 서로 원하니 바로 (방장이 시작, 상대는 방장의 start를 기다림)
        // (서로 다른 게임을 골랐으면 방장 것으로)
        if (s.ask.what === 'rematch' && m.what === 'rematch')
          return s.role === 'host' ? rematch(s, s.ask.game) : keep();
        // 그 밖: 방장이 정함. 방장은 상대 요청을 거절하고 자기 요청을 남김
        if (s.role === 'host')
          return keep(s, [
            {
              t: 'answer',
              what: m.what,
              ok: false,
              r: m.r,
              n: m.n,
              e: s.epoch,
            },
          ]);
        // 상대는 짐작하지 않고 (방장이 그사이 자기 요청을 거뒀을 수도 있음) 판 맞추기를 청해 방장의 요청 상태를 받음
        return keep(s, [{ t: 'syncReq' }]);
      }
      return keep({
        ...s,
        ask: {
          what: m.what,
          by: 'peer',
          ...(m.what === 'rematch' && m.game ? { game: m.game } : {}),
        },
      });
    }
    case 'answer': {
      if (s.ask?.by !== 'me' || s.ask.what !== m.what || m.r !== s.round) {
        // 내가 (기권 등으로) 접은 무르기를 상대가 이미 받아들여 물렀으면 판이 갈렸으므로 방장 기록으로 맞춤
        if (m.ok && m.what === 'undo' && m.r === s.round) return resync(s);
        return keep();
      }
      // 방장: 상대가 내 마지막 판 맞추기를 보기 전에 한 답은 받지 않음 (상대는 sync로 내 요청을 다시 보고 다시 답함)
      if (s.role === 'host' && m.e !== s.epoch) return keep();
      if (!m.ok)
        return keep({
          ...s,
          ask: null,
          notice:
            m.what === 'undo'
              ? '상대가 무르기를 거절했어요'
              : s.ask.game && s.ask.game !== s.kind
                ? '상대가 게임 바꾸기를 거절했어요'
                : '상대가 새 게임을 거절했어요',
        });
      if (m.what === 'undo') {
        // 받아들인 판과 내 판이 다르면 (일어나면 안 되지만) 무르지 않고 판을 맞춤
        if (m.n !== s.game!.moves.length) return resync({ ...s, ask: null });
        return keep({ ...takeBack(s, 'me'), ask: null });
      }
      // 새 판: 방장이 시작 (상대가 받아들였으니 방장인 내가, 또는 방장이 start를 보내 줄 것)
      return s.role === 'host'
        ? rematch(s, s.ask.game)
        : keep({ ...s, ask: null });
    }
    case 'resign':
      // 이전 판에서 온 기권은 무시 (판이 어긋났으면 맞춤)
      if (m.r !== s.round) return resync(s);
      // 방장: 상대가 내 마지막 판 맞추기를 보기 전에 한 기권은 받지 않음 (상대도 그 sync로 기권 전 상태가 됨)
      if (s.role === 'host' && m.e !== s.epoch) return keep();
      // 이미 끝난 판 (둘이 동시에 기권 등): 방장의 결과로 하나로 맞춤
      if (over(s)) return s.role === 'host' ? hostSync(s) : keep();
      // 무르기 요청은 접고, 새 판 요청은 남김 (끝난 판에서도 새 판은 청할 수 있음)
      return keep({
        ...s,
        resigned: 'peer',
        ask: s.ask?.what === 'undo' ? null : s.ask,
      });
    case 'chat':
      return keep({ ...s, chat: addChat(s.chat, m.text, 'peer') });
    case 'tell':
      return keep({ ...s, peerTell: { r: m.r, v: m.v } });
    case 'emote':
      // 너무 잦으면 (0.4초 안에 또) 무시: 상대가 마구 보내도 화면이 어지럽지 않게
      if (s.emote.peer && Date.now() - s.emote.peer.at < 400) return keep();
      return keep({
        ...s,
        emote: { ...s.emote, peer: { id: m.id, at: Date.now() } },
      });
  }
}

/** 내 행동 */
export type Action =
  | { t: 'place'; i: number }
  /** game: 새 판을 다른 게임으로 (게임 바꾸기) */
  | { t: 'ask'; what: Ask; game?: GameId }
  | { t: 'reply'; ok: boolean }
  | { t: 'resign' }
  | { t: 'chat'; text: string }
  | { t: 'tell'; v: number }
  | { t: 'emote'; id: number }
  | { t: 'dismiss' };

export function act(s: Session, a: Action): Out {
  const none: Out = { s, send: [] };
  switch (a.t) {
    case 'place': {
      if (!canMove(s)) return none;
      const next = rules(s).play(s.game!, a.i);
      if (!next) return none;
      const move: Msg = {
        t: 'move',
        i: a.i,
        n: s.game!.moves.length,
        r: s.round,
        e: s.epoch,
      };
      // 상대가 청한 무르기가 남아 있으면 두는 것으로 거절한 셈
      if (s.ask?.by === 'peer' && s.ask.what === 'undo')
        return {
          s: { ...s, game: next, ask: null },
          send: [
            {
              t: 'answer',
              what: 'undo',
              ok: false,
              r: s.round,
              n: s.game!.moves.length,
              e: s.epoch,
            },
            move,
          ],
        };
      return { s: { ...s, game: next }, send: [move] };
    }
    case 'ask': {
      if (s.ask || !s.started || !s.game) return none;
      // 무르기는 판이 진행 중이고 무를 수 있는 내 수가 있을 때만
      const mine = canUndo(rules(s), s.game, mySide(s));
      if (a.what === 'undo' && (over(s) || !mine)) return none;
      const game = a.what === 'rematch' && a.game ? { game: a.game } : {};
      return {
        s: { ...s, ask: { what: a.what, by: 'me', ...game } },
        send: [
          {
            t: 'ask',
            what: a.what,
            r: s.round,
            n: s.game.moves.length,
            e: s.epoch,
            ...game,
          },
        ],
      };
    }
    case 'reply': {
      if (s.ask?.by !== 'peer') return none;
      const what = s.ask.what;
      const answer: Msg = {
        t: 'answer',
        what,
        ok: a.ok,
        r: s.round,
        n: s.game!.moves.length,
        e: s.epoch,
      };
      if (!a.ok) return { s: { ...s, ask: null }, send: [answer] };
      if (what === 'undo')
        return { s: { ...takeBack(s, 'peer'), ask: null }, send: [answer] };
      // 새 판을 받아들임: 방장이면 바로 시작, 상대면 방장의 start를 기다림
      if (s.role === 'host') {
        const r = rematch(s, s.ask.game);
        return { s: r.s, send: [answer, ...r.send] };
      }
      return { s: { ...s, ask: null }, send: [answer] };
    }
    case 'resign':
      if (over(s) || !s.started) return none;
      return {
        s: { ...s, resigned: 'me', ask: s.ask?.what === 'undo' ? null : s.ask },
        send: [{ t: 'resign', r: s.round, e: s.epoch }],
      };
    case 'chat': {
      const text = cleanChat(a.text);
      if (!text) return none;
      return {
        s: { ...s, chat: addChat(s.chat, text, 'me') },
        send: [{ t: 'chat', text }],
      };
    }
    case 'tell': {
      // 같은 판에 같은 값이면 다시 보내지 않음 (판 그림이 다시 그려질 때마다 보내지 않게)
      if (!s.started || (s.myTell?.r === s.round && s.myTell.v === a.v))
        return none;
      const myTell = { r: s.round, v: a.v };
      return { s: { ...s, myTell }, send: [{ t: 'tell', ...myTell }] };
    }
    case 'emote':
      return {
        s: { ...s, emote: { ...s.emote, me: { id: a.id, at: Date.now() } } },
        send: [{ t: 'emote', id: a.id }],
      };
    case 'dismiss':
      return { s: { ...s, notice: null }, send: [] };
  }
}

/* ---------- 저장·다시 연결 ---------- */

/** 저장해 두는 판 (새로 고침·연결이 끊겼다 다시 이을 때) */
export type Snapshot = {
  role: Role;
  kind: GameId;
  round: number;
  guestFirst: boolean;
  moves: number[];
  resigned: 'me' | 'peer' | null;
  peerName: string | null;
  /** 규칙 버전 (옛 규칙으로 하던 판은 불러오지 않음) */
  rv?: number;
};

export const snapshot = (s: Session): Snapshot | null =>
  s.kind && s.game && s.started
    ? {
        role: s.role,
        kind: s.kind,
        round: s.round,
        guestFirst: s.guestFirst,
        moves: s.game.moves,
        resigned: s.resigned,
        peerName: s.peerName,
        rv: ruleVer(s.kind),
      }
    : null;

/** 저장한 판으로 세션 (기록이 규칙에 맞지 않으면 null) */
export function restore(x: unknown): Session | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Snapshot;
  if (o.role !== 'host' && o.role !== 'guest') return null;
  if (!isGameId(o.kind) || typeof o.guestFirst !== 'boolean') return null;
  if ((o.rv ?? 0) !== ruleVer(o.kind)) return null;
  if (!Number.isInteger(o.round) || o.round < 1 || !Array.isArray(o.moves))
    return null;
  if (o.resigned !== null && o.resigned !== 'me' && o.resigned !== 'peer')
    return null;
  try {
    return {
      ...newSession(o.role, o.kind),
      round: o.round,
      guestFirst: o.guestFirst,
      game: RULES[o.kind].replay(o.moves),
      started: true,
      resigned: o.resigned,
      peerName: typeof o.peerName === 'string' ? o.peerName.slice(0, 16) : null,
    };
  } catch {
    return null;
  }
}
