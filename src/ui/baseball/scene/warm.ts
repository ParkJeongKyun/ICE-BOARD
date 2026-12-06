/*
 * 미리 그려 두기: 투수 동작·배트를 조금씩 나눠 그려 캐시에 (게임 중에 멈칫하지 않게)
 */
import { batAt } from './bat';
import { G } from './camera';
import {
  PITCHER_MODE,
  SLOT_POSE,
  THREE_QUARTER_N,
  pitcherAt,
  threeQuarterPhase,
} from './pitcher';

/** 그림 일감을 조금씩 나눠서 (한 장면에 12ms까지) 돌림: 멈추기 함수를 돌려줌 */
export function runJobs(jobs: (() => void)[], onDone?: () => void) {
  let alive = true;
  const run = () => {
    if (!alive) return;
    const t0 = performance.now();
    while (jobs.length && performance.now() - t0 < 12) jobs.shift()!();
    if (jobs.length) setTimeout(run, 16);
    else onDone?.();
  };
  setTimeout(run, 30);
  return () => {
    alive = false;
  };
}

/** 투수 동작·배트 (한가운데 칸의 휘두름 전부, 존 칸들의 기다리는 자세)를 미리 만들어 둠 (처음 휘두를 때 끊기지 않게) */
export function warm(onDone?: () => void) {
  const jobs: (() => void)[] = [];
  if (PITCHER_MODE === 'mocap')
    for (let f = 0; f < THREE_QUARTER_N; f++)
      jobs.push(() => pitcherAt(threeQuarterPhase(f)));
  else
    for (let a = 0; a < SLOT_POSE.length; a++)
      for (let s = 0; s <= 32; s++) jobs.push(() => pitcherAt(s / 32, a));
  const mid = 4 * G + 4;
  for (const kind of [0, 1])
    for (let s = 0; s <= 20; s++) jobs.push(() => batAt(mid, s / 20, kind));
  for (let r = 2; r <= 6; r++)
    for (let c = 2; c <= 6; c++) jobs.push(() => batAt(r * G + c, -1));
  return runJobs(jobs, onDone);
}

/**
 * 배트를 다른 칸으로 옮기거나 번트 자세를 바꾸면 그 칸의 휘두름을 미리 (스윙 순간 끊기지 않게):
 * 당겨치기·밀어치기는 휘두르는 순간 고르니 둘 다, 번트 자세면 번트만
 */
export function warmBat(aim: number, bunt = false) {
  const kinds = bunt ? [2] : [0, 1];
  const jobs: (() => void)[] = [() => batAt(aim, -1, bunt ? 2 : 0)];
  for (const kind of kinds)
    for (let s = 0; s <= 20; s++) jobs.push(() => batAt(aim, s / 20, kind));
  return runJobs(jobs);
}
