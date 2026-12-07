/*
 * 야구 컴퓨터
 * - 선수: 판마다 (새 판을 처음 볼 때) 투구·타격 손, 투구 폼, 구종 3가지 (포심 + 다른 둘)를 정함, 대개 오른손·스리쿼터
 *   타격 손·투구 손·폼은 사람에게 미리 알려 줌 (cpuInfo), 새로 고침한 판은 기록에서 선수를 되찾음
 * - 투수: 볼카운트를 봄 (유리하면 존 가장자리·바로 옆 볼로 유인, 불리하면 존 안), 구종을 섞음 (같은 공을 잇달아 덜 던짐)
 *   쉬움은 대부분 가운데 근처, 어려움은 모서리·유인구를 많이. 커브·체인지업·포크볼·투심·스플리터·너클 커브는 낮게,
 *   슬라이더·스위퍼·슬러브는 바깥쪽으로 흘러가는 자리에,
 *   이퓨스볼은 유리한 볼카운트에서 가끔
 *   사람처럼 투구 타이밍이 조금씩 어긋나 노린 곳에서 빗나감 (어려움일수록 정확)
 * - 타자: 던진 공 (구종·코스)을 실제로 보고 판단, 다만 수준마다 눈과 손이 다름 (사람처럼 틀림)
 *   존 가장자리·바로 옆 공일수록, 휘는 공 (커브·슬라이더)일수록, 같은 손 투수의 사이드암·언더핸드일수록 존 안팎을 잘못 봄
 *   배트는 공이 오는 자리 (위아래·좌우)로 옮기되 휘는 공은 더 자주 빗나감, 타이밍은 휘는 공에 늦거나 빠르게 흔들림
 *   (느린 커브·체인지업·포크볼·슬러브·너클 커브엔 일찍 나가고 이퓨스볼·너클볼엔 더 일찍, 늦게 꺾이는 커터·스위퍼엔 조금 늦음,
 *   흔들리는 너클볼엔 배트 자리도 자주 놓침)
 *   타격 방식: 몸쪽 공은 당겨치기, 바깥쪽 공은 밀어치기 (자기 타격 손 기준, 어려움일수록 코스에 맞춰 잘 고름),
 *   2스트라이크에선 맞히기 (밀어치기)를 더 자주, 주자가 있고 2아웃 전이면 가끔 희생번트 (번트는 배트를 공 자리에 더 정확히)
 *   타이밍은 방식마다 정타 때 (당겨치기는 조금 일찍, 밀어치기는 조금 늦게)에 맞추려 함
 */
import {
  BUNT,
  CLOCK,
  GRID,
  PULL,
  PUSH,
  MIDDLE,
  TAKE,
  TIMES,
  STEP_MS,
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
import type { Level } from '../../omok/ai';

const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
/** 정규분포 비슷한 흔들림 (평균 0, 대략 표준편차 sd) */
const wobble = (sd: number) =>
  ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * sd * 3.4;
const clampG = (v: number) => Math.max(0, Math.min(GRID - 1, v));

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
  normal: [0.12, 0.5],
  hard: [0.05, 0.32],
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
        : Math.random() < 0.7
          ? HEART
          : EDGES
    );
  else if (ahead)
    zone =
      Math.random() < (level === 'hard' ? 0.55 : 0.4)
        ? pick(NEAR)
        : pick(CORNERS);
  else
    zone =
      Math.random() < 0.2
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
  return pitchMove(
    type,
    scatter(zone, miss, type),
    speedFor(miss),
    me.throws,
    me.slot
  );
}

const EYE: Record<
  Level,
  { judge: number; aim: number; sd: number; chase: number }
> = {
  // judge: 존 안팎을 맞게 볼 확률 (직구·한가운데 기준), aim: 배트를 공 자리에 정확히 둘 확률, sd: 타이밍 흔들림 (ms),
  // chase: 2스트라이크 뒤 볼에 손이 나갈 확률
  // (wobble의 실제 표준편차는 sd의 0.57배쯤: 쉬움 85ms · 보통 62ms · 어려움 45ms, 사람 정도)
  easy: { judge: 0.7, aim: 0.3, sd: 150, chase: 0.5 },
  normal: { judge: 0.84, aim: 0.42, sd: 110, chase: 0.35 },
  hard: { judge: 0.93, aim: 0.55, sd: 80, chase: 0.2 },
};

function swingFor(g: Baseball, level: Level) {
  const pitch = g.pending!;
  const zone = zoneOf(pitch);
  const type = typeOf(pitch);
  const eye = EYE[level];
  const me = playerFor(g, toMove(g));
  // 공을 봄: 경계 (존 가장자리·바로 옆)일수록, 휘는 공일수록 판단이 흐려짐, 멀리 빠진 볼은 쉽게 거름
  const breaking = type !== 0;
  const edge = inZone(zone)
    ? HEART.includes(zone)
      ? 0
      : CORNERS.includes(zone)
        ? 0.12
        : 0.06
    : away(zone) === 1
      ? 0.12
      : -0.08;
  // 같은 손 투수의 사이드암·언더핸드는 공이 몸 뒤에서 나오는 듯해 보기 어려움
  const sneaky =
    slotOf(pitch) >= 2 && throwHandOf(pitch) === me.bats ? 0.05 : 0;
  const judge = Math.max(
    0.4,
    Math.min(0.98, eye.judge - edge - sneaky - (breaking ? 0.08 : 0))
  );
  const seesStrike = Math.random() < judge ? inZone(zone) : !inZone(zone);
  const swing = seesStrike || (g.strikes === 2 && Math.random() < eye.chase);
  // 3볼이면 존 안 공도 한 번쯤 기다림
  if (!swing || (g.balls === 3 && g.strikes < 2 && Math.random() < 0.35))
    return TAKE;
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
  // 배트 자리: 공이 오는 칸, 휘는 공은 빗나가기 쉬움 (위아래 한 칸·좌우 한두 칸), 번트는 더 정확히
  // 너클볼은 흔들려서 배트 자리를 조금 더 놓침 (너무 못 치면 너클볼만 던지게 되니 조금만)
  const exact =
    Math.random() <
    eye.aim +
      (kind === BUNT ? 0.12 : 0) -
      (breaking ? 0.12 : 0) -
      (type === 9 ? 0.05 : 0);
  const r = exact
    ? gridRow(zone)
    : clampG(gridRow(zone) + (Math.random() < 0.5 ? -1 : 1));
  const c = exact
    ? gridCol(zone)
    : clampG(gridCol(zone) + Math.round(wobble(1)));
  // 타이밍: 방식마다 정타 때 (당겨치기 −20ms·밀어치기 +20ms)를 노리되, 느린 커브·체인지업엔 일찍 (앞으로 쏠림),
  // 늦게 꺾이는 커터엔 조금 늦음, 슬라이더엔 흔들림이 큼
  const ideal = kind === PULL ? -20 : kind === PUSH ? 20 : 0;
  const bias = [
    0, -18, 0, -16, 8, 4, -26, -10, 0, -16, -6, -12, -10, -12, -24, -16, -16,
    -17, 0, 0, -4, -14, -20, -14,
  ][type];
  // 빠른 공일수록 타이밍이 더 흔들림
  const sd = eye.sd * (breaking ? 1.3 : 1) * (1 + (speedOf(pitch) - 2) * 0.12);
  const time = Math.round(9 + (ideal + bias + wobble(sd)) / STEP_MS);
  return swingMove(
    gridZone(r, c),
    Math.max(0, Math.min(TIMES - 1, time)),
    kind,
    me.bats
  );
}

export function baseballMove(g: Baseball, level: Level): number {
  return g.pending === null ? pitchFor(g, level) : swingFor(g, level);
}
