/*
 * 게임 화면 맨 위 미리보기: 실제로 노는 장면이 움직이는 그림 (WebP), 설명 글 없이 그림만
 * - 판 게임: 컴퓨터끼리 둔 판을 한 수씩 · 야구: 던지고 맞는 장면 · 홈런더비: 홈런 · 테트리스: 블록 쌓기
 * - 그 게임 화면을 열 때만 받음 (판 게임 15~50KB, 야구·홈런더비 250KB쯤)
 * - 움직임 줄이기를 켠 기기는 멈춘 그림 (-still)
 * 판 그림이 바뀌면 다시 찍기: 도커 브라우저로 장면을 0.1초마다 (판 게임은 한 수씩) 찍어 img2webp -lossy로 묶음
 */
import type { PickId } from '../games/registry';
import baseball from './preview/baseball.webp';
import baseballStill from './preview/baseball-still.webp';
import battle from './preview/battle.webp';
import battleStill from './preview/battle-still.webp';
import chess from './preview/chess.webp';
import chessStill from './preview/chess-still.webp';
import derby from './preview/derby.webp';
import derbyStill from './preview/derby-still.webp';
import janggi from './preview/janggi.webp';
import janggiStill from './preview/janggi-still.webp';
import omok from './preview/omok.webp';
import omokStill from './preview/omok-still.webp';
import onecard from './preview/onecard.webp';
import onecardStill from './preview/onecard-still.webp';
import othello from './preview/othello.webp';
import othelloStill from './preview/othello-still.webp';
import tetris from './preview/tetris.webp';
import tetrisStill from './preview/tetris-still.webp';

const IMG: Record<PickId, string> = {
  baseball,
  battle,
  chess,
  derby,
  // 홈런더비 1대1 (온라인에서만 쓰는 이름)은 홈런더비와 같은 그림
  duel: derby,
  janggi,
  omok,
  onecard,
  othello,
  tetris,
};

const STILL: Record<PickId, string> = {
  baseball: baseballStill,
  battle: battleStill,
  chess: chessStill,
  derby: derbyStill,
  duel: derbyStill,
  janggi: janggiStill,
  omok: omokStill,
  onecard: onecardStill,
  othello: othelloStill,
  tetris: tetrisStill,
};

export const previewImg = (g: PickId) => IMG[g];
export const previewStill = (g: PickId) => STILL[g];
