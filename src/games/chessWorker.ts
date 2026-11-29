/* 체스·장기 컴퓨터를 따로 도는 일꾼에서 (수를 읽는 1초 남짓 동안 화면이 멈추지 않게) */
import { chessMove } from './chessAi';
import type { Chess } from './chess';
import { janggiMove } from './janggiAi';
import type { Janggi } from './janggi';
import type { Level } from './omokAi';

self.onmessage = (
  e: MessageEvent<{
    id: number;
    kind: 'chess' | 'janggi';
    game: Chess | Janggi;
    level: Level;
  }>
) => {
  const { id, kind, game, level } = e.data;
  postMessage({
    id,
    move:
      kind === 'janggi'
        ? janggiMove(game as Janggi, level)
        : chessMove(game as Chess, level),
  });
};
