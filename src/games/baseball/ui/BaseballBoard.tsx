/*
 * 야구 판 (캔버스 도트, 포수 뒤에서 본 모습, 3D 장면은 scene/): 화면만으로 (휴대폰은 판 아래 단추도: 투수 구종·던지기, 타자 터치패드·스윙)
 * - 투수 차례: 경기장의 코스 (9×9: 존 5×5 + 둘레 볼 두 겹)를 눌러 고르고, 같은 곳을 한 번 더 누르면 조준 모서리가 움직임
 *   → 모서리가 점에 붙을 때 누를수록 빠르고 정확하게, 어긋날수록 느리고 빗나감 (구속·빗나감은 던진 쪽이 정해 수에 담음)
 *   구종은 판을 시작할 때 고른 셋 (화면 왼쪽 위 칩, 휴대폰은 판 아래), 키보드: 1·2·3 구종 · 4 전력투구 · 방향키·WASD 코스 · Space/Enter 던지기·멈추기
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
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useReplay } from './replay';
import { useDrawLoop, type View } from './drawLoop';
import { cellRect } from './draw';
import ScoreBoard from './ScoreBoard';
import {
  gridRow,
  gridCol,
  timeAt,
  CLOCK,
  CLOCK_MS,
  GRID,
  clampG,
  MIDDLE,
  PITCH_NAMES,
  BASE_PITCH,
  TAKE,
  GREEN,
  EFFORT_MISS,
  MAX_EFFORT,
  speedOf as levelOf,
  LATEST_MS,
  batHandOf,
  batter,
  BUNT,
  PULL,
  PUSH,
  isPitch,
  isSwing,
  play,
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
  toMove,
  typeOf,
  type Baseball,
  type Side,
} from '../rules/baseball';
import { useBanner } from '../../../components/Banner';
import {
  distText,
  speedLabel,
  speedOf,
  speedText,
  useSpeedUnit,
} from '../../../app/units';
import { windupMs, H, W, cellPosAt, warmBat, zoneAt } from '../scene';
import { loadBaseballPlayer, saveBaseballPlayer } from '../../../app/store';
import { BoardWrap, useFitScale } from '../../../engine/boardKit';
import { L } from '../../../app/i18n';

import { setHold } from '../../../match/hold';
import { PlayerSetup } from './PlayerSetup';
import {
  AUTO,
  Anim,
  BUNT_HOLD_MS,
  BpPick,
  Mark,
  Player,
  SWING_LEN,
  SwingShot,
  flightMs,
  gridOf,
  barShift,
  isTouch,
  inputAt,
  timingOffset,
  DISPLAY_LAG_MS,
  meterAt,
  nudge,
  zoneOfGrid,
} from './common';
import { AimMark, LastPitch, SteadyLabel, TouchPad } from './parts';
import { BatPad, BatterTag, PitchPad, SpeedTag, Types, Wrap } from './styles';
import { TYPE_EN, kindName, kindToward, pitchName, hintText } from './text';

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
  /** 배팅볼 투수를 바꿀 수 없음 (홈런더비 1대1) */
  bpLocked?: boolean;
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
  /** 지금 보이는 승부 (그리기 고리가 읽음) */
  const anim = useRef<Anim | null>(null);
  /** 홈런더비: 이 라운드에 친 공이 떨어진 자리 (작은 구장 지도에 계속 남김, 공이 떨어진 때부터) */
  const marks = useRef<Mark[]>([]);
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
  /** 마지막 승부 (결과가 난 공) */
  const last = game.last;
  const { shown, speedTag, rest, restUntil, shake, flying, holdSides } =
    useReplay(game, {
      anim,
      marks,
      leftRef,
      say,
      hush,
      me,
    });
  useEffect(() => {
    setHold(setup || flying);
    return () => setHold(false);
  }, [setup, flying]);
  const pitching = myTurn && game.pending === null && !rest;
  const batting = myTurn && game.pending !== null;
  /** 내가 타자 쪽: 투수가 아직 안 던져도 배트 높이를 미리 맞춰 둘 수 있음 (스윙은 공이 왔을 때만) */
  const readyBat =
    !setup && rest !== 'turn' && game.result === null && batter(game) === me;
  const [type, setType] = useState(() => prefs.pitches[0]);
  /** 전력투구 (MLB 더 쇼의 최대 노력): 고른 공 하나만 더 빠르게, 대신 제구가 나쁨 (던지면 다시 보통) */
  const [effort, setEffort] = useState(false);
  const [zone, setZone] = useState(MIDDLE);
  /** 배트 자리 (9×9 칸: 존 밖까지 위아래·좌우), 판정은 이 칸으로 */
  const [aim, setAim] = useState(MIDDLE);
  /**
   * 배트 막대의 가운데 (칸 단위 실수 [칸, 줄]): 손가락·마우스·터치패드로는 칸 사이도 부드럽게
   * 휘두를 때 잘 맞는 가로 4칸 (손잡이 쪽 한 칸 ~ 배트 끝 쪽 두 칸)의 가운데가 손가락 자리라, 판정하는 칸 (aim)은
   * 막대 가운데에서 손잡이 쪽으로 반 칸 (barShift). 번트는 양쪽 같은 칸이라 막대 가운데가 곧 aim
   */
  const pos = useRef<[number, number]>(gridOf(MIDDLE));
  const aimAt = ([x, y]: [number, number]) =>
    clampG(Math.round(y)) * GRID +
    clampG(Math.round(x - barShift(prefs.bats, bunt)));
  const placeBat = (x: number, y: number) => {
    // 막대 가운데는 판정하는 칸이 0~8 안에 들게 (좌우 끝 칸까지 고를 수 있게 반 칸 비켜서)
    const sh = barShift(prefs.bats, bunt);
    const k = (v: number, lo = 0) => Math.max(lo, Math.min(GRID - 1 + lo, v));
    pos.current = [k(x, sh), k(y)];
    setAim(aimAt(pos.current));
  };
  /** 판정하는 칸이 z가 되게 (키보드): 막대 가운데는 그 칸에서 배트 끝 쪽으로 반 칸 */
  const placeCell = (z: number) => {
    const [c, r] = gridOf(z);
    placeBat(c + barShift(prefs.bats, bunt), r);
  };
  /**
   * 번트 자세: B 키·[번트] 단추를 누르고 있는 동안만 (그동안 배트는 마우스·손가락·방향키를 따라 움직임)
   * 공이 홈에 닿을 때까지 누르고 있으면 저절로 대고, 그 전에 떼면 번트를 거둬들인 것 (지켜봄)
   */
  const [bunt, setBunt] = useState(false);
  // 처음·치는 손을 바꾸거나 번트 자세를 잡고 풀면 판정하는 칸은 그대로, 막대 가운데를 거기에 맞춤
  // (휘두를 때는 배트 끝 쪽으로 반 칸, 번트는 그 칸)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => placeCell(aim), [prefs.bats, bunt]);
  /** 조준 모서리가 움직이기 시작한 때 (null: 아직 안 누름) */
  const [meter, setMeter] = useState<number | null>(null);
  // 차례가 바뀌거나 (피치 클락 위반·무르기로 같은 투수 차례가 다시 와도) 조준 모서리는 처음부터
  useEffect(() => setMeter(null), [pitching, len]);
  // 배트를 옮기면 그 칸의 휘두름을 미리 그려 둠
  useEffect(
    () => (readyBat ? warmBat(aim, bunt) : undefined),
    [aim, bunt, readyBat]
  );
  const [touch] = useState(isTouch);
  const view = useRef<View>({
    pickZone: -1,
    aim: MIDDLE,
    bat: false,
    bunt: false,
    batHand: 0,
    oppBat: null,
    pitcherHand: 0,
    pitcherSlot: 0,
    derby: false,
    mapLeft: false,
    meter: null,
    pickType: 0,
    effort: false,
  });
  // 기다리는 투수 그림의 손·폼: 지금 던지는 쪽 (나면 내 선수, 상대면 상대가 알린 것·상대가 던진 공), 공수가 바뀌어도 쪽마다 따로
  const myMound = pitcher(game) === me;
  // 공수 교대 직전 승부가 아직 보이는 중: 그 승부의 투수 (지금 타자 쪽)·타자 (지금 투수 쪽)를 그대로
  const held = holdSides && last && last.pitch !== CLOCK ? last : null;
  const heldBatter = pitcher(game);
  const heldBats =
    held && held.swing !== TAKE
      ? batHandOf(held.swing)
      : heldBatter === me
        ? prefs.bats
        : oppBats;
  view.current = {
    pickZone: pitching ? zone : -1,
    aim,
    bat: held ? heldBatter === me : readyBat,
    bunt,
    batHand: held && heldBatter === me ? (heldBats ?? prefs.bats) : prefs.bats,
    // 상대가 치는 중이면 상대 손 (모르면 그리지 않음): 공을 던지기 전부터 타석 쪽이 보이게
    oppBat: held
      ? heldBatter !== me
        ? heldBats
        : null
      : !setup && game.result === null && batter(game) !== me && rest !== 'turn'
        ? oppBats
        : null,
    pitcherHand: held
      ? throwHandOf(held.pitch)
      : myMound
        ? prefs.throws
        : oppThrows,
    pitcherSlot: held ? slotOf(held.pitch) : myMound ? prefs.slot : oppSlot,
    derby: !!derby,
    mapLeft: boxLeft,
    meter: pitching ? meter : null,
    pickType: type,
    effort,
  };
  const moveRef = useRef(onMove);
  moveRef.current = onMove;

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
      // 내가 칠 차례가 아닌데 공이 날아옴: 내가 던진 공 (상대 타자가 치는 중)
      mine: pitcher(game) === me,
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
      // 판정은 누른 때에서 화면 지연·타이밍 보정을 뺀 때라, 늦게 누르는 사람 (보정 +)의 가장 늦은 스윙까지 기다림
      a.release -
        now +
        flightMs(a.pitch) +
        LATEST_MS +
        40 +
        Math.max(0, timingOffset() + DISPLAY_LAG_MS)
    );
    return () => clearTimeout(t);
  }, [batting, game.pending, len, last]);

  /** 연습 스윙 (공이 없을 때·던지기 전·지나간 뒤): 배트만 휘두르고 수는 안 둠 */
  const practice = useRef<SwingShot | null>(null);
  useDrawLoop({ canvas, shake, anim, view, pos, practice, marks }, prefs.bats);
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
      now - (a.release + flightMs(a.pitch)) <= LATEST_MS
    );
  };
  /**
   * 스윙 (지금 때·배트 자리, 방식): 언제든 휘두를 수 있지만, 날아오는 공에 댄 첫 스윙만 수로 셈
   * 번트 자세면 어떤 단추·클릭이든 번트 (휘두르지 않고 댐)
   * AUTO (판을 톡 누름): 실제 타격처럼 치는 때로 방향을 정함, 공이 존에 닿기 전이면 당겨치기 · 뒤면 밀어치기
   */
  const swing = (how: number = PULL, now = performance.now()) => {
    if (!readyBat) return;
    // 번트 자세에선 누르는 것으로 아무것도 안 함: 공이 홈에 닿을 때 저절로 댐 (아래 effect)
    if (bunt && how !== BUNT) return;
    const a = anim.current;
    const kind = bunt
      ? BUNT
      : how !== AUTO
        ? how
        : a && ballLive(now) && now >= a.release + flightMs(a.pitch)
          ? PUSH
          : PULL;
    const [x, y] = pos.current;
    const h = aimAt(pos.current);
    const shot: SwingShot = {
      at: now,
      aim: h,
      hand: prefs.bats,
      kind,
      // 배트 그림의 가장 잘 맞는 자리는 막대 가운데 (손가락 자리)
      off: [x - gridCol(h), y - gridRow(h)],
    };
    if (!a || !ballLive(now)) {
      // 휘두르는 중에 또 누르면 처음부터 다시 (끝나 가면)
      const p = practice.current;
      if (!p || now - p.at > SWING_LEN * 0.8) practice.current = shot;
      return;
    }
    a.swing = shot;
    onMove(
      swingMove(
        h,
        timeAt(now - (a.release + flightMs(a.pitch))),
        kind,
        prefs.bats
      )
    );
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
   * 던지기: 처음 누르면 조준 모서리가 움직이기 시작, 한 번 더 누르면 그때 던짐
   * 가운데에서 멀수록 노린 칸에서 무작위로 빗나감 (빗나간 실제 칸을 수에 담아 두 쪽이 같음)
   */
  /** 방금 던진 공의 타이밍 결과 (노린 칸 위에 잠깐: 전력·완벽·좋음·아쉬움·빗나감) */
  const [grade, setGrade] = useState<{
    miss: number;
    zone: number;
    key: number;
    effort: boolean;
  } | null>(null);
  useEffect(() => {
    if (!grade) return;
    const t = setTimeout(() => setGrade(null), 900);
    return () => clearTimeout(t);
  }, [grade]);
  const throwIt = (at = performance.now()) => {
    // 쉼은 지금 시각으로 봄 (at은 화면 지연·타이밍 보정을 뺀 때라, 쉼이 막 끝난 뒤 누른 것까지 쉼 안으로 들어가 무시되지 않게)
    if (!pitching || performance.now() < restUntil.current) return;
    if (meter === null) return setMeter(at);
    const miss = Math.abs(meterAt(meter, at) - 0.5) * 2;
    setMeter(null);
    setGrade({ miss, zone, key: at, effort });
    // 잘 맞출수록 빠르고 정확하게, 어긋날수록 느리고 빗나감 (전력투구는 더 빠르지만 더 빗나감), 전력은 한 공만
    setEffort(false);
    onMove(
      pitchMove(
        type,
        scatter(zone, miss, type, Math.random, effort),
        speedFor(miss, Math.random, effort),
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
    const t = inputAt(e);
    if (pitching) {
      // 조준 모서리가 움직이는 중이면 아무 데나 눌러 멈춤
      if (meter !== null) return throwIt(t);
      const z = zoneAt(p.x, p.y);
      if (z === null) return;
      if (z === zone) throwIt(t);
      else setZone(z);
      return;
    }
    if (!readyBat) return;
    // 마우스: 누른 자리로, 누른 단추 쪽으로 스윙 (왼쪽 클릭은 왼쪽 · 오른쪽 클릭은 오른쪽으로)
    if (e.pointerType === 'mouse') {
      placeBat(...cellPosAt(p.x, p.y));
      return swing(kindToward(e.button === 2 ? 'R' : 'L', prefs.bats), t);
    }
    // 손가락: 다른 손가락이 배트를 잡고 있으면 지금 배트 자리로 스윙 (두 손으로)
    if (batFinger.current && batFinger.current.id !== e.pointerId)
      return swing(AUTO, t);
    // 누른 자리로 배트
    placeBat(...cellPosAt(p.x, p.y));
    // 공이 날아오는 중이면 그 자리로 바로 스윙 (마우스 클릭처럼), 아니면 끄는 대로 배트가 따라옴
    if (ballLive(t)) return swing(AUTO, t);
    const finger: NonNullable<typeof batFinger.current> = {
      id: e.pointerId,
      t,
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
      inputAt(e) - h.t < 250 &&
      Math.hypot(e.clientX - h.x, e.clientY - h.y) < 10;
    // 톡 누른 스윙은 누른 순간으로 (뗀 때로 재면 누르고 있던 만큼 늦음: 공이 오기 전에 댄 손가락을 떼다가
    // 공이 이미 날아오는 중이면 아주 이른 헛스윙이 됐음, 누른 때 공이 없었으면 연습 스윙)
    if (tap) swing(AUTO, h.t);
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
        // 4: 구종 1·2·3 바로 옆 (손을 옮기지 않고 전력투구를 켜고 끔)
        else if (k === '4' && meter === null) setEffort((v) => !v);
        // Esc: 조준 모서리가 움직이는 중이면 던지기 취소 (다시 코스·구종을 고를 수 있음)
        else if (k === 'Escape' && meter !== null) setMeter(null);
        else if (d) {
          const [gx, gy] = gridOf(zone);
          const z = zoneOfGrid(gx + d[0], gy + d[1]);
          if (z !== null) setZone(z);
        } else if (k === ' ' || k === 'Enter') throwIt(inputAt(e));
        else return;
      } else {
        if (d) placeCell(nudge(aim, d[0], d[1]));
        // Z 왼쪽으로 · X 오른쪽으로 (우타는 Z가 당겨치기), Space·Enter 당겨치기, B 누르는 동안 번트 자세
        else if (k === 'z' || k === 'Z')
          swing(kindToward('L', prefs.bats), inputAt(e));
        else if (k === 'x' || k === 'X')
          swing(kindToward('R', prefs.bats), inputAt(e));
        else if ((k === 'b' || k === 'B') && !derby) setBunt(true);
        else if (k === ' ' || k === 'Enter') swing(PULL, inputAt(e));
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
  /** 투구 수·삼진을 보여 줄 투수: 지금 던지는 쪽, 공수 교대 쉼 동안은 방금 던진 쪽 (마지막 삼진도 보이게) */
  const mound: Side =
    rest === 'turn' && shown.half === game.half
      ? ((1 - pitcher(shown)) as Side)
      : pitcher(shown);
  /** 손가락: 판 아래 투구 단추 (상대가 칠 차례) */
  const pitchPad =
    touch && !setup && game.result === null && batter(game) !== me;
  const hint = hintText({
    setup,
    peerChoosing,
    rest,
    readyBat,
    bunt,
    batting,
    touch,
    myTurn,
    pending: game.pending,
    pitching,
    meter,
    derby: !!derby,
    result: game.result,
  });
  return (
    // --field-w: 경기장 (캔버스) 너비, 점수판이 그보다 넓어지지 않게
    <Wrap style={{ '--field-w': `${W * scale}px` } as CSSProperties}>
      <ScoreBoard
        shown={shown}
        game={game}
        me={me}
        derby={derby}
        mound={mound}
        pitchTurn={pitchTurn}
        clockLeft={clockLeft}
      />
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
              '야구장(포수 뒤에서 본 모습)',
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
              {/* 보통/전력 고르기, 조준 모서리가 움직이는 동안은 같은 자리에서 던지기 취소 (단추 크기·자리는 그대로) */}
              {meter === null ? (
                <button
                  className="effort"
                  aria-label={L('전력투구', 'Max effort')}
                  role="switch"
                  aria-checked={effort}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setEffort((v) => !v)}
                >
                  <kbd>
                    <SteadyLabel texts={['4', 'Esc']} show={0} />
                  </kbd>{' '}
                  <SteadyLabel
                    texts={[
                      L('보통', 'Normal'),
                      L('전력', 'Max'),
                      L('취소', 'Cancel'),
                    ]}
                    show={effort ? 1 : 0}
                  />
                </button>
              ) : (
                <button
                  className="effort cancel"
                  aria-label={L('던지기 취소', 'Cancel pitch')}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setMeter(null)}
                >
                  <kbd>
                    <SteadyLabel texts={['4', 'Esc']} show={1} />
                  </kbd>{' '}
                  <SteadyLabel
                    texts={[
                      L('보통', 'Normal'),
                      L('전력', 'Max'),
                      L('취소', 'Cancel'),
                    ]}
                    show={2}
                  />
                </button>
              )}
              <button
                className="throw"
                // 누르는 순간에 던짐 (click은 뗄 때라 누르고 있던 만큼 늦음), 키보드로 누른 click (detail 0)만 따로
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (e.button === 0) throwIt(inputAt(e));
                }}
                onClick={(e) => e.detail === 0 && throwIt(inputAt(e))}
              >
                <SteadyLabel
                  texts={[L('던지기', 'Pitch'), L('멈춰 던지기', 'Release')]}
                  show={meter !== null ? 1 : 0}
                />
              </button>
            </Types>
          )}
          {grade &&
            (() => {
              const r = cellRect(grade.zone);
              const [text, tone] =
                grade.effort && grade.miss < EFFORT_MISS
                  ? [L('전력 · 완벽!', 'Max · Perfect!'), '#ffffff']
                  : !grade.effort && grade.miss < GREEN
                    ? [L('완벽!', 'Perfect!'), '#6fe9ff']
                    : grade.miss < 0.25
                      ? [L('좋음', 'Good'), '#ffd36b']
                      : grade.miss < 0.5
                        ? [L('아쉬움', 'Close'), '#ffb36b']
                        : [L('빗나감', 'Wild'), '#ff6b78'];
              return (
                <span
                  key={grade.key}
                  className="grade"
                  style={{
                    left: (r.x + r.w / 2) * scale,
                    top: (r.y - 4) * scale,
                    color: tone,
                  }}
                >
                  {text}
                </span>
              );
            })()}
          {pitching &&
            (() => {
              // 노린 칸 가운데 (칸 경계 선 안쪽의 가운데, 화면 px)
              const r = cellRect(zone);
              return (
                <AimMark
                  x={(r.x + (r.w + 1) / 2) * scale}
                  y={(r.y + (r.h + 1) / 2) * scale}
                  unit={scale}
                  t0={meter}
                  fire={effort}
                  perfect={effort ? EFFORT_MISS : GREEN}
                />
              );
            })()}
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
                  <kbd>B</kbd> {L('꾹 눌러 번트', 'Hold to bunt')}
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
                // 전력투구였으면 구속이 불꽃색 (상대도 공이 닿은 뒤에야 앎)
                data-fire={levelOf(speedTag.pitch) === MAX_EFFORT}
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
            {meter === null ? (
              <button
                className="effort"
                aria-label={L('전력투구', 'Max effort')}
                role="switch"
                aria-checked={effort}
                data-on={effort}
                disabled={!pitching}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => setEffort((v) => !v)}
              >
                <SteadyLabel
                  texts={[
                    L('보통', 'Normal'),
                    L('전력', 'Max'),
                    L('취소', 'Cancel'),
                  ]}
                  show={effort ? 1 : 0}
                />
              </button>
            ) : (
              // 조준 모서리가 움직이는 동안: 같은 자리에서 던지기 취소
              <button
                className="effort cancel"
                aria-label={L('던지기 취소', 'Cancel pitch')}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => setMeter(null)}
              >
                <SteadyLabel
                  texts={[
                    L('보통', 'Normal'),
                    L('전력', 'Max'),
                    L('취소', 'Cancel'),
                  ]}
                  show={2}
                />
              </button>
            )}
          </div>
          <button
            className="throw"
            disabled={!pitching}
            onPointerDown={(e) => {
              e.preventDefault();
              throwIt(inputAt(e));
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <SteadyLabel
              texts={[L('던지기', 'Pitch'), L('멈춰 던지기', 'Release')]}
              show={meter !== null ? 1 : 0}
            />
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
                      swing(kind, inputAt(e));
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
                  : L('꾹 눌러 번트', 'Hold to bunt')}
              </button>
            )}
          </div>
        </BatPad>
      )}
      {/* 판 아래에 (판 위에 띄우면 맨 아래 볼 칸을 가림) */}
      <p className="hint">{hint || '\u00a0'}</p>
      {setup && (
        <PlayerSetup
          first={prefs}
          bp={derby?.bp}
          bpLocked={derby?.bpLocked}
          onDone={startWith}
        />
      )}
    </Wrap>
  );
}
