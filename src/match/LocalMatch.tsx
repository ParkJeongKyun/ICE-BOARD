/*
 * 한 화면에서 둘이: 번갈아 둠 (판은 선공 쪽이 아래로 고정), 무르기는 한 수씩 (저절로 넘긴 수는 함께)
 * 게임마다 두던 판을 이어 둠 (서로 패·배치를 숨기는 게임은 없음: GAMES[].hotSeat)
 */
import { useCallback, useEffect, useState } from 'react';
import {
  RULES,
  canUndo,
  undoFor,
  type AnyGame,
  type GameId,
  type Side,
} from '../games/rules';
import Chat from './Chat';
import { GAMES, sideName } from '../games/registry';
import { josa, L } from '../app/i18n';
import { loadLocal, saveLocal } from '../app/store';
import { Button } from '../app/theme';
import { useAutoMove, useFlat, useLocalChat, useResultShow } from './hooks';
import { useGameTrack } from './gameTrack';
import MatchView from './MatchView';

export default function LocalMatch({
  kind,
  onExit,
}: {
  kind: GameId;
  onExit: () => void;
}) {
  const chat = useLocalChat();
  const R = RULES[kind];
  const UI = GAMES[kind];
  const [game, setGame] = useState<AnyGame>(() => loadLocal(kind) ?? R.init());
  useEffect(() => saveLocal(kind, game), [kind, game]);
  const [flat, toggleFlat] = useFlat();
  const winner = R.winner(game);
  useGameTrack({
    game: kind,
    play: 'local',
    moves: game.moves.length,
    result: winner === null ? null : winner === 'draw' ? 'draw' : 'done',
  });
  const [showResult, setShowResult] = useResultShow(
    `${winner}`,
    false,
    GAMES[kind].resultDelay
  );
  const turn = R.toMove(game);
  const live = winner === null;

  const play = useCallback(
    (m: number) => setGame((g) => R.play(g, m) ?? g),
    [R]
  );
  useAutoMove(R, game, live, play);
  const again = () => setGame(R.init());
  const player = (side: Side) => ({
    icon: UI.icon(side),
    name: sideName(kind, side),
    active: live && turn === side,
    ...UI.took?.(game, side),
  });

  return (
    <MatchView
      kind={kind}
      mode={L('한 기기에서 둘이', 'Two players, one device')}
      onExit={onExit}
      players={[{ ...player(0), bubble: chat.bubble }, player(1)]}
      status={
        live
          ? L(
              `${R.sides[turn]} 차례${UI.note(game)}`,
              `${sideName(kind, turn)} to move${UI.note(game)}`
            )
          : L('게임이 끝났어요', 'Game over')
      }
      board={
        <UI.Board
          game={game}
          playable={live}
          me={0}
          hotSeat
          flat={flat}
          onMove={play}
        />
      }
      flat={{ on: flat, toggle: toggleFlat }}
      extra={{
        enabled: !!UI.extra && live && R.play(game, UI.extra.move) !== null,
        onPress: () => UI.extra && play(UI.extra.move),
      }}
      actions={
        <>
          <Button
            disabled={!canUndo(R, game, null)}
            onClick={() => setGame((g) => undoFor(R, g, null))}
          >
            {L('무르기', 'Undo')}
          </Button>
        </>
      }
      newGame={{
        label: L('새 게임', 'New game'),
        enabled: game.moves.length > 0,
        ask: live
          ? L(
              '새 게임을 시작할까요? 지금 게임은 사라져요',
              'Start a new game? The current game will be lost'
            )
          : null,
        onNew: again,
      }}
      chat={
        <Chat log={chat.log} peer={L('상대', 'Opponent')} onSend={chat.send} />
      }
      result={
        !live && showResult
          ? {
              title:
                winner === 'draw'
                  ? L('무승부', 'Draw')
                  : L(
                      `${josa(R.sides[winner], '이가')} 이겼어요`,
                      `${sideName(kind, winner)} wins`
                    ),
              sub: UI.reason(game),
              again: { label: L('한 게임 더', 'Rematch'), onClick: again },
              onView: () => setShowResult(false),
            }
          : null
      }
    />
  );
}
