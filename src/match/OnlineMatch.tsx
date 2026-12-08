/*
 * 온라인: 세션 (net/session.ts, 방장이 판을 정함)을 들고 받은 메시지·내 행동을 돌려 보냄
 * 무르기·새 판은 상대에게 청하고, 끊기면 판을 저장해 두었다가 새 연결로 이어 둠
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { RULES, canUndo, type Side } from '../games/rules';
import type { Conn, LinkState } from '../net/conn';
import { track } from '../net/telemetry';
import {
  act,
  canMove,
  hello,
  mySide,
  myTurn,
  newSession,
  over,
  peerTell,
  receive,
  type Action,
  type Out,
  type Role,
  type Session,
} from '../net/session';
import type { GameId } from '../games/rules';
import Chat from './Chat';
import Emotes, { EMOTE_MS } from './Emotes';
import { useWakeLock } from '../online/links';
import { GAMES, gameName, sideName } from '../games/registry';
import { L, josa, tr } from '../app/i18n';
import { buzz } from '../engine/pixel';
import { saveOnline } from '../app/store';
import { Button } from '../app/theme';
import {
  bubbleOf,
  emotePop,
  myTurnText,
  useAutoMove,
  useBubble,
  useFlat,
  useResultShow,
  type Bubble,
} from './hooks';
import MatchView from './MatchView';
import RequestDialog from './RequestDialog';
import { Prompt } from './matchStyles';
import { useGameTrack } from './gameTrack';
import { useRoute } from './route';

export default function OnlineMatch({
  link,
  role,
  kind,
  name,
  resume,
  onExit,
  onReconnect,
}: {
  link: Conn;
  role: Role;
  /** 방장이 고른 게임 (상대는 방장의 start로 앎) */
  kind: GameId | null;
  name: string;
  /** 다시 연결: 끊기기 전 판 (방장은 이걸로 상대에게 기록을 보내 이어 둠) */
  resume?: Session | null;
  onExit: () => void;
  /** 끊긴 뒤 새 방으로 다시 연결 (지금 판을 넘김) */
  onReconnect: (s: Session) => void;
}) {
  // 세션은 ref에 두고 바꿀 때마다 다시 그림: 받은 메시지·내 행동을 한 번만 처리하고 보낼 것을 바로 보냄
  // (상태 함수 안에서 보내면 개발 모드에서 두 번 불려 메시지가 두 번 나감)
  const sRef = useRef<Session>(
    resume ?? newSession(role, role === 'host' ? kind : null)
  );
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const run = useCallback(
    (f: (s: Session) => Out) => {
      const r = f(sRef.current);
      sRef.current = r.s;
      r.send.forEach((m) => link.send(m));
      redraw();
    },
    [link]
  );
  const s = sRef.current;
  const [state, setState] = useState<LinkState>(link.state);
  const [flat, toggleFlat] = useFlat();

  // 대전 중에는 화면이 꺼지지 않게 (꺼지면 휴대폰 브라우저가 멈춰 연결이 끊김)
  useWakeLock();
  useEffect(() => {
    let prev = link.state;
    link.onState = (st) => {
      // 끊겼다 다시 이어지면 인사를 다시 보냄 → 방장이 기록으로 판을 맞춤 (끊긴 사이 못 간 수·요청도)
      if (st === 'open' && prev === 'unstable') link.send(hello(name));
      prev = st;
      setState(st);
    };
    // 듣기를 붙이기 전에 바뀐 상태도
    setState(link.state);
    link.listen((m) =>
      run((s) => {
        const r = receive(s, m);
        // 버그 추적: 상대 판본이 다름 (처음 한 번), 상대 수를 받았는데 판이 어긋나 맞추기를 함
        if (m.t === 'hello' && r.s.mismatch && !s.mismatch)
          track('net_mismatch', { role: s.role, peer_v: m.v });
        if (
          m.t === 'move' &&
          r.send.some((x) => x.t === 'sync' || x.t === 'syncReq')
        )
          track('net_desync', { role: s.role, game: s.kind });
        return r;
      })
    );
    link.send(hello(name));
    return () => {
      link.listen(null);
      link.onState = () => {};
    };
  }, [link, name, run]);

  // 상대가 두어 내 차례가 되면 짧게 진동 (휴대폰), 야구는 판 그림이 맞힌 순간에만
  const quiet = !!(s.kind && GAMES[s.kind].quietMoves);
  const mine = myTurn(s);
  const movesNow = s.game?.moves.length ?? 0;
  const lastBuzz = useRef(movesNow);
  useEffect(() => {
    if (mine && movesNow > lastBuzz.current && !quiet) buzz();
    lastBuzz.current = movesNow;
  }, [mine, movesNow, quiet]);

  // 판이 바뀔 때마다 저장 (새로 고침·끊김 뒤 다시 연결해 이어 두기)
  useEffect(() => saveOnline(s), [s]);

  const done = over(s);
  const [showResult, setShowResult] = useResultShow(
    `${done}|${s.round}`,
    !!s.resigned,
    s.kind ? GAMES[s.kind].resultDelay : undefined
  );
  // 알림은 잠깐 보였다 사라짐
  useEffect(() => {
    if (!s.notice) return;
    const t = setTimeout(() => run((s) => act(s, { t: 'dismiss' })), 2600);
    return () => clearTimeout(t);
  }, [s.notice, run]);
  // 새 채팅 글은 이름 옆 말풍선으로 잠깐
  const chat = useBubble(s.chat.at(-1), 3200);
  const said = (by: 'me' | 'peer'): Bubble | undefined =>
    chat?.by === by ? bubbleOf(chat.text, chat.at) : undefined;
  // 감정 표현도 이름표 위에 잠깐 (쪽마다 따로: 둘이 거의 같이 보내도 둘 다 보임)
  const myEmote = useBubble(s.emote.me, EMOTE_MS);
  const peerEmote = useBubble(s.emote.peer, EMOTE_MS);

  const me = mySide(s);
  const peerSide = (1 - me) as Side;
  const peer = s.peerName || L('상대', 'Opponent');
  const lost = state === 'closed' || state === 'failed';
  const shaky = state === 'unstable';
  // 잠깐 끊김이 20초 넘게 이어지면 (상대 브라우저가 갑자기 꺼진 경우 등) 기다리지 않고 새 방으로 다시 이을 수 있게
  const [longShaky, setLongShaky] = useState(false);
  useEffect(() => {
    setLongShaky(false);
    if (!shaky) return;
    const t = setTimeout(() => setLongShaky(true), 20_000);
    return () => clearTimeout(t);
  }, [shaky]);
  // 실제로 이어진 길 (같은 와이파이 직접 · 인터넷 직접 · 중계 · 서버로 연결)과 왕복 시간
  const route = useRoute(link, state === 'open');
  const routeText = route
    ? ` · ${
        route.kind === 'lan'
          ? L('같은 와이파이', 'Same Wi-Fi')
          : route.kind === 'direct'
            ? L('직접 연결', 'Direct')
            : route.kind === 'server'
              ? L('서버 연결', 'Server')
              : L('중계 연결', 'Relayed')
      }${route.rtt !== null ? ` ${route.rtt}ms` : ''}`
    : '';
  /** 지금 보낸 것이 상대에게 닿음 (끊긴 사이 보낸 것은 사라지니 단추를 막음) */
  const live = !lost && !shaky;
  const send = useCallback((a: Action) => run((s) => act(s, a)), [run]);
  const play = useCallback((i: number) => send({ t: 'place', i }), [send]);
  // 판 번호·시작이 바뀌면 함수도 새로: 판 그림이 새 판에 (또는 판이 시작된 뒤) 다시 알리게
  const tell = useCallback(
    (v: number) => send({ t: 'tell', v }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [send, s.round, s.started]
  );
  const g = s.game;
  const R = s.kind ? RULES[s.kind] : null;
  const k = s.kind ?? 'omok';
  const UI = GAMES[k];
  const winner = g && R ? R.winner(g) : null;
  useGameTrack({
    game: k,
    play: 'online',
    moves: s.started && g ? g.moves.length : -1,
    result: s.resigned
      ? s.resigned === 'me'
        ? 'lose'
        : 'win'
      : winner === null
        ? null
        : winner === 'draw'
          ? 'draw'
          : winner === me
            ? 'win'
            : 'lose',
  });
  const turn = g && R ? R.toMove(g) : 0;
  const playable = canMove(s) && !lost && !shaky;
  // 상대가 청한 걸 답하기 전에는 저절로 두지 않음 (두면 상대의 무르기 청을 거절한 셈이 됨)
  useAutoMove(R, g, playable && !s.ask, play);
  const undoable = useMemo(() => !!(R && g && canUndo(R, g, me)), [R, g, me]);

  const result = (() => {
    if (s.resigned)
      return s.resigned === 'me'
        ? { title: L('기권했어요', 'You resigned'), sub: '' }
        : {
            title: L('이겼어요', 'You won'),
            sub: L('상대가 기권했어요', 'Opponent resigned'),
          };
    if (winner === null || !g) return null;
    return {
      title:
        winner === 'draw'
          ? L('무승부', 'Draw')
          : winner === me
            ? L('이겼어요', 'You won')
            : L('졌어요', 'You lost'),
      sub: UI.reason(g),
    };
  })();

  const status = lost
    ? L('연결이 끊겼어요', 'Disconnected')
    : shaky
      ? L(
          '연결이 끊겼어요. 다시 연결하는 중…',
          'Connection lost. Reconnecting…'
        )
      : s.mismatch
        ? L(
            '상대와 버전이 달라요. 새로고침해 주세요',
            'Version mismatch. Please refresh'
          )
        : !s.started || !g || !R
          ? L('상대를 기다리는 중…', 'Waiting for opponent…')
          : done
            ? L('게임이 끝났어요', 'Game over')
            : UI.status
              ? UI.status(g, me)
              : mine
                ? `${myTurnText(k, R, me)}${UI.note(g)}`
                : L(`${peer} 차례`, `${peer}'s turn`);

  const asking = s.ask?.by === 'me';
  /** 내가 게임 바꾸기를 청해 답을 기다리는 중 */
  const switching = asking && s.ask?.what === 'rematch' && !!s.ask.game;
  const switchLabel = L('게임 바꾸자고 하는 중…', 'Switch requested…');
  /** 상대의 요청: 가운데 창으로 (답할 때까지 판을 막음) */
  const request =
    // 연결이 끊긴 동안은 안 띄움 (답이 가지 않고, 다시 연결 단추를 가리지 않게)
    s.ask?.by === 'peer' && live ? (
      <RequestDialog
        text={
          s.ask.game && s.ask.game !== s.kind
            ? L(
                `${josa(peer, '이가')} ${josa(gameName(s.ask.game), '으로')} 바꾸자고 해요${done ? '' : '. 지금 게임은 끝나요'}`,
                `${peer} wants to switch to ${gameName(s.ask.game)}${done ? '' : '. This game will end'}`
              )
            : s.ask.what === 'undo'
              ? L(
                  `${josa(peer, '이가')} 한 수 물러 달라고 해요`,
                  `${peer} wants to take back a move`
                )
              : L(
                  `${josa(peer, '이가')} 새 게임을 하자고 해요`,
                  `${peer} wants a new game`
                )
        }
        onReply={(ok) => send({ t: 'reply', ok })}
      />
    ) : null;

  const sideOf = (x: Side) => (s.kind ? sideName(s.kind, x) : '?');
  return (
    <>
      <MatchView
        kind={k}
        pending={!s.kind}
        mode={
          (role === 'host'
            ? L('온라인 · 방장', 'Online · Host')
            : L('온라인', 'Online')) + routeText
        }
        onExit={onExit}
        online={lost ? 'off' : 'on'}
        players={[
          {
            icon: s.kind ? UI.icon(me) : '',
            name: L(`나(${sideOf(me)})`, `You (${sideOf(me)})`),
            active: s.started && !done && (!!UI.together || turn === me),
            bubble: said('me'),
            emote: emotePop(myEmote),
            ...(g ? UI.took?.(g, me) : {}),
          },
          {
            icon: s.kind ? UI.icon(peerSide) : '',
            name: `${peer} (${sideOf(peerSide)})`,
            active: s.started && !done && (!!UI.together || turn !== me),
            bubble: said('peer'),
            emote: emotePop(peerEmote),
            ...(g ? UI.took?.(g, peerSide) : {}),
          },
        ]}
        status={status}
        notice={s.notice && tr(s.notice)}
        prompt={
          lost || (longShaky && s.started) ? (
            <Prompt role="alert">
              <span>
                {lost && !s.started
                  ? L('연결이 끊겼어요', 'Disconnected')
                  : lost
                    ? L(
                        '게임은 저장돼 있어요. 새 방으로 다시 연결하면 이어서 할 수 있어요',
                        'The game is saved. Reconnect in a new room to continue.'
                      )
                    : L(
                        '연결이 계속 안 돼요. 더 기다리거나 새 방으로 다시 연결해 주세요. 게임은 저장돼 있어요',
                        'Still disconnected. Keep waiting or reconnect in a new room. The game is saved.'
                      )}
              </span>
              {s.started && (
                <Button $tone="ice" onClick={() => onReconnect(s)}>
                  {L('다시 연결', 'Reconnect')}
                </Button>
              )}
            </Prompt>
          ) : null
        }
        board={
          g ? (
            <UI.Board
              game={g}
              playable={playable}
              me={me}
              hotSeat={false}
              flat={flat}
              onMove={play}
              peer={peerTell(s)}
              onTell={tell}
            />
          ) : null
        }
        flat={{ on: flat, toggle: toggleFlat }}
        extra={{
          enabled:
            !!UI.extra &&
            !!R &&
            !!g &&
            playable &&
            R.play(g, UI.extra.move) !== null,
          onPress: () => UI.extra && play(UI.extra.move),
        }}
        actions={
          UI.noUndo ? null : (
            <Button
              disabled={!live || done || !!s.ask || !undoable}
              onClick={() => send({ t: 'ask', what: 'undo' })}
            >
              {asking && s.ask?.what === 'undo'
                ? L('대답 기다리는 중…', 'Undo requested…')
                : L('무르기', 'Undo')}
            </Button>
          )
        }
        newGame={{
          label:
            asking && s.ask?.what === 'rematch' && !switching
              ? L('대답 기다리는 중…', 'New game requested…')
              : L('새 게임', 'New game'),
          enabled: live && !s.ask && s.started,
          ask: done
            ? null
            : L(
                '새 게임을 하자고 할까요? 상대가 받으면 지금 게임은 끝나요',
                'Ask for a new game? If your opponent accepts, this game ends.'
              ),
          onNew: () => send({ t: 'ask', what: 'rematch' }),
        }}
        switchGame={{
          label: switching ? switchLabel : L('다른 게임', 'Other game'),
          enabled: live && !s.ask && s.started,
          ask: done
            ? null
            : (k) =>
                L(
                  `${josa(gameName(k), '으로')} 바꾸자고 할까요? 상대가 받으면 지금 게임은 끝나요`,
                  `Ask to switch to ${gameName(k)}? If your opponent accepts, this game ends.`
                ),
          onPick: (k) => send({ t: 'ask', what: 'rematch', game: k }),
        }}
        resign={{
          enabled: live && !done && s.started,
          onResign: () => send({ t: 'resign' }),
        }}
        chat={
          <Chat
            log={s.chat}
            peer={peer}
            disabled={!live}
            onSend={(text) => send({ t: 'chat', text })}
          />
        }
        emotes={
          <Emotes disabled={!live} onPick={(id) => send({ t: 'emote', id })} />
        }
        result={
          result && showResult && !lost
            ? {
                ...result,
                again: {
                  label: switching
                    ? switchLabel
                    : asking
                      ? L('대답 기다리는 중…', 'New game requested…')
                      : L('한 게임 더(순서 바꿔서)', 'Rematch (swap sides)'),
                  disabled: !!s.ask,
                  onClick: () => send({ t: 'ask', what: 'rematch' }),
                },
                onView: () => setShowResult(false),
              }
            : null
        }
      />
      {request}
    </>
  );
}
