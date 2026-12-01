/*
 * 원카드 컴퓨터: 규칙 기반 (패를 읽지 않음, 자기 패와 바닥만 봄)
 * - 공격을 받으면: 맞받을 공격 카드가 있으면 (약한 것부터) 내고, 없으면 받음
 * - 아니면 카드마다 점수: J·Q·K는 다음에 낼 카드가 있을 때 좋음, 7은 내가 많이 든 무늬로, 조커·공격 카드는 상대가 적게 들었을 때,
 *   같은 무늬가 많이 남는 카드를 먼저 (다음 차례에 낼 게 남게)
 * - 쉬움: 가끔 아무 수, 보통: 점수대로, 어려움: 점수 + 상대 손이 적으면 공격 우선·조커 아껴 두기
 */
import {
  DEAL,
  DRAW,
  SEEDS,
  attackOf,
  again,
  cardOf,
  isJoker,
  legal,
  rankOf,
  suitChoice,
  suitOf,
  type OneCard,
} from './onecard';
import type { Level } from './omokAi';

export function onecardMove(
  g: OneCard,
  level: Level,
  rand: () => number = Math.random
): number {
  if (!g.dealt) return DEAL + Math.floor(rand() * SEEDS);
  const moves = legal(g);
  const plays = moves.filter((m) => m !== DRAW);
  if (!plays.length) return DRAW;
  if (level === 'easy' && rand() < 0.35)
    return plays[Math.floor(rand() * plays.length)];
  const hand = g.hands[g.turn];
  const theirs = g.hands[g.turn === 0 ? 1 : 0].length;
  // 무늬마다 든 장 수
  const count = [0, 0, 0, 0];
  for (const c of hand) if (!isJoker(c)) count[suitOf(c)]++;
  const score = (m: number) => {
    const c = cardOf(m);
    const rest = hand.filter((_, i) => i !== hand.indexOf(c));
    let v = 0;
    if (g.attack > 0) return 100 - attackOf(c); // 약한 공격 카드부터 (센 것은 아껴 둠)
    if (again(c)) v += rest.some((x) => !isJoker(x)) ? 6 : -2;
    if (rankOf(c) === 7) v += count[suitChoice(m)] * 2 - 3;
    else if (!isJoker(c)) v += count[suitOf(c)] - 1;
    const atk = attackOf(c);
    if (atk) {
      // 상대가 적게 들었을수록 공격이 값짐, 아니면 아껴 둠
      const urgent = theirs <= 2 ? 8 : theirs <= 4 ? 3 : -2;
      v += level === 'hard' ? urgent : urgent / 2;
      if (isJoker(c) && level === 'hard' && theirs > 3) v -= 6;
    }
    // 끝내기: 마지막 한 장이면 무조건
    if (hand.length === 1) v += 100;
    return v + rand() * 0.5;
  };
  return plays
    .map((m) => [m, score(m)] as const)
    .sort((a, b) => b[1] - a[1])[0][0];
}
