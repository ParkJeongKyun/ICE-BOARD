/*
 * 야구 판 (캔버스 도트, 포수 뒤에서 본 모습, 3D 장면은 scene/): 화면만으로 (휴대폰은 판 아래 단추도: 투수 구종·던지기, 타자 터치패드·스윙)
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
 * - 맞은 공은 엔진이 정한 타구 (속도·발사각·방향·비거리)대로 날아가고 (scene/flight battedPath), 오른쪽 아래 작은 구장에 위에서 본 길,
 *   구속 표시 아래 타구 속도·발사각·비거리, 맞는 순간 타구 속도만큼 진동·타격음 (sfx)·세면 화면이 살짝 흔들림
 *   공이 없을 때 휘두르면 연습 스윙 (수는 안 둠)
 * - 구종·투구 폼마다 다른 궤적 (공 그림자·잔상, scene/flight), 홈에 닿으면 구속 표시
 * - 상대·컴퓨터가 친 승부는 다시 보여 줌 (투구 → 스윙 → 결과), 결과는 큰 글 (당겨친 안타·땅볼 아웃·희생번트 등)
 * 위에 점수판 (회·초말, 원정 : 홈, 볼·스트라이크·아웃, 주자), 피치 클락·직전 공·투구 수
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CLOCK,
  comebacker,
  CLOCK_MS,
  GRID,
  MIDDLE,
  PITCH_NAMES,
  BASE_PITCH,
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
  slotOf,
  infoBats,
  infoSlot,
  infoThrows,
  pitcher,
  playerInfo,
  seenBySide,
  startOf,
  swingMove,
  throwHandOf,
  timeOf,
  toMove,
  typeOf,
  zoneOf,
  type Baseball,
  type Batted,
  type Side,
} from '../../games/baseball';
import { useBanner } from '../boards/Banner';
import {
  distText,
  speedLabel,
  speedOf,
  speedText,
  useSpeedUnit,
} from '../units';
import {
  BATTER_MODE,
  batterAt,
  drawCrowd,
  VIDEO_BATTER_ALPHA,
  batterIdleFrame,
  batterSwingFrame,
  followMs,
  windupMs,
  H,
  RELEASE_PHASE,
  W,
  PATH_DT,
  batAt,
  batShift,
  battedPath,
  cellPosAt,
  mirrorAim,
  pitcherAxisX,
  plateAxisX,
  pitcherAt,
  stadium,
  targetOf,
  warm,
  warmBat,
  zoneAt,
} from './scene';
import { loadBaseballPlayer, saveBaseballPlayer } from '../store';
import { BoardWrap, useFitScale } from '../boards/boardKit';
import { L } from '../i18n';
import { buzz } from '../boards/pixel';
import { hitSound } from '../sfx';
import { setHold } from '../match/hold';
import { PlayerSetup } from './PlayerSetup';
import {
  AUTO,
  Anim,
  BODY_FOLLOW_X,
  BODY_FOLLOW_Y,
  BUNT_HOLD_MS,
  BpPick,
  CAUGHT,
  HIT,
  Mark,
  NO_OFF,
  Player,
  SWING_LEN,
  SWING_PRE,
  SwingShot,
  TURN_REST,
  flightMs,
  foulSide,
  gridOf,
  isTouch,
  meterAt,
  nudge,
  windupPhase,
  zoneOfGrid,
} from './common';
import { drawPlay, drawPlayMap, drawZone } from './draw';
import { Dots, LastPitch, PitchMeter, TouchPad } from './parts';
import {
  BatPad,
  BatterTag,
  Board,
  Clock,
  PitchPad,
  SpeedTag,
  Types,
  Wrap,
} from './styles';
import { TYPE_EN, kindName, kindToward, pitchName, resultText } from './text';

/** 지난번 고른 선수 (이 브라우저에 저장: 새 판 고르기의 처음 값, 처음엔 오른손 스리쿼터·포심·커브·슬라이더) */
export let lastPlayer: Player = loadBaseballPlayer() ?? {
  throws: 0,
  slot: 1,
  bats: 0,
  pitches: [0, 1, 2],
};

/** 이어 하는 판 (새로 고침·다시 이음): 기록에서 내가 던진 손·폼·구종과 친 손을 되찾음 (못 찾은 것은 지난번 고른 것) */
export function playerOf(g: Baseball, me: Side): Player {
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
