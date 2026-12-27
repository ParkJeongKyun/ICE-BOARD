/*
 * 게임 등록표 (화면 쪽): 게임마다 다른 것을 한곳에 모음 (규칙은 games/rules.ts의 RULES)
 * 대전 화면 (Match)·첫 화면 (Home)·App은 이것만 보고 게임 이름으로 갈라 쓰지 않음
 * 게임을 새로 넣으면: games/ 에 규칙, rules.ts의 RULES에 한 줄, 여기에 한 칸
 */
import type { ReactNode } from 'react';
import { captured, inCheck, type Chess, type Kind } from './chess/rules';
import type { Omok } from './omok/rules';
import type { Level } from './omok/ai';
import { count as othelloCount, type Othello } from './othello/rules';
import { placing as battlePlacing, type Battle } from './battleship/rules';
import type { OneCard } from './onecard/rules';
import {
  PASS as JANGGI_PASS,
  VALUE as JVALUE,
  captured as janggiCaptured,
  inCheck as janggiCheck,
  settingUp,
  type Janggi,
  type Kind as JKind,
  type Piece as JPiece,
} from './janggi/rules';
import { RULES, type AnyGame, type GameId, type Side } from './rules';
import { L, tr } from '../app/i18n';
import { lazyLoad } from '../components/lazyLoad';
// 판 화면은 그 게임을 열 때 불러옴 (첫 화면은 이름·아이콘만)
const Board = lazyLoad(() => import('./omok/OmokBoard'));
const BattleBoard = lazyLoad(() => import('./battleship/BattleBoard'));
import CardBoard, { cardBackIcon } from './onecard/CardBoard';
const ChessBoard = lazyLoad(() => import('./chess/ChessBoard'));
const JanggiBoard = lazyLoad(() => import('./janggi/JanggiBoard'));
const OthelloBoard = lazyLoad(() => import('./othello/OthelloBoard'));
const BaseballBoard = lazyLoad(() => import('./baseball/ui/BaseballBoard'));
const DuelBoard = lazyLoad(() => import('./baseball/ui/DuelBoard'));
/** 판 화면 미리 받기 (첫 화면이 뜬 뒤 쉬는 틈에) */
export const preloadBoards = () =>
  [
    Board,
    BattleBoard,
    ChessBoard,
    JanggiBoard,
    OthelloBoard,
    BaseballBoard,
    DuelBoard,
  ].forEach((b) => b.preload());
import type { Baseball } from './baseball/rules/baseball';
import { hrOf, stageOf, type Duel } from './baseball/rules/duel';
import { cpuInfo } from './baseball/rules/ai';
import { kingIcon, pieceIcon } from './chess/pixel';
import { janggiIcon } from './janggi/pixel';
import { stoneIcon } from '../engine/pixel';

/** 게임 이름 (지금 말) */
const NAME_EN: Record<GameId, string> = {
  omok: 'Gomoku',
  othello: 'Othello',
  chess: 'Chess',
  janggi: 'Janggi',
  onecard: 'One Card',
  battle: 'Battleship',
  baseball: 'Baseball',
  duel: 'Home Run Derby 1v1',
};
export const gameName = (kind: PickId) =>
  kind === 'tetris'
    ? L('테트리스', 'Tetris')
    : kind === 'derby'
      ? L('홈런더비', 'Home Run Derby')
      : kind === 'slash'
        ? L('슬래시 서바이벌', 'Slash Survival')
        : L(RULES[kind].name, NAME_EN[kind]);

/** 혼자 하는 게임: 테트리스 (규칙 틀 RULES 밖, 실시간), 홈런더비 (야구 판으로 컴퓨터 7명과 대회), 슬래시 서바이벌 (발도술, 실시간) */
export type SoloId = 'tetris' | 'derby' | 'slash';
export const isSolo = (k: PickId): k is SoloId =>
  k === 'tetris' || k === 'derby' || k === 'slash';
/** 첫 화면에서 고를 수 있는 것: 1대1 게임 + 혼자 하는 게임 */
export type PickId = GameId | SoloId;

/** 쪽 이름 (지금 말): 흑·백, 백·흑, 초·한, 선공·후공 */
const SIDE_EN: Record<string, string> = {
  흑: 'Black',
  백: 'White',
  초: 'Cho',
  한: 'Han',
  선공: '1st',
  후공: '2nd',
  홈: 'Home',
  원정: 'Away',
};
export const sideName = (kind: GameId, side: Side) => {
  const ko = RULES[kind].sides[side];
  return L(ko, SIDE_EN[ko] ?? ko);
};

/** 첫 화면에 놓는 차례 */
export const GAME_ORDER: GameId[] = [
  'baseball',
  'chess',
  'omok',
  'othello',
  'janggi',
  'onecard',
  'battle',
];
/**
 * 첫 화면 줄: 1대1 게임들 (홈런더비는 야구 바로 옆) 뒤에 테트리스
 * 슬래시 서바이벌은 숨은 게임이라 여기에 없음: 첫 화면 제목을 잇달아 다섯 번 누르면 열림 (Home)
 */
export const PICK_ORDER: PickId[] = [
  ...GAME_ORDER.flatMap((g): PickId[] =>
    g === 'baseball' ? [g, 'derby'] : [g]
  ),
  'tetris',
];

/** 컴퓨터 수준 이름 (고르는 차례대로) */
export const LEVEL_NAME: Record<Level, string> = {
  easy: '쉬움',
  normal: '보통',
  hard: '어려움',
};
const LEVEL_EN: Record<Level, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};
/** 컴퓨터 수준 이름 (지금 말) */
export const levelName = (level: Level) =>
  L(LEVEL_NAME[level], LEVEL_EN[level]);

/** 모든 판이 받는 것 (게임마다 판 컴포넌트에 맞게 바꿔 넘김) */
export type BoardProps = {
  game: AnyGame;
  /** 지금 둘 수 있는지 (내 차례·연결됨) */
  playable: boolean;
  /** 내 쪽 (판 방향·고를 수 있는 기물), 한 화면 둘이면 0 */
  me: Side;
  /** 한 화면 둘이: 지금 차례인 쪽 기물을 고름 (판은 선공 쪽이 아래로 고정) */
  hotSeat: boolean;
  /** 위에서 보기 (평면) */
  flat: boolean;
  onMove: (m: number) => void;
  /** 상대가 미리 알린 값 (야구: 상대 선수 playerInfo, 타격 손·투구 손·폼), 아직 모르면 null */
  peer?: number | null;
  /** 상대에게 미리 알림 (야구: 선수를 고르면 내 선수 playerInfo), 컴퓨터와는 없음 */
  onTell?: (v: number) => void;
};

/** 체스·장기: 이 쪽이 잡은 기물 그림 (비싼 것부터)과 점수 차 (앞설 때만) */
export type Took = { took?: string[]; lead?: number };

export type GameUi = {
  /** 이름표 옆 쪽 그림 */
  icon: (side: Side) => string;
  Board: (p: BoardProps) => ReactNode;
  /** 판을 기울여·위에서 볼 수 있음 (카드·배틀십은 화면 요소라 없음) */
  views3d: boolean;
  /** 한 화면에서 둘이 둘 수 있음 (서로 패·배치를 숨기는 게임은 없음) */
  hotSeat: boolean;
  /** 상태 글 뒤에 붙는 말 (체크!·장군!·점수·상차림 …), 없으면 '' */
  note: (g: AnyGame) => string;
  /** 판이 끝난 이유 (결과 창 아래 글) */
  reason: (g: AnyGame) => string;
  took?: (g: AnyGame, side: Side) => Took;
  /** 컴퓨터가 두기 전 기다림 (ms, 생각하는 듯) */
  cpuDelay: (g: AnyGame) => number;
  /** 판이 끝난 뒤 결과 창까지 기다림 (ms, 없으면 1600): 마지막 수를 다시 보여 주는 게임 (야구)은 길게 */
  resultDelay?: number;
  /** 컴퓨터가 상대일 때 판 그림에 미리 알리는 값 (야구: 컴퓨터 선수 playerInfo), side: 컴퓨터 쪽 */
  cpuTell?: (g: AnyGame, side: Side) => number;
  /** 상대가 둘 때 진동하지 않음 (야구: 공을 던질 때마다 울리면 거슬림, 판 그림이 공을 맞힌 순간에만 울림) */
  quietMoves?: boolean;
  /**
   * 판이 남은 화면 높이를 꽉 채움 (야구): 대전 화면이 화면 높이와 같고 위아래로 스크롤되지 않음,
   * 판 그림은 점수판·단추를 뺀 남은 자리에 맞춰 줄어듦 (게임 중에 화면이 위아래로 밀리지 않게)
   */
  fill?: boolean;
  /** 무르기 단추를 없앰 (야구: 공 하나하나가 승부라 되돌리지 않음) */
  noUndo?: boolean;
  /** 두 사람이 동시에 함 (홈런더비 1대1): 이름표 둘 다 밝게, 차례 대신 status 글 */
  together?: boolean;
  /** 진행 중 상태 글 (없으면 '내 차례'·'상대 차례') */
  status?: (g: AnyGame, me: Side) => string;
  /** 판 밖 단추로 두는 수 (장기 한수쉼): 둘 수 있을 때만 눌림 */
  extra?: { label: string; move: number };
};

const lead = (mine: number, theirs: number) =>
  mine > theirs ? mine - theirs : undefined;

const WORTH: Record<Kind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const stones = (side: Side) => stoneIcon(side === 0 ? 'black' : 'white');
const discs = (o: Othello) => {
  const b = othelloCount(o, 'black');
  const w = othelloCount(o, 'white');
  return L(`흑 ${b} : 백 ${w}`, `Black ${b} : White ${w}`);
};

export const GAMES: Record<GameId, GameUi> = {
  omok: {
    icon: stones,
    Board: ({ game, playable, flat, onMove }) => (
      <Board
        game={game as Omok}
        playable={playable}
        onPlace={onMove}
        flat={flat}
      />
    ),
    views3d: true,
    hotSeat: true,
    note: () => '',
    reason: (g) =>
      (g as Omok).result === 'draw'
        ? L('판이 가득 찼어요', 'Board is full')
        : L('오목 완성', 'Five in a row'),
    cpuDelay: () => 380 + Math.random() * 320,
  },
  othello: {
    icon: stones,
    Board: ({ game, playable, flat, onMove }) => (
      <OthelloBoard
        game={game as Othello}
        playable={playable}
        onMove={onMove}
        flat={flat}
      />
    ),
    views3d: true,
    hotSeat: true,
    note: (g) => ` · ${discs(g as Othello)}`,
    reason: (g) => discs(g as Othello),
    cpuDelay: () => 300,
  },
  chess: {
    icon: (side) => kingIcon(side === 0 ? 'w' : 'b'),
    Board: ({ game, playable, me, hotSeat, flat, onMove }) => (
      <ChessBoard
        game={game as Chess}
        playable={playable}
        me={hotSeat ? (game as Chess).turn : me === 0 ? 'w' : 'b'}
        onMove={onMove}
        flat={flat}
        flip={!hotSeat && me === 1}
      />
    ),
    views3d: true,
    hotSeat: true,
    note: (g) =>
      !(g as Chess).result && inCheck(g as Chess)
        ? L(' · 체크!', ' · Check!')
        : '',
    reason: (g) => tr((g as Chess).reason ?? ''),
    took: (g, side) => {
      const lost = captured(g as Chess);
      const mine = side === 0 ? lost.b : lost.w;
      const theirs = side === 0 ? lost.w : lost.b;
      const sum = (l: Kind[]) => l.reduce((a, k) => a + WORTH[k], 0);
      return {
        took: mine.map((k) => pieceIcon(side === 0 ? 'b' : 'w', k)),
        lead: lead(sum(mine), sum(theirs)),
      };
    },
    cpuDelay: () => 300,
  },
  janggi: {
    icon: (side) => janggiIcon(side === 0 ? 'K' : 'k'),
    Board: ({ game, playable, me, hotSeat, flat, onMove }) => (
      <JanggiBoard
        game={game as Janggi}
        playable={playable}
        me={hotSeat ? (game as Janggi).turn : me === 0 ? 'c' : 'h'}
        onMove={onMove}
        flat={flat}
        flip={!hotSeat && me === 1}
      />
    ),
    views3d: true,
    hotSeat: true,
    note: (g) => {
      const j = g as Janggi;
      if (settingUp(j)) return L(' · 상차림', ' · Setup');
      return !j.result && janggiCheck(j) ? L(' · 장군!', ' · Check!') : '';
    },
    reason: (g) => {
      const j = g as Janggi;
      const why = tr(j.reason ?? '');
      return j.score
        ? L(
            `${why} · 초 ${j.score[0]} : 한 ${j.score[1]}`,
            `${why} · Cho ${j.score[0]} : Han ${j.score[1]}`
          )
        : why;
    },
    took: (g, side) => {
      const lost = janggiCaptured(g as Janggi);
      const mine = side === 0 ? lost.h : lost.c;
      const theirs = side === 0 ? lost.c : lost.h;
      const sum = (l: JKind[]) => l.reduce((a, k) => a + JVALUE[k], 0);
      return {
        took: mine.map((k) =>
          janggiIcon((side === 0 ? k : k.toUpperCase()) as JPiece)
        ),
        lead: lead(sum(mine), sum(theirs)),
      };
    },
    cpuDelay: () => 300,
    extra: { label: '한 수 쉬기', move: JANGGI_PASS },
  },
  onecard: {
    icon: cardBackIcon,
    Board: ({ game, playable, me, onMove }) => (
      <CardBoard
        game={game as OneCard}
        playable={playable}
        me={me}
        onMove={onMove}
      />
    ),
    views3d: false,
    hotSeat: false,
    // 공격·무늬는 판 가운데 표시로 보임
    note: () => '',
    reason: (g) => tr((g as OneCard).reason ?? ''),
    cpuDelay: () => 450,
  },
  battle: {
    icon: cardBackIcon,
    Board: ({ game, playable, me, onMove }) => (
      <BattleBoard
        game={game as Battle}
        playable={playable}
        me={me}
        onMove={onMove}
      />
    ),
    views3d: false,
    hotSeat: false,
    note: (g) =>
      battlePlacing(g as Battle) ? L(' · 배 놓기', ' · Placing ships') : '',
    reason: () => L('배를 모두 가라앉혔어요', 'All ships sunk'),
    cpuDelay: () => 420,
  },
  baseball: {
    icon: cardBackIcon,
    Board: ({ game, playable, me, onMove, peer, onTell }) => (
      <BaseballBoard
        game={game as Baseball}
        playable={playable}
        me={me}
        onMove={onMove}
        peer={peer ?? null}
        onTell={onTell}
      />
    ),
    cpuTell: (g, side) => cpuInfo(g as Baseball, side),
    views3d: false,
    // 투수가 고른 공을 타자가 같은 화면에서 보게 되니 한 화면 둘이는 없음
    hotSeat: false,
    noUndo: true,
    fill: true,
    // 회·아웃은 판 위 점수판에 (점수판은 공이 홈에 닿을 때 바뀜: 여기 적으면 다시 보기 전에 결과가 먼저 새어 나감)
    note: () => '',
    // 마지막 승부를 다시 보여 주는 동안 (와인드업 + 날아옴 + 결과 글) 결과 창을 미룸
    resultDelay: 4200,
    reason: (g) => {
      const b = g as Baseball;
      return L(
        `${tr(b.reason ?? '')} · 원정 ${b.runs[1]} : 홈 ${b.runs[0]}`,
        `${tr(b.reason ?? '')} · Away ${b.runs[1]} : Home ${b.runs[0]}`
      );
    },
    // 투수는 사인을 보며 잠깐 생각한 뒤 던짐 (2~5초: 너무 빨리 오면 숨 돌릴 틈이 없음), 타자는 바로
    //  3아웃 공수 교대 뒤엔 더 쉼 (앞 공격의 마지막 장면과 새 투수가 겹치지 않게)
    quietMoves: true,
    cpuDelay: (g) => {
      const b = g as Baseball;
      if (b.pending !== null) return 550;
      const turn =
        !!b.last &&
        b.outs === 0 &&
        b.balls === 0 &&
        b.strikes === 0 &&
        (b.last.outcome === 'out' ||
          b.last.outcome === 'dp' ||
          b.last.outcome === 'strikeout');
      return 2200 + Math.random() * 2800 + (turn ? 2500 : 0);
    },
  },
  duel: {
    icon: cardBackIcon,
    Board: ({ game, playable, me, onMove, peer, onTell }) => (
      <DuelBoard
        game={game as Duel}
        playable={playable}
        me={me}
        onMove={onMove}
        peer={peer ?? null}
        onTell={onTell}
      />
    ),
    views3d: false,
    // 같은 화면에서 둘이 동시에 칠 수 없음 (온라인만)
    hotSeat: false,
    noUndo: true,
    fill: true,
    quietMoves: true,
    together: true,
    note: () => '',
    status: (g) => {
      const d = g as Duel;
      const stage = stageOf(d);
      return d.seed === null
        ? L('배팅볼 투수를 정하는 중…', 'Setting up the BP pitcher…')
        : stage === 0
          ? L(
              '둘이 같은 공을 동시에 쳐요 · 홈런이 많으면 이겨요',
              'You both hit the same pitches · most homers wins'
            )
          : L(`동점! 3스윙 승부 ${stage}`, `Tied · swing-off ${stage}`);
    },
    resultDelay: 2600,
    // 본 라운드 홈런 수, 3스윙 승부까지 갔으면 몇 번째·그 결과 (선공 : 후공)
    reason: (g) => {
      const d = g as Duel;
      const a = hrOf(d, 0);
      const b = hrOf(d, 1);
      const main = L(
        `홈런 ${a[0] ?? 0} : ${b[0] ?? 0}`,
        `HR ${a[0] ?? 0} : ${b[0] ?? 0}`
      );
      const n = Math.min(a.length, b.length) - 1;
      return n > 0
        ? `${main} · ${L(`3스윙 승부 ${n}번째 ${a[n]} : ${b[n]}`, `swing-off ${n}: ${a[n]} : ${b[n]}`)}`
        : main;
    },
    cpuDelay: () => 0,
  },
};
