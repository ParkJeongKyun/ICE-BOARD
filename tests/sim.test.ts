/*
 * 온라인 대전 무작위 시뮬레이션: 두 사람이 서로의 메시지가 아직 오는 중에도 마음대로 행동
 * (두기·무르기/새 판 청하기·받기/거절·기권·채팅), 메시지는 방향마다 순서대로 (데이터 채널처럼) 하지만
 * 언제 도착할지는 무작위. 다 도착하고 나면 두 쪽의 판·판 번호·흑백·기권·요청 상태가 같아야 함
 */
import { describe, expect, it } from 'vitest';
import type { Omok } from '../src/games/omok/rules';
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

/** 지금 둘 수 있는 아무 수 (규칙 틀의 legal: 게임마다 따로 쓸 것 없음) */
function randomMove(s: Session, r: () => number): number | null {
  if (!s.game || !s.kind) return null;
  const kind = s.kind;
  if (kind === 'omok') {
    // 오목은 가운데 근처에 몰아서 (판이 빨리 차고 승부도 나게)
    const b = (s.game as Omok).board;
    for (let k = 0; k < 30; k++) {
      const i = (4 + Math.floor(r() * 7)) * 15 + 4 + Math.floor(r() * 7);
      if (!b[i]) return i;
    }
  }
  const ms = RULES[kind].legal(s.game);
  return ms.length ? ms[Math.floor(r() * ms.length)] : null;
}

function simulate(
  kind: GameId,
  seed: number,
  steps: number,
  deliverRate = 0.45,
  /** 새 판을 청할 때 가끔 다른 게임으로 (같은 방에서 게임 바꾸기) */
  switching = false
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
    // 대부분 두기 (판이 실제로 진행되게), 가끔 요청·답·채팅, 아주 가끔 기권
    if (y < 0.72) {
      if (myTurn(s)) {
        const m = randomMove(s, r);
        if (m !== null) doAct(who, { t: 'place', i: m });
      }
    } else if (y < 0.755) doAct(who, { t: 'ask', what: 'undo' });
    else if (y < 0.77)
      doAct(who, {
        t: 'ask',
        what: 'rematch',
        ...(switching && r() < 0.6
          ? { game: KINDS[Math.floor(r() * KINDS.length)] }
          : {}),
      });
    else if (y < 0.95) {
      if (s.ask?.by === 'peer') doAct(who, { t: 'reply', ok: r() < 0.5 });
    } else if (y < 0.995) doAct(who, { t: 'chat', text: 'GG' });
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
const KINDS: GameId[] = [
  'omok',
  'chess',
  'janggi',
  'onecard',
  'othello',
  'battle',
  'duel',
];

/** 두 쪽 상태가 같은지 */
function same(host: Session, guest: Session, where: string) {
  expect(guest.kind, where).toBe(host.kind);
  expect(guest.round, where).toBe(host.round);
  expect(guest.guestFirst, where).toBe(host.guestFirst);
  expect(guest.game!.moves, where).toEqual(host.game!.moves);
  expect(mySide(host) + mySide(guest), where).toBe(1);
  const flip = (x: Session['resigned']) =>
    x === 'me' ? 'peer' : x === 'peer' ? 'me' : null;
  expect(flip(guest.resigned), where).toBe(host.resigned);
  expect(
    guest.ask
      ? { ...guest.ask, by: guest.ask.by === 'me' ? 'peer' : 'me' }
      : null,
    where
  ).toEqual(host.ask);
  expect(RULES[host.kind!].replay(host.game!.moves).moves, where).toEqual(
    host.game!.moves
  );
}

describe('무작위 시뮬레이션 (게임 바꾸기 섞어서)', () => {
  it(`${SEEDS}판: 새 판 요청에 다른 게임을 실어도 두 쪽 게임·판이 같음`, () => {
    let switched = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rate = [0.25, 0.45, 0.65][seed % 3];
      const { host, guest } = simulate('omok', seed * 104729, 300, rate, true);
      same(host, guest, `seed ${seed}`);
      if (host.kind !== 'omok') switched++;
    }
    expect(switched).toBeGreaterThan(SEEDS / 5);
  }, 120000);
});

describe.each(KINDS)('무작위 시뮬레이션 (%s)', (kind) => {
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
      if (RULES[kind].winner(host.game!) !== null || host.resigned) finished++;
      totalMoves += host.game!.moves.length;
      rounds += host.round;
    }
    // 시험이 제대로 도는지: 마지막 판만 세어도 평균 여러 수 진행되고 (무르기·새 판으로 줄어든 것 빼고), 새 판·끝나는 판도 충분히 나옴
    // (홈런더비 1대1은 씨앗 + 결과 둘 (+ 3스윙 승부)이라 판이 짧음)
    expect(totalMoves / SEEDS).toBeGreaterThan(kind === 'duel' ? 2 : 8);
    expect(rounds / SEEDS).toBeGreaterThan(1.3);
    expect(finished).toBeGreaterThan(SEEDS / 10);
  }, 120000);
});
