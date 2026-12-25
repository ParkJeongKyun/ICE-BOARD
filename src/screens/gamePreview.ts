/*
 * 게임 화면 맨 위 미리보기: 실제로 노는 장면이 움직이는 그림 (WebP) + 한 줄 설명
 * - 판 게임: 컴퓨터끼리 둔 판을 한 수씩 · 야구: 던지고 맞는 장면 · 홈런더비: 홈런 · 테트리스: 블록 쌓기
 * - 그 게임 화면을 열 때만 받음 (판 게임 15~50KB, 야구·홈런더비 250KB쯤)
 * - 움직임 줄이기를 켠 기기는 멈춘 그림 (-still)
 * 판 그림이 바뀌면 다시 찍기: 도커 브라우저로 장면을 0.1초마다 (판 게임은 한 수씩) 찍어 img2webp -lossy로 묶음
 */
import { L } from '../app/i18n';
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

/** 처음 보는 사람이 무슨 게임인지 알 만큼 한두 문장 */
export function previewText(g: PickId) {
  switch (g) {
    case 'baseball':
      return L(
        '투수와 타자가 1이닝을 겨뤄요. 구종을 골라 던지고, 타이밍을 맞춰 쳐요.',
        'A one-inning duel between pitcher and batter. Pick your pitches and time your swing.'
      );
    case 'derby':
    case 'duel':
      return L(
        '8명이 홈런 수를 겨루는 대회예요. 정해진 스윙 안에 홈런을 많이 치면 이겨요.',
        'A home run contest of 8 hitters. Hit the most homers within your swings to win.'
      );
    case 'chess':
      return L(
        '말을 움직여 상대 킹을 잡는 서양 장기예요. 체크메이트하면 이겨요.',
        'Move your pieces to trap the enemy king. Checkmate wins.'
      );
    case 'omok':
      return L(
        '흑과 백이 번갈아 돌을 놓아요. 다섯 개를 먼저 한 줄로 이으면 이겨요.',
        'Take turns placing stones. Get five in a row first to win.'
      );
    case 'othello':
      return L(
        '상대 돌을 내 돌 사이에 끼워 뒤집어요. 끝났을 때 돌이 많은 쪽이 이겨요.',
        "Trap your opponent's discs to flip them. Most discs at the end wins."
      );
    case 'janggi':
      return L(
        '한국 장기예요. 상차림을 고르고, 상대 궁을 외통으로 몰면 이겨요.',
        'Korean chess. Pick a setup and checkmate the general.'
      );
    case 'onecard':
      return L(
        '같은 무늬나 숫자의 카드를 내요. 손패를 먼저 다 비우면 이겨요.',
        'Play a card matching the suit or rank. Empty your hand first to win.'
      );
    case 'battle':
      return L(
        '배 다섯 척을 숨기고 번갈아 쏴요. 상대 배를 먼저 다 가라앉히면 이겨요.',
        'Hide five ships and take turns firing. Sink all of theirs first.'
      );
    case 'tetris':
      return L(
        '떨어지는 블록으로 줄을 채워 지워요. 혼자 최고 점수에 도전해요.',
        'Fill lines with falling blocks to clear them. Chase your best score.'
      );
  }
}
