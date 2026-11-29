/*
 * 게임 공통 틀: 온라인 대전·컴퓨터·화면이 게임마다 다르게 할 일은 이것만 앎
 * - 수는 숫자 하나, 판은 수 기록 (숫자 목록)으로 다시 만들 수 있음 → P2P로는 수만 주고받음
 * - 쪽: 0 = 먼저 두는 쪽 (오목 흑, 체스 백, 장기 초), 1 = 나중
 */
import * as chess from './chess';
import * as janggi from './janggi';
import * as omok from './omok';

export type GameId = 'omok' | 'chess' | 'janggi';
export type Side = 0 | 1;
export type AnyGame = omok.Omok | chess.Chess | janggi.Janggi;

export type Rules<G extends { moves: number[] } = AnyGame> = {
  id: GameId;
  name: string;
  /** 쪽 이름 [먼저, 나중] */
  sides: [string, string];
  init(): G;
  /** 수 두기, 둘 수 없으면 null */
  play(g: G, m: number): G | null;
  toMove(g: G): Side;
  /** 이긴 쪽, 무승부 'draw', 진행 중 null */
  winner(g: G): Side | 'draw' | null;
  replay(moves: number[]): G;
};

const OMOK: Rules<omok.Omok> = {
  id: 'omok',
  name: '오목',
  sides: ['흑', '백'],
  init: omok.newOmok,
  play: (g, m) => {
    const n = omok.place(g, m);
    return n === g ? null : n;
  },
  toMove: (g) => (g.turn === 'black' ? 0 : 1),
  winner: (g) =>
    g.result === 'draw'
      ? 'draw'
      : g.result
        ? g.result === 'black'
          ? 0
          : 1
        : null,
  replay: omok.replay,
};

const CHESS: Rules<chess.Chess> = {
  id: 'chess',
  name: '체스',
  sides: ['백', '흑'],
  init: () => chess.newChess(),
  play: chess.play,
  toMove: (g) => (g.turn === 'w' ? 0 : 1),
  winner: (g) =>
    g.result === 'draw' ? 'draw' : g.result ? (g.result === 'w' ? 0 : 1) : null,
  replay: (moves) => chess.replay(moves),
};

const JANGGI: Rules<janggi.Janggi> = {
  id: 'janggi',
  name: '장기',
  sides: ['초', '한'],
  init: janggi.newJanggi,
  play: janggi.play,
  toMove: (g) => (g.turn === 'c' ? 0 : 1),
  winner: (g) =>
    g.result === 'draw' ? 'draw' : g.result ? (g.result === 'c' ? 0 : 1) : null,
  replay: janggi.replay,
};

export const RULES: Record<GameId, Rules> = {
  omok: OMOK as Rules,
  chess: CHESS as Rules,
  janggi: JANGGI as Rules,
};
export const isGameId = (x: unknown): x is GameId =>
  x === 'omok' || x === 'chess' || x === 'janggi';

/** 마지막 n수 무르기 */
export const undoMoves = <G extends AnyGame>(R: Rules, g: G, n: number): G =>
  R.replay(g.moves.slice(0, Math.max(0, g.moves.length - n))) as G;
