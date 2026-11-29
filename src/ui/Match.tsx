/*
 * 대전 화면: 컴퓨터와 (AiMatch)·한 화면 2인 (LocalMatch)·온라인 (OnlineMatch)이 같은 모양 (MatchView)을 씀
 * 게임 (오목·체스)마다 다른 것은 판 (GameBoard)·규칙 (RULES)·컴퓨터 (cpuMove)·쪽 그림 (sideIcon)
 * 위: 두 사람 (차례인 쪽 강조), 가운데: 판, 아래: 무르기·새 판·시점·기권·감정 표현
 */
import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import styled, { keyframes } from 'styled-components';
import { captured, inCheck, type Chess, type Kind } from '../games/chess';
import { think } from '../games/cpu';
import type { Omok } from '../games/omok';
import type { Level } from '../games/omokAi';
import {
  RULES,
  undoMoves,
  type AnyGame,
  type GameId,
  type Side,
} from '../games/rules';
import type { Link, LinkState } from '../net/link';
import { EMOTES } from '../net/protocol';
import {
  act,
  canMove,
  hello,
  mySide,
  myTurn,
  newSession,
  over,
  receive,
  type Action,
  type Out,
  type Role,
  type Session,
} from '../net/session';
import {
  loadFlat,
  loadLocal,
  saveAi,
  saveFlat,
  saveLocal,
  saveOnline,
} from './store';
import Board from './Board';
import JanggiBoard from './JanggiBoard';
import { janggiIcon } from './janggiPixel';
import {
  VALUE as JVALUE,
  captured as janggiCaptured,
  inCheck as janggiCheck,
  settingUp,
  type Janggi,
  type Kind as JKind,
  type Piece as JPiece,
} from '../games/janggi';
import ChessBoard from './ChessBoard';
import { kingIcon, pieceIcon } from './chessPixel';
import { buzz, stoneIcon } from './pixel';
import { useConfirm } from './Confirm';
import { Button, C, PHONE, panel, pixelBox } from './theme';

/** 쪽 그림 (오목: 흑·백 돌, 체스: 백·흑 킹, 장기: 초·한 궁) */
const sideIcon = (kind: GameId, side: Side) =>
  kind === 'omok'
    ? stoneIcon(side === 0 ? 'black' : 'white')
    : kind === 'janggi'
      ? janggiIcon(side === 0 ? 'K' : 'k')
      : kingIcon(side === 0 ? 'w' : 'b');

/** 판이 끝난 까닭 (체스: 체크메이트·스테일메이트 …, 장기: 외통·빅장·점수) */
function reasonOf(kind: GameId, g: AnyGame) {
  if (kind === 'chess') return (g as Chess).reason ?? '';
  if (kind !== 'janggi') return '';
  const j = g as Janggi;
  return j.score
    ? `${j.reason} · 초 ${j.score[0]} : 한 ${j.score[1]}`
    : (j.reason ?? '');
}

/** 상태 글 뒤에 붙는 장군·체크 */
function checkNote(kind: GameId, g: AnyGame) {
  if (kind === 'chess')
    return !(g as Chess).result && inCheck(g as Chess) ? ' · 체크!' : '';
  if (kind === 'janggi') {
    const j = g as Janggi;
    if (settingUp(j)) return ' · 상차림';
    return !j.result && janggiCheck(j) ? ' · 장군!' : '';
  }
  return '';
}

const WORTH: Record<Kind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** 체스·장기: 이 쪽이 잡은 기물 그림 (비싼 것부터)과 기물 점수 차 (앞설 때만) */
function took(
  kind: GameId,
  g: AnyGame,
  side: Side
): { took?: string[]; lead?: number } {
  if (kind === 'janggi') {
    const lost = janggiCaptured(g as Janggi);
    const mine = side === 0 ? lost.h : lost.c;
    const theirs = side === 0 ? lost.c : lost.h;
    const sum = (l: JKind[]) => l.reduce((a, k) => a + JVALUE[k], 0);
    const lead = sum(mine) - sum(theirs);
    return {
      took: mine.map((k) =>
        janggiIcon((side === 0 ? k : k.toUpperCase()) as JPiece)
      ),
      lead: lead > 0 ? lead : undefined,
    };
  }
  if (kind !== 'chess') return {};
  const lost = captured(g as Chess);
  const mine = side === 0 ? lost.b : lost.w;
  const theirs = side === 0 ? lost.w : lost.b;
  const sum = (l: Kind[]) => l.reduce((a, k) => a + WORTH[k], 0);
  const lead = sum(mine) - sum(theirs);
  return {
    took: mine.map((k) => pieceIcon(side === 0 ? 'b' : 'w', k)),
    lead: lead > 0 ? lead : undefined,
  };
}

/** 게임마다 판 */
function GameBoard({
  kind,
  game,
  playable,
  me,
  onMove,
  flat,
  anySide = false,
}: {
  kind: GameId;
  game: AnyGame;
  playable: boolean;
  /** 움직일 수 있는 쪽 (체스: 고를 수 있는 기물 색, 판 방향) */
  me: Side;
  onMove: (m: number) => void;
  flat: boolean;
  /** 한 화면 2인: 지금 차례인 쪽 기물을 고름 (판은 백이 아래로 고정) */
  anySide?: boolean;
}) {
  if (kind === 'janggi')
    return (
      <JanggiBoard
        game={game as Janggi}
        playable={playable}
        me={anySide ? (game as Janggi).turn : me === 0 ? 'c' : 'h'}
        onMove={onMove}
        flat={flat}
        flip={!anySide && me === 1}
      />
    );
  if (kind === 'omok')
    return (
      <Board
        game={game as Omok}
        playable={playable}
        onPlace={onMove}
        flat={flat}
      />
    );
  return (
    <ChessBoard
      game={game as Chess}
      playable={playable}
      me={anySide ? (game as Chess).turn : me === 0 ? 'w' : 'b'}
      onMove={onMove}
      flat={flat}
      flip={!anySide && me === 1}
    />
  );
}

/** 시점 (기울임·위에서) 기억 */
function useFlat() {
  const [flat, setFlat] = useState(loadFlat);
  const toggle = () =>
    setFlat((f) => {
      saveFlat(!f);
      return !f;
    });
  return [flat, toggle] as const;
}

/**
 * 결과 창 보이기: 판이 끝나는 순간에는 1.6초 늦게 (얼음 연출·체크메이트 글을 먼저 보게)
 * 새로 고침으로 끝난 판을 불러왔을 때는 바로
 */
function useResultShow(sig: string, instant = false) {
  const [show, setShow] = useState(true);
  const prev = useRef(sig);
  useEffect(() => {
    if (prev.current === sig) return;
    prev.current = sig;
    // 기권은 볼 연출이 없으니 바로
    if (instant) return setShow(true);
    setShow(false);
    const t = setTimeout(() => setShow(true), 1600);
    return () => clearTimeout(t);
  }, [sig, instant]);
  return [show, setShow] as const;
}

/* ---------- 컴퓨터와 ---------- */

const LEVEL_NAME: Record<Level, string> = {
  easy: '쉬움',
  normal: '보통',
  hard: '어려움',
};

export function AiMatch({
  kind,
  level,
  resume,
  onExit,
}: {
  kind: GameId;
  level: Level;
  /** 이어서 둘 판 (새로 고침 전에 두던 판) */
  resume?: { me: Side; game: AnyGame };
  onExit: () => void;
}) {
  const R = RULES[kind];
  const [game, setGame] = useState<AnyGame>(() => resume?.game ?? R.init());
  /** 내 쪽 (새 판마다 바뀜, 첫 판은 내가 먼저) */
  const [me, setMe] = useState<Side>(resume?.me ?? 0);
  const [flat, toggleFlat] = useFlat();
  const winner = R.winner(game);
  const [showResult, setShowResult] = useResultShow(`${winner}`);
  const cpuTurn = winner === null && R.toMove(game) !== me;

  // 둘 때마다 저장 (새로 고침해도 이 판으로)
  useEffect(() => saveAi({ kind, level, me, game }), [kind, level, me, game]);

  // 컴퓨터 차례: 잠깐 생각하는 듯 기다렸다가 둠 (그사이 무르기·새 판을 하면 그 수는 버림)
  useEffect(() => {
    if (!cpuTurn) return;
    let alive = true;
    const started = performance.now();
    const wait = kind === 'omok' ? 380 + Math.random() * 320 : 300;
    think(kind, game, level).then((m) => {
      const t = setTimeout(
        () => {
          if (!alive) return;
          setGame((g) => (g === game ? (R.play(g, m) ?? g) : g));
          buzz();
        },
        Math.max(0, wait - (performance.now() - started))
      );
      if (!alive) clearTimeout(t);
    });
    return () => {
      alive = false;
    };
  }, [cpuTurn, game, level, kind, R]);

  const rematch = () => {
    setMe((m) => (1 - m) as Side);
    setGame(R.init());
  };
  // 무르기: 컴퓨터 수까지 물러 다시 내 차례로
  const takeBack = () =>
    setGame((g) => {
      const n = R.toMove(g) === me || R.winner(g) === me ? 2 : 1;
      return undoMoves(R, g, Math.min(n, g.moves.length - me));
    });
  const myMoves = game.moves.filter((_, k) => k % 2 === me).length;
  const cpu = (1 - me) as Side;

  const result =
    winner === null
      ? null
      : {
          title:
            winner === 'draw'
              ? '무승부'
              : winner === me
                ? '이겼어요'
                : '졌어요',
          sub: reasonOf(kind, game),
        };

  return (
    <MatchView
      kind={kind}
      mode={`컴퓨터 · ${LEVEL_NAME[level]}`}
      onExit={onExit}
      players={[
        {
          icon: sideIcon(kind, me),
          name: `나 (${R.sides[me]})`,
          active: winner === null && !cpuTurn,
        },
        {
          icon: sideIcon(kind, cpu),
          name: `컴퓨터 (${R.sides[cpu]})`,
          active: cpuTurn,
        },
      ]}
      status={
        winner !== null
          ? '판이 끝났어요'
          : cpuTurn
            ? '컴퓨터가 생각하는 중…'
            : `내 차례 (${R.sides[me]})${checkNote(kind, game)}`
      }
      board={
        <GameBoard
          kind={kind}
          game={game}
          playable={winner === null && !cpuTurn}
          me={me}
          onMove={(m) =>
            setGame((g) => (R.toMove(g) === me ? (R.play(g, m) ?? g) : g))
          }
          flat={flat}
        />
      }
      actions={() => (
        <>
          <Button disabled={!myMoves} onClick={takeBack}>
            무르기
          </Button>
          <Button disabled={!game.moves.length} onClick={rematch}>
            새 판
          </Button>
          <Button onClick={toggleFlat}>{flat ? '3D 보기' : '평면 보기'}</Button>
        </>
      )}
      result={
        result && showResult
          ? {
              ...result,
              actions: (
                <>
                  <Button $tone="ice" onClick={rematch}>
                    한 판 더
                  </Button>
                  <Button onClick={() => setShowResult(false)}>판 보기</Button>
                </>
              ),
            }
          : null
      }
    />
  );
}

/* ---------- 한 화면 2인 ---------- */

export function LocalMatch({
  kind,
  onExit,
}: {
  kind: GameId;
  onExit: () => void;
}) {
  const R = RULES[kind];
  // 게임마다 두던 판을 이어 둠
  const [game, setGame] = useState<AnyGame>(() => loadLocal(kind) ?? R.init());
  useEffect(() => saveLocal(kind, game), [kind, game]);
  const [flat, toggleFlat] = useFlat();
  const winner = R.winner(game);
  const [showResult, setShowResult] = useResultShow(`${winner}`);
  const turn = R.toMove(game);

  const result =
    winner === null
      ? null
      : {
          title: winner === 'draw' ? '무승부' : `${R.sides[winner]} 승리`,
          sub: reasonOf(kind, game),
        };

  return (
    <MatchView
      kind={kind}
      mode="한 화면 2인"
      onExit={onExit}
      players={([0, 1] as Side[]).map((side) => ({
        icon: sideIcon(kind, side),
        name: R.sides[side],
        active: winner === null && turn === side,
        ...took(kind, game, side),
      }))}
      status={
        winner !== null
          ? '판이 끝났어요'
          : `${R.sides[turn]} 차례${checkNote(kind, game)}`
      }
      board={
        <GameBoard
          kind={kind}
          game={game}
          playable={winner === null}
          me={kind === 'chess' ? 0 : turn}
          onMove={(m) => setGame((g) => R.play(g, m) ?? g)}
          flat={flat}
          anySide
        />
      }
      actions={() => (
        <>
          <Button
            disabled={!game.moves.length}
            onClick={() => setGame((g) => undoMoves(R, g, 1))}
          >
            무르기
          </Button>
          <Button
            disabled={!game.moves.length}
            onClick={() => setGame(R.init())}
          >
            새 판
          </Button>
          <Button onClick={toggleFlat}>{flat ? '3D 보기' : '평면 보기'}</Button>
        </>
      )}
      result={
        result && showResult
          ? {
              ...result,
              actions: (
                <>
                  <Button $tone="ice" onClick={() => setGame(R.init())}>
                    한 판 더
                  </Button>
                  <Button onClick={() => setShowResult(false)}>판 보기</Button>
                </>
              ),
            }
          : null
      }
    />
  );
}

/* ---------- 온라인 ---------- */

export function OnlineMatch({
  link,
  role,
  kind,
  name,
  resume,
  onExit,
  onReconnect,
}: {
  link: Link;
  role: Role;
  /** 방장이 고른 게임 (상대는 방장의 start로 앎) */
  kind: GameId | null;
  name: string;
  /** 다시 연결: 끊기기 전 판 (방장은 이걸로 상대에게 기록을 보내 이어 둠) */
  resume?: Session | null;
  onExit: () => void;
  /** 끊긴 뒤 새 코드로 다시 연결 (지금 판을 넘김) */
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

  useEffect(() => {
    link.onState = setState;
    link.listen((m) => run((s) => receive(s, m)));
    link.send(hello(name));
    return () => {
      link.listen(null);
      link.onState = () => {};
    };
  }, [link, name, run]);

  // 상대가 두어 내 차례가 되면 짧게 진동 (휴대폰)
  const mine = myTurn(s);
  const movesNow = s.game?.moves.length ?? 0;
  const lastBuzz = useRef(movesNow);
  useEffect(() => {
    if (mine && movesNow > lastBuzz.current) buzz();
    lastBuzz.current = movesNow;
  }, [mine, movesNow]);

  // 판이 바뀔 때마다 저장 (새로 고침·끊김 뒤 다시 연결해 이어 두기)
  useEffect(
    () => saveOnline(s),
    [s.game, s.round, s.resigned, s.started, s.peerName, s]
  );

  const done = over(s);
  const [showResult, setShowResult] = useResultShow(
    `${done}|${s.round}`,
    !!s.resigned
  );
  // 알림·감정 표현은 잠깐 보였다 사라짐
  useEffect(() => {
    if (!s.notice) return;
    const t = setTimeout(() => run((s) => act(s, { t: 'dismiss' })), 2600);
    return () => clearTimeout(t);
  }, [s.notice, run]);
  const [emote, setEmote] = useState<Session['emote']>(null);
  useEffect(() => {
    if (!s.emote) return;
    setEmote(s.emote);
    const t = setTimeout(() => setEmote(null), 2200);
    return () => clearTimeout(t);
  }, [s.emote]);

  const me = mySide(s);
  const peerSide = (1 - me) as Side;
  const peer = s.peerName || '상대';
  const lost = state === 'closed' || state === 'failed';
  const shaky = state === 'unstable';
  const send = (a: Action) => run((s) => act(s, a));
  const g = s.game;
  const R = s.kind ? RULES[s.kind] : null;
  const k = s.kind ?? 'omok';
  const winner = g && R ? R.winner(g) : null;
  const turn = g && R ? R.toMove(g) : 0;

  const result = (() => {
    if (s.resigned)
      return s.resigned === 'me'
        ? { title: '기권했어요', sub: '' }
        : { title: '이겼어요', sub: '상대 기권' };
    if (winner === null || !g) return null;
    if (winner === 'draw') return { title: '무승부', sub: reasonOf(k, g) };
    return {
      title: winner === me ? '이겼어요' : '졌어요',
      sub: reasonOf(k, g),
    };
  })();

  const status = lost
    ? '연결이 끊겼어요'
    : shaky
      ? '연결이 불안정해요… (다시 이어지면 계속)'
      : s.mismatch
        ? '판본이 달라요. 새로 고침해 주세요'
        : !s.started || !g || !R
          ? '상대를 기다리는 중…'
          : done
            ? '판이 끝났어요'
            : myTurn(s)
              ? `내 차례 (${R.sides[me]})${checkNote(k, g)}`
              : `${peer} 차례`;

  const asking = s.ask?.by === 'me';
  const prompt =
    s.ask?.by === 'peer' ? (
      <Prompt role="alertdialog" aria-label="상대의 요청">
        <span>
          {peer}이(가) {s.ask.what === 'undo' ? '무르기를' : '새 판을'} 청했어요
        </span>
        <Button $tone="ice" onClick={() => send({ t: 'reply', ok: true })}>
          받기
        </Button>
        <Button onClick={() => send({ t: 'reply', ok: false })}>거절</Button>
      </Prompt>
    ) : null;

  const sides = R?.sides ?? ['?', '?'];
  return (
    <MatchView
      kind={k}
      mode={role === 'host' ? '온라인 · 방장' : '온라인'}
      onExit={onExit}
      online={lost ? 'off' : 'on'}
      players={[
        {
          icon: sideIcon(k, me),
          name: `나 (${sides[me]})`,
          active: s.started && !done && turn === me,
        },
        {
          icon: sideIcon(k, peerSide),
          name: `${peer} (${sides[peerSide]})`,
          active: s.started && !done && turn !== me,
          emote: emote?.by === 'peer' ? emote.id : undefined,
          ...(g ? took(k, g, peerSide) : {}),
        },
      ]}
      myEmote={emote?.by === 'me' ? emote.id : undefined}
      status={status}
      notice={s.notice}
      prompt={
        lost ? (
          <Prompt role="alert">
            <span>
              {s.started
                ? '판은 저장돼 있어요. 새 코드로 다시 연결하면 이어서 둬요'
                : '연결이 끊겼어요'}
            </span>
            {s.started && (
              <Button $tone="ice" onClick={() => onReconnect(s)}>
                다시 연결
              </Button>
            )}
          </Prompt>
        ) : (
          prompt
        )
      }
      board={
        g && s.kind ? (
          <GameBoard
            kind={s.kind}
            game={g}
            playable={canMove(s) && !lost && !shaky}
            me={me}
            onMove={(i) => send({ t: 'place', i })}
            flat={flat}
          />
        ) : null
      }
      actions={(ask) => (
        <>
          <Button
            disabled={lost || done || !!s.ask || !g?.moves.length}
            onClick={() => send({ t: 'ask', what: 'undo' })}
          >
            {asking && s.ask?.what === 'undo' ? '무르기 청함…' : '무르기'}
          </Button>
          <Button
            disabled={lost || !!s.ask || !s.started}
            onClick={() => send({ t: 'ask', what: 'rematch' })}
          >
            {asking && s.ask?.what === 'rematch' ? '새 판 청함…' : '새 판'}
          </Button>
          <Button onClick={toggleFlat}>{flat ? '3D 보기' : '평면 보기'}</Button>
          <Button
            $tone="red"
            disabled={lost || done || !s.started}
            onClick={async () =>
              (await ask('기권할까요?', '기권', true)) && send({ t: 'resign' })
            }
          >
            기권
          </Button>
        </>
      )}
      emotes={
        !lost && s.started ? (
          <div className="emotes" aria-label="감정 표현">
            {EMOTES.map((id) => (
              <button key={id} onClick={() => send({ t: 'emote', id })}>
                {id}
              </button>
            ))}
          </div>
        ) : null
      }
      result={
        result && showResult && !lost
          ? {
              ...result,
              actions: (
                <>
                  <Button
                    $tone="ice"
                    disabled={lost || !!s.ask}
                    onClick={() => send({ t: 'ask', what: 'rematch' })}
                  >
                    {asking ? '새 판 청함…' : '한 판 더 (순서 바꿔서)'}
                  </Button>
                  <Button onClick={() => setShowResult(false)}>판 보기</Button>
                </>
              ),
              prompt,
            }
          : null
      }
    />
  );
}

/* ---------- 모양 ---------- */

type Player = {
  icon: string;
  name: string;
  active: boolean;
  emote?: string;
  /** 체스: 이 사람이 잡은 기물 그림들, 기물 점수 차 (앞서면 +n) */
  took?: string[];
  lead?: number;
};

function MatchView({
  kind,
  mode,
  onExit,
  online,
  players,
  myEmote,
  status,
  notice,
  prompt,
  board,
  actions,
  emotes,
  result,
}: {
  kind: GameId;
  mode: string;
  onExit: () => void;
  online?: 'on' | 'off';
  players: Player[];
  myEmote?: string;
  status: string;
  notice?: string | null;
  prompt?: ReactNode;
  board: ReactNode;
  /** 아래 단추들 (확인 창이 필요한 단추는 ask로) */
  actions: (
    ask: (text: string, ok?: string, danger?: boolean) => Promise<boolean>
  ) => ReactNode;
  emotes?: ReactNode;
  result: {
    title: string;
    sub: string;
    actions: ReactNode;
    prompt?: ReactNode;
  } | null;
}) {
  const [dialog, ask] = useConfirm();
  const leave = async () => {
    if (
      online !== 'on' ||
      (await ask('대전에서 나갈까요? 연결이 끊겨요', '나가기', true))
    )
      onExit();
  };
  return (
    <Wrap>
      <section className="side">
        <Top>
          <Button onClick={leave} aria-label="나가기">
            ←
          </Button>
          <div className="title">
            <b>{RULES[kind].name}</b>
            <small>
              {online && <i className="dot" data-on={online === 'on'} />}
              {mode}
            </small>
          </div>
        </Top>

        <Players>
          {players.map((p, k) => (
            <div key={k} className="p" data-active={p.active}>
              <img className="chip" src={p.icon} alt="" />
              <div className="who">
                <span>{p.name}</span>
                {(p.took?.length || p.lead) && (
                  <span
                    className="took"
                    aria-label={`잡은 기물 ${p.took?.length ?? 0}개`}
                  >
                    {p.took?.map((src, j) => (
                      <img key={j} src={src} alt="" />
                    ))}
                    {!!p.lead && <b>+{p.lead}</b>}
                  </span>
                )}
              </div>
              {(k === 0 ? myEmote : p.emote) && (
                <em key={k === 0 ? myEmote : p.emote}>
                  {k === 0 ? myEmote : p.emote}
                </em>
              )}
            </div>
          ))}
        </Players>

        <p className="status" role="status">
          {status}
        </p>
        {notice && <p className="notice">{notice}</p>}
        {!result && prompt}
      </section>

      <section className="stage">{board}</section>

      <section className="bar">
        <Actions>{actions(ask)}</Actions>
        {emotes}
      </section>

      {result && (
        <Result role="dialog" aria-label={result.title}>
          <div className="card">
            <h2>{result.title}</h2>
            {result.sub && <p>{result.sub}</p>}
            {result.prompt}
            <div className="row">{result.actions}</div>
          </div>
        </Result>
      )}
      {dialog}
    </Wrap>
  );
}

const pop = keyframes`
  0% { opacity: 0; transform: translate(-50%, 0.3em) scale(0.9); }
  15%, 85% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -0.3em); }
`;
const rise = keyframes`
  from { opacity: 0; transform: translateY(0.6em); }
  to { opacity: 1; transform: none; }
`;

const Wrap = styled.main`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  min-height: 100dvh;
  padding: max(0.8em, env(safe-area-inset-top)) 0.8em 0;
  overflow-x: hidden;
  user-select: none;

  .side,
  .bar {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    width: min(40rem, 100%);
  }
  /* 판: 남은 자리 가운데 */
  .stage {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
  }
  /* 단추 줄: 아래 (휴대폰은 화면 아래에 붙여 엄지로) */
  .bar {
    padding-bottom: max(1em, env(safe-area-inset-bottom));
  }
  ${PHONE} {
    .bar {
      position: sticky;
      bottom: 0;
      z-index: 5;
      padding-top: 0.5em;
      background: ${C.bg};
    }
  }
  /* 휴대폰 가로: 판은 왼쪽, 나머지는 오른쪽 */
  @media (orientation: landscape) and (max-height: 540px) {
    display: grid;
    grid-template-columns: 1fr minmax(14rem, 38%);
    grid-template-rows: auto 1fr;
    grid-template-areas: 'stage side' 'stage bar';
    align-items: start;
    padding: max(0.5em, env(safe-area-inset-top))
      max(0.8em, env(safe-area-inset-right)) 0.5em
      max(0.8em, env(safe-area-inset-left));
    .side {
      grid-area: side;
      width: 100%;
    }
    .stage {
      grid-area: stage;
      height: 100%;
    }
    .bar {
      grid-area: bar;
      position: static;
      width: 100%;
      align-self: end;
    }
  }

  .status {
    margin: 0;
    font-size: 0.95em;
    font-weight: 650;
    color: ${C.ice};
  }
  .notice {
    margin: 0;
    padding: 0.4em 0.8em;
    font-size: 0.85em;
    color: ${C.sub};
    background: ${C.panelDeep};
  }
  .emotes {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.35em;
    button {
      padding: 0.35em 0.75em;
      border: 0;
      font-size: 0.8em;
      cursor: pointer;
      color: ${C.sub};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
      &:hover {
        color: ${C.text};
      }
    }
  }
`;

const Top = styled.header`
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: min(40rem, 100%);

  .title {
    display: flex;
    flex-direction: column;
    b {
      font-size: 1.15em;
    }
    small {
      display: flex;
      align-items: center;
      gap: 0.35em;
      font-size: 0.75em;
      color: ${C.sub};
    }
  }
  .dot {
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: ${C.red};
  }
  .dot[data-on='true'] {
    background: #5fd39a;
  }
`;

const Players = styled.div`
  display: flex;
  gap: 0.5em;
  width: min(40rem, 100%);

  .p {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.55em;
    min-width: 0;
    padding: 0.6em 0.8em;
    ${panel}
    color: ${C.sub};
    transition:
      box-shadow 0.2s,
      color 0.2s;
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    > span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  /* 잡은 기물: 작은 그림 줄 + 점수 차 */
  .took {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1px;
    min-height: 14px;
    img {
      height: 14px;
      width: auto;
      image-rendering: pixelated;
    }
    b {
      margin-left: 4px;
      font-weight: 400;
      font-size: 0.8em;
      color: ${C.ice};
    }
  }
  .p[data-active='true'] {
    color: ${C.text};
    background: #15305a;
    ${pixelBox(C.accent)}
  }
  .chip {
    flex-shrink: 0;
    width: auto;
    height: 22px;
    image-rendering: pixelated;
  }
  em {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 0.3em);
    z-index: 5;
    padding: 0.3em 0.7em;
    font-style: normal;
    font-size: 0.85em;
    white-space: nowrap;
    color: ${C.ink};
    background: ${C.ice};
    animation: ${pop} 2.2s ease forwards;
    pointer-events: none;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5em;

  ${PHONE} {
    width: 100%;
    > * {
      flex: 1;
      padding: 0 0.6em;
    }
  }
`;

const Prompt = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5em;
  padding: 0.5em 0.6em 0.5em 1em;
  background: ${C.panel};
  ${pixelBox(C.accent)}
  span {
    font-size: 0.9em;
  }
`;

const Result = styled.div`
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1em;
  background: rgba(6, 11, 22, 0.55);

  .card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    min-width: min(20rem, 100%);
    padding: 1.6em 1.4em 1.3em;
    text-align: center;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, '#040a16')}
    animation: ${rise} 0.3s ease-out;
  }
  h2 {
    margin: 0;
    font-size: 2em;
    font-weight: 400;
    color: ${C.ice};
  }
  p {
    margin: 0 0 0.5em;
    color: ${C.sub};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5em;
  }
`;
