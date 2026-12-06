/*
 * 야구 판 (캔버스 도트, 포수 뒤에서 본 모습, baseball3d.ts): 화면만으로 (휴대폰은 판 아래 단추도: 투수 구종·던지기, 타자 터치패드·스윙)
 * - 투수 차례: 경기장의 코스 (9×9: 존 5×5 + 둘레 볼 두 겹)를 눌러 고르고, 같은 곳을 한 번 더 누르면 타이밍 막대
 *   → 막대를 가운데에서 멈출수록 빠르고 정확하게, 어긋날수록 느리고 빗나감 (구속·빗나감은 던진 쪽이 정해 수에 담음)
 *   구종은 판을 시작할 때 고른 셋 (화면 왼쪽 위 칩, 휴대폰은 판 아래), 키보드: 1·2·3 구종 · 방향키·WASD 코스 · Space/Enter 던지기·멈추기
 *   2분 피치 클락 (넘기면 볼 하나)
 * - 타자 쪽: 배트 자리를 9×9 어디로든 (투수가 고르는 동안에도), 공이 존에 닿는 순간 보내고 싶은 쪽으로 스윙
 *   당겨치기·밀어치기는 휘두르는 순간 고름: 화면 왼쪽 (3루 쪽)·오른쪽 (1루 쪽)으로 (우타는 왼쪽이 당겨치기, 좌타는 반대)
 *   번트는 공이 오기 전에 자세를 잡음 (B·[번트 자세], 타석이 끝나면 풀림)
 *   키보드: 방향키·WASD 배트 · Z 왼쪽 · X 오른쪽 · Space 당겨치기 · B 번트 자세 / 마우스: 올린 자리로 배트, 왼쪽·오른쪽 클릭
 *   손가락: 판을 누르면 그 자리로 배트, 끄는 대로 따라옴 / 공이 날아오는 중에 판을 누르면 그 자리로 당겨치기
 *     배트를 잡은 채 다른 손가락으로 누르면 지금 자리로, 아래 터치패드 (끄는 만큼 배트가 미끄러지듯)·[◀ 당겨치기|밀어치기 ▶] 단추
 *   배트는 칸 사이까지 손가락·마우스를 그대로 따라 그리고, 판정은 가장 가까운 칸 / 안 치면 공이 지나간 뒤 저절로 지켜봄
 *   방식마다 스윙이 다름: 당겨치기는 앞에서 감아 돌고, 밀어치기는 끝까지 붙여 밀어내고, 번트는 배트를 눕혀 댐
 * - 맞은 공은 엔진이 정한 타구 (속도·발사각·방향·비거리)대로 날아가고 (baseball3d battedPath), 오른쪽 아래 작은 구장에 위에서 본 길,
 *   구속 표시 아래 타구 속도·발사각·비거리, 맞는 순간 타구 속도만큼 진동·타격음 (sfx)·세면 화면이 살짝 흔들림
 *   공이 없을 때 휘두르면 연습 스윙 (수는 안 둠)
 * - 구종·투구 폼마다 다른 궤적 (공 그림자·잔상, baseball3d.ts), 홈에 닿으면 구속 표시
 * - 상대·컴퓨터가 친 승부는 다시 보여 줌 (투구 → 스윙 → 결과), 결과는 큰 글 (당겨친 안타·땅볼 아웃·희생번트 등)
 * 위에 점수판 (회·초말, 원정 : 홈, 볼·스트라이크·아웃, 주자), 피치 클락·직전 공·투구 수
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  CLOCK,
  comebacker,
  CLOCK_MS,
  GRID,
  KIND_NAMES,
  MIDDLE,
  PITCH_NAMES,
  BASE_PITCH,
  validPitches,
  TAKE,
  TIMES,
  STEP_MS,
  aimOf,
  batHandOf,
  batter,
  BUNT,
  PULL,
  PUSH,
  fenceAt,
  kindOf,
  isPitch,
  isSwing,
  offsetMs,
  play,
  pitchKmh,
  pitchMove,
  scatter,
  speedFor,
  SLOT_NAMES,
  SPEEDS,
  kmhOf,
  slotOf,
  infoBats,
  infoSlot,
  derbyKind,
  derbyPitch,
  isDerbyPitch,
  infoThrows,
  pitcher,
  playerInfo,
  seenBySide,
  startOf,
  swingMove,
  swingTiming,
  throwHandOf,
  timeOf,
  toMove,
  typeOf,
  zoneOf,
  type Baseball,
  type Batted,
  type Outcome,
  type Side,
} from '../games/baseball';
import { useBanner } from './Banner';
import {
  distText,
  speedLabel,
  speedOf,
  speedText,
  useSpeedUnit,
} from './units';
import {
  BATTER_MODE,
  batterAt,
  drawCrowd,
  VIDEO_BATTER_ALPHA,
  batterIdleFrame,
  batterSwingFrame,
  flightOf,
  followMs,
  videoWindupPhase,
  windupMs,
  H,
  RELEASE_PHASE,
  W,
  ZONE,
  PATH_DT,
  batAt,
  batShift,
  battedPath,
  cellPosAt,
  cellX,
  cellY,
  drawBall,
  mirrorAim,
  pitchAt,
  pitcherAxisX,
  plateAxisX,
  pitcherAt,
  pitcherSpritesReady,
  videoSlot,
  project,
  shadowOf,
  stadium,
  targetOf,
  OUTER,
  warm,
  warmBat,
  zoneAt,
} from './baseball3d';
import { loadBaseballPlayer, saveBaseballPlayer } from './store';
import { BoardWrap, useFitScale } from './boardKit';
import { L } from './i18n';
import { buzz } from './pixel';
import { hitSound } from './sfx';
import { setHold } from './match/hold';
import { Button, C, PHONE, backdrop, dialogCard, pixelBox } from './theme';

/** 투구가 날아오는 시간 (ms): 구종·구속마다 (3D 물리와 같게) */
const flightMs = (pitch: number) => flightOf(pitch) * 1000;
/** 배트에 맞은 결과 (진동) */
const HIT: Outcome[] = [
  'foul',
  'out',
  'dp',
  'sacfly',
  'error',
  'single',
  'double',
  'triple',
  'homer',
];
/** 휴대폰 가로 (높이가 낮음): 터치 단추를 경기장 오른쪽에 (MatchView의 가로 배치와 같은 조건) */
const LANDSCAPE_PHONE =
  '@media (orientation: landscape) and (max-height: 540px)';
/** 공수 교대 때 더 쉬는 시간 (ms) */
const TURN_REST = 2500;
/** 와인드업 시간 (0~1) → 동작 단계: 다리를 든 자세 (0.44)에서 잠깐 멈췄다가 빠르게 던짐 */
function windupPhase(t: number, slot: number) {
  // 영상 투수 (시험): 준비 → 발을 모은 세트 (잠깐 멈춤) → 영상 시간 그대로
  if (videoSlot(slot)) return videoWindupPhase(t, slot);
  if (t < 0.45) return (t / 0.45) * 0.44;
  if (t < 0.68) return 0.44 + ((t - 0.45) / 0.23) * 0.04;
  return 0.48 + ((t - 0.68) / 0.32) * (RELEASE_PHASE - 0.48);
}
/** 스윙: 누름보다 조금 앞서 시작해 누른 때 존을 가로지름 */
/** 영상 타자가 노리는 칸을 따라 움직이는 정도 (배트가 움직이는 양에 곱함): 옆으로 절반, 위아래는 1/10 (발이 타석 밖으로 내려가지 않게) */
const BODY_FOLLOW_X = 0.5;
const BODY_FOLLOW_Y = 0.1;
const SWING_PRE = 90;
const SWING_LEN = 260;
const TYPE_EN = [
  'Four-seam',
  'Curve',
  'Slider',
  'Changeup',
  'Cutter',
  'Sweeper',
  'Eephus',
  'Forkball',
  'Two-seam',
  'Knuckleball',
  'Splitter',
  'Slurve',
  'Knuckle curve',
];
/** 구종마다 실밥 회전 (0 역회전 · 1 앞회전 · 2 옆회전)과 한 바퀴 빠르기 (이퓨스볼은 느릿, 포크볼·스플리터는 거의 안 돎, 너클볼은 멈춘 듯) */
const SPIN = [0, 1, 2, 0, 2, 2, 1, 0, 0, 0, 0, 2, 1];
const SPIN_MS = [22, 30, 26, 30, 23, 24, 70, 140, 24, 900, 90, 28, 26];
const KIND_EN = ['Pull', 'Opposite field', 'Bunt'];
/** 구종 이름 (배팅볼은 따로) */
const pitchName = (pitch: number) =>
  isDerbyPitch(pitch) && derbyKind(pitch) === 0
    ? L('배팅볼', 'BP fastball')
    : L(PITCH_NAMES[typeOf(pitch)], TYPE_EN[typeOf(pitch)]);
/** 홈런더비 배팅볼 투수 고르기: 구종 (0 포심 배팅볼 · 1 이퓨스볼)과 투구 폼 */
type BpPick = { kind: number; slot: number };
/** 판을 톡 눌러 칠 때: 방향을 치는 때로 정함 (swing의 방식 대신) */
const AUTO = -1;
/** 판을 이만큼 꾹 누르고 있으면 번트 자세 (ms, 톡 누르기 250ms보다 넉넉히 길게) */
const BUNT_HOLD_MS = 400;
/**
 * 보내고 싶은 쪽 (화면 왼쪽 'L' = 3루 쪽 · 오른쪽 'R' = 1루 쪽) → 타격 방식: 마우스 왼쪽·오른쪽 클릭, Z·X 키, 휴대폰 단추
 * 우타는 왼쪽이 당겨치기, 좌타는 오른쪽이 당겨치기
 */
const kindToward = (side: 'L' | 'R', bats: number) =>
  (side === 'L') === (bats === 0) ? PULL : PUSH;
const kindName = (kind: number) => L(KIND_NAMES[kind], KIND_EN[kind]);

/** 칸 ↔ 9×9 자리 (방향키로 옮기기): [칸, 줄] */
const gridOf = (zone: number): [number, number] => [
  zone % GRID,
  Math.floor(zone / GRID),
];
const zoneOfGrid = (gx: number, gy: number) =>
  gx < 0 || gx >= GRID || gy < 0 || gy >= GRID ? null : gy * GRID + gx;
/** 칸을 (dx, dy)만큼 옮김 (가장자리에서 멈춤) */
const nudge = (zone: number, dx: number, dy: number) => {
  const [x, y] = gridOf(zone);
  const k = (v: number) => Math.max(0, Math.min(GRID - 1, v));
  return k(y + dy) * GRID + k(x + dx);
};

/** 투구 타이밍 막대: 한 번 오가는 시간 (ms), 지금 자리 (0~1, 가운데 0.5가 딱 맞음) */
const METER_MS = 1100;
const meterAt = (t0: number, now: number) => {
  const p = ((((now - t0) % METER_MS) + METER_MS) % METER_MS) / METER_MS;
  return p < 0.5 ? p * 2 : 2 - p * 2;
};

/** 보이는 스윙: 때·칸·손·방식 (0 당겨치기 · 1 밀어치기 · 2 번트), 칸 가운데에서 벗어난 만큼 (칸 단위, 그리기만) */
type SwingShot = {
  at: number;
  aim: number;
  hand: number;
  kind: number;
  off: [number, number];
};
const NO_OFF: [number, number] = [0, 0];

type Anim = {
  pitch: number;
  /** 공을 놓는 때 (performance.now) */
  release: number;
  live: boolean;
  /** 스윙한 때와 배트 자리 (없으면 지켜봄) */
  swing?: SwingShot;
  outcome?: Outcome;
  /** 맞은 공이 날아가는 길 (PATH_DT마다 3D 자리, 맞은 순간부터) */
  path?: [number, number, number][];
  /** 포수가 공을 놓침 (미트에 맞고 튀어 뒤로 빠짐) */
  wild?: boolean;
  /** 이 공의 타자가 좌타 (타구 지도를 왼쪽에), 없으면 지금 타자 쪽 */
  left?: boolean;
};

const OUT_TEXT = (o: Outcome): [string, boolean] => {
  switch (o) {
    case 'ball':
      return [L('볼', 'Ball'), false];
    case 'strike':
      return [L('스트라이크!', 'Strike!'), false];
    case 'whiff':
      return [L('헛스윙!', 'Swing and miss!'), false];
    case 'foul':
      return [L('파울', 'Foul'), false];
    case 'out':
      return [L('아웃', 'Out'), false];
    case 'sac':
      return [L('희생번트', 'Sacrifice bunt'), false];
    case 'dp':
      return [L('병살!', 'Double play!'), true];
    case 'sacfly':
      return [L('희생플라이', 'Sacrifice fly'), false];
    case 'error':
      return [L('실책!', 'Error!'), true];
    case 'single':
      return [L('안타!', 'Single!'), false];
    case 'double':
      return [L('2루타!', 'Double!'), true];
    case 'triple':
      return [L('3루타!', 'Triple!'), true];
    case 'homer':
      return [L('홈런!!', 'Home run!!'), true];
    case 'walk':
      return [L('볼넷', 'Walk'), false];
    case 'strikeout':
      return [L('삼진!', 'Strikeout!'), true];
  }
};

/**
 * 그릴 타구 방향: 파울인데 방향이 페어 지역 (±45° 안)인 공 (뒤로 넘어간 팝플라이·옆으로 빠진 번트)은
 * 가까운 파울 라인 바깥으로 (판정은 파울인데 공이 페어 지역에 떨어져 보이지 않게)
 */
const foulSide = (b: Batted, o: Outcome): Batted =>
  o === 'foul' && Math.abs(b.spray) <= 45
    ? {
        ...b,
        spray: (b.spray < 0 ? -1 : 1) * (52 + (Math.abs(b.spray) / 45) * 20),
      }
    : b;

/** 잡힌 타구 (공이 잡힌 곳에서 멈춤) */
const CAUGHT: Outcome[] = ['out', 'sac', 'dp', 'sacfly'];

/** 안타에 붙는 방향 말 (당겨친·밀어친): 타구 방향 (도, + 당기는 쪽) */
const sprayText = (spray: number) =>
  spray > 15
    ? L('당겨친 ', 'Pulled ')
    : spray < -15
      ? L('밀어친 ', 'Opposite-field ')
      : '';
/**
 * 결과 글: 아웃은 타구 모양 (땅볼·직선타·뜬공·팝플라이), 안타는 방향, 번트는 번트 안타
 * 그 뒤에 타구 속도·발사각 (중계 화면처럼)
 */
function resultText(o: Outcome, ball: Batted | null, kind: number) {
  const [base, big] = OUT_TEXT(o);
  let text = base;
  if (ball && o === 'out')
    text =
      kind === BUNT
        ? ball.la > 30
          ? L('번트 뜬공 아웃', 'Bunt pop out')
          : L('번트 아웃', 'Bunt out')
        : ball.la >= 50
          ? L('팝플라이 아웃', 'Pop out')
          : ball.la >= 25
            ? L('뜬공 아웃', 'Fly out')
            : comebacker(ball)
              ? L('투수 직선타', 'Liner to the pitcher')
              : ball.la >= 10
                ? L('직선타 아웃', 'Line out')
                : L('땅볼 아웃', 'Ground out');
  else if (ball && o === 'single' && kind === BUNT)
    text = L('번트 안타!', 'Bunt single!');
  else if (ball && ['single', 'double', 'triple', 'homer'].includes(o))
    text = sprayText(ball.spray) + base;
  return { text, big };
}

/** 내 선수: 투구 손·타격 손 (0 오른손 · 1 왼손), 투구 폼 (0 오버핸드 · 1 스리쿼터 · 2 사이드암 · 3 언더핸드), 이 게임에 쓸 구종 3개 (포심 다음 고른 차례: 1·2·3 키·단추 순서) */
type Player = { throws: number; slot: number; bats: number; pitches: number[] };
/** 지난번 고른 선수 (이 브라우저에 저장: 새 판 고르기의 처음 값, 처음엔 오른손 스리쿼터·포심·커브·슬라이더) */
let lastPlayer: Player = loadBaseballPlayer() ?? {
  throws: 0,
  slot: 1,
  bats: 0,
  pitches: [0, 1, 2],
};
const SLOT_EN = ['Overhand', 'Three-quarter', 'Sidearm', 'Underhand'];
/** 투구 폼 설명 (고르기 창) */
const SLOT_NOTE: [string, string][] = [
  ['가장 빠름 · 위아래로 크게 휨', 'Fastest · big drop'],
  ['빠르기·휨 고루 · 가장 흔함', 'Balanced · most common'],
  ['조금 느림 · 옆으로 크게 휨', 'Bit slower · big side run'],
  ['느림 · 아래에서 떠오름', 'Slow · rises from below'],
];
/** 비슷한 구종끼리 (고르기 창의 고를 구종 줄을 이 무리로 나눠 보여 줌): 빠른 공 · 휘는 공 · 떨어지는 공 · 특수 구종 */
const PITCH_GROUPS: [string, string, number[]][] = [
  ['빠른 공', 'Fastballs', [0, 8, 4]],
  ['휘는 공', 'Breaking', [2, 5, 11, 1, 12]],
  ['떨어지는 공', 'Off-speed', [3, 10, 7]],
  ['특수', 'Specialty', [9, 6]],
];
/** 구종 한 줄 설명 (고르기 창) */
const PITCH_NOTE: [string, string][] = [
  ['빠르고 곧게', 'Fast, straight'],
  ['떠올랐다 뚝', 'Loops and drops'],
  ['옆으로 크게', 'Big sideways break'],
  ['느리게 가라앉음', 'Slow and sinking'],
  ['끝에서 살짝', 'Late, small cut'],
  ['옆으로 훨씬 크게', 'Huge sweep'],
  ['느리게 무지개', 'Slow rainbow lob'],
  ['끝에서 뚝', 'Late, sharp drop'],
  ['팔 쪽으로 가라앉음', 'Runs and sinks'],
  ['이리저리 흔들림', 'Flutters unpredictably'],
  ['빠르게 뚝', 'Fast, late split'],
  ['대각선으로 크게', 'Big diagonal break'],
  ['날카롭게 뚝', 'Sharp, hard drop'],
];

/** 이어 하는 판 (새로 고침·다시 이음): 기록에서 내가 던진 손·폼·구종과 친 손을 되찾음 (못 찾은 것은 지난번 고른 것) */
function playerOf(g: Baseball, me: Side): Player {
  const p = { ...lastPlayer };
  const used: number[] = [];
  let s = startOf(g);
  for (const m of g.moves) {
    if (toMove(s) === me) {
      if (isPitch(m)) {
        p.throws = throwHandOf(m);
        p.slot = slotOf(m);
        if (!used.includes(typeOf(m))) used.push(typeOf(m));
      } else if (isSwing(m)) p.bats = batHandOf(m);
    }
    s = play(s, m) ?? s;
  }
  if (used.length) {
    // 포심은 늘 가짐 (던진 구종 중 나머지 둘, 모자라면 지난번 고른 것으로)
    const ts = [BASE_PITCH, ...used.filter((t) => t !== BASE_PITCH)];
    for (const t of [...lastPlayer.pitches, 1, 2, 3, 4])
      if (ts.length < 3 && !ts.includes(t)) ts.push(t);
    // 차례는 지난번 고른 차례 그대로 (고르기 창·게임 단추와 같게), 처음 보는 구종은 뒤에
    const at = (t: number) => {
      const i = lastPlayer.pitches.indexOf(t);
      return i < 0 ? 9 : i;
    };
    p.pitches = [BASE_PITCH, ...ts.slice(1, 3).sort((a, b) => at(a) - at(b))];
  }
  return p;
}

const isTouch = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** 홈런더비 라운드의 점수판 글 (DerbyMatch가 넘김) */
export type DerbyBoard = {
  /** 라운드 이름 (1라운드·준결승·결승·3스윙 승부) */
  round: string;
  /** 넘겨야 할 기록이나 비교할 기록 (예: '상대 7개', '4위 6개'), 없으면 null */
  mark: string | null;
  /** 이 라운드를 시작할 때 타격 손과 배팅볼 투수를 고름 (대회 첫 라운드만) */
  ask: boolean;
  /** 배팅볼 투수 (고르기 창의 처음 값) */
  bp: BpPick;
  /** 배팅볼 투수를 고름 */
  onBp: (p: BpPick) => void;
};

export default function BaseballBoard({
  game,
  playable,
  me,
  onMove,
  peer = null,
  onTell,
  derby,
}: {
  game: Baseball;
  playable: boolean;
  me: Side;
  onMove: (m: number) => void;
  /** 상대가 미리 알린 타격 손 (컴퓨터·온라인 상대), 모르면 null */
  peer?: number | null;
  /** 내 타격 손을 상대에게 알림 (온라인) */
  onTell?: (info: number) => void;
  /** 홈런더비 (나는 치기만, 배팅볼은 DerbyMatch가 던짐) */
  derby?: DerbyBoard;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  // 판은 점수판·단추를 뺀 남은 자리에 꽉 맞춤 (화면이 위아래로 넘치지 않게: GAMES.baseball.fill)
  //  정수 배로 끊으면 한 단계 차이로 크게 작아져서 자리에 딱 맞게 (경기장 그림이라 도트가 조금 고르지 않아도 괜찮음)
  const scale = useFitScale(W, H, wrap, true, true);
  const [banner, say, hush] = useBanner();
  // 속도 단위 (km/h·mph)를 바꾸면 다시 그림
  useSpeedUnit();
  /** 내 선수 (투구·타격 손, 구종 3가지): 판을 시작할 때 고름 */
  const [prefs, setPrefs] = useState(() =>
    game.moves.length ? playerOf(game, me) : lastPlayer
  );
  // 새 판 (기록 0수)이면 먼저 선수 고르기: 고르는 동안은 던지지도 치지도 않음 (컴퓨터도 기다림)
  //  (playable은 '지금 내 차례'라 먼저 치는 쪽은 처음에 거짓: 차례와 상관없이 고름)
  const len = game.moves.length;
  // 홈런더비는 대회 첫 라운드에만 고름 (타격 손과 배팅볼 투수)
  const fresh = game.result === null && len === 0 && (!derby || derby.ask);
  const [setup, setSetup] = useState(fresh);
  const [seenLen, setSeenLen] = useState(len);
  if (seenLen !== len) {
    setSeenLen(len);
    if (fresh) setSetup(true);
  }
  /**
   * 홈런더비: 친 공이 아직 날아가는 중 (경기장·작은 지도에서 공이 다 날아갈 때까지 다음 배팅볼을 멈춰 둠,
   * 배팅볼은 바로 이어 던져서 다음 투구가 날아가던 공을 지워 버리지 않게)
   */
  const [flying, setFlying] = useState(false);
  const flyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(flyTimer.current), []);
  useEffect(() => {
    setHold(setup || flying);
    return () => setHold(false);
  }, [setup, flying]);
  // 선수를 고르면 (이어 하는 판이면 바로) 내 타격 손을 상대에게 알림: 상대 투수가 타석 쪽을 미리 앎
  useEffect(() => {
    if (!setup) onTell?.(playerInfo(prefs.bats, prefs.throws, prefs.slot));
  }, [setup, prefs.bats, prefs.throws, prefs.slot, onTell]);
  /** 상대 타격 손: 상대가 알린 값, 없으면 이 판에서 상대가 친 손 (지난 공격의 내 손과 섞이지 않게 쪽마다 따로) */
  const sides = useMemo(() => seenBySide(game), [game]);
  const opp = (1 - me) as Side;
  const oppBats: number | null =
    peer !== null ? infoBats(peer) : sides.bats[opp];
  /** 상대 투수의 손·폼: 상대가 알린 값, 없으면 이 판에서 상대가 마지막으로 던진 공 */
  const oppPitch = sides.pitch[opp];
  const oppThrows =
    peer !== null
      ? infoThrows(peer)
      : oppPitch !== null
        ? throwHandOf(oppPitch)
        : 0;
  // 홈런더비는 첫 공 전에도 고른 배팅볼 투수 폼으로 (오버핸드가 잠깐 보였다 바뀌지 않게)
  const oppSlot =
    peer !== null
      ? infoSlot(peer)
      : oppPitch !== null
        ? slotOf(oppPitch)
        : derby
          ? derby.bp.slot
          : 0;
  // 온라인 새 판: 상대도 선수를 다 골라야 (고르면 상대가 알림을 보냄) 첫 공을 던짐
  //  (예전에는 먼저 고른 투수가 상대가 고르는 중에도 던질 수 있었음)
  const peerChoosing = onTell !== undefined && fresh && peer === null;
  const myTurn =
    playable &&
    !setup &&
    !peerChoosing &&
    game.result === null &&
    toMove(game) === me;
  /**
   * 승부 사이 쉼: 앞 승부 (공·타구·결과 글)가 끝나기 전엔 다음 공을 못 던짐 ('play'),
   * 공수 교대 때는 더 길게 쉬고 그동안 배트도 숨김 ('turn': 투수·타자 그림이 겹치지 않게)
   */
  const [rest, setRest] = useState<'play' | 'turn' | null>(null);
  /** 쉼이 끝나는 때 (performance.now): 다음 투구·와인드업은 이 뒤에 */
  const restUntil = useRef(0);
  const pitching = myTurn && game.pending === null && !rest;
  const batting = myTurn && game.pending !== null;
  /** 내가 타자 쪽: 투수가 아직 안 던져도 배트 높이를 미리 맞춰 둘 수 있음 (스윙은 공이 왔을 때만) */
  const readyBat =
    !setup && rest !== 'turn' && game.result === null && batter(game) === me;
  const [type, setType] = useState(() => prefs.pitches[0]);
  const [zone, setZone] = useState(MIDDLE);
  /** 배트 자리 (9×9 칸: 존 밖까지 위아래·좌우), 판정은 이 칸으로 */
  const [aim, setAim] = useState(MIDDLE);
  /** 배트의 실제 자리 (칸 단위 실수 [칸, 줄]): 손가락·마우스·터치패드로는 칸 사이도 부드럽게, 가장 가까운 칸이 aim */
  const pos = useRef<[number, number]>(gridOf(MIDDLE));
  const placeBat = (x: number, y: number) => {
    const k = (v: number) => Math.max(0, Math.min(GRID - 1, v));
    pos.current = [k(x), k(y)];
    setAim(Math.round(pos.current[1]) * GRID + Math.round(pos.current[0]));
  };
  /** 칸 가운데로 (키보드) */
  const placeCell = (z: number) => placeBat(...gridOf(z));
  /**
   * 번트 자세: B 키·[번트] 단추를 누르고 있는 동안만 (그동안 배트는 마우스·손가락·방향키를 따라 움직임)
   * 공이 홈에 닿을 때까지 누르고 있으면 저절로 대고, 그 전에 떼면 번트를 거둬들인 것 (지켜봄)
   */
  const [bunt, setBunt] = useState(false);
  /** 투구 타이밍 막대가 움직이기 시작한 때 (null: 아직 안 누름) */
  const [meter, setMeter] = useState<number | null>(null);
  // 차례가 바뀌거나 (피치 클락 위반·무르기로 같은 투수 차례가 다시 와도) 막대는 처음부터
  useEffect(() => setMeter(null), [pitching, len]);
  // 배트를 옮기면 그 칸의 휘두름을 미리 그려 둠
  useEffect(
    () => (readyBat ? warmBat(aim, bunt) : undefined),
    [aim, bunt, readyBat]
  );
  const [touch] = useState(isTouch);
  /** 지금 보이는 승부 (그리기 고리가 읽음) */
  const anim = useRef<Anim | null>(null);
  const view = useRef({
    pickZone: -1,
    aim: MIDDLE,
    bat: false,
    bunt: false,
    batHand: 0,
    oppBat: null as number | null,
    pitcherHand: 0,
    pitcherSlot: 0,
    derby: false,
    mapLeft: false,
  });
  // 기다리는 투수 그림의 손·폼: 지금 던지는 쪽 (나면 내 선수, 상대면 상대가 알린 것·상대가 던진 공), 공수가 바뀌어도 쪽마다 따로
  const myMound = pitcher(game) === me;
  /**
   * 지금 타자가 좌타면 (포수 쪽에서 보면 화면 오른쪽에 섬) 방금 공 칸·타구 지도를 왼쪽 아래로 (타자를 가리지 않게),
   * 우타는 오른쪽 아래 (상대 손을 아직 모르면 우타로)
   */
  const leftOf = (side: Side) =>
    (side === me ? prefs.bats : (oppBats ?? 0)) === 1;
  const boxLeft = leftOf(batter(game));
  /** 방금 공을 친 타자 쪽으로 (공수 교대 뒤에도 그 공의 구속·타구 정보가 새 타자 쪽으로 옮겨 가 내 선수를 가리지 않게) */
  const leftRef = useRef(leftOf);
  leftRef.current = leftOf;
  view.current = {
    pickZone: pitching ? zone : -1,
    aim,
    bat: readyBat,
    bunt,
    batHand: prefs.bats,
    // 상대가 치는 중이면 상대 손 (모르면 그리지 않음): 공을 던지기 전부터 타석 쪽이 보이게
    oppBat:
      !setup && game.result === null && batter(game) !== me && rest !== 'turn'
        ? oppBats
        : null,
    pitcherHand: myMound ? prefs.throws : oppThrows,
    pitcherSlot: myMound ? prefs.slot : oppSlot,
    derby: !!derby,
    mapLeft: boxLeft,
  };
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  /** 홈런더비: 이 라운드에 친 공이 떨어진 자리 (작은 구장 지도에 계속 남김, 공이 떨어진 때부터) */
  const marks = useRef<Mark[]>([]);

  // 승부가 끝남: last가 새것일 때만 (공을 던진 것만으로는 기록이 늘어도 승부가 끝난 게 아님)
  //  내가 친 것이면 그 자리에서 결과만, 상대·컴퓨터 것이면 처음부터 다시 보여 줌, 무르기·다시 맞춤이면 지움
  //  (이 효과가 아래 '칠 차례' 효과보다 먼저: 같은 때 둘 다 바뀌면 칠 차례가 마지막에 공을 다시 준비함)
  const last = game.last;
  const seen = useRef({ last, len });
  /** 지난번 본 회·초말 (공수 교대를 알아봄) */
  const halfSeen = useRef({ half: game.half, inning: game.inning });
  const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  /** 이때 (performance.now)까지 쉼 */
  const restFor = (until: number, turn: boolean) => {
    restUntil.current = until;
    clearTimeout(restTimer.current);
    const wait = until - performance.now();
    if (wait <= 0) return setRest(null);
    setRest(turn ? 'turn' : 'play');
    restTimer.current = setTimeout(() => setRest(null), wait);
  };
  /** '공수 교대' 글 예약 (무르기·나갈 때 지움) */
  const turnTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  useEffect(
    () => () => {
      clearTimeout(restTimer.current);
      clearTimeout(turnTimer.current);
    },
    []
  );
  /** 결과 큰 글 예약 (다음 공을 던져도 지우지 않음: 무르기·나갈 때만) */
  const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** 방금 공의 구속과 맞았으면 타구 속도·발사각·비거리 (판 오른쪽 위에 잠깐, 중계 화면처럼) */
  const [speedTag, setSpeedTag] = useState<{
    kmh: number;
    pitch: number;
    at: number;
    hit: Batted | null;
    /** 이 공의 타자가 좌타 (구속·방금 공 칸을 왼쪽에) */
    left: boolean;
  } | null>(null);
  /** 배트에 맞는 순간의 손맛 (진동·타격음·화면 흔들림): 결과 글보다 먼저, 맞는 그때 */
  const feelTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  useEffect(() => () => clearTimeout(feelTimer.current), []);
  /** 화면 흔들림: 끝나는 때·세기 (px), 그리기 고리가 캔버스를 살짝 흔듦 */
  const shake = useRef({ until: 0, amp: 0 });
  useEffect(() => {
    if (!speedTag) return;
    const t = setTimeout(() => setSpeedTag(null), 3200);
    return () => clearTimeout(t);
  }, [speedTag]);
  useEffect(() => () => clearTimeout(sayTimer.current), []);
  /**
   * 점수판에 보이는 판: 결과가 난 승부는 공이 홈에 닿아 결과 글이 뜰 때 함께 바뀜
   * (컴퓨터·상대가 일찍 답해도 다시 보기 전에 볼카운트·아웃·점수로 결과가 새지 않게)
   */
  const [shown, setShown] = useState(game);
  const latest = useRef(game);
  latest.current = game;
  const holding = useRef(false);
  useEffect(() => {
    const was = seen.current;
    seen.current = { last, len };
    if (len < was.len) {
      // 무르기: 쉼 없이 바로 (지금 회·초말부터 다시 셈)
      halfSeen.current = {
        half: latest.current.half,
        inning: latest.current.inning,
      };
      restFor(0, false);
      clearTimeout(turnTimer.current);
      anim.current = null;
      clearTimeout(sayTimer.current);
      hush();
      setSpeedTag(null);
      holding.current = false;
      setShown(latest.current);
      return;
    }
    // 같은 수 수인데 기록만 새로 맞춘 것 (판 맞추기로 다시 만든 판)은 다시 보여 주지 않음
    if (!last || last === was.last || len === was.len) return;
    // 피치 클락 위반: 던진 공이 없으니 글만
    if (last.pitch === CLOCK) {
      restFor(performance.now() + 1000, false);
      anim.current = null;
      clearTimeout(sayTimer.current);
      setSpeedTag(null);
      holding.current = false;
      setShown(latest.current);
      say(
        last.outcome === 'walk'
          ? L('시간 초과 · 볼넷', 'Pitch clock · Walk')
          : L('시간 초과 · 볼', 'Pitch clock · Ball'),
        false
      );
      return;
    }
    const a = anim.current;
    const now = performance.now();
    const release =
      a && a.live && a.pitch === last.pitch ? a.release : now + 700;
    const flight = flightMs(last.pitch);
    // 이 공을 친 쪽: 공수가 바뀌었으면 지금 타자의 반대쪽
    const g = latest.current;
    const turn =
      g.half !== halfSeen.current.half || g.inning !== halfSeen.current.inning;
    halfSeen.current = { half: g.half, inning: g.inning };
    const left = leftRef.current(turn ? ((1 - batter(g)) as Side) : batter(g));
    anim.current = {
      pitch: last.pitch,
      release,
      live: false,
      outcome: last.outcome,
      wild: !!last.wild,
      left,
      // 맞은 공이 날아갈 길 (엔진이 정한 타구 그대로)
      // 아웃이면 잡힌 곳에서 멈춤 (뜬공·직선타는 떨어지기 직전, 땅볼은 내야 끝), 굴러가는 공은 펜스에서
      path: last.ball
        ? battedPath(
            foulSide(last.ball, last.outcome),
            batHandOf(last.swing),
            targetOf(zoneOf(last.pitch)),
            CAUGHT.includes(last.outcome)
              ? last.outcome === 'out' && comebacker(last.ball)
                ? 'pitcher'
                : last.ball.la >= 10
                  ? 'air'
                  : 'ground'
              : null,
            fenceAt
          )
        : undefined,
      swing:
        last.swing === TAKE
          ? undefined
          : {
              at: release + flight + offsetMs(timeOf(last.swing)),
              aim: aimOf(last.swing),
              hand: batHandOf(last.swing),
              kind: kindOf(last.swing),
              // 내가 친 것이면 휘두른 그 자리 그대로 (칸 가운데로 튀지 않게)
              off: a?.swing && a.pitch === last.pitch ? a.swing.off : NO_OFF,
            },
    };
    // 홈런더비: 날아간 길과 떨어진 자리를 지도에 남김 (공이 다 날아간 뒤부터 보임)
    const path = anim.current.path;
    if (latest.current.derby && path && last.swing !== TAKE) {
      // 공이 떨어지고 잠깐 뒤까지 다음 공을 기다림
      const landed = release + flight + path.length * PATH_DT * 1000;
      setFlying(true);
      clearTimeout(flyTimer.current);
      flyTimer.current = setTimeout(
        () => setFlying(false),
        Math.max(0, landed + 500 - now)
      );
      marks.current.push({
        path: path
          .filter((_, k) => k % 4 === 0 || k === path.length - 1)
          .map(([x, , z]) => [x, z] as [number, number]),
        homer: last.outcome === 'homer',
        at: landed,
      });
    }
    // 다음 공까지 쉼: 공이 홈에 닿고 결과 글을 볼 만큼 (타구는 날아가는 동안 더), 공수 교대면 더 길게
    const settled =
      release + flight + (HIT.includes(last.outcome) ? 1900 : 1100);
    restFor(settled + (turn ? TURN_REST : 0), turn);
    clearTimeout(turnTimer.current);
    if (turn && g.result === null)
      turnTimer.current = setTimeout(
        () => {
          if (seen.current.len === len)
            say(L('공수 교대', 'Switch sides'), true);
        },
        Math.max(0, settled - now)
      );
    // 결과 글: 아웃은 타구 모양, 안타는 방향 (당겨친·밀어친)
    const r = resultText(
      last.outcome,
      last.ball,
      last.swing === TAKE ? PULL : kindOf(last.swing)
    );
    // 포수가 놓침: 낫아웃이면 타자가 1루로, 아니면 폭투·포일로 주자가 한 베이스씩
    const { text, big } = last.wild
      ? {
          text: last.dropped
            ? L('낫아웃! 타자 1루로', 'Dropped third strike! Batter to first')
            : `${r.text} · ${last.wild === 'pb' ? L('포일!', 'Passed ball!') : L('폭투!', 'Wild pitch!')} ${L('주자 진루', 'Runners advance')}`,
          big: true,
        }
      : r;
    clearTimeout(sayTimer.current);
    clearTimeout(feelTimer.current);
    // 배트에 맞은 순간: 타구 속도만큼 진동·타격음, 세게 맞으면 화면이 살짝 흔들림 (헛스윙·지켜봄은 조용히)
    const ball = last.ball;
    const contactAt = anim.current.swing?.at ?? release + flight;
    if (ball)
      feelTimer.current = setTimeout(
        () => {
          const homer = last.outcome === 'homer';
          if (last.swing !== TAKE && kindOf(last.swing) === BUNT) {
            buzz(8);
            hitSound(0.1, true);
            return;
          }
          buzz(
            homer
              ? [35, 40, 70]
              : ball.ev >= 145
                ? 30
                : ball.ev >= 110
                  ? 18
                  : 10
          );
          hitSound(homer ? 1 : Math.max(0, Math.min(1, (ball.ev - 90) / 80)));
          if (homer || ball.ev >= 145)
            shake.current = {
              until: performance.now() + (homer ? 220 : 150),
              amp: homer ? 3 : 2,
            };
        },
        Math.max(0, contactAt - now)
      );
    holding.current = true;
    sayTimer.current = setTimeout(
      () => {
        holding.current = false;
        setShown(latest.current);
        const d = latest.current.derby;
        // 홈런더비는 홈런일 때만 글 (아웃·안타 모양은 상관없음, 타구 속도·방향은 구속 표시와 지도에)
        if (!d || last.outcome === 'homer')
          say(
            last.scored > 0
              ? `${text} ${L(`+${last.scored}점`, `+${last.scored}`)}`
              : d && last.outcome === 'homer'
                ? `${text} ${L(`${d.homers}개`, `#${d.homers}`)}`
                : text,
            big || last.scored > 0
          );
        // 중계 화면처럼 구속 (공이 홈에 닿은 뒤)
        setSpeedTag({
          kmh: pitchKmh(last.pitch),
          pitch: last.pitch,
          at: performance.now(),
          // 번트·파울은 타구 정보 없이
          hit:
            ball && last.outcome !== 'foul' && kindOf(last.swing) !== BUNT
              ? ball
              : null,
          left,
        });
      },
      Math.max(0, release + flight + 120 - now)
    );
  }, [last, len, say, hush]);
  // 결과를 기다리는 중이 아니면 점수판은 지금 판 그대로 (투구·다시 맞춤 등)
  useEffect(() => {
    if (!holding.current) setShown(game);
  }, [game]);

  // 피치 클락: 투수 차례가 될 때마다 2분, 다 되면 던질 차례인 쪽 화면이 위반 (볼 하나)을 둠
  //  (차례가 바뀐 것은 그리는 중에 바로: 효과에서 하면 한 장면 동안 옛 시작 시각으로 0초가 될 수 있음)
  const pitchTurn =
    !game.derby && game.result === null && game.pending === null;
  const [clock, setClock] = useState({ len, start: Date.now() });
  if (clock.len !== len) setClock({ len, start: Date.now() });
  // 선수를 고르는 동안 (나든 상대든)은 시계를 멈추고, 둘 다 고르면 2분부터 다시
  const clockPaused = setup || peerChoosing;
  const [wasPaused, setWasPaused] = useState(clockPaused);
  if (wasPaused !== clockPaused) {
    setWasPaused(clockPaused);
    if (!clockPaused) setClock({ len, start: Date.now() });
  }
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (!pitchTurn) return;
    const t = setInterval(() => setTick(Date.now()), 250);
    return () => clearInterval(t);
  }, [pitchTurn]);
  const clockLeft =
    clock.len === len && !clockPaused
      ? Math.max(0, CLOCK_MS - Math.max(0, tick - clock.start))
      : CLOCK_MS;
  const fired = useRef(-1);
  useEffect(() => {
    // 이 시계 (투수 차례마다 새로 시작한 때)에서 한 번만: 무르기·새 판으로 같은 수 수에 돌아와도 다시 셈
    if (!pitching || clockLeft > 0 || fired.current === clock.start) return;
    fired.current = clock.start;
    moveRef.current(CLOCK);
  }, [pitching, clockLeft, clock.start]);

  // 공이 던져졌는데 내가 칠 차례가 아님 (내가 던짐·상대 타자가 치는 중): 바로 와인드업 → 공이 날아감을 보여 줌
  //  타자의 답이 오면 위 효과가 같은 던지는 때 그대로 결과를 이어 붙임 (컴퓨터가 일찍 답해도 공은 끝까지 날아감)
  useEffect(() => {
    // 선수를 고르는 중이면 (상대가 먼저 던져도) 고른 뒤에 와인드업부터
    if (setup || batting || game.pending === null) return;
    const a = anim.current;
    if (a && a.live && a.pitch === game.pending) return;
    const now = performance.now();
    const replayEnd = a && !a.live ? a.release + flightMs(a.pitch) + 900 : 0;
    const wu = windupMs(slotOf(game.pending));
    anim.current = {
      pitch: game.pending,
      release: Math.max(
        now + wu,
        replayEnd + wu * 0.6,
        restUntil.current + wu * 0.5
      ),
      live: true,
    };
  }, [setup, batting, game.pending, len]);

  // 내가 칠 차례: 와인드업 뒤 공을 던짐, 지나가도록 안 치면 지켜봄
  //  앞 승부를 다시 보여 주는 중이면 그게 끝난 뒤에 와인드업 (무르기·다시 맞춤 뒤에도 늘 새로 준비)
  useEffect(() => {
    if (!batting || game.pending === null) return;
    const now = performance.now();
    const prev = anim.current;
    const replayEnd =
      prev && !prev.live ? prev.release + flightMs(prev.pitch) + 900 : 0;
    const wu = windupMs(slotOf(game.pending));
    const a: Anim = {
      pitch: game.pending,
      release: Math.max(
        now + wu,
        replayEnd + wu * 0.6,
        restUntil.current + wu * 0.5
      ),
      live: true,
    };
    anim.current = a;
    const t = setTimeout(
      () => {
        if (anim.current === a && !a.swing) moveRef.current(TAKE);
      },
      a.release - now + flightMs(a.pitch) + 9 * STEP_MS + 40
    );
    return () => clearTimeout(t);
  }, [batting, game.pending, len, last]);

  // 그리기 (투수·배트 입체 그림은 처음에 조금씩 나눠 미리 만들어 둠)
  const bg = useMemo(() => stadium(), []);
  useEffect(() => warm(), []);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // 세게 맞은 순간 캔버스를 살짝 흔듦 (끝나면 제자리)
      const sh = shake.current;
      if (now < sh.until) {
        const d = () => Math.round((Math.random() * 2 - 1) * sh.amp);
        cv.style.transform = `translate(${d()}px, ${d()}px)`;
      } else if (cv.style.transform) cv.style.transform = '';
      // 타이밍 게임이라 프레임을 거르지 않음 (화면 주사율 그대로)
      g.drawImage(bg, 0, 0);
      drawCrowd(g, now);
      const a = anim.current;
      const { pickZone, aim, bat } = view.current;
      // 투수: 와인드업 (놓기 전 windupMs 동안 0 → 던지는 순간) → 마무리 (놓은 뒤 followMs)
      let phase = 0;
      if (a) {
        const before = a.release - now;
        const wu = windupMs(slotOf(a.pitch));
        if (before > 0 && before < wu)
          phase = windupPhase(1 - before / wu, slotOf(a.pitch));
        else if (before <= 0)
          phase = Math.min(
            1,
            RELEASE_PHASE +
              (-before / followMs(slotOf(a.pitch))) * (1 - RELEASE_PHASE)
          );
        if (before < -1600) phase = 0;
      }
      // 던지는 동작은 그 공의 투구 폼으로, 마무리가 끝나면 (세트로 돌아온 뒤) 지금 투수로:
      // 공수가 바뀌어도 다음 공을 던질 때까지 앞 투수가 남아 있지 않게
      const throwing = !!a && a.release - now >= -1600;
      const p = pitcherAt(
        phase,
        throwing ? slotOf(a.pitch) : view.current.pitcherSlot
      );
      // 왼손 투수는 거울처럼 뒤집어 그림
      const ph = throwing ? throwHandOf(a.pitch) : view.current.pitcherHand;
      if (ph) {
        const ax = pitcherAxisX();
        g.save();
        g.translate(Math.round(ax * 2), 0);
        g.scale(-1, 1);
        g.drawImage(p.c, p.x, p.y);
        g.restore();
      } else g.drawImage(p.c, p.x, p.y);
      drawZone(g, pickZone, bat ? aim : -1);
      if (a) drawPlay(g, a, now);
      // 배트: 칠 차례이거나 스윙을 보여 주는 중
      // 진짜 스윙 (공에 대고)이 보이는 중이 아니면 연습 스윙
      const real = a?.swing;
      const kr = real ? (now - real.at + SWING_PRE) / SWING_LEN : -1;
      const sw = real && kr >= 0 && kr <= 1.8 ? real : practice.current;
      const k = sw ? (now - sw.at + SWING_PRE) / SWING_LEN : -1;
      const [bAim, bk, bh, bi, off]: [
        number,
        number,
        number,
        number,
        [number, number],
      ] =
        sw && k >= 0 && k <= 1.8
          ? [sw.aim, Math.min(1, k), sw.hand, sw.kind, sw.off]
          : bat
            ? [
                aim,
                -1,
                view.current.batHand,
                // 기다리는 자세: 번트 자세면 배트를 눕혀 댐
                view.current.bunt ? BUNT : PULL,
                [
                  pos.current[0] - (aim % GRID),
                  pos.current[1] - Math.floor(aim / GRID),
                ],
              ]
            : view.current.oppBat !== null
              ? [MIDDLE, -1, view.current.oppBat, 0, NO_OFF]
              : [-1, -1, 0, 0, NO_OFF];
      // 시험 타자 (영상 그림): 시간으로만 장을 고름 — 기다림(릴리스 기준 내딛기) → 스윙은 그 순간 장에서 이어서 → 마무리에 잠깐 멈춤
      if (BATTER_MODE !== 'none' && (bAim >= 0 || a)) {
        // 스윙은 끝나고 0.3초쯤 마무리 장에 멈춘 뒤 기다리는 장으로
        const HOLD_K = 1.8 + 300 / SWING_LEN;
        const cand = real && kr >= 0 && kr <= HOLD_K ? real : practice.current;
        const kk = cand ? (now - cand.at + SWING_PRE) / SWING_LEN : -1;
        const waitBunt = bAim >= 0 && view.current.bunt;
        let frame: number;
        let bunting: boolean;
        if (cand && kk >= 0 && kk <= HOLD_K) {
          // 스윙 시작 순간의 장·번트 여부를 잠가 두고 끝까지 같은 그림으로
          const vb = videoSwing.current;
          const lock =
            vb && vb.at === cand.at
              ? vb
              : {
                  at: cand.at,
                  bunt: cand.kind === BUNT,
                  start: batterIdleFrame(now, cand.kind === BUNT),
                };
          videoSwing.current = lock;
          bunting = lock.bunt;
          frame = batterSwingFrame(Math.min(kk, 1.8), lock.start, bunting);
        } else {
          bunting = waitBunt;
          frame = batterIdleFrame(now, bunting);
        }
        const body = batterAt(frame, bunting);
        if (body) {
          // 손을 모를 때 (공수 교대 쉼·상대가 아직 안 친 판): 오른손으로 바꾸지 말고 마지막으로 보인 손 그대로
          const hand =
            bAim >= 0
              ? bh
              : (view.current.oppBat ?? a?.swing?.hand ?? lastBatHand.current);
          lastBatHand.current = hand;
          g.save();
          if (hand) {
            g.translate(Math.round(plateAxisX() * 2), 0);
            g.scale(-1, 1);
          }
          // 노리는 칸을 따라 몸을 조금 옮김 (배트가 갈 자리의 절반쯤, 위아래는 더 조금): 좌타는 거울 자리 기준
          let tx = 0;
          let ty = 0;
          if (bAim >= 0) {
            const col = (bAim % GRID) + off[0];
            const row = Math.floor(bAim / GRID) + off[1];
            const s = batShift(
              MIDDLE,
              (hand ? GRID - 1 - col : col) - 4,
              row - 4
            );
            tx = s.x * BODY_FOLLOW_X;
            ty = s.y * BODY_FOLLOW_Y;
          }
          // 스윙이 끝나 마우스 자리로 돌아갈 때 튀지 않게 부드럽게 따라감 (한동안 안 보였으면 바로 그 자리에: 공수 교대 뒤 앞 자리에서 미끄러져 오지 않게)
          const nb = bodyNudge.current;
          const ease = now - nb.at > 250 ? 1 : 0.25;
          nb.x += (tx - nb.x) * ease;
          nb.y += (ty - nb.y) * ease;
          nb.at = now;
          g.globalAlpha = VIDEO_BATTER_ALPHA;
          g.drawImage(
            body.c,
            body.x + Math.round(nb.x),
            body.y + Math.round(nb.y)
          );
          g.restore();
        }
      }
      if (bAim >= 0 && BATTER_MODE !== 'video') {
        // 칸 그림을 칸 안의 실제 자리만큼 밀어 그림 (손가락·마우스를 그대로 따라오게)
        const s = batShift(bAim, off[0], off[1]);
        // 좌타: 거울 자리의 오른손 배트를 뒤집어 그림
        const b = batAt(bh ? mirrorAim(bAim) : bAim, bk, bi);
        g.save();
        g.translate(Math.round(s.x), Math.round(s.y));
        if (bh) {
          g.translate(Math.round(plateAxisX() * 2), 0);
          g.scale(-1, 1);
        }
        g.drawImage(b.c, b.x, b.y);
        g.restore();
      }
      // 타구 길 작은 구장은 타자 위에
      // 홈런더비는 지도를 늘 (이 라운드에 떨어진 자리와 함께)
      if (a || view.current.derby)
        drawPlayMap(
          g,
          a,
          now,
          view.current.derby ? marks.current : null,
          a?.left ?? view.current.mapLeft
        );
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [bg]);

  /** 연습 스윙 (공이 없을 때·던지기 전·지나간 뒤): 배트만 휘두르고 수는 안 둠 */
  const practice = useRef<SwingShot | null>(null);
  /** 마지막으로 그린 타자 손 (모를 때 이어 씀, 처음엔 내 손) */
  const lastBatHand = useRef(prefs.bats);
  /** 영상 타자: 노리는 칸을 따라 옮긴 양 (화면 점, 부드럽게 따라감) */
  const bodyNudge = useRef({ x: 0, y: 0, at: 0 });
  /** 영상 타자: 진행 중인 스윙이 시작된 순간의 장과 번트 여부 (끝까지 고정) */
  const videoSwing = useRef<{
    at: number;
    bunt: boolean;
    start: number;
  } | null>(null);
  /** 날아오는 공에 댈 수 있는 때 (이때 휘두르면 수로 셈) */
  const ballLive = (now = performance.now()) => {
    const a = anim.current;
    return !!(
      batting &&
      a &&
      a.live &&
      !a.swing &&
      // 던지기 전엔 연습 스윙
      now >= a.release &&
      // 공이 이미 지나갔으면 (가장 늦은 칸보다 늦게) 연습 스윙: 볼을 늦은 헛스윙 스트라이크로 바꾸지 않게
      now - (a.release + flightMs(a.pitch)) <= 9 * STEP_MS
    );
  };
  /**
   * 스윙 (지금 때·배트 자리, 방식): 언제든 휘두를 수 있지만, 날아오는 공에 댄 첫 스윙만 수로 셈
   * 번트 자세면 어떤 단추·클릭이든 번트 (휘두르지 않고 댐)
   * AUTO (판을 톡 누름): 실제 타격처럼 치는 때로 방향을 정함, 공이 존에 닿기 전이면 당겨치기 · 뒤면 밀어치기
   */
  const swing = (how: number = PULL) => {
    if (!readyBat) return;
    // 번트 자세에선 누르는 것으로 아무것도 안 함: 공이 홈에 닿을 때 저절로 댐 (아래 effect)
    if (bunt && how !== BUNT) return;
    const a = anim.current;
    const now = performance.now();
    const kind = bunt
      ? BUNT
      : how !== AUTO
        ? how
        : a && ballLive(now) && now >= a.release + flightMs(a.pitch)
          ? PUSH
          : PULL;
    const [x, y] = pos.current;
    const h = Math.round(y) * GRID + Math.round(x);
    const shot: SwingShot = {
      at: now,
      aim: h,
      hand: prefs.bats,
      kind,
      off: [x - Math.round(x), y - Math.round(y)],
    };
    if (!a || !ballLive(now)) {
      // 휘두르는 중에 또 누르면 처음부터 다시 (끝나 가면)
      const p = practice.current;
      if (!p || now - p.at > SWING_LEN * 0.8) practice.current = shot;
      return;
    }
    a.swing = shot;
    const off = now - (a.release + flightMs(a.pitch));
    const time = Math.max(
      0,
      Math.min(TIMES - 1, Math.round(off / STEP_MS) + 9)
    );
    onMove(swingMove(h, time, kind, prefs.bats));
  };
  const swingRef = useRef(swing);
  swingRef.current = swing;
  /** [번트] 단추: 누르고 있는 동안 번트 자세 (손가락이 단추 밖으로 미끄러져도 뗄 때까지) */
  const holdBunt = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      // 눌러도 초점은 그대로 (Space가 스윙 대신 이 단추를 누르지 않게)
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setBunt(!derby);
    },
    onPointerUp: () => setBunt(false),
    onPointerCancel: () => setBunt(false),
    onLostPointerCapture: () => setBunt(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  // 번트 자세로 기다리면 공이 홈에 닿는 때 지금 배트 자리로 저절로 댐
  useEffect(() => {
    if (!batting || !bunt) return;
    let raf = 0;
    const check = () => {
      const a = anim.current;
      if (
        a &&
        a.live &&
        !a.swing &&
        performance.now() >= a.release + flightMs(a.pitch)
      ) {
        swingRef.current(BUNT);
        return;
      }
      raf = requestAnimationFrame(check);
    };
    raf = requestAnimationFrame(check);
    return () => cancelAnimationFrame(raf);
  }, [batting, bunt]);
  /**
   * 던지기: 처음 누르면 타이밍 막대가 움직이기 시작, 한 번 더 누르면 그 자리에서 멈춰 던짐
   * 가운데에서 멀수록 노린 칸에서 무작위로 빗나감 (빗나간 실제 칸을 수에 담아 두 쪽이 같음)
   */
  const throwIt = () => {
    if (!pitching || performance.now() < restUntil.current) return;
    if (meter === null) return setMeter(performance.now());
    const miss = Math.abs(meterAt(meter, performance.now()) - 0.5) * 2;
    setMeter(null);
    // 잘 맞출수록 빠르고 정확하게, 어긋날수록 느리고 빗나감
    onMove(
      pitchMove(
        type,
        scatter(zone, miss, type),
        speedFor(miss),
        prefs.throws,
        prefs.slot
      )
    );
  };

  /** 선수를 고름: 이 판은 이 선수로, 피치 클락은 지금부터 */
  const startWith = (p: Player, bp?: BpPick) => {
    if (bp) derby?.onBp(bp);
    lastPlayer = p;
    saveBaseballPlayer(p);
    setPrefs(p);
    setType(p.pitches[0]);
    setClock({ len, start: Date.now() });
    setSetup(false);
  };

  /** 캔버스 자리 (판 좌표) */
  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H,
    };
  };
  /** 판을 누르고 있는 손가락 (배트 자리 잡기): 누른 때·자리 (톡 누름과 끌기를 가름) */
  const batFinger = useRef<{
    id: number;
    t: number;
    x: number;
    y: number;
    /** 길게 누르기 (번트 자세) 타이머, 끌기 시작하면 취소 */
    hold?: ReturnType<typeof setTimeout>;
    /** 이 손가락이 번트 자세를 잡고 있음 */
    bunt?: boolean;
  } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    // 투수는 왼쪽 단추만, 타자는 왼쪽·오른쪽 (가운데 클릭으로는 던지거나 휘두르지 않게)
    if (e.button !== 0 && !(e.button === 2 && readyBat && !pitching)) return;
    const p = at(e);
    if (pitching) {
      // 타이밍 막대가 움직이는 중이면 아무 데나 눌러 멈춤
      if (meter !== null) return throwIt();
      const z = zoneAt(p.x, p.y);
      if (z === null) return;
      if (z === zone) throwIt();
      else setZone(z);
      return;
    }
    if (!readyBat) return;
    // 마우스: 누른 자리로, 누른 단추 쪽으로 스윙 (왼쪽 클릭은 왼쪽 · 오른쪽 클릭은 오른쪽으로)
    if (e.pointerType === 'mouse') {
      placeBat(...cellPosAt(p.x, p.y));
      return swing(kindToward(e.button === 2 ? 'R' : 'L', prefs.bats));
    }
    // 손가락: 다른 손가락이 배트를 잡고 있으면 지금 배트 자리로 스윙 (두 손으로)
    if (batFinger.current && batFinger.current.id !== e.pointerId)
      return swing(AUTO);
    // 누른 자리로 배트
    placeBat(...cellPosAt(p.x, p.y));
    // 공이 날아오는 중이면 그 자리로 바로 스윙 (마우스 클릭처럼), 아니면 끄는 대로 배트가 따라옴
    if (ballLive()) return swing(AUTO);
    const finger: NonNullable<typeof batFinger.current> = {
      id: e.pointerId,
      t: performance.now(),
      x: e.clientX,
      y: e.clientY,
    };
    // 끌지 않고 꾹 누르고 있으면 번트 자세 (투구 전에 잡음, 그 뒤로 끌면 번트 자세로 배트가 따라옴), 홈런더비는 번트 없음
    finger.hold = setTimeout(() => {
      if (batFinger.current !== finger || derby) return;
      finger.bunt = true;
      setBunt(true);
      navigator.vibrate?.(15);
    }, BUNT_HOLD_MS);
    batFinger.current = finger;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* 무시 */
    }
  };
  /** 마지막으로 키보드로 배트를 옮긴 때: 바로 뒤의 마우스 흔들림이 그 자리를 덮지 않게 */
  const keyAt = useRef(0);
  const onMoveP = (e: React.PointerEvent) => {
    if (!readyBat) return;
    if (e.pointerType === 'mouse') {
      if (performance.now() - keyAt.current < 1000) return;
    } else {
      const f = batFinger.current;
      if (f?.id !== e.pointerId) return;
      // 끌기 시작하면 길게 누르기 (번트)는 아님
      if (!f.bunt && Math.hypot(e.clientX - f.x, e.clientY - f.y) >= 10)
        clearTimeout(f.hold);
    }
    const p = at(e);
    placeBat(...cellPosAt(p.x, p.y));
  };
  // 배트를 잡은 손가락을 뗌: 끌지 않고 톡 눌렀으면 그 자리로 스윙 (공이 없으면 연습 스윙),
  // 다른 손가락 (스윙)을 떼는 건 상관없음
  const onUp = (e: React.PointerEvent) => {
    const h = batFinger.current;
    if (h?.id !== e.pointerId) return;
    batFinger.current = null;
    clearTimeout(h.hold);
    // 번트 자세를 잡던 손가락을 떼면 번트를 거둬들임
    if (h.bunt) return setBunt(false);
    const tap =
      e.type === 'pointerup' &&
      performance.now() - h.t < 250 &&
      Math.hypot(e.clientX - h.x, e.clientY - h.y) < 10;
    if (tap) swing(AUTO);
  };

  // 키보드: 투수 (1·2·3 구종, 방향키 코스, Space/Enter 던지기·멈추기), 타자 (방향키·WASD 배트 자리, Space/Enter 스윙)
  useEffect(() => {
    if (!pitching && !readyBat) return;
    const DIR: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      a: [-1, 0],
      A: [-1, 0],
      d: [1, 0],
      D: [1, 0],
      w: [0, -1],
      W: [0, -1],
      s: [0, 1],
      S: [0, 1],
    };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      // 입력 칸·단추·고르기에 초점이 있으면 그쪽 키 (Enter·Space로 단추 누르기 등)
      if (t?.closest?.('input, textarea, select, button, a, [contenteditable]'))
        return;
      // 창·감정 표현 고르기가 열려 있으면 그쪽 키 (방향키로 배트·코스가 움직이지 않게)
      if (
        document.querySelector(
          '[role="dialog"], [role="alertdialog"], [role="menu"]'
        )
      )
        return;
      const k = e.key;
      // 누르고 있어서 되풀이되는 Space·Enter는 무시 (던지기 막대를 바로 멈추거나 스윙을 거듭하지 않게)
      if (e.repeat && (k === ' ' || k === 'Enter')) {
        e.preventDefault();
        return;
      }
      if (DIR[k]) keyAt.current = performance.now();
      const d = DIR[k];
      if (pitching) {
        if (k === '1' || k === '2' || k === '3')
          setType(prefs.pitches[Number(k) - 1]);
        else if (d) {
          const [gx, gy] = gridOf(zone);
          const z = zoneOfGrid(gx + d[0], gy + d[1]);
          if (z !== null) setZone(z);
        } else if (k === ' ' || k === 'Enter') throwIt();
        else return;
      } else {
        if (d) placeCell(nudge(aim, d[0], d[1]));
        // Z 왼쪽으로 · X 오른쪽으로 (우타는 Z가 당겨치기), Space·Enter 당겨치기, B 누르는 동안 번트 자세
        else if (k === 'z' || k === 'Z') swing(kindToward('L', prefs.bats));
        else if (k === 'x' || k === 'X') swing(kindToward('R', prefs.bats));
        else if ((k === 'b' || k === 'B') && !derby) setBunt(true);
        else if (k === ' ' || k === 'Enter') swing(PULL);
        else return;
      }
      e.preventDefault();
    };
    // B를 떼거나 창을 벗어나면 번트 자세를 풂 (초점이 어디 있든)
    const keyUp = (e: KeyboardEvent) => {
      if (e.key === 'b' || e.key === 'B') setBunt(false);
    };
    const blur = () => setBunt(false);
    addEventListener('keydown', key);
    addEventListener('keyup', keyUp);
    addEventListener('blur', blur);
    return () => {
      removeEventListener('keydown', key);
      removeEventListener('keyup', keyUp);
      removeEventListener('blur', blur);
    };
  });

  /** 터치패드: 끈 만큼 (칸 단위) 배트를 옮김 */
  const slide = (dx: number, dy: number) =>
    placeBat(pos.current[0] + dx, pos.current[1] + dy);
  const side = (s: Side) => (s === 1 ? L('원정', 'Away') : L('홈', 'Home'));
  /** 투구 수·삼진을 보여 줄 투수: 지금 던지는 쪽, 공수 교대 쉼 동안은 방금 던진 쪽 (마지막 삼진도 보이게) */
  const mound: Side =
    rest === 'turn' && shown.half === game.half
      ? ((1 - pitcher(shown)) as Side)
      : pitcher(shown);
  /** 손가락: 판 아래 투구 단추 (상대가 칠 차례) */
  const pitchPad =
    touch && !setup && game.result === null && batter(game) !== me;
  const hint =
    !setup && peerChoosing
      ? L('상대가 선수를 고르는 중…', 'Opponent is choosing a player…')
      : rest === 'turn'
        ? L('공수 교대 중…', 'Switching sides…')
        : readyBat && bunt && !batting
          ? touch
            ? L(
                '번트: 누르고 있으면 공이 올 때 대요 · 끌어서 높이 맞추기',
                'Bunt: hold and it squares as the ball arrives · drag to match height'
              )
            : L(
                '번트: B를 누르고 있으면 공이 올 때 저절로 대요. 마우스·방향키로 배트 높이를 공에 맞춰요 (떼면 거둬들임)',
                'Bunt: hold B and the bat squares as the ball arrives. Move it to the ball with the mouse/arrows (let go to pull back)'
              )
          : rest && myTurn && game.pending === null
            ? L('다음 공 준비 중…', 'Getting ready…')
            : pitching
              ? touch
                ? meter !== null
                  ? L(
                      '막대가 가운데일 때 [멈춰 던지기]·경기장을 눌러요 (어긋날수록 빗나감)',
                      'Tap Release (or the field) when the bar is centered (off-center = wild)'
                    )
                  : L(
                      '경기장을 눌러 코스 · 아래에서 구종 · [던지기]로 타이밍 막대',
                      'Tap the field for a spot · pick a pitch below · Pitch for the timing bar'
                    )
                : meter !== null
                  ? L(
                      '막대가 가운데일 때 Space·클릭 (어긋날수록 빗나감)',
                      'Space/click when the bar is centered (off-center = wild)'
                    )
                  : L(
                      '코스: 클릭·방향키 · 구종: 1·2·3 · 던지기: 한 번 더 클릭·Space → 타이밍 막대',
                      'Spot: click/arrows · Pitch: 1·2·3 · Throw: click again/Space → timing bar'
                    )
              : batting
                ? touch
                  ? L(
                      bunt
                        ? '번트: 누르고 있으면 공이 올 때 대요 · 끌어서 높이 맞추기'
                        : '공이 올 때 경기장을 톡 (일찍 당겨치기 · 늦게 밀어치기) · 방향은 아래 단추',
                      bunt
                        ? 'Bunt: hold and it squares as the ball arrives · drag to match height'
                        : 'Tap the field as the ball arrives (early pulls, late goes oppo) · or use the buttons'
                    )
                  : bunt
                    ? L(
                        '번트: B를 누르고 있으면 공이 올 때 저절로 대요. 마우스·방향키로 배트 높이를 공에 맞춰요 (떼면 거둬들임)',
                        'Bunt: hold B and the bat squares as the ball arrives. Move it to the ball with the mouse/arrows (let go to pull back)'
                      )
                    : derby
                      ? L(
                          '배트: 마우스·방향키 · 왼쪽 클릭 (Z)은 왼쪽, 오른쪽 클릭 (X)은 오른쪽으로 침 · Space 당겨치기',
                          'Bat: mouse/arrows · Left click (Z) hits to the left, right click (X) to the right · Space pulls'
                        )
                      : L(
                          '배트: 마우스·방향키 · 왼쪽 클릭 (Z)은 왼쪽, 오른쪽 클릭 (X)은 오른쪽으로 침 · Space 당겨치기 · B 누르는 동안 번트',
                          'Bat: mouse/arrows · Left click (Z) hits to the left, right click (X) to the right · Space pulls · hold B to bunt'
                        )
                : game.result === null
                  ? game.pending === null
                    ? readyBat
                      ? derby
                        ? L(
                            '배팅볼 투수가 준비 중… 배트 자리를 미리 맞춰 두세요',
                            'BP pitcher is getting ready… set your bat'
                          )
                        : L(
                            touch
                              ? '투수가 고르는 중… 배트를 미리 맞춰요 · 경기장을 꾹 누르면 번트'
                              : '투수가 공을 고르는 중… 배트 자리를 미리 맞춰 두세요',
                            touch
                              ? 'Pitcher is choosing… set your bat · hold the field to bunt'
                              : 'Pitcher is choosing… set your bat position'
                          )
                      : derby
                        ? L(
                            '배팅볼 투수가 준비 중…',
                            'BP pitcher is getting ready…'
                          )
                        : L('투수가 공을 고르는 중…', 'Pitcher is choosing…')
                    : L('타자가 치는 중…', 'Batter is up…')
                  : '';
  return (
    <Wrap>
      {derby && shown.derby ? (
        <Board
          className="score"
          aria-label={L('점수판', 'Scoreboard')}
          data-derby
        >
          <div className="inn">{derby.round}</div>
          <div className="score">
            <span data-me>
              {L('홈런', 'HR')} <b>{shown.derby.homers}</b>
            </span>
            {derby.mark && <span>{derby.mark}</span>}
          </div>
          <div className="swings">
            {shown.derby.used < shown.derby.swings
              ? L(
                  `남은 스윙 ${shown.derby.swings - shown.derby.used}`,
                  `${shown.derby.swings - shown.derby.used} swings left`
                )
              : shown.derby.extend && shown.result === null
                ? L('홈런이면 계속', 'Keep going while it flies')
                : L('스윙 끝', 'Out of swings')}
          </div>
        </Board>
      ) : (
        <Board className="score" aria-label={L('점수판', 'Scoreboard')}>
          <div className="inn">
            {L(
              `${shown.inning + 1}회 ${shown.half === 0 ? '초' : '말'}`,
              `${shown.half === 0 ? 'Top' : 'Bot'} ${shown.inning + 1}`
            )}
            <small>
              {game.result !== null
                ? ''
                : batter(game) === me
                  ? L(' · 내 공격', ' · You bat')
                  : L(' · 내 수비', ' · You pitch')}
            </small>
          </div>
          <div className="score">
            <span data-me={me === 1}>
              {side(1)} <b>{shown.runs[1]}</b>
            </span>
            <span data-me={me === 0}>
              {side(0)} <b>{shown.runs[0]}</b>
            </span>
          </div>
          <div className="count">
            <Dots label="B" n={shown.balls} of={3} tone="ball" />
            <Dots label="S" n={shown.strikes} of={2} tone="strike" />
            <Dots label="O" n={shown.outs} of={2} tone="out" />
          </div>
          <div className="bases" aria-label={L('주자', 'Runners')}>
            <i data-on={shown.bases[1]} className="b2" />
            <i data-on={shown.bases[2]} className="b3" />
            <i data-on={shown.bases[0]} className="b1" />
          </div>
        </Board>
      )}
      <Clock className="clock" aria-live="off">
        {pitchTurn ? (
          <span
            className="left"
            data-hurry={clockLeft <= 10_000}
            aria-label={L(
              `피치 클락 ${Math.ceil(clockLeft / 1000)}초`,
              `Pitch clock ${Math.ceil(clockLeft / 1000)}s`
            )}
          >
            ⏱ {Math.floor(Math.ceil(clockLeft / 1000) / 60)}:
            {String(Math.ceil(clockLeft / 1000) % 60).padStart(2, '0')}
          </span>
        ) : (
          // 시계가 없을 때도 같은 자리를 차지 (가로 화면은 한 줄 높이도 그대로)
          <span className="left" aria-hidden>
            {'\u00a0'}
          </span>
        )}
        {/* 직전 공의 구종·구속 (중계 화면처럼, 던진 뒤에만) */}
        <span className="last">
          {shown.last && shown.last.pitch !== CLOCK
            ? `${pitchName(shown.last.pitch)} ${speedText(pitchKmh(shown.last.pitch))}`
            : ''}
        </span>
        {derby ? (
          <span className="pc">
            {shown.derby && shown.derby.longest > 0
              ? L(
                  `가장 멀리 ${distText(shown.derby.longest)}`,
                  `Longest ${distText(shown.derby.longest)}`
                )
              : ''}
          </span>
        ) : (
          <span
            className="pc"
            aria-label={L(
              `${side(mound)} 투수 투구 수 ${shown.pitches[mound]} · 삼진 ${shown.ks[mound]}`,
              `${side(mound)} pitcher: ${shown.pitches[mound]} pitches · ${shown.ks[mound]} K`
            )}
          >
            {/* 지금 던지는 투수만: 투구 수와 삼진 (KKK처럼 쌓임, 많으면 K×n) */}
            {side(mound)} · {L('투구 수', 'Pitches')}{' '}
            <b>{shown.pitches[mound]}</b>
            {shown.ks[mound] > 0 && (
              <span className="ks">
                {shown.ks[mound] <= 9
                  ? 'K'.repeat(shown.ks[mound])
                  : `K×${shown.ks[mound]}`}
              </span>
            )}
          </span>
        )}
      </Clock>
      <BoardWrap ref={wrap} className="field">
        {/* 캔버스 크기 그대로의 틀: 구종 칩·안내 글을 경기장 안에 겹쳐 놓음 */}
        <div className="frame" style={{ width: W * scale, height: H * scale }}>
          <canvas
            ref={canvas}
            width={W}
            height={H}
            style={{
              width: W * scale,
              height: H * scale,
              cursor: pitching || readyBat ? 'crosshair' : 'default',
              touchAction: 'none',
            }}
            role="img"
            aria-label={L(
              '야구장 (포수 뒤에서 본 모습)',
              'Ballpark (catcher view)'
            )}
            onPointerDown={onDown}
            onPointerMove={onMoveP}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            // 오른쪽 클릭은 밀어치기·당겨치기 (브라우저 메뉴를 띄우지 않음)
            onContextMenu={(e) => e.preventDefault()}
          />
          {pitching && !touch && (
            <Types
              role="radiogroup"
              aria-label={L('구종', 'Pitch')}
              data-flip={boxLeft}
            >
              {prefs.pitches.map((k, i) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={type === k}
                  // 눌러도 초점은 그대로 (초점이 단추에 남으면 Space가 던지기 대신 이 단추를 누름)
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setType(k)}
                >
                  <kbd>{i + 1}</kbd> {L(PITCH_NAMES[k], TYPE_EN[k])}
                </button>
              ))}
              <button
                className="throw"
                onPointerDown={(e) => e.preventDefault()}
                onClick={throwIt}
              >
                {meter !== null
                  ? L('멈춰 던지기', 'Release')
                  : L('던지기', 'Pitch')}
              </button>
            </Types>
          )}
          {pitching && meter !== null && <PitchMeter t0={meter} />}
          {/* PC: 클릭한 쪽으로 침 (우타는 왼쪽 클릭이 당겨치기), B를 누르는 동안 번트 (휴대폰은 아래 단추) */}
          {readyBat && !touch && (
            <Types
              role="group"
              aria-label={L('타격', 'Batting')}
              data-flip={boxLeft}
              data-kind="intent"
            >
              {!derby && (
                <button aria-pressed={bunt} data-on={bunt} {...holdBunt}>
                  <kbd>B</kbd> {L('누르는 동안 번트', 'Hold to bunt')}
                </button>
              )}
              {!bunt && (
                <p className="legend">
                  <span>
                    <kbd>Z</kbd> {L('왼쪽 클릭', 'Left click')}{' '}
                    <b>{kindName(kindToward('L', prefs.bats))}</b>
                  </span>
                  <span>
                    <kbd>X</kbd> {L('오른쪽 클릭', 'Right click')}{' '}
                    <b>{kindName(kindToward('R', prefs.bats))}</b>
                  </span>
                </p>
              )}
            </Types>
          )}
          {/* 큰 글·구속은 따로 자리 (조건부 칩·막대 사이에 바로 두면 지난 글이 남아 겹겹이 쌓임) */}
          <div className="overlay">
            {/* 상대 타자가 선 쪽 (포수 쪽에서 보면 우타는 왼쪽 · 좌타는 오른쪽 타석) */}
            {view.current.oppBat !== null && (
              <BatterTag data-side={view.current.oppBat ? 'right' : 'left'}>
                {L('타자', 'Batter')}{' '}
                <b>
                  {view.current.oppBat ? L('좌타', 'Left') : L('우타', 'Right')}
                </b>
              </BatterTag>
            )}
            {banner}
            {/* 방금 공: 온 자리·휘두른 배트 자리·타이밍 (구속 표시와 함께 떴다 사라짐) */}
            {speedTag && shown.last && shown.last.pitch !== CLOCK && (
              <LastPitch
                key={`last-${speedTag.at}`}
                left={speedTag.left}
                pitch={shown.last.pitch}
                swing={shown.last.swing}
                missed={shown.last.swing !== TAKE && !shown.last.ball}
              />
            )}
            {speedTag && (
              <SpeedTag
                key={`speed-${speedTag.at}`}
                aria-live="polite"
                data-flip={speedTag.left}
              >
                <b>{speedOf(speedTag.kmh)}</b>
                <small>{speedLabel()}</small>
                <span>{pitchName(speedTag.pitch)}</span>
                {/* 맞았으면 타구 속도·발사각 (뜬공은 비거리도) */}
                {speedTag.hit && (
                  <em>
                    {L('타구', 'Exit')} {speedText(speedTag.hit.ev)} ·{' '}
                    {Math.round(speedTag.hit.la)}°
                    {speedTag.hit.la >= 20 &&
                      ` · ${distText(speedTag.hit.dist)}`}
                  </em>
                )}
              </SpeedTag>
            )}
          </div>
        </div>
      </BoardWrap>
      {/* 손가락: 배트 높이·스윙 단추 (끌기보다 빠름, 누르는 순간 바로) */}
      {/* 손가락: 구종·던지기 단추는 판 아래 (엄지가 닿는 곳), 쉬는 동안은 흐리게 (자리는 그대로) */}
      {pitchPad && (
        <PitchPad className="pads">
          <div
            className="types"
            role="radiogroup"
            aria-label={L('구종', 'Pitch')}
          >
            {prefs.pitches.map((k) => (
              <button
                key={k}
                role="radio"
                aria-checked={type === k}
                data-on={type === k}
                disabled={!pitching || meter !== null}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => setType(k)}
              >
                {L(PITCH_NAMES[k], TYPE_EN[k])}
              </button>
            ))}
          </div>
          <button
            className="throw"
            disabled={!pitching}
            onPointerDown={(e) => {
              e.preventDefault();
              throwIt();
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {meter !== null
              ? L('멈춰 던지기', 'Release')
              : L('던지기', 'Pitch')}
          </button>
        </PitchPad>
      )}
      {/* 공수 교대·선수 고르기·판이 끝난 뒤처럼 단추가 없을 때도 같은 높이의 빈 칸 (경기장이 위아래로 움직이지 않게) */}
      {touch && !pitchPad && !(touch && readyBat) && (
        <div className="pads" aria-hidden />
      )}
      {touch && readyBat && (
        <BatPad className="pads">
          <TouchPad
            name={L('배트 자리 터치패드', 'Bat position pad')}
            onSlide={slide}
          />
          {/* 화면 왼쪽 단추는 왼쪽 (3루 쪽), 오른쪽 단추는 오른쪽 (1루 쪽)으로 침: 우타는 왼쪽이 당겨치기
              그 아래 [번트]는 누르고 있는 동안 번트 자세 (다른 손가락으로 배트를 옮김) */}
          <div className="swings">
            <div className="row">
              {[kindToward('L', prefs.bats), kindToward('R', prefs.bats)].map(
                (kind, i) => (
                  <button
                    key={kind}
                    className="swing"
                    data-kind={kind}
                    aria-label={`${L('스윙', 'Swing')}: ${kindName(kind)}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      swing(kind);
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    {i === 0 && <i aria-hidden>◀</i>}
                    {kindName(kind)}
                    {i === 1 && <i aria-hidden>▶</i>}
                  </button>
                )
              )}
            </div>
            {!derby && (
              <button
                className="swing bunt"
                data-kind={BUNT}
                data-on={bunt}
                aria-pressed={bunt}
                {...holdBunt}
              >
                {bunt
                  ? L(
                      '번트 자세 · 공이 오면 대요',
                      'Bunting · squares on contact'
                    )
                  : L('누르는 동안 번트', 'Hold to bunt')}
              </button>
            )}
          </div>
        </BatPad>
      )}
      {/* 판 아래에 (판 위에 띄우면 맨 아래 볼 칸을 가림) */}
      <p className="hint">{hint || '\u00a0'}</p>
      {setup && <PlayerSetup first={prefs} bp={derby?.bp} onDone={startWith} />}
    </Wrap>
  );
}

/**
 * 판을 시작할 때 내 선수 고르기: 투구 손·투구 폼·타격 손, 구종 5가지 중 3가지
 * 홈런더비 (bp가 있으면)는 타격 손과 배팅볼 투수 (구종 포심·이퓨스볼, 투구 폼)
 */
function PlayerSetup({
  first,
  bp: firstBp,
  onDone,
}: {
  first: Player;
  bp?: BpPick;
  onDone: (p: Player, bp?: BpPick) => void;
}) {
  const [p, setP] = useState(first);
  const batOnly = !!firstBp;
  const [bp, setBp] = useState<BpPick>(firstBp ?? { kind: 0, slot: 0 });
  /** 배팅볼 구속 범위 (km/h, 가장 느린·빠른 단계) */
  const bpKmh = [0, SPEEDS - 1].map((v) =>
    pitchKmh(derbyPitch(bp.kind, MIDDLE, v, bp.slot))
  );
  useSpeedUnit();
  /** 포심 말고 고른 구종 (2가지) */
  const others = p.pitches.filter((x) => x !== BASE_PITCH);
  const toggle = (t: number) => {
    // 포심은 늘 가짐: 고른 것을 누르면 빠짐, 2개일 때 새로 누르면 먼저 고른 것과 바꿈
    if (t === BASE_PITCH) return;
    const next = others.includes(t)
      ? others.filter((x) => x !== t)
      : [...(others.length >= 2 ? others.slice(1) : others), t];
    setP({ ...p, pitches: [BASE_PITCH, ...next] });
  };
  /** 둘 중 하나 (붙은 단추 한 쌍) */
  const pair = (
    label: string,
    value: number,
    names: [string, string],
    pick: (v: number) => void
  ) => (
    <div className="pair" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div>
        {names.map((name, v) => (
          <button
            key={v}
            role="radio"
            aria-checked={value === v}
            data-on={value === v}
            onClick={() => pick(v)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
  const ready = batOnly || validPitches(p.pitches);
  // 처음엔 시작 단추에 초점 (Enter로 바로), 창이 아래로 밀리지 않게 스크롤 없이
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  /** 구종 줄: PC 마우스 휠 (위아래)로도 좌우로 넘김, 아래 막대 (bar·thumb)는 늘 보이는 스크롤 막대 */
  const strip = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    // 넘길 카드가 남은 쪽 끝을 흐리게 (끝에서 잘린 카드가 '더 있음'으로 보이게)
    const edges = () => {
      // 막대: 보이는 만큼의 길이와 자리 (넘길 게 없으면 막대 전체)
      const th = thumb.current;
      if (th) {
        const all = Math.max(1, el.scrollWidth);
        th.style.width = `${(el.clientWidth / all) * 100}%`;
        th.style.left = `${(el.scrollLeft / all) * 100}%`;
      }
      el.dataset.left = String(el.scrollLeft > 2);
      el.dataset.right = String(
        el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      );
    };
    edges();
    const ro = new ResizeObserver(edges);
    ro.observe(el);
    // 막대 끌기 (막대 위) · 누르기 (빈 곳: 그쪽으로 한 화면)
    const track = bar.current;
    let drag: { x: number; left: number } | null = null;
    const down = (e: PointerEvent) => {
      if (!track) return;
      e.preventDefault();
      if (e.target === thumb.current) {
        drag = { x: e.clientX, left: el.scrollLeft };
        track.setPointerCapture(e.pointerId);
        return;
      }
      const r = thumb.current!.getBoundingClientRect();
      el.scrollBy({
        left: (e.clientX < r.left ? -1 : 1) * el.clientWidth * 0.8,
        behavior: 'smooth',
      });
    };
    const move = (e: PointerEvent) => {
      if (!drag || !track) return;
      el.scrollLeft =
        drag.left + ((e.clientX - drag.x) * el.scrollWidth) / track.clientWidth;
    };
    const up = () => (drag = null);
    track?.addEventListener('pointerdown', down);
    track?.addEventListener('pointermove', move);
    track?.addEventListener('pointerup', up);
    track?.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('scroll', edges, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('scroll', edges);
      track?.removeEventListener('pointerdown', down);
      track?.removeEventListener('pointermove', move);
      track?.removeEventListener('pointerup', up);
      track?.removeEventListener('pointercancel', up);
    };
    // 카드가 내 구종 ↔ 고를 구종으로 옮겨 가면 넘길 끝도 다시 셈
  }, [batOnly, p.pitches]);
  return (
    <Setup>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={L('내 선수 고르기', 'Choose your player')}
      >
        <header>
          <small>PLAYER</small>
          <h2>{L('내 선수', 'Your player')}</h2>
          <p>
            {batOnly
              ? L(
                  '홈런더비에서 칠 타석과 배팅볼 투수를 골라요',
                  'Pick your side of the plate and your BP pitcher'
                )
              : L(
                  '이 게임에서 던지고 칠 선수를 골라요',
                  'Set up who pitches and bats for you this game'
                )}
          </p>
        </header>
        {/* 가운데만 스크롤 (시작 단추는 늘 아래에 보임)
            위: 투수 미리 보기 | 투구 폼 (공을 놓는 높이 차례로 위에서 아래로), 그 아래 (넓은 화면은 오른쪽) 손 고르기, 맨 아래 구종 줄 */}
        <div className="body">
          <div className="top">
            <PitcherPreview
              slot={batOnly ? bp.slot : p.slot}
              hand={batOnly ? 0 : p.throws}
              pitch={
                batOnly
                  ? derbyPitch(bp.kind, MIDDLE, 2, bp.slot)
                  : pitchMove(
                      others[others.length - 1] ?? BASE_PITCH,
                      MIDDLE,
                      2,
                      p.throws,
                      p.slot
                    )
              }
            />
            <div
              className="slots"
              role="radiogroup"
              aria-label={
                batOnly
                  ? L('배팅볼 투수 폼', 'BP arm slot')
                  : L('투구 폼', 'Arm slot')
              }
            >
              <h3>
                {batOnly
                  ? L('배팅볼 투수 폼', 'BP arm slot')
                  : L('투구 폼', 'Arm slot')}
              </h3>
              {SLOT_NAMES.map((name, k) => {
                const on = (batOnly ? bp.slot : p.slot) === k;
                return (
                  <button
                    key={k}
                    role="radio"
                    aria-checked={on}
                    data-on={on}
                    onClick={() =>
                      batOnly
                        ? setBp({ ...bp, slot: k })
                        : setP({ ...p, slot: k })
                    }
                  >
                    {L(name, SLOT_EN[k])}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="hands">
            {batOnly ? (
              <>
                {pair(
                  L('타격', 'Bats'),
                  p.bats,
                  [L('우타', 'Right'), L('좌타', 'Left')],
                  (v) => setP({ ...p, bats: v })
                )}
                {pair(
                  L('배팅볼', 'Pitch'),
                  bp.kind,
                  [L('포심', 'Four-seam'), L('이퓨스볼', 'Eephus')],
                  (v) => setBp({ ...bp, kind: v })
                )}
                <p className="top-speed">
                  {L('구속', 'Speed')}{' '}
                  <b>
                    {speedOf(bpKmh[0])}~{speedOf(bpKmh[1])}
                  </b>{' '}
                  {speedLabel()}
                  <span>
                    {bp.kind === 0
                      ? L('느리고 곧게', 'Slow and straight')
                      : L('아주 느리게 높이 떴다 떨어짐', 'Slow, high lob')}
                  </span>
                </p>
              </>
            ) : (
              <>
                {pair(
                  L('투구', 'Throws'),
                  p.throws,
                  [L('우투', 'Right'), L('좌투', 'Left')],
                  (v) => setP({ ...p, throws: v })
                )}
                {pair(
                  L('타격', 'Bats'),
                  p.bats,
                  [L('우타', 'Right'), L('좌타', 'Left')],
                  (v) => setP({ ...p, bats: v })
                )}
                <p className="top-speed">
                  {L('포심 최고', 'Four-seam up to')}{' '}
                  <b>{speedOf(kmhOf(0, SPEEDS - 1, p.slot))}</b> {speedLabel()}
                  <span>{L(...SLOT_NOTE[p.slot])}</span>
                </p>
              </>
            )}
          </div>
          {!batOnly && (
            <section className="pitch-sec">
              <h3>
                {L('구종', 'Pitches')}{' '}
                <b data-full={ready}>{others.length}/2</b>
                {/* 모자랄 때만 몇 가지 더인지 */}
                {!ready && (
                  <small>
                    {L(
                      `${2 - others.length}가지 더`,
                      `${2 - others.length} more`
                    )}
                  </small>
                )}
              </h3>
              {/* 내 구종 (고정): 포심 (기본, 뺄 수 없음) + 고른 2가지 (누르면 빠짐), 빈 자리는 점선
                  고를 구종: 아직 안 고른 것만 좌우로 넘기며 (누르면 내 구종으로, 2가지면 먼저 고른 것과 바꿈) */}
              <div className="pitch-row">
                <div
                  className="mine"
                  role="group"
                  aria-label={L('내 구종', 'My pitches')}
                >
                  <div
                    className="card-pitch base"
                    role="note"
                    aria-label={L(
                      `${PITCH_NAMES[BASE_PITCH]} (기본, 늘 포함)`,
                      `${TYPE_EN[BASE_PITCH]} (standard, always included)`
                    )}
                  >
                    <em>{L('기본', 'Standard')}</em>
                    <b>{L(PITCH_NAMES[BASE_PITCH], TYPE_EN[BASE_PITCH])}</b>
                    <i>
                      {speedOf(kmhOf(BASE_PITCH, 2, p.slot))} {speedLabel()}
                    </i>
                  </div>
                  {[0, 1].map((k) => {
                    const t = others[k];
                    return t === undefined ? (
                      <div key={`empty${k}`} className="card-pitch empty">
                        {L('고르기', 'Pick')}
                      </div>
                    ) : (
                      <button
                        key={t}
                        className="card-pitch picked"
                        data-on
                        aria-label={L(
                          `${PITCH_NAMES[t]} 빼기`,
                          `Remove ${TYPE_EN[t]}`
                        )}
                        onClick={() => toggle(t)}
                      >
                        <b>{L(PITCH_NAMES[t], TYPE_EN[t])}</b>
                        <i>
                          {speedOf(kmhOf(t, 2, p.slot))} {speedLabel()}
                        </i>
                      </button>
                    );
                  })}
                </div>
                <div className="strip">
                  <div
                    ref={strip}
                    className="pitches"
                    role="group"
                    aria-label={L('고를 구종', 'Pitches to pick')}
                  >
                    {/* 무리마다 이름표와 세로 줄로 나눔, 다 고른 무리는 빠짐 */}
                    {PITCH_GROUPS.map(([ko, en, types]) => {
                      const left = types.filter(
                        (t) => t !== BASE_PITCH && !p.pitches.includes(t)
                      );
                      if (!left.length) return null;
                      return (
                        <div
                          key={ko}
                          className="fam"
                          role="group"
                          aria-label={L(ko, en)}
                        >
                          <span>{L(ko, en)}</span>
                          <div>
                            {left.map((t) => (
                              <button
                                key={t}
                                className="card-pitch"
                                aria-label={L(
                                  `${PITCH_NAMES[t]} 고르기`,
                                  `Pick ${TYPE_EN[t]}`
                                )}
                                onClick={() => toggle(t)}
                              >
                                <b>{L(PITCH_NAMES[t], TYPE_EN[t])}</b>
                                <small>{L(...PITCH_NOTE[t])}</small>
                                <i>
                                  {speedOf(kmhOf(t, 2, p.slot))} {speedLabel()}
                                </i>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* 늘 보이는 스크롤 막대 (휠·밀기가 없어도 끌거나 눌러서 넘김) */}
                  <div className="sbar" ref={bar} aria-hidden>
                    <i ref={thumb} />
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
        <Button
          ref={go}
          className="go"
          $tone="ice"
          disabled={!ready}
          onClick={() =>
            onDone({ ...p, pitches: [BASE_PITCH, ...others] }, firstBp && bp)
          }
        >
          {ready
            ? L('이 선수로 시작', 'Play ball')
            : L(
                `구종을 ${2 - others.length}개 더 골라 주세요`,
                `Pick ${2 - others.length} more pitch${others.length === 1 ? '' : 'es'}`
              )}
        </Button>
      </div>
    </Setup>
  );
}

/** 미리 보기 틀 (판 좌표): 네 폼의 동작 전부가 들어가고 투수판 가운데를 축으로 좌우 같게 (왼손으로 뒤집어도 제자리) */
let previewFrame: { x0: number; y0: number; w: number; h: number } | null =
  null;
function previewBox() {
  if (previewFrame) return previewFrame;
  const ax = pitcherAxisX();
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  const ready = pitcherSpritesReady();
  for (let k = 0; k < SLOT_NAMES.length; k++)
    // 동작 전부 (영상 그림은 장마다 옆으로 옮겨 가니 모든 단계를 잼)
    for (let s = 0; s <= 32; s++) {
      const a = pitcherAt(s / 32, k);
      x1 = Math.min(x1, a.x);
      y1 = Math.min(y1, a.y);
      x2 = Math.max(x2, a.x + a.c.width);
      y2 = Math.max(y2, a.y + a.c.height);
    }
  // 아래로는 스트라이크 존까지 (고른 구종이 존 가운데로 날아오는 길이 다 보이게)
  const ch = cellY(0) - cellY(1);
  y2 = Math.max(y2, project([0, OUTER.y1 - 7 * ch, ZONE.z]).y + 6);
  // 옆으로 넉넉하게 (경기장이 더 보이고 투수가 너무 크지 않게, 팔을 뻗어도 잘리지 않게)
  const half = Math.ceil(Math.max(ax - x1, x2 - ax) * 1.45) + 6;
  const box = {
    x0: Math.floor(ax) - half,
    y0: Math.floor(y1) - 8,
    w: half * 2,
    h: Math.ceil(y2 - y1) + 12,
  };
  // 영상 그림을 다 불러오기 전에는 대신 그린 투수 크기라 기억하지 않음 (불러온 뒤 다시 잼)
  if (ready) previewFrame = box;
  return box;
}
/** 미리 보기 한 바퀴: 판과 똑같이 와인드업 (windupMs) → 마무리 (followMs, 공이 존에 닿고 잠깐까지), 그다음 끝 자세 0.5초, 처음 자세 0.4초 */
const PREVIEW_MS = [500, 400];

/**
 * 고른 폼의 투구 동작을 되풀이해 보여 줌 (판과 같은 도트 그림, 왼손은 뒤집음)
 * pitch: 그 공 (마지막으로 고른 구종을 존 가운데로)을 판과 똑같이 날려 보여 줌 (잔상·회전 실밥)
 * 움직임 줄이기를 켠 기기에서는 공을 놓는 순간 한 장만
 */
function PitcherPreview({
  slot,
  hand,
  pitch,
}: {
  slot: number;
  hand: number;
  pitch: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    /**
     * 보여 줄 틀: 투수 동작 전부가 들어가는 틀을 칸의 가로세로 비율에 맞춰 위아래 (또는 옆)로 늘림
     * (칸을 빈 띠 없이 경기장으로 꽉 채우고, 투수는 늘 다 보이게)
     */
    let box = previewBox();
    const fit = () => {
      const base = previewBox();
      const aspect = cv.clientWidth / Math.max(1, cv.clientHeight);
      if (!isFinite(aspect) || aspect <= 0) {
        box = base;
      } else if (base.w / aspect >= base.h) {
        const h = Math.round(base.w / aspect);
        // 위아래 고루 늘리되 경기장 그림 밖 (관중석 위 빈 하늘)으로는 안 나가게: 넘치면 아래 (잔디) 쪽으로
        const y0 = base.y0 - Math.round((h - base.h) / 2);
        box = { ...base, y0: Math.max(0, Math.min(y0, H - h)), h };
      } else {
        const w = Math.round(base.h * aspect);
        box = { ...base, x0: base.x0 - Math.round((w - base.w) / 2), w };
      }
      cv.width = box.w;
      cv.height = box.h;
    };
    fit();
    const g = cv.getContext('2d')!;
    /** 영상 그림을 불러왔으면 틀을 다시 잼 (그 전 틀은 대신 그린 투수 크기라 영상 투수가 잘림) */
    const remeasure = () => {
      if (previewFrame || !pitcherSpritesReady()) return;
      fit();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    // 배경: 판과 같은 경기장 도트 그림에서 투수 뒤 자리 그대로 (마운드·잔디·펜스·관중석), 판 밖은 밤하늘
    const field = stadium();
    const back = () => {
      g.fillStyle = '#1b2c4c';
      g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(field, -box.x0, -box.y0);
    };
    const draw = (phase: number) => {
      remeasure();
      const sp = pitcherAt(phase, slot);
      g.clearRect(0, 0, cv.width, cv.height);
      back();
      zone();
      g.save();
      if (hand) {
        g.translate(cv.width, 0);
        g.scale(-1, 1);
      }
      g.drawImage(sp.c, sp.x - box.x0, sp.y - box.y0);
      g.restore();
    };
    /** 존 (투수 뒤 배경 위, 투수보다 먼저) */
    const zone = () => {
      g.save();
      g.translate(-box.x0, -box.y0);
      drawZone(g, -1, -1);
      g.restore();
    };
    /** 날아오는 공: 판의 그리기 그대로 (release: 공을 놓는 때, performance.now) */
    const ball = (release: number, now: number) => {
      g.save();
      g.translate(-box.x0, -box.y0);
      drawPlay(g, { pitch, release, live: true }, now);
      g.restore();
    };
    const still =
      typeof matchMedia !== 'undefined' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      draw(RELEASE_PHASE);
      // 영상 그림을 불러올 때까지 가끔 다시 그림
      const t = setInterval(() => {
        draw(RELEASE_PHASE);
        if (previewFrame) clearInterval(t);
      }, 300);
      return () => {
        clearInterval(t);
        ro.disconnect();
      };
    }
    const [hold, rest] = PREVIEW_MS;
    // 판에서 던질 때와 같은 시간표 (와인드업 단계 · 마무리 길이), 끝 자세는 공이 존에 닿고 잠깐 뒤까지
    const wu = windupMs(slot);
    const fm = followMs(slot);
    const end = Math.max(fm + hold, flightOf(pitch) * 1000 + 450);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const cycle = wu + end + rest;
      const t = (now - t0) % cycle;
      draw(
        t < wu
          ? windupPhase(t / wu, slot)
          : t < wu + fm
            ? RELEASE_PHASE + ((t - wu) / fm) * (1 - RELEASE_PHASE)
            : t < wu + end
              ? 1
              : 0
      );
      // 공을 놓는 순간 (와인드업 끝)부터 판처럼 날아옴
      if (t >= wu && t < wu + end) ball(now - t + wu, now);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [slot, hand, pitch]);
  return (
    <div className="preview" aria-hidden>
      <canvas ref={ref} />
    </div>
  );
}

/** 터치패드에서 배트 한 칸을 옮기는 손가락 거리 (px, 천천히 끌 때) */
const PAD_PX = 16;
/**
 * 배트 자리 터치패드 (휴대폰): 노트북 터치패드처럼 손가락을 끈 만큼 배트가 미끄러지듯 움직임
 * 빠르게 밀면 더 멀리 (가속), 손을 뗐다가 다시 끌면 그 자리에서 이어서. 패드 어디를 눌러도 됨
 */
function TouchPad({
  name,
  onSlide,
}: {
  name: string;
  /** 옮길 만큼 (칸 단위, 실수) */
  onSlide: (dx: number, dy: number) => void;
}) {
  const pad = useRef<HTMLDivElement>(null);
  /** 손가락 자리 (패드 안 px, 떼면 null): 빛으로 보임 */
  const [dot, setDot] = useState<[number, number] | null>(null);
  const st = useRef<{ id: number; x: number; y: number; t: number } | null>(
    null
  );
  const slideRef = useRef(onSlide);
  slideRef.current = onSlide;
  const local = (e: React.PointerEvent): [number, number] => {
    const r = pad.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const stop = () => {
    st.current = null;
    setDot(null);
  };
  return (
    <div
      ref={pad}
      className="pad"
      role="group"
      aria-label={name}
      onPointerDown={(e) => {
        e.preventDefault();
        // 손가락이 패드 밖으로 나가도 계속 받음 (만든 이벤트 등 잡을 수 없는 포인터면 그냥 둠)
        try {
          pad.current?.setPointerCapture(e.pointerId);
        } catch {
          /* 무시 */
        }
        st.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          t: e.timeStamp,
        };
        setDot(local(e));
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (!s || s.id !== e.pointerId) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        // 빠르게 밀수록 더 멀리 (터치패드 가속): 천천히는 한 칸에 PAD_PX, 빠르면 최대 2.5배
        const speed = Math.hypot(dx, dy) / Math.max(1, e.timeStamp - s.t);
        const gain = 1 + Math.min(1.5, Math.max(0, speed - 0.25) * 1.2);
        if (dx || dy)
          slideRef.current((dx * gain) / PAD_PX, (dy * gain) / PAD_PX);
        st.current = { ...s, x: e.clientX, y: e.clientY, t: e.timeStamp };
        setDot(local(e));
      }}
      onPointerUp={(e) => st.current?.id === e.pointerId && stop()}
      onPointerCancel={(e) => st.current?.id === e.pointerId && stop()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <b
        className="dot"
        data-on={dot !== null}
        style={
          dot
            ? {
                transform: `translate(${dot[0].toFixed(1)}px, ${dot[1].toFixed(1)}px)`,
              }
            : undefined
        }
      />
    </div>
  );
}

/** 투구 타이밍 막대: 표시가 좌우로 오가고 가운데 (초록)에서 멈추면 노린 곳 그대로 */
function PitchMeter({ t0 }: { t0: number }) {
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (mark.current)
        mark.current.style.left = `${meterAt(t0, performance.now()) * 100}%`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [t0]);
  return (
    <Meter aria-hidden>
      <span className="sweet" />
      <i ref={mark} />
    </Meter>
  );
}

const Meter = styled.div`
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 9%;
  height: 14px;
  background: linear-gradient(
    90deg,
    #ff6b78 0%,
    #ffd36b 28%,
    #5fd39a 46%,
    #5fd39a 54%,
    #ffd36b 72%,
    #ff6b78 100%
  );
  box-shadow:
    0 0 0 2px #0b1f3a,
    0 0 0 4px #c4ebff;
  pointer-events: none;
  i {
    position: absolute;
    top: -6px;
    width: 4px;
    height: 26px;
    margin-left: -2px;
    background: #ffffff;
    box-shadow: 0 0 0 2px #0b1f3a;
  }
`;

/** 존: 얇은 얼음 테두리 + 3×3 칸 (3D 투영), 투수면 고른 코스, 타자면 노리는 높이 띠 */
/** 방금 공 칸의 칸 높이 (칸 너비 10 기준): 큰 화면의 칸과 같은 세로 비율 (스트라이크존 높이 ÷ 너비) */
const CELL_H = (10 * (cellY(0) - cellY(1))) / (cellX(1) - cellX(0));
/**
 * 방금 공 (오른쪽 아래 타구 지도 위 작은 칸, 중계 화면의 스트라이크존처럼): 9×9 칸에 공이 온 칸 (점),
 * 휘두른 배트 칸 (노란 테두리), 아래에 타이밍 (정타 때보다 빠르거나 늦은 ms, 판정과 같은 기준)
 */
function LastPitch({
  left,
  pitch,
  swing,
  missed,
}: {
  /** 왼쪽 아래에 (좌타자일 때) */
  left: boolean;
  pitch: number;
  swing: number;
  /** 휘둘렀는데 못 맞힘 (헛스윙): 타이밍·자리 중 무엇이 빗나갔는지 함께 */
  missed: boolean;
}) {
  const zone = zoneOf(pitch);
  const t = swingTiming(pitch, swing);
  const bat = swing === TAKE ? -1 : aimOf(swing);
  const timing = !t
    ? L('지켜봄', 'Taken')
    : kindOf(swing) === BUNT
      ? L('번트', 'Bunt')
      : t.grade === 0
        ? L('정타 타이밍', 'On time')
        : t.late > 0
          ? L(`${Math.round(t.late)}ms 늦음`, `${Math.round(t.late)}ms late`)
          : L(
              `${Math.round(-t.late)}ms 빠름`,
              `${Math.round(-t.late)}ms early`
            );
  // 헛스윙: 타이밍이 범위 밖이면 타이밍, 아니면 배트 자리 (위아래·좌우 세 칸 넘게)가 빗나간 것
  const why = !missed
    ? null
    : t && t.grade === 3
      ? L('헛스윙 · 타이밍이 빗나감', 'Miss · timing')
      : L('헛스윙 · 자리가 빗나감', 'Miss · bat position');
  const label = why ? `${timing} · ${why}` : timing;
  // 큰 화면의 칸과 같은 비율 (실제 스트라이크존처럼 세로로 긴 칸): 칸 너비 10, 높이 CELL_H
  const cell = (z: number) => [(z % GRID) * 10, Math.floor(z / GRID) * CELL_H];
  const [bx, by] = cell(zone);
  const lines = Array.from({ length: GRID + 1 }, (_, k) => k);
  return (
    <LastBox
      $left={left}
      aria-label={L(`방금 공: ${label}`, `Last pitch: ${label}`)}
    >
      <svg viewBox={`-1 -1 92 ${GRID * CELL_H + 2}`} aria-hidden>
        {/* 9×9 칸 전체 (바깥 볼 두 겹은 옅게), 가운데 5×5 스트라이크존은 진하게: 큰 화면과 같은 모양 */}
        <rect
          x="0"
          y="0"
          width="90"
          height={GRID * CELL_H}
          fill="rgba(200,240,255,0.08)"
        />
        {lines.map((k) => (
          <g key={k} stroke="rgba(235,248,255,0.22)" strokeWidth="0.6">
            <line x1={k * 10} y1="0" x2={k * 10} y2={GRID * CELL_H} />
            <line x1="0" y1={k * CELL_H} x2="90" y2={k * CELL_H} />
          </g>
        ))}
        <rect
          x="20"
          y={2 * CELL_H}
          width="50"
          height={5 * CELL_H}
          fill="rgba(200,240,255,0.1)"
          stroke="rgba(235,248,255,0.85)"
          strokeWidth="1.3"
        />
        {/* 배트 범위: 큰 화면의 배트와 같게 (가장 옅음 빗맞는 끝 두 칸 · 옅음 한 칸 · 진함 배트가 지나는 줄), 휘두른 칸은 테두리 */}
        {bat >= 0 &&
          (
            [
              [2, 2, 0.1],
              [1, 1, 0.16],
              [0, 1, 0.38],
            ] as const
          ).map(([dr, dc, a]) => {
            const c = bat % GRID;
            const r = Math.floor(bat / GRID);
            const c0 = Math.max(0, c - dc);
            const r0 = Math.max(0, r - dr);
            const c1 = Math.min(GRID, c + dc + 1);
            const r1 = Math.min(GRID, r + dr + 1);
            return (
              <rect
                key={`${dr}${dc}`}
                x={c0 * 10}
                y={r0 * CELL_H}
                width={(c1 - c0) * 10}
                height={(r1 - r0) * CELL_H}
                fill={`rgba(255,226,122,${a})`}
              />
            );
          })}
        {bat >= 0 && (
          <rect
            x={cell(bat)[0] + 0.9}
            y={cell(bat)[1] + 0.9}
            width="8.2"
            height={CELL_H - 1.8}
            fill="none"
            stroke="#ffe27a"
            strokeWidth="1.8"
          />
        )}
        <circle
          cx={bx + 5}
          cy={by + CELL_H / 2}
          r="4"
          fill="#ffffff"
          stroke="#0b1f3a"
          strokeWidth="1.3"
        />
      </svg>
      <figcaption data-on={!missed && t?.grade === 0}>
        {timing}
        {why && <small>{why}</small>}
      </figcaption>
    </LastBox>
  );
}

function drawZone(g: CanvasRenderingContext2D, pick: number, aim: number) {
  /** 칸 경계 (9×9): x는 칸 0 왼쪽 ~ 칸 8 오른쪽 끝, y는 줄 0 위 ~ 줄 8 아래 끝 */
  const cw = cellX(1) - cellX(0);
  const ch = cellY(0) - cellY(1);
  const xs = Array.from({ length: GRID + 1 }, (_, i) =>
    Math.round(project([-OUTER.x + i * cw, ZONE.y0, ZONE.z]).x)
  );
  const ys = Array.from({ length: GRID + 1 }, (_, i) =>
    Math.round(project([0, OUTER.y1 - i * ch, ZONE.z]).y)
  );
  const rect = (c0: number, r0: number, c1: number, r1: number) => ({
    x: xs[c0],
    y: ys[r0],
    w: xs[c1] - xs[c0],
    h: ys[r1] - ys[r0],
  });
  const all = rect(0, 0, GRID, GRID);
  const zone = rect(2, 2, 7, 7);
  // 바깥 볼 칸까지 옅은 칸 줄 (던지거나 칠 때만)
  if (pick >= 0 || aim >= 0) {
    g.fillStyle = 'rgba(200, 240, 255, 0.06)';
    g.fillRect(all.x, all.y, all.w, all.h);
    g.fillStyle = 'rgba(235, 248, 255, 0.13)';
    for (const x of xs) g.fillRect(x, all.y, 1, all.h);
    for (const y of ys) g.fillRect(all.x, y, all.w, 1);
  }
  g.fillStyle = 'rgba(200, 240, 255, 0.10)';
  g.fillRect(zone.x, zone.y, zone.w, zone.h);
  // 배트가 맞힐 수 있는 곳 (contact와 같게): 가장 옅은 노랑은 빗맞는 끝 (위아래 두 줄·좌우 두 칸),
  // 옅은 노랑은 잘 맞는 곳 (위아래·좌우 한 칸), 진한 노랑은 배트가 지나는 줄 (가장 잘 맞음)
  if (aim >= 0) {
    const c = aim % GRID;
    const r = Math.floor(aim / GRID);
    const box = (dr: number, dc: number) =>
      rect(
        Math.max(0, c - dc),
        Math.max(0, r - dr),
        Math.min(GRID, c + dc + 1),
        Math.min(GRID, r + dr + 1)
      );
    for (const [dr, dc, a] of [
      [2, 2, 0.06],
      [1, 1, 0.12],
      [0, 1, 0.32],
    ]) {
      const b = box(dr, dc);
      g.fillStyle = `rgba(255, 226, 122, ${a})`;
      g.fillRect(b.x, b.y, b.w, b.h);
    }
  }
  // 존 테두리 (진하게) + 존 안 칸 줄
  g.fillStyle = 'rgba(235, 248, 255, 0.75)';
  g.fillRect(zone.x, zone.y, zone.w, 1);
  g.fillRect(zone.x, zone.y + zone.h - 1, zone.w, 1);
  g.fillRect(zone.x, zone.y, 1, zone.h);
  g.fillRect(zone.x + zone.w - 1, zone.y, 1, zone.h);
  g.fillStyle = 'rgba(235, 248, 255, 0.2)';
  for (let k = 3; k < 7; k++) {
    g.fillRect(xs[k], zone.y, 1, zone.h);
    g.fillRect(zone.x, ys[k], zone.w, 1);
  }
  if (pick >= 0) {
    const cell = rect(
      pick % GRID,
      Math.floor(pick / GRID),
      (pick % GRID) + 1,
      Math.floor(pick / GRID) + 1
    );
    g.fillStyle = '#0b1f3a';
    g.fillRect(cell.x - 1, cell.y - 1, cell.w + 3, cell.h + 3);
    g.fillStyle = '#ffd36b';
    g.fillRect(cell.x, cell.y, cell.w + 1, cell.h + 1);
    g.fillStyle = '#0b1f3a';
    g.fillRect(
      cell.x + 2,
      cell.y + 2,
      Math.max(1, cell.w - 3),
      Math.max(1, cell.h - 3)
    );
  }
}

/** 지금 승부 그리기: 날아오는 공 (그림자·잔상·회전하는 실밥) · 결과 (날아가는 공·미트) */
function drawPlay(g: CanvasRenderingContext2D, a: Anim, now: number) {
  const type = typeOf(a.pitch);
  const zone = zoneOf(a.pitch);
  const T = flightOf(a.pitch);
  const flight = T * 1000;
  const t = (now - a.release) / flight;
  const hitAt = a.release + flight;
  if (t < 0) return;
  const hand = throwHandOf(a.pitch);
  const slot = slotOf(a.pitch);
  const at = (k: number) =>
    pitchAt(type, zone, Math.min(1, k) * T, T, hand, slot);
  if (t <= 1 || !a.outcome) {
    if (t > 1.35) return;
    const p3 = at(t);
    const p = project(p3);
    const sh = shadowOf(p3);
    g.fillStyle = 'rgba(30, 60, 100, 0.35)';
    g.fillRect(
      Math.round(sh.x - sh.w / 2),
      Math.round(sh.y),
      Math.round(sh.w),
      1
    );
    // 잔상: 지나온 길 (구종마다 다른 궤적이 보이게, 멀리 있을 때도 눈에 띄게)
    for (let k = 1; k <= 7; k++) {
      const q = project(at(Math.max(0, t - k * 0.035)));
      g.fillStyle = `rgba(255, 255, 255, ${0.42 - k * 0.05})`;
      const r = Math.max(0.8, 0.037 * q.s * 0.75);
      g.fillRect(
        Math.round(q.x - r),
        Math.round(q.y - r),
        Math.round(r * 2),
        Math.round(r * 2)
      );
    }
    // 실밥 회전: 직구는 빠른 역회전, 커브는 앞회전, 슬라이더는 옆회전
    // 멀리 (투수 쪽)서도 보이게 최소 크기·조금 크게
    drawBall(
      g,
      p.x,
      p.y,
      Math.max(1.6, 0.037 * p.s * 1.15),
      SPIN[type],
      (now - a.release) / SPIN_MS[type]
    );
    return;
  }
  const from = targetOf(zone);
  const path = a.path;
  const dt = (now - hitAt) / 1000;
  if (path) {
    // 맞는 순간 번쩍
    if (dt < 0.12) {
      const c = project(from);
      g.fillStyle = 'rgba(255, 246, 208, 0.9)';
      for (let i = 0; i < 10; i++) {
        const an = (i / 10) * Math.PI * 2;
        g.fillRect(
          Math.round(c.x + Math.cos(an) * 9),
          Math.round(c.y + Math.sin(an) * 9),
          2,
          2
        );
      }
    }
    // 계산된 길을 따라 (멈추거나 멀리 사라진 뒤엔 잠깐 두었다가 지움)
    const i = Math.floor(dt / PATH_DT);
    if (i < path.length + 60) {
      const p3 = path[Math.min(i, path.length - 1)];
      const p = project(p3);
      const sh = shadowOf(p3);
      g.fillStyle = 'rgba(30, 60, 100, 0.3)';
      g.fillRect(
        Math.round(sh.x - sh.w / 2),
        Math.round(sh.y),
        Math.round(sh.w),
        1
      );
      if (p.z > 0.5) drawBall(g, p.x, p.y, 0.037 * p.s, 0, dt * 40);
    }
  } else if (a.wild && dt < 1.1) {
    // 포수가 놓침: 빈 미트, 공은 미트에 맞고 옆·아래로 튀어 뒤로 빠짐 (바닥에 한 번 튐)
    const c = project(from);
    const R = 0.13 * c.s;
    g.fillStyle = '#3a2210';
    g.beginPath();
    g.arc(c.x, c.y + 1, R + 1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8a5a32';
    g.beginPath();
    g.arc(c.x, c.y + 1, R, 0, Math.PI * 2);
    g.fill();
    const side = zone % GRID < GRID / 2 ? -1 : 1;
    const bounce = Math.abs(Math.sin(Math.min(1, dt / 0.55) * Math.PI)) * 14;
    drawBall(
      g,
      c.x + side * dt * 110,
      c.y + dt * 70 - bounce,
      0.037 * c.s * (1 + dt * 0.6),
      0,
      dt * 30
    );
  } else if (dt < 0.65) {
    // 포수 미트에 꽂힘: 미트 + 양옆 번쩍
    const c = project(from);
    const R = 0.13 * c.s;
    g.fillStyle = '#3a2210';
    g.beginPath();
    g.arc(c.x, c.y + 1, R + 1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8a5a32';
    g.beginPath();
    g.arc(c.x, c.y + 1, R, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#a46a3a';
    g.beginPath();
    g.arc(c.x - R * 0.3, c.y - R * 0.2, R * 0.5, 0, Math.PI * 2);
    g.fill();
    drawBall(g, c.x, c.y, 0.037 * c.s, -1);
    const r = R + 3 + Math.min(5, dt * 60);
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.fillRect(Math.round(c.x - r - 3), Math.round(c.y), 3, 1);
    g.fillRect(Math.round(c.x + r), Math.round(c.y), 3, 1);
  }
}

/** 위에서 본 작은 구장 (오른쪽 아래): 축척 (도트/m), 크기 */
const MAP = { w: 66, h: 54, sc: 0.38 };
/**
 * 타구 지도: 위에서 본 구장 (홈·내야·파울 라인·펜스)에 지금까지 날아온 길과 공 (높을수록 크게, 그림자),
 * 멈춘 뒤엔 떨어진 자리에 X. 펜스는 판정과 같은 거리 (fenceAt)라 넘어가면 홈런
 * 오른손 타자의 당겨친 공은 왼쪽 (3루·좌익수 쪽)
 */
/**
 * 위에서 본 작은 구장의 타구 길: 포수 뒤 시점은 좁아 높이·멀리 간 공이 곧 화면 밖으로 나가므로 (중계 화면처럼)
 * 타자 그림보다 나중에 그려 가리지 않게 (drawPlay와 같은 때에만)
 */
/** 홈런더비 지도에 남기는 타구: 날아간 길 (3D 자리 x·z, m, 마지막이 떨어진 자리), 보이기 시작하는 때 */
type Mark = { path: [number, number][]; homer: boolean; at: number };
function drawPlayMap(
  g: CanvasRenderingContext2D,
  a: Anim | null,
  now: number,
  marks: Mark[] | null,
  left = false
) {
  // 지금 날아가는 공 (공이 맞은 뒤부터 멈추고 잠깐 뒤까지), 없으면 -1
  const path = a?.path;
  let i = -1;
  if (a && path && a.outcome) {
    const dt = (now - a.release - flightOf(a.pitch) * 1000) / 1000;
    if (dt > 0) i = Math.floor(dt / PATH_DT);
    if (i >= path.length + 60) i = -1;
  }
  if (i < 0 && !marks) return;
  drawHitMap(g, i >= 0 ? path! : null, i, marks, now, left);
}
function drawHitMap(
  g: CanvasRenderingContext2D,
  path: [number, number, number][] | null,
  i: number,
  marks: Mark[] | null = null,
  now = 0,
  /** 왼쪽 아래에 (좌타자일 때: 타자가 오른쪽에 서서) */
  left = false
) {
  const x0 = left ? 3 : W - MAP.w - 3;
  const y0 = H - MAP.h - 3;
  const cx = x0 + MAP.w / 2;
  const cy = y0 + MAP.h - 4;
  const at = (x: number, z: number): [number, number] => [
    cx + x * MAP.sc,
    cy - z * MAP.sc,
  ];
  g.fillStyle = 'rgba(8, 19, 41, 0.82)';
  g.fillRect(x0, y0, MAP.w, MAP.h);
  g.fillStyle = 'rgba(93, 143, 191, 0.9)';
  g.fillRect(x0, y0, MAP.w, 1);
  g.fillRect(x0, y0 + MAP.h - 1, MAP.w, 1);
  g.fillRect(x0, y0, 1, MAP.h);
  g.fillRect(x0 + MAP.w - 1, y0, 1, MAP.h);
  // 페어 지역 (홈에서 펜스까지 부채꼴)
  g.fillStyle = 'rgba(70, 120, 90, 0.55)';
  g.beginPath();
  g.moveTo(cx, cy);
  for (let a = -45; a <= 45; a += 5) {
    const r = fenceAt(a);
    const t = (a * Math.PI) / 180;
    g.lineTo(...at(Math.sin(t) * r, Math.cos(t) * r));
  }
  g.closePath();
  g.fill();
  // 펜스 (노란 홈런 라인)
  g.fillStyle = '#f2c230';
  for (let a = -45; a <= 45; a += 2) {
    const r = fenceAt(a);
    const t = (a * Math.PI) / 180;
    const [px, py] = at(Math.sin(t) * r, Math.cos(t) * r);
    g.fillRect(Math.round(px), Math.round(py), 1, 1);
  }
  // 내야 (베이스 사이 27.4m)
  g.fillStyle = 'rgba(200, 170, 120, 0.8)';
  const d = 27.4 / Math.SQRT2;
  g.beginPath();
  g.moveTo(...at(0, 0));
  g.lineTo(...at(d, d));
  g.lineTo(...at(0, 2 * d));
  g.lineTo(...at(-d, d));
  g.closePath();
  g.fill();
  // 홈런더비: 이 라운드에 친 공이 날아간 길과 떨어진 자리 (홈런은 노랗게, 아닌 공은 옅게)
  for (const m of marks ?? []) {
    if (m.at > now) continue;
    // 지나온 길 (옅게, 홈런은 노랗게)
    g.fillStyle = m.homer
      ? 'rgba(255, 211, 107, 0.4)'
      : 'rgba(255, 255, 255, 0.22)';
    for (const [x, z] of m.path) {
      const [px, py] = at(x, z);
      if (px > x0 && px < x0 + MAP.w - 1 && py > y0 && py < y0 + MAP.h - 1)
        g.fillRect(Math.round(px), Math.round(py), 1, 1);
    }
    // 떨어진 자리: 지도보다 멀리 간 홈런은 지도 가장자리에 (방향은 그대로)
    const [ex, ez] = m.path[m.path.length - 1];
    const [mx, my] = at(ex, ez);
    const px = Math.max(x0 + 1, Math.min(x0 + MAP.w - 3, Math.round(mx)));
    const py = Math.max(y0 + 1, Math.min(y0 + MAP.h - 3, Math.round(my)));
    g.fillStyle = m.homer ? '#ffd36b' : 'rgba(255, 255, 255, 0.6)';
    g.fillRect(px, py, m.homer ? 2 : 1, m.homer ? 2 : 1);
  }
  if (!path) return;
  // 지나온 길 (옅은 점)과 지금 공 (높을수록 크게, 그 아래 그림자)
  const n = Math.min(i, path.length - 1);
  g.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let k = 0; k < n; k += 4) {
    const [px, py] = at(path[k][0], path[k][2]);
    if (px > x0 && px < x0 + MAP.w && py > y0 && py < y0 + MAP.h)
      g.fillRect(Math.round(px), Math.round(py), 1, 1);
  }
  const [bx, by, bz] = path[n];
  const [px, py] = at(bx, bz);
  if (px > x0 && px < x0 + MAP.w && py > y0 && py < y0 + MAP.h) {
    if (i >= path.length) {
      // 멈춘 자리
      g.fillStyle = '#ffe27a';
      for (let k = -2; k <= 2; k++) {
        g.fillRect(Math.round(px + k), Math.round(py + k), 1, 1);
        g.fillRect(Math.round(px + k), Math.round(py - k), 1, 1);
      }
    } else {
      const r = 1 + Math.min(2, by / 12);
      g.fillStyle = 'rgba(0, 0, 0, 0.5)';
      g.fillRect(Math.round(px), Math.round(py + 1), 2, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(
        Math.round(px - r / 2),
        Math.round(py - r / 2 - by * 0.08),
        Math.ceil(r),
        Math.ceil(r)
      );
    }
  }
}

function Dots({
  label,
  n,
  of,
  tone,
}: {
  label: string;
  n: number;
  of: number;
  tone: string;
}) {
  return (
    <span className="dots" data-tone={tone} aria-label={`${label} ${n}`}>
      <small>{label}</small>
      {Array.from({ length: of }, (_, k) => (
        <i key={k} data-on={k < n} />
      ))}
    </span>
  );
}

const Setup = styled.div`
  ${backdrop}

  /* 제목 · 가운데 (넘치면 여기만 스크롤) · 시작 단추 (늘 보임) */
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.85em;
    width: min(36rem, 100%);
    max-height: calc(100dvh - 2em);
    overflow: hidden;
    padding: 1.1em 1.1em 0.9em;
    ${dialogCard}
  }
  .body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 0.85em;
    /* 단추의 바깥 테두리가 스크롤 칸 가장자리에서 잘리지 않게 안쪽 여유 (자리는 그대로) */
    margin: -4px;
    padding: 4px;
  }
  .go {
    flex: none;
  }
  /* 넓은 화면 (PC): 위에 선수 | 투구 폼 두 칸, 아래에 구종 줄 (스크롤 없이 시작 단추까지) */
  @media (min-width: 900px) {
    .card {
      width: min(56rem, 100%);
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      /* 오른쪽 손 고르기는 왼쪽 미리 보기·투구 폼 높이의 가운데에 (빈자리 없이) */
      align-items: stretch;
      gap: 1em 1.4em;
    }
    .pitch-sec {
      grid-column: 1 / -1;
    }
  }
  header {
    small {
      font-size: 0.7em;
      letter-spacing: 0.2em;
      color: ${C.iceDeep};
    }
    h2 {
      margin: 0.1em 0 0.15em;
      font-size: 1.3em;
      color: ${C.ice};
    }
    p {
      margin: 0;
      font-size: 0.8em;
      color: ${C.sub};
    }
  }
  h3 {
    margin: 0 0 0.45em;
    font-size: 0.85em;
    font-weight: normal;
    color: ${C.sub};
    b {
      margin-left: 0.3em;
      color: #ffd36b;
    }
    b[data-full='true'] {
      color: ${C.accent};
    }
    /* 포심은 기본이라는 안내 */
    small {
      margin-left: 0.6em;
      font-size: 0.9em;
      color: ${C.faint};
    }
  }
  /* 고르는 단추: 첫 화면 난이도·쪽 고르기와 같은 모양 (시작 단추는 공통 Button 그대로)
     테두리는 바깥 2px라 단추 사이는 6px 이상 띄움 (붙으면 옆 단추가 테두리를 덮음) */
  .body button {
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    -webkit-tap-highlight-color: transparent;
  }
  /* 고른 것: 테두리·글자만 밝게 */
  .body button[data-on='true'] {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }

  /* 투수 미리 보기 | 투구 폼 (위에서 아래로 공을 놓는 높이 차례), 미리 보기는 투구 폼 칸 높이를 꽉 채움 */
  .top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 8.5em;
    gap: 0.9em;
  }
  .preview {
    position: relative;
    min-height: 5em;
    /* 배경은 캔버스에 경기장 도트 그림으로 (PitcherPreview) */
    background: #1b2c4c;
    ${pixelBox(C.line)}
    /* 그림은 칸 크기를 늘리지 않고 칸에 꽉 (PitcherPreview가 칸 비율대로 경기장을 더 그려 넣음) */
    canvas {
      position: absolute;
      inset: 3px;
      width: calc(100% - 6px);
      height: calc(100% - 6px);
      image-rendering: pixelated;
    }
  }
  .slots {
    display: flex;
    flex-direction: column;
    gap: 6px;
    h3 {
      margin: 0 0 1px;
    }
    button {
      flex: 1;
      min-height: 36px;
      padding: 0 0.4em;
      font-size: 0.85em;
    }
  }
  .hands {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.5em;
  }
  .pair {
    display: flex;
    align-items: center;
    gap: 0.6em;
    > span {
      /* 'Throws' 가 잘리지 않게 같은 너비로 (줄어들지 않음: 두 줄 단추가 나란히) */
      flex: none;
      width: 3.9em;
      white-space: nowrap;
      font-size: 0.8em;
      color: ${C.sub};
    }
    > div {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    button {
      min-height: 42px;
      font-size: 0.92em;
    }
  }
  /* 구속과 폼 특징을 한 줄에 (늘 한 줄 높이: 폼을 바꿔도 아래가 움직이지 않게, 넘치면 …) */
  .top-speed {
    margin: 0;
    font-size: 0.75em;
    line-height: 1.6;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${C.faint};
    b {
      font-size: 1.25em;
      line-height: 1;
      color: #ffe27a;
    }
    span {
      color: ${C.text};
      &::before {
        content: '·';
        margin: 0 0.45em;
        color: ${C.faint};
      }
    }
  }

  /* 구종: 내 구종 (고정, 포심 + 고른 2가지) + 고를 구종 줄 (좌우로 넘김), 휴대폰 세로는 위아래 · 넓으면 나란히 */
  .pitch-row {
    display: flex;
    flex-direction: column;
    /* 카드의 바깥 테두리가 잘리지 않게 둘레 여유 (자리는 그대로) */
    margin: 0 -4px;
  }
  .mine {
    display: flex;
    gap: 6px;
    padding: 4px 4px 4px;
    .card-pitch {
      flex: 1 1 0;
      min-width: 0;
    }
  }
  .card-pitch {
    flex: 0 0 7.4em;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15em;
    padding: 0.45em 0.55em;
    text-align: left;
    b {
      font-size: 0.88em;
      font-weight: normal;
      white-space: nowrap;
    }
    small {
      font-size: 0.64em;
      line-height: 1.3;
      color: ${C.faint};
    }
    i {
      margin-top: auto;
      font-style: normal;
      font-size: 0.68em;
      white-space: nowrap;
      color: ${C.sub};
    }
  }
  .card-pitch[data-on='true'] i {
    color: #ffe27a;
  }
  /* 고른 구종: 누르면 빠짐 (오른쪽 위 작은 ×) */
  .card-pitch.picked {
    position: relative;
    &::after {
      content: '';
      position: absolute;
      top: 6px;
      right: 6px;
      width: 9px;
      height: 9px;
      opacity: 0.75;
      background:
        linear-gradient(
          45deg,
          transparent 40%,
          currentColor 40% 60%,
          transparent 60%
        ),
        linear-gradient(
          -45deg,
          transparent 40%,
          currentColor 40% 60%,
          transparent 60%
        );
    }
  }
  /* 빈 자리: 점선 (아래 줄에서 고르면 채워짐) */
  .card-pitch.empty {
    align-items: center;
    justify-content: center;
    font-size: 0.8em;
    color: ${C.faint};
    outline: 2px dashed ${C.line};
    outline-offset: 0;
  }
  /* 포심: 늘 가짐 (단추가 아님), 칠해진 카드 + '기본' 꼬리표 */
  .card-pitch.base {
    color: ${C.ice};
    background: #16305a;
    ${pixelBox(C.accent)}
    em {
      align-self: flex-start;
      padding: 0 0.35em;
      font-style: normal;
      font-size: 0.62em;
      line-height: 1.5;
      color: ${C.ink};
      background: ${C.accent};
    }
    i {
      color: #ffe27a;
    }
  }
  /* 넓은 화면: 내 구종 | 고를 구종 나란히 */
  @media (min-width: 900px) {
    .pitch-row {
      flex-direction: row;
    }
    .mine {
      flex: none;
      /* 고를 구종 카드 (이름표 아래, 스크롤 막대 위: 6 + 10 + 4px)와 아래 끝을 맞춤 */
      align-self: flex-end;
      padding: 4px 6px 20px 4px;
      .card-pitch {
        flex: 0 0 6.6em;
      }
    }
  }
  .pitches {
    flex: 1;
    min-width: 0;
    display: flex;
    /* 무리 사이 간격은 무리 안쪽 여백으로 (세로 줄 양옆이 같게) */
    gap: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
    /* 첫 카드가 둘레 여유 (4px)만큼 들어간 자리에 맞물리게 (처음에 저절로 4px 밀리지 않게) */
    scroll-padding-inline: 4px;
    /* 카드의 바깥 테두리가 잘리지 않게 둘레 여유 */
    padding: 4px 4px 6px;
    /* 브라우저 스크롤 막대는 숨기고 아래 늘 보이는 막대 (.sbar)로 (휴대폰·일부 PC는 막대를 저절로 숨김) */
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
    &[data-right='true'] {
      mask-image: linear-gradient(
        to right,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    &[data-left='true'] {
      mask-image: linear-gradient(
        to left,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    &[data-left='true'][data-right='true'] {
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 2.2em,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    .card-pitch {
      scroll-snap-align: start;
    }
  }
  /* 고를 구종 줄 + 그 아래 늘 보이는 스크롤 막대 */
  .strip {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .sbar {
    position: relative;
    flex: none;
    height: 10px;
    margin: 0 4px 4px;
    cursor: pointer;
    touch-action: none;
    background: ${C.panelDeep};
    box-shadow: inset 0 0 0 1px ${C.line};
    i {
      position: absolute;
      top: 0;
      bottom: 0;
      min-width: 24px;
      cursor: grab;
      background: ${C.lineStrong};
    }
    i:active {
      cursor: grabbing;
      background: ${C.accent};
    }
  }
  /* 고를 구종 무리: 위에 이름표, 무리 사이는 세로 줄로 확실히 나눔 */
  .fam {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 0 10px;
    border-left: 2px solid ${C.line};
    &:first-child {
      padding-left: 0;
      border-left: 0;
    }
    > span {
      font-size: 0.66em;
      letter-spacing: 0.05em;
      white-space: nowrap;
      color: ${C.iceDeep};
    }
    > div {
      display: flex;
      flex: 1;
      gap: 6px;
    }
  }
  /* 휴대폰 가로: 높이가 낮으니 제목을 줄이고, 위에 선수 | 투구 폼 두 칸, 아래 구종 줄 (설명은 빼고 짧게) */
  ${LANDSCAPE_PHONE} {
    padding: 0.4em;
    .card {
      width: min(52rem, 100%);
      max-height: calc(100dvh - 0.8em);
      gap: 0.45em;
      padding: 0.6em 0.75em 0.55em;
    }
    header {
      display: flex;
      align-items: baseline;
      gap: 0.6em;
      small,
      p {
        display: none;
      }
      h2 {
        margin: 0;
        font-size: 1.05em;
      }
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      /* 오른쪽 손 고르기는 왼쪽 미리 보기·투구 폼 높이의 가운데에 (빈자리 없이) */
      align-items: stretch;
      gap: 0.5em 0.9em;
    }
    .pitch-sec {
      grid-column: 1 / -1;
    }
    .pitch-row {
      flex-direction: row;
    }
    .mine {
      flex: none;
      /* 고를 구종 카드 (이름표 아래, 스크롤 막대 위: 6 + 10 + 4px)와 아래 끝을 맞춤 */
      align-self: flex-end;
      padding: 4px 6px 15px 4px;
      .card-pitch {
        flex: 0 0 5.4em;
      }
    }
    .top {
      grid-template-columns: minmax(0, 1fr) 7.5em;
      gap: 0.7em;
    }
    .pair button {
      min-height: 34px;
    }
    .slots button {
      min-height: 23px;
      font-size: 0.78em;
    }
    /* 스크롤 막대는 조금 얇게 (내 구종 칸 아래 여유도 같이: 6 + 7 + 2px) */
    .sbar {
      height: 7px;
      margin-bottom: 2px;
    }
    h3 {
      margin-bottom: 0.2em;
    }
    .card-pitch {
      flex-basis: 5.6em;
      padding: 0.3em 0.45em;
      small {
        display: none;
      }
      b {
        font-size: 0.78em;
      }
      i {
        font-size: 0.62em;
      }
    }
    .go {
      min-height: 2.4em;
      padding-top: 0.2em;
      padding-bottom: 0.2em;
    }
  }
  ${PHONE} {
    padding: 0.6em;
    .card {
      padding: 0.8em 0.75em 0.7em;
      gap: 0.6em;
    }
    header p {
      display: none;
    }
    .card-pitch {
      flex-basis: 6.4em;
      padding: 0.4em 0.5em;
      b {
        font-size: 0.8em;
      }
      small {
        font-size: 0.6em;
      }
      i {
        font-size: 0.62em;
      }
    }
  }
`;

const Wrap = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  /* 240 도트 × 3배가 들어가게 (도트가 또렷한 정수 배) */
  width: min(100%, 46rem);
  /* 대전 화면의 남은 높이를 채우고, 경기장만 남은 자리에 맞춰 줄어듦 (나머지는 제 높이 그대로) */
  height: 100%;
  min-height: 0;
  > * {
    flex-shrink: 0;
  }
  > .field {
    flex: 1 1 0;
    min-height: 0;
    align-items: center;
  }
  /* 터치 단추 칸은 늘 같은 높이 (투구·타격 단추가 바뀌거나 공수 교대로 잠깐 비어도 경기장이 위아래로 움직이지 않게) */
  > .pads {
    flex: none;
    height: var(--pad-h, 132px);
  }
  /* 터치 단추·터치패드 높이 */
  --pad-h: 132px;
  /*
   * 휴대폰 가로: 엄지 배치. 가운데 경기장 (세로를 다 씀), 왼쪽은 점수판과 배트 터치패드 (던질 때는 구종),
   * 오른쪽은 피치 클락·구속과 스윙 단추 (던질 때는 던지기), 아래 안내 한 줄
   * 단추 칸 (BatPad·PitchPad)은 풀어 놓고 (display: contents) 안의 것을 왼쪽·오른쪽 칸에 둠
   */
  ${LANDSCAPE_PHONE} {
    display: grid;
    grid-template-columns: minmax(7rem, 1fr) minmax(0, 2.6fr) minmax(7rem, 1fr);
    /* 첫 줄은 높이를 정해 둠 (경기장이 두 줄에 걸쳐 있어 auto면 경기장 크기와 줄 높이가 서로 따라 커짐) */
    grid-template-rows: 5.2rem minmax(0, 1fr) auto;
    grid-template-areas:
      'score field clock'
      'lpad field rpad'
      'hint hint hint';
    gap: 0.35em 0.5em;
    > .score {
      grid-area: score;
      align-self: stretch;
      overflow: hidden;
      flex-wrap: wrap;
      gap: 0.2em 0.5em;
      padding: 0.3em 0.45em;
      font-size: 0.72em;
    }
    > .clock {
      grid-area: clock;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
      height: 4.4em;
      line-height: 1.4em;
      font-size: 0.72em;
    }
    > .field {
      grid-area: field;
      /* 칸을 꽉 채움 (가운데 맞춤이면 그림 크기를 따라 커져 경기장이 칸 밖으로 넘침) */
      align-self: stretch;
      width: 100%;
    }
    > .pads {
      display: contents;
    }
    .pads .pad,
    .pads .types {
      grid-area: lpad;
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    .pads .swings,
    .pads .throw {
      grid-area: rpad;
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    .pads .swings .row {
      flex-direction: column;
    }
    > .hint {
      grid-area: hint;
      font-size: 0.72em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  /* 휴대폰: 경기장에 자리를 더 주려고 둘레를 줄임 (간격, 터치 단추 높이, 안내 글은 한 줄) */
  ${PHONE} {
    --pad-h: 104px;
    gap: 0.3em;
    .hint {
      width: 100%;
      font-size: 0.72em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  .frame {
    position: relative;
    /* 큰 글 (홈런!·안타 이름)이 판 너비에 맞춰 줄어들게 (Banner가 cqw로 크기를 정함) */
    container-type: inline-size;
  }
  .hint {
    margin: 0;
    max-width: 100%;
    padding: 0 0.4em;
    font-size: 0.78em;
    text-align: center;
    color: ${C.sub};
  }
`;

/** 구종 칩 (화면 왼쪽 위) + 던지기 */
const Types = styled.div`
  position: absolute;
  left: 0.5em;
  top: 0.5em;
  display: flex;
  flex-direction: column;
  gap: 4px;
  /* 좌타자 (화면 오른쪽에 섬)면 단추도 오른쪽 위로: 단추는 타자 쪽, 정보 (구속·방금 공·타구 지도)는 반대쪽 */
  &[data-flip='true'] {
    left: auto;
    right: 0.5em;
    align-items: flex-end;
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.35em;
    min-height: 30px;
    padding: 0 0.6em;
    border: 0;
    font: inherit;
    font-size: 0.78em;
    cursor: pointer;
    color: ${C.sub};
    background: rgba(13, 26, 51, 0.85);
    ${pixelBox(C.line)}
  }
  button[aria-checked='true'],
  button[aria-pressed='true'] {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }
  /* 클릭한 쪽으로 친다는 안내 (PC) */
  .legend {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0.25em 0.5em;
    font-size: 0.7em;
    color: ${C.sub};
    background: rgba(13, 26, 51, 0.7);
    pointer-events: none;
    b {
      font-weight: normal;
      color: ${C.ice};
    }
  }
  kbd {
    padding: 0 0.3em;
    font: inherit;
    font-size: 0.85em;
    color: ${C.ink};
    background: ${C.sub};
  }
  button[aria-checked='true'] kbd,
  button[aria-pressed='true'] kbd {
    background: ${C.ice};
  }
  .throw {
    justify-content: center;
    color: ${C.ink};
    background: ${C.ice};
    ${pixelBox('#ffffff')}
  }
  /* 휴대폰: 위쪽 한 줄로 작게 (경기장을 덜 가리게) */
  ${PHONE} {
    left: 0.3em;
    right: 0.3em;
    top: 0.3em;
    flex-direction: row;
    /* 타자 칩 (번트 자세)은 왼쪽만 (오른쪽 위를 눌러도 판을 누른 것이 되게) */
    &[data-kind='intent'] {
      right: 36%;
    }
    gap: 3px;
    button {
      flex: 1;
      justify-content: center;
      min-height: 26px;
      padding: 0 0.3em;
      font-size: 0.68em;
    }
    kbd {
      display: none;
    }
  }
`;

/** 휴대폰 타자 단추: 왼쪽 높이 셋 (위에서 아래 순), 오른쪽 큰 스윙 */
/** 휴대폰 투수 단추: 왼쪽 구종 셋 (세로), 오른쪽 큰 던지기 */
const PitchPad = styled.div`
  display: flex;
  align-items: stretch;
  gap: 0.8em;
  width: 100%;
  max-width: 28rem;
  padding: 0 0.3em;
  button {
    border: 0;
    font: inherit;
    color: ${C.text};
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, C.panelDeep)}
    &:disabled {
      opacity: 0.45;
      cursor: default;
    }
  }
  .types {
    flex: none;
    width: 8.5em;
    ${LANDSCAPE_PHONE} {
      width: 100%;
    }
    display: flex;
    flex-direction: column;
    gap: 8px;
    button {
      flex: 1;
      /* 세 개가 터치 단추 높이 안에 나눠 들어감 (투구 칸이 타격 칸보다 높아지지 않게) */
      min-height: 0;
      font-size: 0.92em;
    }
    button[data-on='true'] {
      color: ${C.ink};
      background: #ffe27a;
      ${pixelBox('#ffffff', '#b88a2a')}
    }
  }
  .throw {
    flex: 1;
    min-height: var(--pad-h, 132px);
    font-size: 1.4em;
    ${LANDSCAPE_PHONE} {
      min-height: 0;
    }
    background: #1a3a66;
    &:active:not(:disabled) {
      color: ${C.ink};
      background: ${C.ice};
      transform: translateY(3px);
    }
  }
`;

const BatPad = styled.div`
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 0.8em;
  width: 100%;
  max-width: 28rem;
  padding: 0 0.3em;
  button {
    border: 0;
    font: inherit;
    color: ${C.text};
    cursor: pointer;
    touch-action: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, C.panelDeep)}
  }
  /* 터치패드: 둥근 네모 판 (노트북 터치패드처럼, 옅은 격자), 손가락 자리에 빛 */
  .pad {
    position: relative;
    flex: none;
    /* 좁은 화면 (320px)에서도 스윙 단추가 잘리지 않게 줄어듦 */
    width: min(150px, 40%);
    height: var(--pad-h, 132px);
    border-radius: 14px;
    ${LANDSCAPE_PHONE} {
      width: 100%;
      height: auto;
      flex: 1;
      min-height: 60px;
    }
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    background:
      repeating-linear-gradient(
        0deg,
        transparent 0 21px,
        rgba(140, 190, 240, 0.08) 21px 22px
      ),
      repeating-linear-gradient(
        90deg,
        transparent 0 24px,
        rgba(140, 190, 240, 0.08) 24px 25px
      ),
      linear-gradient(#16305a, #0e2244);
    box-shadow:
      0 0 0 2px ${C.lineStrong},
      0 0 0 4px ${C.panelDeep},
      inset 0 4px 0 rgba(0, 0, 0, 0.25);
    .dot {
      position: absolute;
      left: -24px;
      top: -24px;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s;
      background: radial-gradient(
        circle,
        rgba(255, 226, 122, 0.9) 0 22%,
        rgba(255, 226, 122, 0.35) 40%,
        rgba(255, 226, 122, 0) 70%
      );
    }
    .dot[data-on='true'] {
      opacity: 1;
      transition: none;
    }
  }
  /* 스윙 단추: 위에 왼쪽·오른쪽 둘, 아래에 누르고 있는 번트 (합쳐 터치패드 높이) */
  .swings {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    height: var(--pad-h, 132px);
    ${LANDSCAPE_PHONE} {
      height: auto;
      flex: 1.3;
    }
  }
  .swings .row {
    flex: 1;
    display: flex;
    gap: 0.5em;
  }
  .swing {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25em;
    min-width: 0;
    padding: 0 0.2em;
    font-size: 1em;
    /* 긴 이름 (영어 'Opposite field')은 조금 작게, 단추 안에서 낱말 사이로 두 줄 (넘쳐 나가지 않게) */
    line-height: 1.15;
    text-align: center;
    background: #1a3a66;
    &:lang(en) {
      font-size: 0.85em;
    }
    /* 아주 좁은 화면: 글자를 조금 줄여 단추 안에 (잘리지 않게) */
    @media (max-width: 360px) {
      font-size: 0.85em;
      &:lang(en) {
        font-size: 0.75em;
      }
    }
    i {
      font-style: normal;
      font-size: 0.8em;
      color: ${C.iceDeep};
    }
    &.bunt {
      flex: none;
      height: calc(var(--pad-h, 132px) * 0.3);
      font-size: 0.85em;
      background: #3a3214;
    }
    /* 누르고 있는 동안 (:active가 안 먹는 브라우저에서도) 눌린 모양 */
    &.bunt[data-on='true'] {
      color: ${C.ink};
      background: ${C.ice};
    }
    &:active:not(:disabled) {
      color: ${C.ink};
      background: ${C.ice};
      transform: translateY(3px);
    }
    &:disabled {
      opacity: 0.45;
    }
  }
`;

/** 상대 타자 손 표시: 타자가 선 타석 쪽 아래에 작게 */
const BatterTag = styled.div`
  position: absolute;
  bottom: 0.4em;
  padding: 0.15em 0.5em;
  font-size: 0.72em;
  color: ${C.text};
  background: rgba(8, 19, 41, 0.78);
  ${pixelBox(C.lineStrong)}
  pointer-events: none;
  &[data-side='left'] {
    left: 0.5em;
  }
  &[data-side='right'] {
    right: 0.5em;
  }
  b {
    color: #ffe27a;
    font-weight: normal;
  }
`;

/** 구속 표시 (중계 화면처럼 판 오른쪽 위, 잠깐 떴다 사라짐) */
/** 방금 공 칸: 타구 지도 (캔버스 아래 구석 MAP)와 같은 너비로 바로 위에, 타자 반대쪽 (우타 오른쪽 · 좌타 왼쪽) */
const LastBox = styled.figure<{ $left: boolean }>`
  position: absolute;
  /* 구속 표시 (SpeedTag)와 같은 때에 떴다가 사라짐 */
  animation: lastIn 3.2s steps(8) forwards;
  @keyframes lastIn {
    0% {
      opacity: 0;
    }
    8%,
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  display: flex;
  align-items: center;
  margin: 0;
  ${(p) => (p.$left ? 'left' : 'right')}: ${(3 / W) * 100}%;
  bottom: ${((MAP.h + 3 + 3) / H) * 100}%;
  width: ${(MAP.w / W) * 100}%;
  background: rgba(8, 19, 41, 0.82);
  ${pixelBox(C.line)}
  pointer-events: none;
  /* 칸 그림과 타이밍 글을 옆으로 (위 구속 표시와 겹치지 않게 낮게) */
  svg {
    display: block;
    flex: none;
    width: 44%;
    height: auto;
  }
  figcaption {
    flex: 1;
    padding: 0 0.2em;
    font-size: 0.7em;
    line-height: 1.25;
    text-align: center;
    word-break: keep-all;
    color: ${C.sub};
  }
  figcaption[data-on='true'] {
    color: #ffe27a;
  }
  figcaption small {
    display: block;
    font-size: 0.85em;
    color: #ff9aa4;
  }
`;

const SpeedTag = styled.div`
  position: absolute;
  right: 0.5em;
  /* 좌타자면 왼쪽 위로 (타자를 가리지 않게) */
  &[data-flip='true'] {
    right: auto;
    left: 0.5em;
  }
  /* 위쪽 구종·타격 단추 아래 */
  top: 3.4em;
  display: grid;
  grid-template-columns: auto auto;
  align-items: baseline;
  column-gap: 0.2em;
  padding: 0.25em 0.6em 0.3em;
  color: ${C.text};
  background: rgba(8, 19, 41, 0.86);
  ${pixelBox('#ffe27a')}
  pointer-events: none;
  animation: tagIn 3.2s steps(8) forwards;
  b {
    font-size: 1.5em;
    font-weight: 400;
    line-height: 1;
    color: #ffe27a;
  }
  small {
    font-size: 0.7em;
    color: ${C.sub};
  }
  span {
    grid-column: 1 / -1;
    font-size: 0.72em;
    color: ${C.sub};
  }
  em {
    grid-column: 1 / -1;
    font-style: normal;
    font-size: 0.72em;
    color: ${C.ice};
  }
  @keyframes tagIn {
    0% {
      opacity: 0;
      transform: translateY(-4px);
    }
    8%,
    85% {
      opacity: 1;
      transform: none;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

/** 피치 클락 (남은 시간, 10초 남으면 빨갛게 깜빡임) · 투구 수 */
const Clock = styled.div`
  /* 피치 클락 칸은 늘 같은 너비 (시계가 있다 없다 해도 구종·구속 글이 옆으로 움직이지 않게),
     구종·구속은 그 오른쪽에 왼쪽 맞춤, 투구 수·삼진은 오른쪽 끝 */
  display: grid;
  grid-template-columns: 4.2em minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.4em;
  width: 100%;
  padding: 0 0.3em;
  font-size: 0.8em;
  /* 줄 높이를 고정 (피치 클락의 ⏱가 다른 글꼴이라 보일 때만 줄이 높아져 경기장이 2px 움직이지 않게) */
  height: 1.5em;
  line-height: 1.5em;
  overflow: hidden;
  color: ${C.sub};
  .left {
    font-variant-numeric: tabular-nums;
    color: ${C.ice};
  }
  .last {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #ffe27a;
  }
  .pc {
    white-space: nowrap;
  }
  .ks {
    margin-left: 0.4em;
    letter-spacing: 0.05em;
    color: #ff6b7a;
  }
  .left[data-hurry='true'] {
    color: ${C.red};
    animation: hurry 0.5s steps(2) infinite;
  }
  @keyframes hurry {
    50% {
      opacity: 0.35;
    }
  }
  b {
    font-weight: 400;
    color: ${C.text};
  }
  @media (prefers-reduced-motion: reduce) {
    .left[data-hurry='true'] {
      animation: none;
    }
  }
`;

const Board = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6em;
  width: 100%;
  padding: 0.35em 0.7em;
  font-size: 0.85em;
  background: ${C.panel};
  ${pixelBox(C.line)}
  .inn {
    color: ${C.ice};
    small {
      color: ${C.sub};
    }
  }
  .score {
    display: flex;
    gap: 0.8em;
    span[data-me='true'] {
      color: ${C.ice};
    }
    b {
      font-size: 1.25em;
    }
  }
  .count {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .dots {
    display: flex;
    align-items: center;
    gap: 3px;
    small {
      width: 1em;
      font-size: 0.75em;
      color: ${C.sub};
    }
    i {
      width: 7px;
      height: 7px;
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
  }
  .dots[data-tone='ball'] i[data-on='true'] {
    background: #5fd39a;
  }
  .dots[data-tone='strike'] i[data-on='true'] {
    background: #ffd36b;
  }
  .dots[data-tone='out'] i[data-on='true'] {
    background: #ff6b7a;
  }
  /* 주자: 다이아몬드 (2루 위, 3루 왼쪽, 1루 오른쪽) */
  .bases {
    position: relative;
    width: 34px;
    height: 26px;
    i {
      position: absolute;
      width: 9px;
      height: 9px;
      transform: rotate(45deg);
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
    i[data-on='true'] {
      background: #ffd36b;
    }
    .b2 {
      left: 12px;
      top: 1px;
    }
    .b3 {
      left: 2px;
      top: 12px;
    }
    .b1 {
      left: 22px;
      top: 12px;
    }
  }
  /* 홈런더비: 라운드 · 홈런 수 (넘길 기록) · 남은 스윙, 높이는 보통 점수판과 같게 */
  &[data-derby] {
    min-height: calc(26px + 0.7em);
  }
  .swings {
    color: ${C.sub};
  }
`;
