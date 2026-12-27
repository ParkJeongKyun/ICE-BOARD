/*
 * 게임 화면 맨 위 미리보기: 실제로 노는 장면이 움직이는 그림 (WebP), 설명 글 없이 그림만
 * - 판 게임: 컴퓨터끼리 둔 판을 한 수씩 · 야구: 던지고 맞는 장면 · 홈런더비: 홈런 · 테트리스: 블록 쌓기 · 슬래시 서바이벌: 베고 칼을 넣어 깨는 장면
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
import slash from './preview/slash.webp';
import slashStill from './preview/slash-still.webp';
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
  slash,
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
  slash: slashStill,
  tetris: tetrisStill,
};

export const previewImg = (g: PickId) => IMG[g];
export const previewStill = (g: PickId) => STILL[g];

/** 미리 받은 그림 (받는 중인 것까지): 같은 그림을 두 번 받지 않게, 그리고 받는 동안 브라우저가 버리지 않게 */
const fetched = new Map<string, HTMLImageElement>();
function fetchImg(url: string) {
  if (fetched.has(url)) return;
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  fetched.set(url, img);
}
/** 움직이는 그림을 미리 받아도 되는지: 데이터 절약 모드·느린 연결이면 누를 때만 */
export const canPreload = () => {
  const c = (
    navigator as { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection;
  return !c?.saveData && !/2g/.test(c?.effectiveType ?? '');
};
/** 게임 칸에 손가락·마우스가 닿음: 그 게임 화면의 움직이는 그림부터 받기 시작 (누르기 전에) */
export const warmPreview = (g: PickId) => fetchImg(IMG[g]);
/**
 * 게임 목록이 뜬 뒤 쉬는 틈에: 멈춘 그림 (작음) 먼저 전부, 넉넉한 연결이면 움직이는 그림도 차례로
 * → 게임 화면을 열 때 그림 칸이 비었다 뜨며 깜빡이지 않게
 */
export function preloadPreviews(order: PickId[]) {
  order.forEach((g) => fetchImg(STILL[g]));
  if (canPreload()) order.forEach((g) => fetchImg(IMG[g]));
}
