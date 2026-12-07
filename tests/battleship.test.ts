/* 배틀십 규칙: 씨앗 배치 (겹침·닿음 없음, 늘 같음), 순서, 쏘기, 가라앉음, 승리, 컴퓨터 */
import { describe, expect, it } from 'vitest';
import {
  PLACE,
  SHIPS,
  SIZE,
  fleetOf,
  legal,
  newBattle,
  placing,
  play,
  replay,
  shotAt,
  sunkShips,
} from '../src/games/battleship/rules';
import { battleMove } from '../src/games/battleship/ai';

describe('배틀십 규칙', () => {
  it('씨앗 배치: 다섯 척, 길이 맞음, 겹치거나 닿지 않음, 같은 씨앗이면 같은 배치', () => {
    for (let seed = 0; seed < 500; seed++) {
      const f = fleetOf(seed);
      expect(f.map((s) => s.length)).toEqual(SHIPS);
      const owner = new Map<number, number>();
      f.forEach((ship, i) => ship.forEach((x) => owner.set(x, i)));
      expect(owner.size).toBe(SHIPS.reduce((a, b) => a + b, 0));
      // 다른 배와 (대각선 포함) 닿지 않음
      for (const [x, i] of owner)
        for (let dr = -1; dr <= 1; dr++)
          for (let dc = -1; dc <= 1; dc++) {
            const r = Math.floor(x / SIZE) + dr;
            const c = (x % SIZE) + dc;
            if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue;
            const o = owner.get(r * SIZE + c);
            if (o !== undefined) expect(o).toBe(i);
          }
      expect(fleetOf(seed)).toEqual(f);
    }
  });
  it('선 → 후 배치 뒤 선부터 번갈아 쏨, 같은 칸 두 번은 안 됨', () => {
    let g = newBattle();
    expect(play(g, 5)).toBeNull(); // 배치 전에는 못 쏨
    g = play(g, PLACE + 1)!;
    expect(g.turn).toBe(1);
    expect(play(g, PLACE + 1 + 0)).not.toBeNull();
    g = play(g, PLACE + 2)!;
    expect(placing(g)).toBe(false);
    expect(g.turn).toBe(0);
    g = play(g, 0)!;
    expect(g.turn).toBe(1);
    g = play(g, 0)!;
    expect(play(g, 0)).toBeNull();
    expect(legal(g)).toHaveLength(99);
  });
  it('모든 배를 가라앉히면 승리 (선 = 0도 끝으로 침)', () => {
    let g = replay([PLACE + 3, PLACE + 4]);
    const target = g.fleets[1]!.flat();
    const misses = Array.from({ length: 100 }, (_, i) => i).filter(
      (i) => !g.fleets[0]!.flat().includes(i)
    );
    let k = 0;
    for (const x of target) {
      g = play(g, x)!;
      if (g.result !== null) break;
      g = play(g, misses[k++])!; // 후는 빗나가기만
    }
    expect(g.result).toBe(0);
    expect(sunkShips(g, 1)).toHaveLength(SHIPS.length);
    expect(shotAt(g, 0, target[0])).toBe('hit');
    expect(legal(g)).toEqual([]);
    expect(play(g, 99)).toBeNull();
  });
  it('컴퓨터끼리 끝까지: 늘 둘 수 있는 수, 기록으로 같은 판, 어려움이 쉬움보다 빨리 이김', () => {
    const shotsToWin = { easy: 0, hard: 0 };
    for (let k = 0; k < 30; k++) {
      let g = newBattle();
      while (g.result === null) {
        const m = battleMove(g, g.turn === 0 ? 'hard' : 'easy');
        expect(legal(g)).toContain(m >= PLACE ? PLACE : m);
        g = play(g, m)!;
      }
      expect(replay(g.moves)).toEqual(g);
      shotsToWin[g.result === 0 ? 'hard' : 'easy']++;
    }
    expect(shotsToWin.hard).toBeGreaterThan(shotsToWin.easy);
  }, 60000);
});
