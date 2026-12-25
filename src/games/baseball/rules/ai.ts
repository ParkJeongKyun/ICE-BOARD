/*
 * 야구 컴퓨터
 * - 선수: 판마다 (새 판을 처음 볼 때) 투구·타격 손, 투구 폼, 구종 3가지 (포심 + 다른 둘)를 정함, 대개 오른손·스리쿼터
 *   타격 손·투구 손·폼은 사람에게 미리 알려 줌 (cpuInfo), 새로 고침한 판은 기록에서 선수를 되찾음
 * - 투수: 볼카운트를 봄 (유리하면 존 가장자리·바로 옆 볼로 유인, 불리하면 존 안), 구종을 섞음 (같은 공을 잇달아 덜 던짐)
 *   쉬움은 대부분 가운데 근처, 어려움은 모서리·유인구를 많이. 커브·체인지업·포크볼·투심·스플리터·너클 커브는 낮게,
 *   슬라이더·스위퍼·슬러브는 바깥쪽으로 흘러가는 자리에,
 *   이퓨스볼은 유리한 볼카운트에서 가끔
 *   사람처럼 투구 타이밍이 조금씩 어긋나 노린 곳에서 빗나감 (어려움일수록 정확)
 * - 타자: 사람처럼 공이 실제로 어디로 올지 모른 채 휘기 전 모습으로 짐작 (메이저리그 타자 기록에 맞춤: 보통끼리 1500판이면
 *   타석당 투구 3.3·맞힘 68%·삼진 21%·볼넷 4%·타율 .249·홈런 3.7%·2루타 2.9%)
 *   손이 나갈지는 존 안팎·볼카운트 (3-0은 거의 기다림, 2스트라이크면 존 근처를 커트), 존 바로 옆·휘는 공·같은 손 투수의 사이드암·언더핸드엔 더 속음
 *   배트는 끝에서 휘는 만큼을 덜 봐서 떨어지는 공엔 위로, 옆으로 휘는 공엔 휘기 전 쪽으로 (수준마다 속는 정도·손 흔들림이 다름), 타이밍은 휘는 공에 늦거나 빠르게 흔들림
 *   (느린 커브·체인지업·포크볼·슬러브·너클 커브엔 일찍 나가고 이퓨스볼·너클볼엔 더 일찍, 늦게 꺾이는 커터·스위퍼엔 조금 늦음,
 *   흔들리는 너클볼엔 배트 자리도 자주 놓침)
 *   타격 방식: 몸쪽 공은 당겨치기, 바깥쪽 공은 밀어치기 (자기 타격 손 기준, 어려움일수록 코스에 맞춰 잘 고름),
 *   2스트라이크에선 맞히기 (밀어치기)를 더 자주, 주자가 있고 2아웃 전이면 가끔 희생번트 (번트는 배트를 공 자리에 더 정확히)
 *   타이밍은 방식마다 정타 때 (당겨치기는 조금 일찍, 밀어치기는 조금 늦게)에 맞추려 함
 */
import {
  clampG,
  IDEAL,
  timeAt,
  pitchKmh,
  BASE_PITCH,
  BUNT,
  CLOCK,
  GRID,
  PULL,
  PUSH,
  MIDDLE,
  TAKE,
  TYPES,
  gridCol,
  gridRow,
  gridZone,
  inZone,
  batHandOf,
  isPitch,
  isSwing,
  newBaseball,
  pitchMove,
  play,
  playerInfo,
  scatter,
  slotOf,
  speedFor,
  speedOf,
  swingMove,
  throwHandOf,
  typeOf,
  zoneOf,
  toMove,
  type Baseball,
  type Side,
} from './baseball';
import { ACC } from './breaks';
import type { Level } from '../../omok/ai';

/** 휘는 거리 가운데 타자가 속는 몫 (끝에서 꺾여 미처 못 따라가는 만큼) */
const FOOLED_PART = 0.092;

const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
/** 정규분포 비슷한 흔들림 (평균 0, 대략 표준편차 sd) */
const wobble = (sd: number) =>
  ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * sd * 3.4;

/** 컴퓨터 선수 (투구·타격 손, 구종 3가지): 판마다 새로, 한 판 안에선 그대로 */
type Player = { throws: number; slot: number; bats: number; pitches: number[] };
let player: Player | null = null;
/** 투구 폼: 스리쿼터가 가장 흔하고, 언더핸드는 드묾 */
function pickSlot() {
  const x = Math.random();
  return x < 0.3 ? 0 : x < 0.72 ? 1 : x < 0.9 ? 2 : 3;
}
function newPlayer(): Player {
  // 포심은 기본, 나머지 둘은 아무 구종
  const others = Array.from({ length: TYPES - 1 }, (_, i) => i + 1).sort(
    () => Math.random() - 0.5
  );
  return {
    throws: Math.random() < 0.25 ? 1 : 0,
    slot: pickSlot(),
    bats: Math.random() < 0.3 ? 1 : 0,
    pitches: [0, others[0], others[1]],
  };
}
/** 기록에서 그 쪽이 던진 손·폼·구종과 친 손을 되찾아 선수에 덮음 (새로 고침한 뒤 이어 하는 판: 판 중간에 선수가 바뀌지 않게) */
function fromRecord(p: Player, g: Baseball, side: Side): Player {
  const used: number[] = [];
  let s = newBaseball();
  const out = { ...p };
  for (const m of g.moves) {
    if (toMove(s) === side) {
      if (isPitch(m)) {
        out.throws = throwHandOf(m);
        out.slot = slotOf(m);
        if (!used.includes(typeOf(m))) used.push(typeOf(m));
      } else if (isSwing(m)) out.bats = batHandOf(m);
    }
    s = play(s, m) ?? s;
  }
  // 던진 구종을 먼저, 모자라면 원래 고른 것으로 채움
  for (const t of p.pitches)
    if (used.length < 3 && !used.includes(t)) used.push(t);
  out.pitches = used.slice(0, 3);
  return out;
}
/**
 * 새 판 (기록 0수인 새 판)을 처음 볼 때 새 선수: 같은 판이면 끝까지 같은 선수
 * 처음 보는데 이미 수가 있는 판 (새로 고침)이면 기록에서 되찾음 (side: 컴퓨터 쪽)
 */
let freshGame: Baseball | null = null;
function playerFor(g: Baseball, side: Side) {
  if (!player || (g.moves.length === 0 && g !== freshGame)) {
    player = newPlayer();
    if (g.moves.length === 0) freshGame = g;
    else player = fromRecord(player, g, side);
  }
  return player;
}
/** 컴퓨터 선수를 미리 알림 (타격 손·투구 손·폼: playerInfo): 사람이 판 시작부터 타석·글러브 쪽을 앎 */
export const cpuInfo = (g: Baseball, side: Side) => {
  const p = playerFor(g, side);
  return playerInfo(p.bats, p.throws, p.slot);
};

/** 존 (9×9의 가운데 5×5, 줄·칸 2~6): 가운데 3×3 · 모서리 · 변 */
const range = (a: number, b: number) =>
  Array.from({ length: b - a + 1 }, (_, i) => a + i);
const HEART = range(3, 5).flatMap((r) =>
  range(3, 5).map((c) => gridZone(r, c))
);
const CORNERS = [
  gridZone(2, 2),
  gridZone(2, 6),
  gridZone(6, 2),
  gridZone(6, 6),
];
const EDGES = range(3, 5).flatMap((i) => [
  gridZone(2, i),
  gridZone(6, i),
  gridZone(i, 2),
  gridZone(i, 6),
]);
/** 존 바로 옆 볼 (한 겹 밖, 모서리 칸 빼고): 유인구 */
const NEAR = range(2, 6).flatMap((i) => [
  gridZone(1, i),
  gridZone(7, i),
  gridZone(i, 1),
  gridZone(i, 7),
]);
/** 존에서 칸 수로 얼마나 먼가 (존 안 0, 바로 옆 1, 그 밖 2) */
const away = (zone: number) => {
  const d = (v: number) => (v < 2 ? 2 - v : v > 6 ? v - 6 : 0);
  return Math.max(d(gridRow(zone)), d(gridCol(zone)));
};

/** 수준마다 투구 타이밍 어긋남 (0 정확 ~ 1): 노린 곳에서 빗나가는 정도 */
const CONTROL: Record<Level, [number, number]> = {
  easy: [0.25, 0.75],
  normal: [0.08, 0.45],
  hard: [0.03, 0.3],
};

function pitchFor(g: Baseball, level: Level) {
  const me = playerFor(g, toMove(g));
  const lastType = g.last && g.last.pitch !== CLOCK ? typeOf(g.last.pitch) : -1;
  // 구종: 고른 셋 중에서, 같은 것을 잇달아 덜
  const ahead = g.strikes > g.balls;
  const behind = g.balls >= 3 || g.balls > g.strikes + 1;
  // 구종: 고른 셋 중에서, 같은 것을 잇달아 덜, 이퓨스볼은 유리할 때 가끔만 (다 빠지면 포심)
  const types = me.pitches.filter(
    (t) =>
      (t !== lastType || Math.random() < 0.3) &&
      (t !== 6 || (ahead && Math.random() < 0.4))
  );
  const type = pick(types.length ? types : [0]);
  let zone: number;
  if (level === 'easy')
    zone = Math.random() < 0.75 ? pick([MIDDLE, ...HEART]) : pick(NEAR);
  else if (behind)
    // 불리하면 대개 존 안으로, 가끔은 가장자리를 노리다 빠짐 (볼넷도 나오게)
    zone = pick(
      level === 'hard'
        ? [...EDGES, ...CORNERS]
        : Math.random() < 0.45
          ? HEART
          : pick([EDGES, CORNERS, NEAR])
    );
  else if (ahead)
    zone =
      Math.random() < (level === 'hard' ? 0.72 : 0.6)
        ? pick(NEAR)
        : pick(CORNERS);
  else
    zone =
      Math.random() < 0.38
        ? pick(NEAR)
        : pick([...CORNERS, ...EDGES, ...(level === 'hard' ? [] : HEART)]);
  // 커브·체인지업은 낮게 떨어지는 공이 어울림: 위쪽 칸 대신 아래쪽으로
  if (
    [1, 3, 7, 8, 10, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23].includes(type) &&
    gridRow(zone) <= 3
  )
    zone = gridZone(8 - gridRow(zone), gridCol(zone));
  // 슬라이더·스위퍼는 휘어 나가는 쪽 (우투는 오른쪽 칸, 좌투는 왼쪽 칸)으로 흘러 나가는 자리를 좋아함
  const glove = me.throws === 1 ? 8 - gridCol(zone) : gridCol(zone);
  if ([2, 5, 11].includes(type) && glove <= 3 && Math.random() < 0.6)
    zone = gridZone(gridRow(zone), 8 - gridCol(zone));
  // 사람처럼 조금씩 빗나감
  const [lo, hi] = CONTROL[level];
  const miss = lo + Math.random() * (hi - lo);
  // 결정적인 순간 (2스트라이크)에 가끔 전력투구: 어려움일수록 자주 (빠른 대신 제구가 나빠짐)
  const effort =
    g.strikes === 2 &&
    Math.random() < (level === 'hard' ? 0.35 : level === 'normal' ? 0.15 : 0);
  return pitchMove(
    type,
    scatter(zone, miss, type, Math.random, effort),
    speedFor(miss, Math.random, effort),
    me.throws,
    me.slot
  );
}

/**
 * 수준마다 타자의 눈과 손 (사람처럼: 공이 실제로 어디로 올지 모른 채, 휘기 전 모습으로 짐작)
 * zSwing·oSwing: 존 안·밖 공에 손이 나가는 비율 (메이저리그 평균 약 67%·28%, 볼카운트에 따라 바뀜)
 * fool: 휘는 공에 속는 정도 (칸, 끝에서 휘는 만큼을 덜 보고 휘기 전 자리로 배트를 둠)
 * spread: 배트 자리 흔들림 (칸), sd: 타이밍 흔들림 (ms, wobble의 실제 표준편차는 sd의 0.57배쯤)
 */
const EYE: Record<
  Level,
  { zSwing: number; oSwing: number; fool: number; spread: number; sd: number }
> = {
  easy: { zSwing: 0.62, oSwing: 0.3, fool: 3.8, spread: 1.3, sd: 160 },
  normal: { zSwing: 0.66, oSwing: 0.24, fool: 3.2, spread: 1.1, sd: 120 },
  hard: { zSwing: 0.7, oSwing: 0.19, fool: 2.9, spread: 1, sd: 107 },
};

function swingFor(g: Baseball, level: Level) {
  const pitch = g.pending!;
  const zone = zoneOf(pitch);
  const type = typeOf(pitch);
  const eye = EYE[level];
  const me = playerFor(g, toMove(g));
  const breaking = type !== 0;
  // 손이 나갈지: 존 안·밖과 볼카운트 (실제 타자처럼 3-0은 거의 기다리고, 2스트라이크면 존 근처를 다 커트)
  // 멀리 빠진 공은 잘 참고, 존 바로 옆·휘는 공·같은 손 투수의 사이드암·언더핸드엔 더 속음
  const sneaky = slotOf(pitch) >= 2 && throwHandOf(pitch) === me.bats ? 1.2 : 1;
  const count =
    g.balls === 3 && g.strikes === 0
      ? 0.15
      : g.strikes === 2
        ? 1.3
        : g.balls > g.strikes
          ? 0.9
          : 1;
  const want = inZone(zone)
    ? eye.zSwing * (HEART.includes(zone) ? 1.15 : 0.92) * count
    : eye.oSwing *
      (away(zone) === 1 ? 1.3 : 0.3) *
      (breaking ? 1.15 : 0.9) *
      sneaky *
      count;
  if (Math.random() >= Math.min(0.97, want)) return TAKE;
  // 타격 방식: 주자가 있고 2아웃 전이면 가끔 희생번트, 아니면 코스에 맞춰 당겨치기·밀어치기
  // (우타는 왼쪽 칸이 몸쪽, 좌타는 거울), 2스트라이크에선 맞히기 (밀어치기)를 더 자주
  const col = me.bats === 1 ? GRID - 1 - gridCol(zone) : gridCol(zone);
  const smart = { easy: 0.3, normal: 0.55, hard: 0.8 }[level];
  const runners = g.bases.some(Boolean) && g.outs < 2;
  const buntRate = { easy: 0.04, normal: 0.1, hard: 0.15 }[level];
  let kind: number;
  if (runners && g.strikes < 2 && inZone(zone) && Math.random() < buntRate)
    kind = BUNT;
  else if (Math.random() < smart)
    kind =
      col <= 3
        ? PULL
        : col >= 5
          ? PUSH
          : g.strikes === 2
            ? Math.random() < 0.6
              ? PUSH
              : PULL
            : Math.random() < 0.6
              ? PULL
              : PUSH;
  else kind = Math.random() < 0.5 ? PULL : PUSH;
  // 배트 자리: 공이 실제로 올 칸을 모름. 휘기 전 모습으로 짐작해서 끝에서 휘는 만큼을 덜 봄
  // (떨어지는 공엔 배트가 위로, 옆으로 휘는 공엔 휘기 전 쪽으로), 그 위에 손의 흔들림. 번트는 공을 끝까지 봐서 덜 속음
  const [ax, ay] = ACC[slotOf(pitch)][type];
  const [fx, fy] = ACC[slotOf(pitch)][BASE_PITCH];
  const flip = throwHandOf(pitch) === 1 ? -1 : 1;
  const fooled =
    eye.fool *
    (0.5 + Math.random() * 0.7) *
    (kind === BUNT ? 0.4 : 1) *
    (type === 9 ? 1.6 : 1);
  // 칸: 아래로 휘면 (ay가 더 작음) 줄 번호가 커짐 → 배트는 그만큼 위 (줄 번호 작게)
  // 직구와 다르게 휘는 거리 (½ × 가속 차이 × 날아오는 시간², 홈에서 16.5m 앞에서 놓음)를 칸 (가로 8.6cm·세로 12.2cm)으로,
  // 그중 끝에서 보이는 만큼 (FOOLED_PART)만 속음
  // (평균 빠르기는 공기 저항으로 놓을 때보다 4% 느림: scene/flight의 PITCH_SLOW)
  const t = 16.5 / ((pitchKmh(pitch) / 3.6) * 0.96);
  const bend = 0.5 * t * t * FOOLED_PART * fooled;
  const dropCells = ((fy - ay) * bend) / 0.122;
  const sideCells = ((ax - fx) * flip * bend) / 0.086;
  const spread = eye.spread * (kind === BUNT ? 0.6 : 1);
  const r = clampG(Math.round(gridRow(zone) - dropCells + wobble(spread)));
  const c = clampG(Math.round(gridCol(zone) - sideCells + wobble(spread)));
  // 타이밍: 방식마다 정타 때 (당겨치기 −20ms·밀어치기 +20ms)를 노리되, 느린 커브·체인지업엔 일찍 (앞으로 쏠림),
  // 늦게 꺾이는 커터엔 조금 늦음, 슬라이더엔 흔들림이 큼
  const ideal = IDEAL[kind];
  const bias = [
    0, -18, 0, -16, 8, 4, -26, -10, 0, -16, -6, -12, -10, -12, -24, -16, -16,
    -17, 0, 0, -4, -14, -20, -14,
  ][type];
  // 빠른 공일수록 타이밍이 더 흔들림
  const sd = eye.sd * (breaking ? 1.3 : 1) * (1 + (speedOf(pitch) - 2) * 0.12);
  return swingMove(
    gridZone(r, c),
    timeAt(ideal + bias + wobble(sd)),
    kind,
    me.bats
  );
}

export function baseballMove(g: Baseball, level: Level): number {
  return g.pending === null ? pitchFor(g, level) : swingFor(g, level);
}
