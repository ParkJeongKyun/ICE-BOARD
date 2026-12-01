/*
 * 야구 컴퓨터
 * - 투수: 볼카운트를 봄 (유리하면 존 가장자리·바로 옆 볼로 유인, 불리하면 존 안), 구종을 섞음 (같은 공을 잇달아 덜 던짐)
 *   쉬움은 대부분 한가운데 근처, 어려움은 모서리·유인구를 많이. 커브는 낮게, 슬라이더는 바깥쪽으로 흘러가는 자리에
 * - 타자: 던진 공 (구종·코스)을 실제로 보고 판단, 다만 수준마다 눈과 손이 다름 (사람처럼 틀림)
 *   존 가장자리·바로 옆 공일수록, 휘는 공 (커브·슬라이더)일수록 존 안팎을 잘못 봄 (볼에 손이 나감)
 *   높이는 공이 지나는 줄을 노리되 휘는 공은 더 자주 빗나감, 타이밍은 휘는 공에 늦거나 빠르게 흔들림
 */
import {
  AIMS,
  TAKE,
  TIMES,
  STEP_MS,
  gridCol,
  gridRow,
  gridZone,
  inZone,
  pitchMove,
  rowOf,
  swingMove,
  typeOf,
  zoneOf,
  type Baseball,
} from './baseball';
import type { Level } from './omokAi';

const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
/** 정규분포 비슷한 흔들림 (평균 0, 대략 표준편차 sd) */
const wobble = (sd: number) =>
  ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * sd * 3.4;

/** 존 (5×5의 가운데 3×3): 한가운데 · 모서리 · 변 */
const MIDDLE = gridZone(2, 2);
const CORNERS = [
  gridZone(1, 1),
  gridZone(1, 3),
  gridZone(3, 1),
  gridZone(3, 3),
];
const EDGES = [gridZone(1, 2), gridZone(2, 1), gridZone(2, 3), gridZone(3, 2)];
/** 존 바로 옆 볼 (모서리 칸 빼고 존에 붙은 12칸): 유인구 */
const NEAR = [
  ...[1, 2, 3].map((c) => gridZone(0, c)),
  ...[1, 2, 3].map((c) => gridZone(4, c)),
  ...[1, 2, 3].map((r) => gridZone(r, 0)),
  ...[1, 2, 3].map((r) => gridZone(r, 4)),
];
/** 존에서 칸 수로 얼마나 먼가 (존 안 0, 바로 옆 1, 둘레 모서리 2) */
const away = (zone: number) => {
  const r = gridRow(zone);
  const c = gridCol(zone);
  return (r < 1 || r > 3 ? 1 : 0) + (c < 1 || c > 3 ? 1 : 0);
};

function pitchFor(g: Baseball, level: Level) {
  const lastType = g.last ? typeOf(g.last.pitch) : -1;
  // 구종: 같은 것을 잇달아 덜
  const types = [0, 1, 2].filter((t) => t !== lastType || Math.random() < 0.3);
  const type = pick(types);
  const ahead = g.strikes > g.balls;
  const behind = g.balls >= 3 || g.balls > g.strikes + 1;
  let zone: number;
  if (level === 'easy')
    zone = Math.random() < 0.75 ? pick([MIDDLE, ...EDGES]) : pick(NEAR);
  else if (behind)
    zone = pick(level === 'hard' ? [...EDGES, ...CORNERS] : [MIDDLE, ...EDGES]);
  else if (ahead)
    zone =
      Math.random() < (level === 'hard' ? 0.55 : 0.4)
        ? pick(NEAR)
        : pick(CORNERS);
  else
    zone =
      Math.random() < 0.2
        ? pick(NEAR)
        : pick([...CORNERS, ...EDGES, ...(level === 'hard' ? [] : [MIDDLE])]);
  // 커브는 낮게 떨어지는 공이 어울림: 높은 칸 대신 낮은 칸
  if (type === 1 && gridRow(zone) <= 1)
    zone = gridZone(gridRow(zone) === 0 ? 4 : 3, gridCol(zone));
  // 슬라이더는 바깥쪽 (오른쪽 칸)으로 흘러 나가는 자리를 좋아함
  if (type === 2 && gridCol(zone) <= 1 && Math.random() < 0.6)
    zone = gridZone(gridRow(zone), gridCol(zone) === 0 ? 4 : 3);
  return pitchMove(type, zone);
}

const EYE: Record<
  Level,
  { judge: number; aim: number; sd: number; chase: number }
> = {
  // judge: 존 안팎을 맞게 볼 확률 (직구·한가운데 기준), aim: 높이를 맞게 노릴 확률, sd: 타이밍 흔들림 (ms),
  // chase: 2스트라이크 뒤 볼에 손이 나갈 확률
  easy: { judge: 0.7, aim: 0.55, sd: 70, chase: 0.5 },
  normal: { judge: 0.84, aim: 0.72, sd: 42, chase: 0.35 },
  hard: { judge: 0.93, aim: 0.86, sd: 26, chase: 0.2 },
};

function swingFor(g: Baseball, level: Level) {
  const pitch = g.pending!;
  const zone = zoneOf(pitch);
  const type = typeOf(pitch);
  const eye = EYE[level];
  // 공을 봄: 경계 (존 가장자리·바로 옆)일수록, 휘는 공일수록 판단이 흐려짐, 멀리 빠진 볼은 쉽게 거름
  const breaking = type !== 0;
  const edge = inZone(zone)
    ? zone === MIDDLE
      ? 0
      : CORNERS.includes(zone)
        ? 0.12
        : 0.06
    : away(zone) === 1
      ? 0.12
      : -0.08;
  const judge = Math.max(
    0.4,
    Math.min(0.98, eye.judge - edge - (breaking ? 0.08 : 0))
  );
  const seesStrike = Math.random() < judge ? inZone(zone) : !inZone(zone);
  const swing = seesStrike || (g.strikes === 2 && Math.random() < eye.chase);
  // 3볼이면 존 안 공도 한 번쯤 기다림
  if (!swing || (g.balls === 3 && g.strikes < 2 && Math.random() < 0.35))
    return TAKE;
  // 높이: 공이 지나는 줄 (존 밖이면 가까운 줄), 휘는 공은 빗나가기 쉬움
  const row = Math.max(0, Math.min(AIMS - 1, rowOf(zone)));
  const hitRow = Math.random() < eye.aim - (breaking ? 0.12 : 0);
  const aim = hitRow
    ? row
    : Math.max(0, Math.min(AIMS - 1, row + (Math.random() < 0.5 ? -1 : 1)));
  // 타이밍: 느린 커브엔 일찍 (앞으로 쏠림), 슬라이더엔 조금 흔들림이 큼
  const bias = type === 1 ? -18 : 0;
  const sd = eye.sd * (breaking ? 1.3 : 1);
  const time = Math.round(9 + (bias + wobble(sd)) / STEP_MS);
  return swingMove(aim, Math.max(0, Math.min(TIMES - 1, time)));
}

export function baseballMove(g: Baseball, level: Level): number {
  return g.pending === null ? pitchFor(g, level) : swingFor(g, level);
}
