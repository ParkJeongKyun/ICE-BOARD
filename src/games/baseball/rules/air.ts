/*
 * 뜬 타구의 실제 비행 (공기 저항 + 역회전이 띄우는 힘 + 중력): 판정 (수비가 쫓는 체공 시간·내야수 옆 높이)과
 * 화면의 공 길 (scene/flight)이 같이 씀. 비거리는 엔진 (carryOf)이 정하고, 그 거리에 떨어지도록 공기 저항을 맞춤
 * → 실제 타구처럼 높이 올라갔다가 가파르게 떨어짐 (161km/h·28° 홈런이면 약 5초, 꼭대기 약 30m)
 * 두 화면이 같은 수로 같은 계산을 하므로 판정이 같음 (삼각함수도 어느 브라우저에서나 같은 값: rules/dmath)
 */

import { dcos, dsin } from './dmath';

/** 계산 간격 (초) */
export const AIR_DT = 1 / 120;
/** 공기 저항 계수 (실제 타구 약 0.35) · 역회전이 띄우는 힘의 계수 (실제 타구 0~0.3쯤, 공마다 맞춤) */
const CD = 0.35;
const CL_MAX = 0.3;
/** 계수 → 가속 비율 (1/m): ½ × 공기 밀도 1.2 × 공 단면 0.00426m² ÷ 무게 0.145kg */
const AIR = (0.5 * 1.2 * 0.00426) / 0.145;
/** 중력 (m/s²) */
export const GRAVITY = 9.8;

/** 공 길: [앞으로 간 거리, 높이] (AIR_DT마다, 땅에 닿은 점까지) */
function fly(sp: number, la: number, cd: number, cl: number, y0: number) {
  const k = AIR * cd;
  const l = AIR * cl;
  const c = dcos(la);
  const s = dsin(la);
  let vx = sp * c;
  let vy = sp * s;
  let x = 0;
  let y = y0;
  const out: [number, number][] = [[x, y]];
  for (let i = 0; i < 2400 && (y > 0 || vy > 0); i++) {
    const v = Math.sqrt(vx * vx + vy * vy);
    // 저항은 날아가는 반대쪽, 띄우는 힘은 날아가는 방향에 수직 (위쪽)
    const ax = -k * v * vx - l * v * vy;
    const ay = -k * v * vy + l * v * vx - GRAVITY;
    vx += ax * AIR_DT;
    vy += ay * AIR_DT;
    x += vx * AIR_DT;
    y += vy * AIR_DT;
    out.push([x, y]);
  }
  return out;
}

/** 땅에 닿은 곳까지 앞으로 간 거리 */
const land = (path: [number, number][]) => path[path.length - 1][0];
/** lo~hi 사이에서 비거리가 dist가 되는 값 (make(v)의 비거리가 v에 따라 up이면 늘고 아니면 줄어듦) */
function fit(
  make: (v: number) => [number, number][],
  lo: number,
  hi: number,
  dist: number,
  up: boolean
) {
  let path = make((lo + hi) / 2);
  for (let i = 0; i < 24; i++) {
    const v = (lo + hi) / 2;
    path = make(v);
    if (land(path) < dist === up) lo = v;
    else hi = v;
  }
  return path;
}

/**
 * 타구 속도 (km/h)·발사각 (도)으로 비거리 dist (m)에 떨어지는 공 길: [앞으로 간 거리, 높이] (AIR_DT마다)
 * 공기 저항은 실제 공 그대로 두고 역회전이 띄우는 힘 (0~0.3)을 맞춤: 낮게 짧은 직선타는 거의 안 뜨고 빨리 떨어짐
 * 그 범위로 안 맞으면 (아주 짧거나 긴 공) 띄우는 힘은 끝값에 두고 공기 저항을 맞춤
 */
export function flyPath(ev: number, la: number, dist: number, y0 = 1) {
  const sp = ev / 3.6;
  const a = (la * Math.PI) / 180;
  const withLift = (cl: number) => fly(sp, a, CD, cl, y0);
  if (land(withLift(0)) > dist)
    return fit((cd) => fly(sp, a, cd, 0, y0), CD, 3, dist, false);
  if (land(withLift(CL_MAX)) < dist)
    return fit((cd) => fly(sp, a, cd, CL_MAX, y0), 0.02, CD, dist, false);
  const path = fit(withLift, 0, CL_MAX, dist, true);
  return Math.abs(land(path) - dist) < 1
    ? path
    : fit((cd) => fly(sp, a, cd, 0.2, y0), 0.02, 3, dist, false);
}

/** 체공 시간 (초, 땅에 닿을 때까지) */
export const hangOf = (path: [number, number][]) => (path.length - 1) * AIR_DT;

/** 앞으로 x m 갔을 때 [지난 시간 (초), 높이 (m)] (거기까지 못 가면 null) */
export function atDistance(path: [number, number][], x: number) {
  const i = path.findIndex((p) => p[0] >= x);
  return i < 0 ? null : ([i * AIR_DT, path[i][1]] as const);
}
