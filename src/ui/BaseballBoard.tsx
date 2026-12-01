/*
 * 야구 판 (캔버스 도트, 포수 뒤에서 본 모습, baseballPixel.ts): 단추 없이 화면만으로
 * - 투수 차례: 경기장의 코스를 눌러 고르고 (존 9칸 + 위·아래·몸쪽·바깥쪽 볼), 같은 곳을 한 번 더 누르면 던짐
 *   구종은 화면 왼쪽 위 칩 (1 직구 · 2 커브 · 3 슬라이더), 키보드: 1·2·3 구종 · 방향키 코스 · Space/Enter 던지기
 * - 타자 차례: 앞쪽에 배트가 보이고 높이 (위·가운데·아래)를 맞춘 뒤 휘두름 (누른 때가 타이밍)
 *   키보드: ↑↓ 높이 · Space 스윙 / 마우스: 위아래로 움직이면 배트가 따라오고 누르면 스윙
 *   손가락: 화면 왼쪽을 끌어 높이, 오른쪽을 눌러 스윙 / 안 치면 공이 지나간 뒤 저절로 지켜봄
 * - 직구는 빠르고 곧게, 커브는 느리게 떠올랐다 떨어지고, 슬라이더는 늦게 옆으로 휨 (공 그림자·잔상)
 * - 상대·컴퓨터가 친 승부는 다시 보여 줌 (투구 → 스윙 → 결과), 결과는 큰 글과 날아가는 공·미트에 꽂힘으로
 * 위에 점수판 (회·초말, 원정 : 홈, 볼·스트라이크·아웃, 주자)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  AIMS,
  CLOCK,
  CLOCK_MS,
  PITCH_NAMES,
  TAKE,
  TIMES,
  STEP_MS,
  aimOf,
  batter,
  offsetMs,
  pitchMove,
  swingMove,
  timeOf,
  toMove,
  typeOf,
  zoneOf,
  type Baseball,
  type Outcome,
  type Side,
} from '../games/baseball';
import { useBanner } from './Banner';
import {
  FLIGHT_S,
  H,
  RELEASE_PHASE,
  W,
  ZONE,
  aimAt,
  aimY,
  batAt,
  drawBall,
  pitchAt,
  pitcherAt,
  project,
  shadowOf,
  stadium,
  targetOf,
  OUTER,
  warm,
  zoneAt,
} from './baseball3d';
import { BoardWrap, useFitScale } from './boardKit';
import { L } from './i18n';
import { C, PHONE, pixelBox } from './theme';

/** 구종마다 날아오는 시간 (ms): 직구 · 커브 · 슬라이더 (3D 물리와 같게) */
const FLIGHT = FLIGHT_S.map((s) => s * 1000);
/** 와인드업 (ms): 두 손 머리 위 → 다리 들고 잠깐 멈춤 → 내딛으며 던짐. 타자가 때를 재기 쉽게 길고 또렷하게 */
const WINDUP = 1700;
/** 와인드업 시간 (0~1) → 동작 단계: 다리를 든 자세 (0.44)에서 잠깐 멈췄다가 빠르게 던짐 */
function windupPhase(t: number) {
  if (t < 0.45) return (t / 0.45) * 0.44;
  if (t < 0.68) return 0.44 + ((t - 0.45) / 0.23) * 0.04;
  return 0.48 + ((t - 0.68) / 0.32) * (RELEASE_PHASE - 0.48);
}
/** 스윙: 누름보다 조금 앞서 시작해 누른 때 존을 가로지름 */
const SWING_PRE = 90;
const SWING_LEN = 260;
const TYPE_EN = ['Fastball', 'Curve', 'Slider'];

/** 코스 ↔ 5×5 칸 (방향키로 옮기기): [칸, 줄] */
const gridOf = (zone: number): [number, number] => [
  zone % 5,
  Math.floor(zone / 5),
];
const zoneOfGrid = (gx: number, gy: number) =>
  gx < 0 || gx > 4 || gy < 0 || gy > 4 ? null : gy * 5 + gx;

type Anim = {
  pitch: number;
  /** 공을 놓는 때 (performance.now) */
  release: number;
  live: boolean;
  /** 스윙한 때와 높이 (없으면 지켜봄) */
  swing?: { at: number; aim: number };
  outcome?: Outcome;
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

/** 쳐 낸 공의 처음 속도 (m/s, 3D): 홈런은 높고 멀리, 파울은 옆으로, 아웃은 높이 뜬 공 */
function hitVelocity(o: Outcome): [number, number, number] | null {
  switch (o) {
    case 'homer':
      return [-5, 17, 36];
    case 'triple':
      return [11, 9, 30];
    case 'double':
      return [-10, 8, 27];
    case 'single':
      return [4, 4, 22];
    case 'foul':
      return [-22, 9, 6];
    case 'out':
      return [2, 21, 12];
    default:
      return null;
  }
}

const isTouch = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export default function BaseballBoard({
  game,
  playable,
  me,
  onMove,
}: {
  game: Baseball;
  playable: boolean;
  me: Side;
  onMove: (m: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(W, H, wrap);
  const [banner, say, hush] = useBanner();
  const myTurn = playable && game.result === null && toMove(game) === me;
  const pitching = myTurn && game.pending === null;
  const batting = myTurn && game.pending !== null;
  /** 내가 타자 쪽: 투수가 아직 안 던져도 배트 높이를 미리 맞춰 둘 수 있음 (스윙은 공이 왔을 때만) */
  const readyBat = game.result === null && batter(game) === me;
  const [type, setType] = useState(0);
  const [zone, setZone] = useState(12);
  const [aim, setAim] = useState(1);
  const [touch] = useState(isTouch);
  /** 지금 보이는 승부 (그리기 고리가 읽음) */
  const anim = useRef<Anim | null>(null);
  const view = useRef({ pickZone: -1, aim: 1, bat: false });
  view.current = { pickZone: pitching ? zone : -1, aim, bat: readyBat };
  const moveRef = useRef(onMove);
  moveRef.current = onMove;

  // 승부가 끝남: last가 새것일 때만 (공을 던진 것만으로는 기록이 늘어도 승부가 끝난 게 아님)
  //  내가 친 것이면 그 자리에서 결과만, 상대·컴퓨터 것이면 처음부터 다시 보여 줌, 무르기·다시 맞춤이면 지움
  //  (이 효과가 아래 '칠 차례' 효과보다 먼저: 같은 때 둘 다 바뀌면 칠 차례가 마지막에 공을 다시 준비함)
  const last = game.last;
  const len = game.moves.length;
  const seen = useRef({ last, len });
  /** 결과 큰 글 예약 (다음 공을 던져도 지우지 않음: 무르기·나갈 때만) */
  const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(sayTimer.current), []);
  useEffect(() => {
    const was = seen.current;
    seen.current = { last, len };
    if (len < was.len) {
      anim.current = null;
      clearTimeout(sayTimer.current);
      hush();
      return;
    }
    // 같은 수 수인데 기록만 새로 맞춘 것 (판 맞추기로 다시 만든 판)은 다시 보여 주지 않음
    if (!last || last === was.last || len === was.len) return;
    // 피치 클락 위반: 던진 공이 없으니 글만
    if (last.pitch === CLOCK) {
      anim.current = null;
      clearTimeout(sayTimer.current);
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
    const flight = FLIGHT[typeOf(last.pitch)];
    anim.current = {
      pitch: last.pitch,
      release,
      live: false,
      outcome: last.outcome,
      swing:
        last.swing === TAKE
          ? undefined
          : {
              at: release + flight + offsetMs(timeOf(last.swing)),
              aim: aimOf(last.swing),
            },
    };
    const [text, big] = OUT_TEXT(last.outcome);
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(
      () =>
        say(
          last.scored > 0
            ? `${text} ${L(`+${last.scored}점`, `+${last.scored}`)}`
            : text,
          big || last.scored > 0
        ),
      Math.max(0, release + flight + 120 - now)
    );
  }, [last, len, say, hush]);

  // 피치 클락: 투수 차례가 될 때마다 2분, 다 되면 던질 차례인 쪽 화면이 위반 (볼 하나)을 둠
  //  (차례가 바뀐 것은 그리는 중에 바로: 효과에서 하면 한 장면 동안 옛 시작 시각으로 0초가 될 수 있음)
  const pitchTurn = game.result === null && game.pending === null;
  const [clock, setClock] = useState({ len, start: Date.now() });
  if (clock.len !== len) setClock({ len, start: Date.now() });
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (!pitchTurn) return;
    const t = setInterval(() => setTick(Date.now()), 250);
    return () => clearInterval(t);
  }, [pitchTurn]);
  const clockLeft =
    clock.len === len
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
    if (batting || game.pending === null) return;
    const a = anim.current;
    if (a && a.live && a.pitch === game.pending) return;
    const now = performance.now();
    const replayEnd =
      a && !a.live ? a.release + FLIGHT[typeOf(a.pitch)] + 900 : 0;
    anim.current = {
      pitch: game.pending,
      release: Math.max(now + WINDUP, replayEnd + WINDUP * 0.6),
      live: true,
    };
  }, [batting, game.pending, len]);

  // 내가 칠 차례: 와인드업 뒤 공을 던짐, 지나가도록 안 치면 지켜봄
  //  앞 승부를 다시 보여 주는 중이면 그게 끝난 뒤에 와인드업 (무르기·다시 맞춤 뒤에도 늘 새로 준비)
  useEffect(() => {
    if (!batting || game.pending === null) return;
    const now = performance.now();
    const prev = anim.current;
    const replayEnd =
      prev && !prev.live ? prev.release + FLIGHT[typeOf(prev.pitch)] + 900 : 0;
    const a: Anim = {
      pitch: game.pending,
      release: Math.max(now + WINDUP, replayEnd + WINDUP * 0.6),
      live: true,
    };
    anim.current = a;
    const t = setTimeout(
      () => {
        if (anim.current === a && !a.swing) moveRef.current(TAKE);
      },
      a.release - now + FLIGHT[typeOf(a.pitch)] + 9 * STEP_MS + 40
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
      // 타이밍 게임이라 프레임을 거르지 않음 (화면 주사율 그대로)
      g.drawImage(bg, 0, 0);
      const a = anim.current;
      const { pickZone, aim, bat } = view.current;
      // 투수: 와인드업 (놓기 전 WINDUP 동안 0 → 던지는 순간) → 마무리 (놓은 뒤 0.35초)
      let phase = 0;
      if (a) {
        const before = a.release - now;
        if (before > 0 && before < WINDUP)
          phase = windupPhase(1 - before / WINDUP);
        else if (before <= 0)
          phase = Math.min(
            1,
            RELEASE_PHASE + (-before / 350) * (1 - RELEASE_PHASE)
          );
        if (before < -1600) phase = 0;
      }
      const p = pitcherAt(phase);
      g.drawImage(p.c, p.x, p.y);
      drawZone(g, pickZone, bat ? aim : -1);
      if (a) drawPlay(g, a, now);
      // 배트: 칠 차례이거나 스윙을 보여 주는 중
      // 진짜 스윙 (공에 대고)이 보이는 중이 아니면 연습 스윙
      const real = a?.swing;
      const kr = real ? (now - real.at + SWING_PRE) / SWING_LEN : -1;
      const sw = real && kr >= 0 && kr <= 1.8 ? real : practice.current;
      const k = sw ? (now - sw.at + SWING_PRE) / SWING_LEN : -1;
      const b =
        sw && k >= 0 && k <= 1.8
          ? batAt(sw.aim, Math.min(1, k))
          : bat || (a && !a.outcome)
            ? batAt(aim, -1)
            : null;
      if (b) g.drawImage(b.c, b.x, b.y);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [bg]);

  /** 연습 스윙 (공이 없을 때·던지기 전·지나간 뒤): 배트만 휘두르고 수는 안 둠 */
  const practice = useRef<{ at: number; aim: number } | null>(null);
  /** 스윙 (지금 때·높이): 언제든 휘두를 수 있지만, 날아오는 공에 댄 첫 스윙만 수로 셈 */
  const swing = (h = aim) => {
    if (!readyBat) return;
    const a = anim.current;
    const now = performance.now();
    const counts =
      batting &&
      a &&
      a.live &&
      !a.swing &&
      // 던지기 전엔 연습 스윙
      now >= a.release &&
      // 공이 이미 지나갔으면 (가장 늦은 칸보다 늦게) 연습 스윙: 볼을 늦은 헛스윙 스트라이크로 바꾸지 않게
      now - (a.release + FLIGHT[typeOf(a.pitch)]) <= 9 * STEP_MS;
    if (!counts) {
      // 휘두르는 중에 또 누르면 처음부터 다시 (끝나 가면)
      const p = practice.current;
      if (!p || now - p.at > SWING_LEN * 0.8)
        practice.current = { at: now, aim: h };
      setAim(h);
      return;
    }
    a.swing = { at: now, aim: h };
    setAim(h);
    const off = now - (a.release + FLIGHT[typeOf(a.pitch)]);
    const time = Math.max(
      0,
      Math.min(TIMES - 1, Math.round(off / STEP_MS) + 9)
    );
    onMove(swingMove(h, time));
  };
  const throwIt = () => {
    if (pitching) onMove(pitchMove(type, zone));
  };

  /** 캔버스 자리 (판 좌표) */
  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H,
    };
  };
  const aimFromY = (y: number) =>
    Math.max(0, Math.min(AIMS - 1, aimAt(W / 2, y)));
  /** 손가락: 왼쪽에서 끄는 손가락 (높이만), 없으면 null */
  const dragging = useRef<number | null>(null);

  const onDown = (e: React.PointerEvent) => {
    // 왼쪽 단추만 (오른쪽·가운데 클릭으로 던지거나 휘두르지 않게)
    if (e.button !== 0) return;
    const p = at(e);
    if (pitching) {
      const z = zoneAt(p.x, p.y);
      if (z === null) return;
      if (z === zone) throwIt();
      else setZone(z);
      return;
    }
    if (!readyBat) return;
    if (e.pointerType !== 'mouse' && p.x < W * 0.4) {
      dragging.current = e.pointerId;
      setAim(aimFromY(p.y));
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        /* 무시 */
      }
      return;
    }
    // 마우스는 누른 높이로, 손가락 (오른쪽)은 지금 배트 높이로 스윙
    swing(e.pointerType === 'mouse' ? aimFromY(p.y) : aim);
  };
  const onMoveP = (e: React.PointerEvent) => {
    if (!readyBat) return;
    if (e.pointerType === 'mouse' || dragging.current === e.pointerId)
      setAim(aimFromY(at(e).y));
  };
  // 다른 손가락 (오른쪽 스윙)을 떼도 높이 끌기는 그대로
  const onUp = (e: React.PointerEvent) => {
    if (dragging.current === e.pointerId) dragging.current = null;
  };

  // 키보드: 투수 (1·2·3 구종, 방향키 코스, Space/Enter 던지기), 타자 (↑↓ 높이, Space/Enter 스윙)
  useEffect(() => {
    if (!pitching && !readyBat) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      // 입력 칸·단추·고르기에 초점이 있으면 그쪽 키 (Enter·Space로 단추 누르기 등)
      if (t?.closest?.('input, textarea, select, button, a, [contenteditable]'))
        return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]'))
        return;
      const k = e.key;
      if (pitching) {
        if (k === '1' || k === '2' || k === '3') setType(Number(k) - 1);
        else if (k.startsWith('Arrow')) {
          const d = (
            {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            } as Record<string, number[]>
          )[k];
          if (!d) return;
          const [gx, gy] = gridOf(zone);
          const z = zoneOfGrid(gx + d[0], gy + d[1]);
          if (z !== null) setZone(z);
        } else if (k === ' ' || k === 'Enter') throwIt();
        else return;
      } else {
        if (k === 'ArrowUp' || k === 'w' || k === 'W')
          setAim((v) => Math.max(0, v - 1));
        else if (k === 'ArrowDown' || k === 's' || k === 'S')
          setAim((v) => Math.min(AIMS - 1, v + 1));
        else if (k === ' ' || k === 'Enter') swing();
        else return;
      }
      e.preventDefault();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const side = (s: Side) => (s === 1 ? L('원정', 'Away') : L('홈', 'Home'));
  const hint = pitching
    ? touch
      ? L(
          '코스를 눌러 고르고, 한 번 더 누르면 던져요',
          'Tap a spot, tap again to pitch'
        )
      : L(
          '코스: 클릭·방향키 · 구종: 1·2·3 · 던지기: 한 번 더 클릭·Space',
          'Spot: click/arrows · Pitch: 1·2·3 · Throw: click again/Space'
        )
    : batting
      ? touch
        ? L(
            '아래 단추로 높이·스윙 (판 왼쪽 끌기·오른쪽 누르기도 돼요)',
            'Buttons below: height & swing (or drag left / tap right)'
          )
        : L(
            '배트 높이: ↑↓·마우스 · 스윙: Space·클릭',
            'Bat height: ↑↓/mouse · Swing: Space/click'
          )
      : game.result === null
        ? game.pending === null
          ? readyBat
            ? L(
                '투수가 공을 고르는 중… 배트 높이를 미리 맞춰 두세요',
                'Pitcher is choosing… set your bat height'
              )
            : L('투수가 공을 고르는 중…', 'Pitcher is choosing…')
          : L('타자가 치는 중…', 'Batter is up…')
        : '';
  return (
    <Wrap>
      <Board aria-label={L('점수판', 'Scoreboard')}>
        <div className="inn">
          {L(
            `${game.inning + 1}회 ${game.half === 0 ? '초' : '말'}`,
            `${game.half === 0 ? 'Top' : 'Bot'} ${game.inning + 1}`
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
            {side(1)} <b>{game.runs[1]}</b>
          </span>
          <span data-me={me === 0}>
            {side(0)} <b>{game.runs[0]}</b>
          </span>
        </div>
        <div className="count">
          <Dots label="B" n={game.balls} of={3} tone="ball" />
          <Dots label="S" n={game.strikes} of={2} tone="strike" />
          <Dots label="O" n={game.outs} of={2} tone="out" />
        </div>
        <div className="bases" aria-label={L('주자', 'Runners')}>
          <i data-on={game.bases[1]} className="b2" />
          <i data-on={game.bases[2]} className="b3" />
          <i data-on={game.bases[0]} className="b1" />
        </div>
      </Board>
      <Clock aria-live="off">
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
          <span />
        )}
        <span className="pc">
          {L('투구 수', 'Pitches')} · {side(0)} <b>{game.pitches[0]}</b> ·{' '}
          {side(1)} <b>{game.pitches[1]}</b>
        </span>
      </Clock>
      <BoardWrap ref={wrap}>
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
          />
          {pitching && (
            <Types role="radiogroup" aria-label={L('구종', 'Pitch')}>
              {PITCH_NAMES.map((name, k) => (
                <button
                  key={name}
                  role="radio"
                  aria-checked={type === k}
                  // 눌러도 초점은 그대로 (초점이 단추에 남으면 Space가 던지기 대신 이 단추를 누름)
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => setType(k)}
                >
                  <kbd>{k + 1}</kbd> {L(name, TYPE_EN[k])}
                </button>
              ))}
              <button
                className="throw"
                onPointerDown={(e) => e.preventDefault()}
                onClick={throwIt}
              >
                {L('던지기', 'Pitch')}
              </button>
            </Types>
          )}
          {banner}
        </div>
      </BoardWrap>
      {/* 손가락: 배트 높이·스윙 단추 (끌기보다 빠름, 누르는 순간 바로) */}
      {touch && readyBat && (
        <BatPad>
          <div
            className="aims"
            role="radiogroup"
            aria-label={L('배트 높이', 'Bat height')}
          >
            {[L('높게', 'High'), L('가운데', 'Middle'), L('낮게', 'Low')].map(
              (name, k) => (
                <button
                  key={k}
                  role="radio"
                  aria-checked={aim === k}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setAim(k);
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {name}
                </button>
              )
            )}
          </div>
          <button
            className="swing"
            aria-label={L('스윙', 'Swing')}
            onPointerDown={(e) => {
              e.preventDefault();
              swing();
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            {L('스윙', 'Swing')}
          </button>
        </BatPad>
      )}
      {/* 판 아래에 (판 위에 띄우면 맨 아래 볼 칸을 가림) */}
      <p className="hint">{hint || '\u00a0'}</p>
    </Wrap>
  );
}

/** 존: 얇은 얼음 테두리 + 3×3 칸 (3D 투영), 투수면 고른 코스, 타자면 노리는 높이 띠 */
function drawZone(g: CanvasRenderingContext2D, pick: number, aim: number) {
  const tl = project([-ZONE.x, ZONE.y1, ZONE.z]);
  const br = project([ZONE.x, ZONE.y0, ZONE.z]);
  const x0 = Math.round(tl.x);
  const y0 = Math.round(tl.y);
  const w = Math.round(br.x - tl.x);
  const h = Math.round(br.y - tl.y);
  // 던질 때: 존 둘레 볼 칸 (5×5 중 바깥 16칸)도 옅게
  if (pick >= 0) {
    const otl = project([-OUTER.x, OUTER.y1, ZONE.z]);
    const obr = project([OUTER.x, OUTER.y0, ZONE.z]);
    const ox = Math.round(otl.x);
    const oy = Math.round(otl.y);
    const ow = Math.round(obr.x - otl.x);
    const oh = Math.round(obr.y - otl.y);
    g.fillStyle = 'rgba(200, 240, 255, 0.07)';
    g.fillRect(ox, oy, ow, oh);
    g.fillStyle = 'rgba(235, 248, 255, 0.26)';
    for (const x of [
      ox,
      x0,
      x0 + Math.round(w / 3),
      x0 + Math.round((2 * w) / 3),
      x0 + w - 1,
      ox + ow - 1,
    ])
      g.fillRect(x, oy, 1, oh);
    for (const y of [
      oy,
      y0,
      y0 + Math.round(h / 3),
      y0 + Math.round((2 * h) / 3),
      y0 + h - 1,
      oy + oh - 1,
    ])
      g.fillRect(ox, y, ow, 1);
  }
  g.fillStyle = 'rgba(200, 240, 255, 0.10)';
  g.fillRect(x0, y0, w, h);
  if (aim >= 0) {
    const yy = project([0, aimY(aim), ZONE.z]).y;
    g.fillStyle = 'rgba(255, 226, 122, 0.22)';
    g.fillRect(x0 - 8, Math.round(yy - h / 6), w + 16, Math.round(h / 3));
  }
  g.fillStyle = 'rgba(235, 248, 255, 0.75)';
  g.fillRect(x0, y0, w, 1);
  g.fillRect(x0, y0 + h - 1, w, 1);
  g.fillRect(x0, y0, 1, h);
  g.fillRect(x0 + w - 1, y0, 1, h);
  g.fillStyle = 'rgba(235, 248, 255, 0.22)';
  for (let k = 1; k < 3; k++) {
    g.fillRect(x0 + Math.round((k * w) / 3), y0, 1, h);
    g.fillRect(x0, y0 + Math.round((k * h) / 3), w, 1);
  }
  if (pick >= 0) {
    const p = project(targetOf(pick));
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    g.fillStyle = '#0b1f3a';
    g.fillRect(x - 5, y - 5, 11, 11);
    g.fillStyle = '#ffd36b';
    g.fillRect(x - 4, y - 4, 9, 9);
    g.fillStyle = '#0b1f3a';
    g.fillRect(x - 2, y - 2, 5, 5);
    g.fillStyle = '#ffd36b';
    g.fillRect(x - 1, y - 1, 3, 3);
  }
}

/** 지금 승부 그리기: 날아오는 공 (그림자·잔상·회전하는 실밥) · 결과 (날아가는 공·미트) */
function drawPlay(g: CanvasRenderingContext2D, a: Anim, now: number) {
  const type = typeOf(a.pitch);
  const zone = zoneOf(a.pitch);
  const flight = FLIGHT[type];
  const t = (now - a.release) / flight;
  const hitAt = a.release + flight;
  if (t < 0) return;
  const at = (k: number) =>
    pitchAt(type, zone, Math.min(1, k) * FLIGHT_S[type]);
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
    // 잔상: 지나온 길 (구종마다 다른 궤적이 보이게)
    for (let k = 1; k <= 5; k++) {
      const q = project(at(Math.max(0, t - k * 0.045)));
      g.fillStyle = `rgba(230, 245, 255, ${0.32 - k * 0.055})`;
      const r = Math.max(0.6, 0.037 * q.s * 0.7);
      g.fillRect(
        Math.round(q.x - r),
        Math.round(q.y - r),
        Math.round(r * 2),
        Math.round(r * 2)
      );
    }
    // 실밥 회전: 직구는 빠른 역회전, 커브는 앞회전, 슬라이더는 옆회전
    drawBall(
      g,
      p.x,
      p.y,
      0.037 * p.s,
      type,
      (now - a.release) / [22, 30, 26][type]
    );
    return;
  }
  const from = targetOf(zone);
  const v = a.outcome ? hitVelocity(a.outcome) : null;
  const dt = (now - hitAt) / 1000;
  if (v) {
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
    if (dt < 1.7) {
      const p3: [number, number, number] = [
        from[0] + v[0] * dt,
        Math.max(0, from[1] + v[1] * dt - 4.9 * dt * dt),
        from[2] + v[2] * dt,
      ];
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

const Wrap = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  /* 240 도트 × 3배가 들어가게 (도트가 또렷한 정수 배) */
  width: min(100%, 46rem);
  .frame {
    position: relative;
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
  button[aria-checked='true'] {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }
  kbd {
    padding: 0 0.3em;
    font: inherit;
    font-size: 0.85em;
    color: ${C.ink};
    background: ${C.sub};
  }
  button[aria-checked='true'] kbd {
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
  .aims {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 42%;
    button {
      height: 44px;
    }
    button[aria-checked='true'] {
      color: ${C.ink};
      background: #ffe27a;
    }
  }
  .swing {
    flex: 1;
    min-height: 144px;
    font-size: 1.4em;
    background: #1a3a66;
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

/** 피치 클락 (남은 시간, 10초 남으면 빨갛게 깜빡임) · 투구 수 */
const Clock = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0 0.3em;
  font-size: 0.8em;
  color: ${C.sub};
  .left {
    font-variant-numeric: tabular-nums;
    color: ${C.ice};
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
`;
