/*
 * 모든 게임이 같은 약속 (rules.ts의 Rules)을 지키는지: 게임을 새로 넣어도 여기 목록에만 들어가면 저절로 검사됨
 * - 처음: 선공 차례, 진행 중, 기록 없음
 * - legal()의 수는 모두 play()가 받고, 엉뚱한 수 (음수·한도 밖·legal 밖)는 거절
 * - play()는 받은 판을 바꾸지 않고, 기록에 그 수 하나만 덧붙임
 * - replay(기록) = 하나씩 둔 판, JSON으로 저장·되살려도 같음 (저장·온라인 맞추기의 바탕)
 * - 끝나면 legal() = [], play()는 null
 * - 무르기: 무를 수 있으면 undoFor 뒤 그 쪽 차례, 무를 수 없는 앞 수 (fixed)는 남음, 한 수 무르기는 저절로 두는 자리에 멈추지 않음
 * - 수는 통신 한도 (MAX_MOVE) 안, 판 길이도 한도 (MAX_MOVES) 안
 */
import { describe, expect, it } from 'vitest';
import {
  RULES,
  canUndo,
  movers,
  undoFor,
  type AnyGame,
  type GameId,
  type Side,
} from '../src/games/rules';
import { MAX_MOVE, MAX_MOVES } from '../src/net/protocol';

/** 같은 씨앗이면 같은 판 (mulberry32) */
function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const IDS = Object.keys(RULES) as GameId[];
/** 게임마다 판 수 (긴 게임은 조금만) */
const GAMES_PER_ID: Record<GameId, number> = {
  omok: 30,
  othello: 30,
  chess: 12,
  janggi: 8,
  onecard: 30,
  battle: 20,
  baseball: 30,
  duel: 30,
};

describe.each(IDS)('규칙 약속 (%s)', (id) => {
  const R = RULES[id];

  it('처음 판', () => {
    const g = R.init();
    expect(g.moves).toEqual([]);
    expect(R.toMove(g)).toBe(0);
    expect(R.winner(g)).toBeNull();
    expect(R.legal(g).length).toBeGreaterThan(0);
    expect(R.fixed).toBeGreaterThanOrEqual(0);
    expect(R.sides).toHaveLength(2);
  });

  it('무작위 판을 끝까지: 받는 수·거절하는 수·안 바뀜·다시 만들기·무르기·한도', () => {
    for (let n = 0; n < GAMES_PER_ID[id]; n++) {
      const r = rng(1000 + n);
      let g: AnyGame = R.init();
      for (let ply = 0; ply < MAX_MOVES; ply++) {
        if (R.winner(g) !== null) break;
        const legal = R.legal(g);
        expect(
          legal.length,
          `${id} 판 ${n} 수 ${ply}: 둘 수가 없는데 안 끝남`
        ).toBeGreaterThan(0);
        // 엉뚱한 수는 거절
        expect(R.play(g, -1)).toBeNull();
        expect(R.play(g, MAX_MOVE + 1)).toBeNull();
        const set = new Set(legal);
        for (let k = 0; k < 3; k++) {
          const x = Math.floor(r() * 400);
          if (!set.has(x))
            expect(R.play(g, x), `${id}: legal 밖 ${x}를 받음`).toBeNull();
        }
        const m = legal[Math.floor(r() * legal.length)];
        expect(m).toBeGreaterThanOrEqual(0);
        expect(m).toBeLessThanOrEqual(MAX_MOVE);
        const before = JSON.stringify(g);
        const next = R.play(g, m);
        expect(next, `${id}: legal 수 ${m}를 거절`).not.toBeNull();
        // 받은 판은 그대로, 기록은 하나만 늘어남
        expect(JSON.stringify(g)).toBe(before);
        expect(next!.moves).toEqual([...g.moves, m]);
        g = next!;
      }
      expect(g.moves.length).toBeLessThan(MAX_MOVES);
      // 끝났으면 더 못 둠
      if (R.winner(g) !== null) {
        expect(R.legal(g)).toEqual([]);
        expect(R.play(g, R.legal(R.init())[0])).toBeNull();
      }
      // 기록 → 같은 판, JSON으로 되살려도 같음
      const again = R.replay(g.moves);
      expect(JSON.stringify(again)).toBe(JSON.stringify(g));
      expect(R.replay(JSON.parse(JSON.stringify(g.moves)))).toEqual(again);
      // 수마다 둔 쪽
      const by = movers(R, g.moves);
      expect(by).toHaveLength(g.moves.length);
      // 무르기: 두 쪽 모두
      for (const who of [0, 1] as Side[]) {
        if (!canUndo(R, g, who)) continue;
        const back = undoFor(R, g, who);
        expect(R.toMove(back)).toBe(who);
        expect(back.moves.length).toBeGreaterThanOrEqual(R.fixed);
        expect(back.moves).toEqual(g.moves.slice(0, back.moves.length));
      }
      // 한 화면 둘이의 한 수 무르기: 고른 수 앞으로 (저절로 두는 자리에 멈추지 않음)
      if (canUndo(R, g, null)) {
        const back = undoFor(R, g, null);
        expect(back.moves.length).toBeLessThan(g.moves.length);
        expect(back.moves.length).toBeGreaterThanOrEqual(R.fixed);
        expect(R.auto?.(back) ?? null).toBeNull();
      }
    }
  }, 120_000);
});
