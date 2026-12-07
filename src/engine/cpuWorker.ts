/* 체스·장기·오셀로 컴퓨터를 따로 도는 일꾼에서 (수를 읽는 1초 남짓 동안 화면이 멈추지 않게) */
import { chessMove } from '../games/chess/ai';
import type { Chess } from '../games/chess/rules';
import { janggiMove } from '../games/janggi/ai';
import { othelloMove } from '../games/othello/ai';
import type { Othello } from '../games/othello/rules';
import type { Janggi } from '../games/janggi/rules';
import type { Level } from '../games/omok/ai';

self.onmessage = (
  e: MessageEvent<{
    id: number;
    kind: 'chess' | 'janggi' | 'othello';
    game: Chess | Janggi | Othello;
    level: Level;
  }>
) => {
  const { id, kind, game, level } = e.data;
  postMessage({
    id,
    move:
      kind === 'janggi'
        ? janggiMove(game as Janggi, level)
        : kind === 'othello'
          ? othelloMove(game as Othello, level)
          : chessMove(game as Chess, level),
  });
};
