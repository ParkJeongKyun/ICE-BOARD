/*
 * 배틀십 (해전) 규칙 (화면과 상관없는 순수 로직)
 * - 10×10 바다, 칸 번호 = 줄 × 10 + 열, 배 다섯 척 (5·4·3·3·2칸), 배끼리는 닿지 않게 (대각선도)
 * - 배치: 씨앗 난수로 놓음 (수 = PLACE + 씨앗): 선 → 후 순서로 한 번씩, 그다음 선부터 번갈아 한 발씩 쏨
 *   → 수 기록만 주고받으면 두 쪽 판이 같아짐 (온라인에서는 상대 배치를 숨기지 못함: 친구끼리용)
 * - 쏘기: 수 = 칸 번호 (0~99), 이미 쏜 칸은 다시 못 쏨, 맞든 안 맞든 차례가 넘어감
 * - 상대 배를 모두 가라앉히면 승리
 */

export type Side = 0 | 1;
export type Battle = {
  /** 쪽마다 배들 (배마다 칸 번호들), 아직 안 놓았으면 null */
  fleets: [number[][] | null, number[][] | null];
  /** 쪽마다 쏜 칸 (상대 바다에) */
  shots: [number[], number[]];
  turn: Side;
  moves: number[];
  result: Side | null;
};

export const SIZE = 10;
export const SHIPS = [5, 4, 3, 3, 2];
export const SHIP_NAMES = ['항공모함', '전함', '순양함', '잠수함', '구축함'];
export const PLACE = 4096;
export const SEEDS = 20000;

const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** 씨앗 → 배치 (늘 같은 배치, 배끼리 닿지 않게) */
export function fleetOf(seed: number): number[][] {
  let s = (seed * 2654435761) | 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (;;) {
    const taken = new Set<number>();
    const ships: number[][] = [];
    let ok = true;
    for (const len of SHIPS) {
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const across = rand() < 0.5;
        const r = Math.floor(rand() * (across ? SIZE : SIZE - len + 1));
        const c = Math.floor(rand() * (across ? SIZE - len + 1 : SIZE));
        const cells = Array.from({ length: len }, (_, k) =>
          across ? r * SIZE + c + k : (r + k) * SIZE + c
        );
        if (cells.some((x) => taken.has(x))) continue;
        ships.push(cells);
        // 둘레 (대각선 포함)까지 막아 배끼리 닿지 않게
        for (const x of cells)
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              const y = Math.floor(x / SIZE) + dr;
              const z = (x % SIZE) + dc;
              if (y >= 0 && y < SIZE && z >= 0 && z < SIZE)
                taken.add(y * SIZE + z);
            }
        placed = true;
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (ok) return ships;
  }
}

export function newBattle(): Battle {
  return {
    fleets: [null, null],
    shots: [[], []],
    turn: 0,
    moves: [],
    result: null,
  };
}

export const placing = (g: Battle) => !g.fleets[0] || !g.fleets[1];

/** 쏜 쪽 입장에서 칸 상태: 'hit' 맞음, 'miss' 빗나감, null 아직 */
export function shotAt(
  g: Battle,
  shooter: Side,
  cell: number
): 'hit' | 'miss' | null {
  if (!g.shots[shooter].includes(cell)) return null;
  const fleet = g.fleets[other(shooter)];
  return fleet?.some((ship) => ship.includes(cell)) ? 'hit' : 'miss';
}

/** 가라앉은 배 (target 쪽 배 중 모든 칸이 맞은 것) */
export function sunkShips(g: Battle, target: Side): number[] {
  const fleet = g.fleets[target];
  if (!fleet) return [];
  const shots = new Set(g.shots[other(target)]);
  return fleet.flatMap((ship, i) =>
    ship.every((x) => shots.has(x)) ? [i] : []
  );
}

export function legal(g: Battle): number[] {
  if (g.result !== null) return [];
  if (placing(g)) return [PLACE];
  const done = new Set(g.shots[g.turn]);
  return Array.from({ length: SIZE * SIZE }, (_, i) => i).filter(
    (i) => !done.has(i)
  );
}

export function play(g: Battle, m: number): Battle | null {
  if (g.result !== null) return null;
  const me = g.turn;
  if (placing(g)) {
    if (m < PLACE || m >= PLACE + SEEDS || g.fleets[me]) return null;
    const fleets: Battle['fleets'] = [g.fleets[0], g.fleets[1]];
    fleets[me] = fleetOf(m - PLACE);
    return { ...g, fleets, turn: other(me), moves: [...g.moves, m] };
  }
  if (m < 0 || m >= SIZE * SIZE || g.shots[me].includes(m)) return null;
  const shots: Battle['shots'] = [g.shots[0].slice(), g.shots[1].slice()];
  shots[me].push(m);
  const n: Battle = { ...g, shots, turn: other(me), moves: [...g.moves, m] };
  if (sunkShips(n, other(me)).length === SHIPS.length) n.result = me;
  return n;
}

export function replay(moves: number[]): Battle {
  let g = newBattle();
  for (const m of moves) {
    const n = play(g, m);
    if (!n) throw new Error(`둘 수 없는 수: ${m}`);
    g = n;
  }
  return g;
}
