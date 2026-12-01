/*
 * 배틀십 컴퓨터: 상대 배치를 엿보지 않음 (자기가 쏜 결과 = 맞음·빗나감·가라앉은 배만 씀)
 * - 쫓기: 맞았는데 아직 안 가라앉은 칸이 있으면 그 둘레 (맞은 칸이 둘 이상 한 줄이면 그 줄 끝)
 * - 찾기: 쉬움 = 아무 칸, 보통 = 바둑판 무늬 칸 중 아무 칸 (가장 작은 배도 두 칸이라 절반만 봐도 됨),
 *   어려움 = 남은 배를 놓을 수 있는 모든 자리를 세어 가장 많이 겹치는 칸 (확률 지도)
 * - 배치는 아무 씨앗
 */
import {
  PLACE,
  SEEDS,
  SHIPS,
  SIZE,
  placing,
  shotAt,
  sunkShips,
  type Battle,
} from './battleship';
import type { Level } from './omokAi';

const rc = (i: number) => [Math.floor(i / SIZE), i % SIZE] as const;
const at = (r: number, c: number) =>
  r >= 0 && r < SIZE && c >= 0 && c < SIZE ? r * SIZE + c : -1;

export function battleMove(
  g: Battle,
  level: Level,
  rand: () => number = Math.random
): number {
  if (placing(g)) return PLACE + Math.floor(rand() * SEEDS);
  const me = g.turn;
  const them = me === 0 ? 1 : 0;
  const state = (i: number) => shotAt(g, me, i);
  const unknown = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter(
    (i) => state(i) === null
  );
  const pickOf = (l: number[]) => l[Math.floor(rand() * l.length)];
  // 가라앉은 배의 칸 (그 둘레는 배끼리 닿지 않으니 비어 있음)
  const sunk = sunkShips(g, them).flatMap((i) => g.fleets[them]![i]);
  const sunkSet = new Set(sunk);
  const near = new Set<number>();
  for (const x of sunk) {
    const [r, c] = rc(x);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) near.add(at(r + dr, c + dc));
  }
  const open = unknown.filter((i) => !near.has(i));
  const pool = open.length ? open : unknown;

  // 쫓기: 맞았는데 안 가라앉은 칸
  const live = g.shots[me].filter((i) => state(i) === 'hit' && !sunkSet.has(i));
  if (live.length && !(level === 'easy' && rand() < 0.5)) {
    const cand = new Set<number>();
    if (live.length >= 2) {
      // 한 줄이면 그 줄의 양 끝 다음 칸
      const rows = new Set(live.map((i) => rc(i)[0]));
      const cols = new Set(live.map((i) => rc(i)[1]));
      if (rows.size === 1 || cols.size === 1) {
        const sorted = live.slice().sort((a, b) => a - b);
        const step = rows.size === 1 ? 1 : SIZE;
        const a = sorted[0] - step;
        const b = sorted[sorted.length - 1] + step;
        for (const x of [a, b])
          if (
            x >= 0 &&
            x < SIZE * SIZE &&
            (step === SIZE || rc(x)[0] === rc(sorted[0])[0])
          )
            cand.add(x);
      }
    }
    if (![...cand].some((x) => pool.includes(x)))
      for (const x of live) {
        const [r, c] = rc(x);
        for (const [dr, dc] of [
          [-1, 0],
          [1, 0],
          [0, -1],
          [0, 1],
        ])
          cand.add(at(r + dr, c + dc));
      }
    const ok = [...cand].filter((x) => pool.includes(x));
    if (ok.length) return pickOf(ok);
  }

  if (level === 'easy') return pickOf(pool);
  if (level === 'normal') {
    const even = pool.filter((i) => (rc(i)[0] + rc(i)[1]) % 2 === 0);
    return pickOf(even.length ? even : pool);
  }
  // 어려움: 확률 지도 (남은 배를 빗나간 칸·가라앉은 둘레를 피해 놓을 수 있는 모든 자리)
  const left = SHIPS.filter((_, i) => !sunkShips(g, them).includes(i));
  const blocked = new Set(unknown.filter((i) => near.has(i)));
  for (const i of g.shots[me])
    if (state(i) === 'miss' || sunkSet.has(i)) blocked.add(i);
  const heat = new Array(SIZE * SIZE).fill(0);
  for (const len of left)
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++)
        for (const across of [true, false]) {
          const cells: number[] = [];
          for (let k = 0; k < len; k++) {
            const x = across ? at(r, c + k) : at(r + k, c);
            if (x < 0 || blocked.has(x)) break;
            cells.push(x);
          }
          if (cells.length !== len) continue;
          for (const x of cells) if (state(x) === null) heat[x]++;
        }
  let best = -1;
  let list: number[] = [];
  for (const i of pool)
    if (heat[i] > best) {
      best = heat[i];
      list = [i];
    } else if (heat[i] === best) list.push(i);
  return pickOf(list.length ? list : pool);
}
