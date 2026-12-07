/*
 * 장기 수 만들기를 따로 짠 판정기와 견줌 (같은 사람이 같은 실수를 두 번 하지 않게, 방법을 완전히 다르게)
 * - 판의 '줄'을 목록으로 적음: 가로 10줄·세로 9줄 + 궁성 대각선 4줄 (점 셋씩)
 * - 차: 같은 줄 위, 사이가 다 비었으면 / 포: 같은 줄 위, 사이에 포 아닌 것이 꼭 하나, 포는 잡지 못함
 * - 궁·사: 자기 궁성 안, 같은 줄 위 바로 옆 점 / 졸: 같은 줄 위 바로 옆 점, 뒤로는 못 감
 * - 마·상: 칸 차이와 멱 자리로
 * 무작위 판 (기물을 아무 데나 놓은 판 + 처음 판에서 아무렇게나 둔 판)에서 수 목록이 똑같아야 함
 */
import { describe, expect, it } from 'vitest';
import {
  SETUP,
  kindOf,
  legal,
  newJanggi,
  play,
  pseudoMoves,
  sideOf,
  type Janggi,
  type Piece,
  type Side,
} from '../src/games/janggi/rules';

type Pt = [number, number];
const LINES: Pt[][] = [];
for (let r = 0; r < 10; r++) LINES.push([...Array(9)].map((_, c) => [r, c]));
for (let c = 0; c < 9; c++) LINES.push([...Array(10)].map((_, r) => [r, c]));
for (const top of [0, 7])
  LINES.push(
    [
      [top, 3],
      [top + 1, 4],
      [top + 2, 5],
    ],
    [
      [top, 5],
      [top + 1, 4],
      [top + 2, 3],
    ]
  );

const sq = ([r, c]: Pt) => r * 9 + c;
const pt = (s: number): Pt => [Math.floor(s / 9), s % 9];
/** 두 점이 함께 있는 줄과 그 사이 점들 (없으면 []) */
function between(a: Pt, b: Pt): Pt[][] {
  const out: Pt[][] = [];
  for (const line of LINES) {
    const i = line.findIndex((p) => p[0] === a[0] && p[1] === a[1]);
    const j = line.findIndex((p) => p[0] === b[0] && p[1] === b[1]);
    if (i < 0 || j < 0) continue;
    out.push(line.slice(Math.min(i, j) + 1, Math.max(i, j)));
  }
  return out;
}
const inOwnPalace = (s: Side, [r, c]: Pt) =>
  c >= 3 && c <= 5 && (s === 'h' ? r <= 2 : r >= 7);

/** 따로 짠 판정: 이 수가 (궁이 잡히는지는 빼고) 규칙에 맞는지 */
function oracle(b: (Piece | null)[], from: number, to: number): boolean {
  const x = b[from];
  const y = b[to];
  if (!x || from === to) return false;
  const s = sideOf(x);
  if (y && sideOf(y) === s) return false;
  const a = pt(from);
  const z = pt(to);
  const dr = z[0] - a[0];
  const dc = z[1] - a[1];
  const ways = between(a, z);
  switch (kindOf(x)) {
    case 'r':
      return ways.some((mid) => mid.every((p) => !b[sq(p)]));
    case 'c': {
      if (y && kindOf(y) === 'c') return false;
      return ways.some((mid) => {
        const on = mid.filter((p) => b[sq(p)]);
        return on.length === 1 && kindOf(b[sq(on[0])]!) !== 'c';
      });
    }
    case 'k':
    case 'a':
      return inOwnPalace(s, z) && ways.some((mid) => mid.length === 0);
    case 'p': {
      const fwd = s === 'c' ? -1 : 1;
      if (dr !== 0 && dr !== fwd) return false;
      return ways.some((mid) => mid.length === 0);
    }
    case 'h': {
      if (!(
        (Math.abs(dr) === 2 && Math.abs(dc) === 1) ||
        (Math.abs(dr) === 1 && Math.abs(dc) === 2)
      ))
        return false;
      const block: Pt =
        Math.abs(dr) === 2
          ? [a[0] + Math.sign(dr), a[1]]
          : [a[0], a[1] + Math.sign(dc)];
      return !b[sq(block)];
    }
    case 'e': {
      if (!(
        (Math.abs(dr) === 3 && Math.abs(dc) === 2) ||
        (Math.abs(dr) === 2 && Math.abs(dc) === 3)
      ))
        return false;
      const sr = Math.sign(dr);
      const sc = Math.sign(dc);
      const b1: Pt = Math.abs(dr) === 3 ? [a[0] + sr, a[1]] : [a[0], a[1] + sc];
      const b2: Pt = [b1[0] + sr, b1[1] + sc];
      return !b[sq(b1)] && !b[sq(b2)];
    }
  }
}

/** 따로 짠 판정으로 모든 수 (궁 안전까지) */
function oracleMoves(g: Janggi, safe: boolean) {
  const out: string[] = [];
  const s = g.turn;
  for (let f = 0; f < 90; f++) {
    if (!g.b[f] || sideOf(g.b[f]!) !== s) continue;
    for (let t = 0; t < 90; t++) {
      if (!oracle(g.b, f, t)) continue;
      if (safe) {
        const b = g.b.slice();
        b[t] = b[f];
        b[f] = null;
        const king = b.indexOf(s === 'c' ? 'K' : 'k');
        const enemy = s === 'c' ? 'h' : 'c';
        let hit = false;
        for (let e = 0; e < 90 && !hit; e++)
          if (b[e] && sideOf(b[e]!) === enemy && oracle(b, e, king)) hit = true;
        if (hit) continue;
      }
      out.push(`${f}>${t}`);
    }
  }
  return out.sort();
}
const fromMoves = (ms: number[]) =>
  ms.map((m) => `${m & 127}>${(m >> 7) & 127}`).sort();

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

describe('장기 수 만들기 = 따로 짠 판정기', () => {
  it('기물을 아무 데나 놓은 판 3000개', () => {
    const r = rng(11);
    const kinds: Piece[] = [
      'A',
      'E',
      'H',
      'R',
      'C',
      'P',
      'a',
      'e',
      'h',
      'r',
      'c',
      'p',
    ];
    for (let n = 0; n < 3000; n++) {
      const b: (Piece | null)[] = Array(90).fill(null);
      // 궁은 자기 궁성 안 아무 데
      const palace = (top: number) =>
        (top + Math.floor(r() * 3)) * 9 + 3 + Math.floor(r() * 3);
      b[palace(7)] = 'K';
      let hk = palace(0);
      b[hk] = 'k';
      const count = 4 + Math.floor(r() * 18);
      for (let k = 0; k < count; k++) {
        const s = Math.floor(r() * 90);
        if (b[s]) continue;
        const x = kinds[Math.floor(r() * kinds.length)];
        // 사는 자기 궁성 안에만 (규칙상 밖에 있을 수 없음)
        if (kindOf(x) === 'a' && !inOwnPalace(sideOf(x), pt(s))) continue;
        b[s] = x;
      }
      void hk;
      for (const turn of ['c', 'h'] as const) {
        const g: Janggi = { ...newJanggi(), b, turn, setup: [0, 0] };
        const where = `판 ${n} (${turn})`;
        expect(fromMoves(pseudoMoves(g, turn)), where).toEqual(
          oracleMoves(g, false)
        );
        expect(fromMoves(legal(g)), where).toEqual(oracleMoves(g, true));
      }
    }
  }, 120_000);

  it('처음 판에서 아무렇게나 둔 판 (상차림 16가지 × 4판, 120수까지)', () => {
    const r = rng(5);
    for (let n = 0; n < 64; n++) {
      let g = play(
        play(newJanggi(), SETUP + (n % 4))!,
        SETUP + ((n >> 2) % 4)
      )!;
      for (let ply = 0; ply < 120 && !g.result; ply++) {
        expect(fromMoves(legal(g)), `판 ${n} 수 ${ply}`).toEqual(
          oracleMoves(g, true)
        );
        const ms = legal(g);
        if (!ms.length) break;
        g = play(g, ms[Math.floor(r() * ms.length)])!;
      }
    }
  }, 120_000);

  it('처음 판: 기물마다 갈 수 있는 수 (손으로 센 값)', () => {
    // 초 마상마상, 한 마상마상
    const g = play(play(newJanggi(), SETUP)!, SETUP)!;
    const by = (r: number, c: number) =>
      legal(g).filter((m) => (m & 127) === r * 9 + c).length;
    expect(by(9, 0)).toBe(2); // 차: 위로 두 칸 (졸에 막힘)
    expect(by(9, 8)).toBe(2);
    expect(by(7, 1)).toBe(0); // 포: 넘을 것이 없거나 포라 못 감
    expect(by(7, 7)).toBe(0);
    expect(by(9, 1)).toBe(2); // 마 (1열): (7,0)·(7,2)
    expect(by(9, 2)).toBe(0); // 상 (2열): 왼쪽 위 멱은 포가 막고, 오른쪽 위 끝 (6,4)는 내 졸, 옆은 마·사가 막음
    expect(by(9, 3)).toBe(2); // 사: (8,3)·(9,4)
    expect(by(8, 4)).toBe(6); // 궁: 위·옆·대각선 위 둘·아래 가운데
    expect(by(6, 0)).toBe(2); // 졸: 앞·오른쪽
    expect(by(6, 4)).toBe(3); // 가운데 졸: 앞·양옆
  });
});
