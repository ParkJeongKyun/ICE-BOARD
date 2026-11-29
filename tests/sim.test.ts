/*
 * 온라인 대전 무작위 시뮬레이션: 두 사람이 서로의 메시지가 아직 오는 중에도 마음대로 행동
 * (두기·무르기/새 판 청하기·받기/거절·기권·감정 표현), 메시지는 방향마다 순서대로 (데이터 채널처럼) 하지만
 * 언제 도착할지는 무작위. 다 도착하고 나면 두 쪽의 판·판 번호·흑백·기권·요청 상태가 같아야 함
 */
import { describe, expect, it } from 'vitest';
import { legal } from '../src/games/chess';
import type { Chess } from '../src/games/chess';
import type { Omok } from '../src/games/omok';
import * as janggi from '../src/games/janggi';
import { RULES, type GameId } from '../src/games/rules';
import type { Msg } from '../src/net/protocol';
import {
  act,
  hello,
  mySide,
  myTurn,
  newSession,
  receive,
  type Action,
  type Session,
} from '../src/net/session';

function rng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 지금 둘 수 있는 아무 수 */
function randomMove(kind: GameId, s: Session, r: () => number): number | null {
  if (!s.game) return null;
  if (kind === 'janggi') {
    const g = s.game as janggi.Janggi;
    if (janggi.settingUp(g)) return janggi.SETUP + Math.floor(r() * 4);
    const ms = janggi.legal(g);
    return ms.length ? ms[Math.floor(r() * ms.length)] : janggi.PASS;
  }
  if (kind === 'chess') {
    const ms = legal(s.game as Chess);
    return ms.length ? ms[Math.floor(r() * ms.length)] : null;
  }
  const b = (s.game as Omok).board;
  // 가운데 근처에 몰아서 (판이 빨리 차고 승부도 나게)
  for (let k = 0; k < 30; k++) {
    const i = (4 + Math.floor(r() * 7)) * 15 + 4 + Math.floor(r() * 7);
    if (!b[i]) return i;
  }
  const empty = b.flatMap((c, i) => (c ? [] : [i]));
  return empty.length ? empty[Math.floor(r() * empty.length)] : null;
}

function simulate(
  kind: GameId,
  seed: number,
  steps: number,
  deliverRate = 0.45
) {
  const r = rng(seed);
  const p = { host: newSession('host', kind), guest: newSession('guest') };
  const queue: Record<'host' | 'guest', Msg[]> = { host: [], guest: [] };
  const other = (w: 'host' | 'guest') => (w === 'host' ? 'guest' : 'host');
  const post = (from: 'host' | 'guest', msgs: Msg[]) =>
    queue[other(from)].push(...msgs);
  const deliver = (to: 'host' | 'guest') => {
    const m = queue[to].shift();
    if (!m) return;
    // 받은 메시지도 JSON을 지나게 (실제 데이터 채널처럼)
    const res = receive(p[to], JSON.parse(JSON.stringify(m)));
    p[to] = res.s;
    post(to, res.send);
  };
  const doAct = (who: 'host' | 'guest', a: Action) => {
    const res = act(p[who], a);
    p[who] = res.s;
    post(who, res.send);
  };

  post('guest', [hello('상대')]);
  post('host', [hello('방장')]);

  for (let k = 0; k < steps; k++) {
    // 메시지 도착 빠르기: 판마다 다르게 (느리면 서로의 행동이 더 많이 엇갈림)
    if (r() < deliverRate) {
      deliver(r() < 0.5 ? 'host' : 'guest');
      continue;
    }
    const who = r() < 0.5 ? 'host' : 'guest';
    const s = p[who];
    const y = r();
    // 대부분 두기 (판이 실제로 진행되게), 가끔 요청·답·감정 표현, 아주 가끔 기권
    if (y < 0.72) {
      if (myTurn(s)) {
        const m = randomMove(kind, s, r);
        if (m !== null) doAct(who, { t: 'place', i: m });
      }
    } else if (y < 0.755) doAct(who, { t: 'ask', what: 'undo' });
    else if (y < 0.77) doAct(who, { t: 'ask', what: 'rematch' });
    else if (y < 0.95) {
      if (s.ask?.by === 'peer') doAct(who, { t: 'reply', ok: r() < 0.5 });
    } else if (y < 0.995) doAct(who, { t: 'emote', id: 'GG' });
    else doAct(who, { t: 'resign' });
  }
  // 남은 메시지를 다 전함 (답이 또 생기면 그것도)
  for (
    let guard = 0;
    guard < 10000 && (queue.host.length || queue.guest.length);
    guard++
  ) {
    deliver('host');
    deliver('guest');
  }
  expect(queue.host.length + queue.guest.length).toBe(0);
  return p;
}

const SEEDS = 300;

describe.each(['omok', 'chess', 'janggi'] as GameId[])(
  '무작위 시뮬레이션 (%s)',
  (kind) => {
    it(`${SEEDS}판: 메시지가 다 도착하면 두 쪽 상태가 같음`, () => {
      let finished = 0;
      let totalMoves = 0;
      let rounds = 0;
      for (let seed = 1; seed <= SEEDS; seed++) {
        // 메시지가 빨리·보통·느리게 도착하는 판을 고루, 판 길이도 고루
        const rate = [0.25, 0.45, 0.65][seed % 3];
        const steps = (kind === 'omok' ? 200 : 150) * (1 + (seed % 3));
        const { host, guest } = simulate(kind, seed * 7919, steps, rate);
        const where = `seed ${seed}`;
        expect(guest.kind, where).toBe(kind);
        expect(guest.round, where).toBe(host.round);
        expect(guest.guestFirst, where).toBe(host.guestFirst);
        expect(guest.game!.moves, where).toEqual(host.game!.moves);
        // 서로 다른 쪽 (한쪽이 먼저면 다른 쪽은 나중)
        expect(mySide(host) + mySide(guest), where).toBe(1);
        // 기권: 한쪽이 '나'면 다른 쪽은 '상대'
        const flip = (x: Session['resigned']) =>
          x === 'me' ? 'peer' : x === 'peer' ? 'me' : null;
        expect(flip(guest.resigned), where).toBe(host.resigned);
        // 요청: 한쪽이 청했으면 다른 쪽은 받은 상태 (같은 것)
        expect(
          guest.ask
            ? { ...guest.ask, by: guest.ask.by === 'me' ? 'peer' : 'me' }
            : null,
          where
        ).toEqual(host.ask);
        // 기록은 늘 규칙에 맞음 (처음부터 다시 둬도 같은 판)
        expect(RULES[kind].replay(host.game!.moves).moves, where).toEqual(
          host.game!.moves
        );
        if (RULES[kind].winner(host.game!) !== null || host.resigned)
          finished++;
        totalMoves += host.game!.moves.length;
        rounds += host.round;
      }
      // 시험이 제대로 도는지: 마지막 판만 세어도 평균 여러 수 진행되고 (무르기·새 판으로 줄어든 것 빼고), 새 판·끝나는 판도 충분히 나옴
      expect(totalMoves / SEEDS).toBeGreaterThan(8);
      expect(rounds / SEEDS).toBeGreaterThan(1.3);
      expect(finished).toBeGreaterThan(SEEDS / 10);
    }, 120000);
  }
);
