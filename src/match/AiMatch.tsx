/*
 * 컴퓨터와: 고른 쪽 (무작위면 판마다)으로 두고, 컴퓨터 차례면 잠깐 생각하는 듯 기다렸다가 둠
 * 둘 때마다 저장 (새로 고침해도 이 판으로), 무르기는 내 마지막 수와 그 뒤 컴퓨터 수까지
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { stopThinking, think } from '../engine/cpu';
import { useHold } from './hold';
import type { Level } from '../games/omok/ai';
import {
  RULES,
  canUndo,
  undoFor,
  type AnyGame,
  type GameId,
  type Side,
} from '../games/rules';
import Chat from './Chat';
import { GAMES, levelName, sideName } from '../games/registry';
import { L } from '../app/i18n';
import { buzz } from '../engine/pixel';
import { saveAi, type SidePick } from '../app/store';
import { Button } from '../app/theme';
import {
  myTurnText,
  useAutoMove,
  useFlat,
  useLocalChat,
  useLocalEmotes,
  useResultShow,
} from './hooks';
import Emotes from './Emotes';
import { useGameTrack } from './gameTrack';
import MatchView from './MatchView';

export default function AiMatch({
  kind,
  level,
  side = 0,
  resume,
  onExit,
}: {
  kind: GameId;
  level: Level;
  /** 고른 내 쪽 (0 선공, 1 후공, 무작위면 판마다 정함) */
  side?: SidePick;
  /** 이어서 둘 판 (새로 고침 전에 두던 판) */
  resume?: { me: Side; game: AnyGame };
  onExit: () => void;
}) {
  const chat = useLocalChat();
  const emote = useLocalEmotes();
  const R = RULES[kind];
  const UI = GAMES[kind];
  const pickSide = () =>
    side === 'random' ? ((Math.random() < 0.5 ? 0 : 1) as Side) : side;
  const [game, setGame] = useState<AnyGame>(() => resume?.game ?? R.init());
  const [me, setMe] = useState<Side>(() => resume?.me ?? pickSide());
  const [flat, toggleFlat] = useFlat();
  const winner = R.winner(game);
  useGameTrack({
    game: kind,
    play: 'ai',
    level,
    moves: game.moves.length,
    result:
      winner === null
        ? null
        : winner === 'draw'
          ? 'draw'
          : winner === me
            ? 'win'
            : 'lose',
  });
  const [showResult, setShowResult] = useResultShow(
    `${winner}`,
    false,
    GAMES[kind].resultDelay
  );
  const myTurn = winner === null && R.toMove(game) === me;
  // 판 그림이 멈춰 두면 (야구: 시작 전 선수 고르기) 기다림
  const hold = useHold();
  const cpuTurn = winner === null && !myTurn && !hold;
  const cpu = (1 - me) as Side;

  useEffect(() => saveAi({ kind, level, me, game }), [kind, level, me, game]);

  // 컴퓨터 차례: 잠깐 생각하는 듯 기다렸다가 둠 (그사이 무르기·새 판을 하면 그 수는 버림)
  useEffect(() => {
    if (!cpuTurn) return;
    let alive = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const started = performance.now();
    const wait = UI.cpuDelay(game);
    think(kind, game, level).then((m) => {
      if (!alive) return;
      t = setTimeout(
        () => {
          // 컴퓨터가 둘 수 없는 수를 내면 (일어나면 안 되지만) 둘 수 있는 첫 수로: 판이 멈추지 않게
          setGame((g) =>
            g === game ? (R.play(g, m) ?? R.play(g, R.legal(g)[0]) ?? g) : g
          );
          if (!UI.quietMoves) buzz();
        },
        Math.max(0, wait - (performance.now() - started))
      );
    });
    return () => {
      alive = false;
      clearTimeout(t);
      stopThinking();
    };
  }, [cpuTurn, game, level, kind, R, UI]);

  /** 내 수 (내 차례일 때만, 받지 않는 수는 버림) */
  const play = useCallback(
    (m: number) =>
      setGame((g) => (R.toMove(g) === me ? (R.play(g, m) ?? g) : g)),
    [R, me]
  );
  useAutoMove(R, game, myTurn, play);

  const rematch = () => {
    setMe(pickSide());
    setGame(R.init());
  };
  const undoable = useMemo(() => canUndo(R, game, me), [R, game, me]);
  const extraOk = useMemo(
    () => !!UI.extra && myTurn && R.play(game, UI.extra.move) !== null,
    [UI, R, game, myTurn]
  );

  return (
    <MatchView
      kind={kind}
      mode={L(`컴퓨터 · ${levelName(level)}`, `Computer · ${levelName(level)}`)}
      onExit={onExit}
      players={[
        {
          icon: UI.icon(me),
          name: L(`나(${sideName(kind, me)})`, `You (${sideName(kind, me)})`),
          active: myTurn,
          bubble: chat.bubble,
          emote: emote.mine,
          ...UI.took?.(game, me),
        },
        {
          icon: UI.icon(cpu),
          name: L(
            `컴퓨터(${sideName(kind, cpu)})`,
            // 영어는 짧게 (휴대폰 세로 두 칸에 "Computer (Away)"가 다 안 들어감)
            `CPU (${sideName(kind, cpu)})`
          ),
          active: cpuTurn,
          emote: emote.cpu,
          ...UI.took?.(game, cpu),
        },
      ]}
      status={
        winner !== null
          ? L('게임이 끝났어요', 'Game over')
          : hold
            ? L('내 선수를 고르는 중…', 'Choosing your player…')
            : cpuTurn
              ? L('컴퓨터가 생각하는 중…', 'Computer is thinking…')
              : `${myTurnText(kind, R, me)}${UI.note(game)}`
      }
      board={
        <UI.Board
          game={game}
          playable={myTurn}
          me={me}
          hotSeat={false}
          flat={flat}
          onMove={play}
          peer={UI.cpuTell?.(game, cpu) ?? null}
        />
      }
      flat={{ on: flat, toggle: toggleFlat }}
      extra={{
        enabled: extraOk,
        onPress: () => UI.extra && play(UI.extra.move),
      }}
      actions={
        UI.noUndo ? null : (
          <Button
            disabled={!undoable}
            onClick={() => setGame((g) => undoFor(R, g, me))}
          >
            {L('무르기', 'Undo')}
          </Button>
        )
      }
      newGame={{
        label: L('새 게임', 'New game'),
        enabled: game.moves.length > 0,
        ask:
          winner === null
            ? L(
                '새 게임을 시작할까요? 지금 게임은 사라져요',
                'Start a new game? The current game will be lost'
              )
            : null,
        onNew: rematch,
      }}
      chat={
        <Chat
          log={chat.log}
          peer={L('컴퓨터', 'Computer')}
          onSend={chat.send}
        />
      }
      emotes={<Emotes onPick={emote.pick} />}
      result={
        winner !== null && showResult
          ? {
              title:
                winner === 'draw'
                  ? L('무승부', 'Draw')
                  : winner === me
                    ? L('이겼어요', 'You won')
                    : L('졌어요', 'You lost'),
              sub: UI.reason(game),
              again: { label: L('한 게임 더', 'Rematch'), onClick: rematch },
              onView: () => setShowResult(false),
            }
          : null
      }
    />
  );
}
