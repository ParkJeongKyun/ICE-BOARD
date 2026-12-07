/* 원카드 규칙: 나누기, 내기 (무늬·숫자·조커·7), 공격 쌓기·받기, J·Q·K 한 번 더, 승리·파산, 더미 다시 섞기, 무작위 판 */
import { describe, expect, it } from 'vitest';
import {
  BLACK_JOKER,
  BUST,
  COLOR_JOKER,
  DEAL,
  DRAW,
  HAND,
  canPlay,
  legal,
  newOneCard,
  play,
  playMove,
  replay,
  top,
  type OneCard,
} from '../src/games/onecard/rules';
import { onecardMove } from '../src/games/onecard/ai';

/** 카드: 무늬 (0 ♠ 1 ♥ 2 ♦ 3 ♣), 숫자 1~13 */
const C = (suit: number, rank: number) => suit * 13 + rank - 1;
/** 손·바닥을 직접 정한 판 (더미는 나머지) */
function setup(
  h0: number[],
  h1: number[],
  pileTop: number,
  more: Partial<OneCard> = {}
): OneCard {
  const used = new Set([...h0, ...h1, pileTop]);
  return {
    ...newOneCard(),
    deck: Array.from({ length: 54 }, (_, i) => i).filter((c) => !used.has(c)),
    hands: [h0.slice(), h1.slice()],
    pile: [pileTop],
    dealt: true,
    moves: [DEAL],
    ...more,
  };
}
const go = (g: OneCard, m: number) => {
  const n = play(g, m);
  if (!n) throw new Error('둘 수 없음 ' + m);
  return n;
};

describe('원카드 규칙', () => {
  it('나누기: 7장씩 + 바닥 한 장, 54장 그대로, 씨앗이 같으면 같은 판', () => {
    const g = play(newOneCard(), DEAL + 123)!;
    expect(g.hands[0]).toHaveLength(HAND);
    expect(g.hands[1]).toHaveLength(HAND);
    expect(g.pile).toHaveLength(1);
    const all = [...g.deck, ...g.hands[0], ...g.hands[1], ...g.pile].sort(
      (a, b) => a - b
    );
    expect(all).toEqual(Array.from({ length: 54 }, (_, i) => i));
    expect(replay([DEAL + 123])).toEqual(g);
    expect(play(newOneCard(), DRAW)).toBeNull();
    // 이미 나눈 판에 나누기를 또 보내면 거절 (카드 내기로 읽히지 않게)
    expect(play(g, DEAL + 7)).toBeNull();
  });
  it('무늬나 숫자가 같아야 내고, 조커는 언제나', () => {
    const g = setup(
      [C(1, 5), C(0, 9), C(2, 9), BLACK_JOKER],
      [C(3, 3)],
      C(1, 9)
    );
    expect(canPlay(g, C(1, 5))).toBe(true); // 같은 무늬
    expect(canPlay(g, C(0, 9))).toBe(true); // 같은 숫자
    expect(canPlay(g, BLACK_JOKER)).toBe(true);
    const h = setup([C(0, 5)], [C(3, 3)], C(1, 9));
    expect(canPlay(h, C(0, 5))).toBe(false);
    expect(legal(h)).toEqual([DRAW]);
  });
  it('7은 무늬를 바꿈 (무늬를 꼭 골라야 함)', () => {
    let g = setup([C(1, 7), C(3, 4)], [C(2, 5), C(3, 9)], C(1, 2));
    expect(play(g, playMove(C(1, 7)))).toBeNull();
    g = go(g, playMove(C(1, 7), 3)); // ♣로
    expect(g.suit).toBe(3);
    expect(canPlay(g, C(2, 5))).toBe(false);
    expect(canPlay(g, C(3, 9))).toBe(true);
  });
  it('공격: 쌓이고, 맞받거나 쌓인 만큼 받음', () => {
    let g = setup(
      [C(1, 2), C(1, 9)],
      [C(0, 2), C(1, 1), C(3, 3), C(3, 4)],
      C(1, 5)
    );
    g = go(g, playMove(C(1, 2))); // +2
    expect(g.attack).toBe(2);
    expect(g.turn).toBe(1);
    // 공격 중에는 공격 카드만 (♣3 못 냄)
    expect(canPlay(g, C(3, 3))).toBe(false);
    expect(canPlay(g, C(0, 2))).toBe(true); // 같은 숫자 2
    g = go(g, playMove(C(1, 1))); // ♥A +3 → 5
    expect(g.attack).toBe(5);
    const before = g.hands[0].length;
    g = go(g, DRAW);
    expect(g.hands[0].length).toBe(before + 5);
    expect(g.attack).toBe(0);
    expect(g.turn).toBe(1);
  });
  it('공격 값: 2 = 2, A = 3, ♠A = 5, 흑백 조커 = 5, 컬러 조커 = 7', () => {
    for (const [card, n] of [
      [C(2, 2), 2],
      [C(2, 1), 3],
      [C(0, 1), 5],
      [BLACK_JOKER, 5],
      [COLOR_JOKER, 7],
    ] as const) {
      // 바닥은 같은 무늬로 (조커는 아무 데나)
      const base = card >= 52 ? C(2, 5) : C(Math.floor(card / 13), 5);
      const g = go(setup([card, C(2, 9)], [C(3, 3)], base), playMove(card));
      expect(g.attack).toBe(n);
    }
  });
  it('J·Q·K는 한 번 더, 조커 다음은 아무 카드나', () => {
    let g = setup([C(1, 11), C(1, 12), C(0, 3)], [C(3, 3)], C(1, 5));
    g = go(g, playMove(C(1, 11)));
    expect(g.turn).toBe(0);
    g = go(g, playMove(C(1, 12)));
    expect(g.turn).toBe(0);
    const j = go(
      setup([COLOR_JOKER, C(3, 8)], [C(0, 1), C(2, 6)], C(1, 5)),
      playMove(COLOR_JOKER)
    );
    // 공격 중이라 상대는 공격 카드만 (♠A), 받고 나면 아무 카드나
    expect(canPlay(j, C(2, 6))).toBe(false);
    const after = go(j, DRAW);
    expect(after.free).toBe(true);
    expect(canPlay(after, C(3, 8))).toBe(true);
  });
  it('다 내면 승리, 20장을 넘게 들면 파산', () => {
    const w = go(setup([C(1, 4)], [C(3, 3)], C(1, 5)), playMove(C(1, 4)));
    expect(w.result).toBe(0);
    const many = Array.from({ length: 13 }, (_, k) => C(3, k + 1));
    // 18장 든 쪽이 컬러 조커 (+7) 공격을 받아 다 받으면 25장 → 파산
    const hand1 = [...many, C(2, 3), C(2, 4), C(2, 6), C(2, 8), C(2, 9)];
    let g = setup([COLOR_JOKER, C(0, 3)], hand1, C(1, 5));
    g = go(g, playMove(COLOR_JOKER));
    g = go(g, DRAW);
    expect(g.hands[1].length).toBeGreaterThan(BUST);
    expect(g.result).toBe(0);
    expect(g.reason).toContain('파산');
  });
  it('더미가 떨어지면 바닥을 섞어 다시 씀', () => {
    const g = setup([C(1, 4), C(1, 6)], [C(3, 3)], C(1, 5), { deck: [] });
    g.pile = [C(0, 2), C(0, 3), C(1, 5)];
    const n = go(g, DRAW);
    expect(n.hands[0]).toHaveLength(3);
    expect(n.pile).toEqual([C(1, 5)]);
    expect(n.deck).toHaveLength(1);
  });
});

describe('원카드 무작위 판', () => {
  it('카드 54장은 늘 그대로, 기록으로 같은 판, 판은 끝남 (컴퓨터끼리)', () => {
    let ended = 0;
    for (let k = 0; k < 200; k++) {
      let g = newOneCard();
      for (let ply = 0; ply < 600 && g.result === null; ply++) {
        const m = onecardMove(
          g,
          (['easy', 'normal', 'hard'] as const)[ply % 3]
        );
        if (g.dealt) expect(legal(g)).toContain(m);
        else expect(m).toBeGreaterThanOrEqual(DEAL);
        g = play(g, m)!;
        const all = [...g.deck, ...g.hands[0], ...g.hands[1], ...g.pile];
        expect(all).toHaveLength(54);
        expect(new Set(all).size).toBe(54);
      }
      if (g.result !== null) ended++;
      expect(replay(g.moves)).toEqual(g);
      expect(top(g)).toBeDefined();
    }
    expect(ended).toBe(200);
  });
});

describe('원카드 끝난 판', () => {
  it('선 (0)이 이겨도 판이 끝남 (더 받거나 결과가 바뀌지 않음)', () => {
    const w = go(setup([C(1, 4)], [C(3, 3)], C(1, 5)), playMove(C(1, 4)));
    expect(w.result).toBe(0);
    expect(legal(w)).toEqual([]);
    expect(play(w, DRAW)).toBeNull();
  });
});

describe('원카드 무르기 (번갈아 두지 않는 게임)', () => {
  it('섞어 나누기는 무를 수 없고, 내 마지막 수부터 끝까지 무르면 다시 내 차례', async () => {
    const { RULES, canUndo, undoFor, undoMoves } =
      await import('../src/games/rules');
    const R = RULES.onecard;
    let g = play(newOneCard(), DEAL + 5)!;
    // 나누기만 했으면 아무도 무를 수 없음 (패를 다시 뽑지 못하게)
    expect(canUndo(R, g, 0)).toBe(false);
    expect(canUndo(R, g, 1)).toBe(false);
    expect(undoFor(R, g, 0).moves).toEqual(g.moves);
    expect(undoMoves(R, g, 5).moves).toEqual([DEAL + 5]);
    // 선이 받고, 후가 몇 번 두게 함
    g = play(g, DRAW)!;
    for (let k = 0; k < 3 && g.turn === 1 && g.result === null; k++)
      g = play(g, legal(g)[0])!;
    const before = g;
    const back = undoFor(R, before, 0);
    expect(back.moves).toEqual([DEAL + 5]);
    expect(back.turn).toBe(0);
    // 후는 아직 안 둔 수가 없으면 못 무름, 뒀으면 후 차례로
    if (canUndo(R, before, 1)) expect(undoFor(R, before, 1).turn).toBe(1);
  });
});
