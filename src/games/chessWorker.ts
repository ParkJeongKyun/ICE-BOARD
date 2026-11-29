/* 체스 컴퓨터를 따로 도는 일꾼에서 (수를 읽는 1초 남짓 동안 화면이 멈추지 않게) */
import { chessMove } from './chessAi';
import type { Chess } from './chess';
import type { Level } from './omokAi';

self.onmessage = (
  e: MessageEvent<{ id: number; game: Chess; level: Level }>
) => {
  const { id, game, level } = e.data;
  postMessage({ id, move: chessMove(game, level) });
};
