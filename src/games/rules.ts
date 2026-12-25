/*
 * 게임 공통 틀: 온라인 대전·컴퓨터·화면이 게임마다 다르게 할 일은 이것만 앎
 * - 수는 숫자 하나, 판은 수 기록 (숫자 목록)으로 다시 만들 수 있음 → P2P로는 수만 주고받음
 * - 쪽: 0 = 먼저 두는 쪽 (오목 흑, 체스 백, 장기 초, 원카드·배틀십 선공), 1 = 나중
 */
import * as chess from './chess/rules';
import * as janggi from './janggi/rules';
import * as onecard from './onecard/rules';
import * as othello from './othello/rules';
import * as battle from './battleship/rules';
import * as omok from './omok/rules';
import * as baseball from './baseball/rules/baseball';
import * as duel from './baseball/rules/duel';

export type GameId =
  | 'omok'
  | 'chess'
  | 'janggi'
  | 'onecard'
  | 'othello'
  | 'battle'
  | 'baseball'
  /** 홈런더비 1대1 (온라인): 첫 화면에는 홈런더비 카드의 온라인 단추로만 */
  | 'duel';
export type Side = 0 | 1;
export type AnyGame =
  | omok.Omok
  | chess.Chess
  | janggi.Janggi
  | onecard.OneCard
  | othello.Othello
  | battle.Battle
  | baseball.Baseball
  | duel.Duel;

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
  /**
   * 지금 둘 수 있는 수 전부 (끝났으면 [])
   * 씨앗을 고르는 수 (장기 상차림·원카드 나누기·배틀십 배치)는 그 범위 전부
   */
  legal(g: G): number[];
  /** 무를 수 없는 앞 수 (원카드: 섞어 나누기, 배틀십: 배치 둘, 그 밖 0) */
  fixed: number;
  /**
   * 사람이 고를 것 없이 화면이 저절로 두는 수 (오셀로: 둘 곳이 없을 때 넘김), 없으면 null
   * 무르기는 이런 수에서 멈추지 않음 (멈추면 다시 저절로 넘겨져 더 못 무름)
   */
  auto?(g: G): number | null;
};

const range = (from: number, n: number) =>
  Array.from({ length: n }, (_, k) => from + k);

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
  legal: (g) => (g.result ? [] : g.board.flatMap((c, i) => (c ? [] : [i]))),
  fixed: 0,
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
  legal: (g) => (g.result ? [] : chess.legal(g)),
  fixed: 0,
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
  legal: (g) =>
    g.result
      ? []
      : janggi.settingUp(g)
        ? range(janggi.SETUP, 4)
        : [...janggi.legal(g), ...(janggi.canPass(g) ? [janggi.PASS] : [])],
  fixed: 0,
};

const ONECARD: Rules<onecard.OneCard> = {
  id: 'onecard',
  name: '원카드',
  sides: ['선공', '후공'],
  init: onecard.newOneCard,
  play: onecard.play,
  toMove: (g) => g.turn,
  winner: (g) => g.result,
  replay: onecard.replay,
  legal: (g) =>
    g.result !== null
      ? []
      : g.dealt
        ? onecard.legal(g)
        : range(onecard.DEAL, onecard.SEEDS),
  fixed: 1,
};

const OTHELLO: Rules<othello.Othello> = {
  id: 'othello',
  name: '오셀로',
  sides: ['흑', '백'],
  init: othello.newOthello,
  play: othello.play,
  toMove: (g) => (g.turn === 'black' ? 0 : 1),
  winner: (g) =>
    g.result === 'draw'
      ? 'draw'
      : g.result
        ? g.result === 'black'
          ? 0
          : 1
        : null,
  replay: othello.replay,
  legal: othello.legal,
  auto: (g) => {
    const l = othello.legal(g);
    return l.length === 1 && l[0] === othello.PASS ? othello.PASS : null;
  },
  fixed: 0,
};

const BATTLE: Rules<battle.Battle> = {
  id: 'battle',
  name: '배틀십',
  sides: ['선공', '후공'],
  init: battle.newBattle,
  play: battle.play,
  toMove: (g) => g.turn,
  winner: (g) => g.result,
  replay: battle.replay,
  legal: (g) =>
    g.result !== null
      ? []
      : battle.placing(g)
        ? range(battle.PLACE, battle.SEEDS)
        : battle.legal(g),
  // 배치 두 번은 무르지 않음 (쏜 결과를 보고 배를 옮기지 못하게)
  fixed: 2,
};

const BASEBALL: Rules<baseball.Baseball> = {
  id: 'baseball',
  name: '야구',
  // 0 홈 (먼저 던짐, 말 공격), 1 원정 (먼저 침)
  sides: ['홈', '원정'],
  init: baseball.newBaseball,
  play: baseball.play,
  toMove: baseball.toMove,
  winner: (g) => g.result,
  replay: baseball.replay,
  legal: baseball.legal,
  fixed: 0,
};

const DUEL: Rules<duel.Duel> = {
  id: 'duel',
  name: '홈런더비 1대1',
  sides: ['선공', '후공'],
  init: duel.newDuel,
  play: duel.play,
  toMove: duel.toMove,
  winner: (g) => g.result,
  replay: duel.replay,
  legal: duel.legal,
  // 씨앗 (배팅볼 투수·공 순서)은 무르지 않음
  fixed: 1,
};

export const RULES: Record<GameId, Rules> = {
  omok: OMOK as Rules,
  chess: CHESS as Rules,
  janggi: JANGGI as Rules,
  onecard: ONECARD as Rules,
  othello: OTHELLO as Rules,
  battle: BATTLE as Rules,
  baseball: BASEBALL as Rules,
  duel: DUEL as Rules,
};
export const isGameId = (x: unknown): x is GameId =>
  typeof x === 'string' && Object.hasOwn(RULES, x);

/**
 * 규칙이 바뀐 게임의 규칙 버전 (저장한 판에 함께 적음): 옛 규칙으로 하던 판은 같은 기록이라도 결과가 달라지므로
 * 불러오지 않고 새로 시작 (적지 않은 게임은 0)
 * - 야구 2: 타격이 당겨치기·밀어치기·번트와 타구 속도·발사각으로 바뀜
 * - 야구 3: 병살·희생플라이 (아웃 때 주자가 아웃되거나 들어옴)
 * - 야구 4: 번트를 좌우 두 칸까지 댐 (두 칸이면 파울이 잘 남)
 * - 야구 5: 아깝게 빗나간 스윙은 스쳐 파울이 되기도 함
 * - 야구 6: 아웃이 될 타구를 가끔 놓침 (실책)
 * - 야구 7: 비거리를 실제 타구에 맞추고 (낮은 라인드라이브는 짧게) 펜스를 메이저리그 구장 크기로, 펜스를 넘는 공은 발사각과 상관없이 홈런
 * - 야구 8: 포수가 공을 놓침 (폭투·포일: 주자가 한 베이스씩, 3스트라이크면 낫아웃), 너클볼·빨간불 투구·바닥으로 꽂힌 공일수록 잦음
 * - 야구 9: 구종 24가지, 수 번호를 비트 칸으로
 * - 야구 10: 포수가 놓칠 확률이 존 밖·변화구 (휘는 크기·방향과 자리)·너클볼일수록 오름, 타이밍이 많이 어긋난 타구는 파울
 * - 야구 11: 번트가 좌우 세 칸까지 닿음 (배트 끝일수록 파울)
 * - 야구 12: 번트가 위아래 두 줄까지 닿음 (한 줄 어긋나도 대개 굴림)
 * - 야구 13: 휘두를 때 배트가 가로 4칸 (배트 끝 쪽으로 한 칸 더), 아웃은 타구가 가는 곳과 수비 자리로 정함 (정면은 아웃, 사이는 안타)
 * - 야구 14: 구속을 메이저리그 평균에 맞춤 (커브·너클 커브·12-6 커브·체인지업 계열은 빠르게, 스플리터는 느리게), 전력투구 단계 (포심 최고 160)
 * - 야구 15: 구속 한 단계 2km/h (포심 149~157), 전력투구는 투수가 고름 (완벽하면 스리쿼터 포심 161, 아니면 한 단계 빠르고 더 빗나감),
 *   휨은 Statcast 실제 값 (폼마다 모델 투수 야마모토·오타니·톰슨·로저스가 던지는 구종은 그 투수 값)
 */
const RULE_VER: Partial<Record<GameId, number>> = { baseball: 15 };
export const ruleVer = (kind: GameId) => RULE_VER[kind] ?? 0;

/** 마지막 n수 무르기 (무를 수 없는 앞 수는 남김) */
export const undoMoves = <G extends AnyGame>(R: Rules, g: G, n: number): G =>
  R.replay(g.moves.slice(0, Math.max(R.fixed, g.moves.length - n))) as G;

/** 수마다 둔 쪽 (기록을 다시 두어 봄: 원카드처럼 한 쪽이 잇달아 두는 게임도) */
export function movers(R: Rules, moves: number[]): Side[] {
  let g = R.init();
  return moves.map((m) => {
    const who = R.toMove(g);
    g = R.play(g, m) ?? g;
    return who;
  });
}

/**
 * who가 마지막으로 (스스로 골라) 둔 수의 자리 (무를 수 있는 것 중, 없으면 -1)
 * who가 null이면 누구든 마지막으로 고른 수 (한 화면 둘이의 한 수 무르기)
 */
function lastOf(R: Rules, g: AnyGame, who: Side | null) {
  let s = R.init();
  const by: { who: Side; auto: boolean }[] = [];
  for (const m of g.moves) {
    by.push({ who: R.toMove(s), auto: R.auto?.(s) === m });
    s = R.play(s, m) ?? s;
  }
  for (let i = by.length - 1; i >= R.fixed; i--)
    if ((who === null || by[i].who === who) && !by[i].auto) return i;
  return -1;
}

/** who가 무를 수 있는지 (무를 수 있는 자기 수가 있는지, null이면 누구 수든) */
export const canUndo = (R: Rules, g: AnyGame, who: Side | null) =>
  lastOf(R, g, who) >= 0;

/**
 * who의 무르기: who가 마지막으로 둔 수와 그 뒤 수를 모두 무름 → 다시 who 차례
 * (null: 마지막으로 고른 수 하나와 그 뒤 저절로 둔 수, 오셀로 넘김에 걸려 못 무르는 일이 없게)
 * (번갈아 두지 않는 게임에서도 맞게: 원카드 J·Q·K 한 번 더, 섞어 나누기는 남김)
 */
export function undoFor<G extends AnyGame>(
  R: Rules,
  g: G,
  who: Side | null
): G {
  const i = lastOf(R, g, who);
  return i < 0 ? g : (R.replay(g.moves.slice(0, i)) as G);
}
