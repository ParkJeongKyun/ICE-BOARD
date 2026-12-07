import { describe, expect, it } from 'vitest';
import { move } from '../src/games/chess/rules';
import { at } from '../src/games/omok/rules';
import type { Msg } from '../src/net/protocol';
import {
  act,
  act as actOn,
  hello,
  mySide,
  myTurn,
  newSession,
  peerTell,
  receive,
  restore,
  snapshot,
  type Action,
  type Session,
} from '../src/net/session';

/** 방장·상대 두 세션을 메시지로 이어 붙임 (보낸 것은 바로 상대가 받음) */
function pair(kind: 'omok' | 'chess' = 'omok') {
  const p = { host: newSession('host', kind), guest: newSession('guest') };
  const deliver = (to: 'host' | 'guest', msgs: Msg[]) => {
    for (const m of msgs) {
      const r = receive(p[to], m);
      p[to] = r.s;
      deliver(to === 'host' ? 'guest' : 'host', r.send);
    }
  };
  const doAct = (who: 'host' | 'guest', a: Action) => {
    const r = act(p[who], a);
    p[who] = r.s;
    deliver(who === 'host' ? 'guest' : 'host', r.send);
  };
  deliver('host', [hello('상대')]);
  deliver('guest', [hello('방장')]);
  return { p, act: doAct, deliver };
}

const same = (a: Session, b: Session) =>
  expect(a.game!.moves).toEqual(b.game!.moves);

describe('온라인 대전', () => {
  it('인사하면 방장이 첫 판을 시작: 방장 흑, 상대 백', () => {
    const { p } = pair();
    expect(p.host.started && p.guest.started).toBe(true);
    expect(mySide(p.host)).toBe(0);
    expect(mySide(p.guest)).toBe(1);
    expect(p.guest.kind).toBe('omok');
    expect(p.guest.peerName).toBe('방장');
  });

  it('번갈아 두면 두 판이 같고, 내 차례가 아니면 못 둠', () => {
    const { p, act } = pair();
    act('guest', { t: 'place', i: at(7, 7) });
    expect(p.guest.game!.moves).toEqual([]);
    act('host', { t: 'place', i: at(7, 7) });
    act('guest', { t: 'place', i: at(8, 8) });
    same(p.host, p.guest);
    expect(myTurn(p.host)).toBe(true);
  });

  it('어긋난 수를 받으면 방장의 기록으로 맞춤', () => {
    const { p, deliver } = pair();
    // 상대에게 엉뚱한 수 (아직 방장 차례인데 백이 둠)
    deliver('host', [{ t: 'move', i: 3, n: 5, r: 1, e: 0 }]);
    same(p.host, p.guest);
    expect(p.host.game!.moves).toEqual([]);
  });

  it('무르기: 상대가 받아들이면 청한 쪽 차례로 돌아감', () => {
    const { p, act } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    act('guest', { t: 'place', i: at(8, 8) });
    act('host', { t: 'place', i: at(9, 9) });
    act('host', { t: 'ask', what: 'undo' });
    expect(p.guest.ask).toEqual({ what: 'undo', by: 'peer' });
    act('guest', { t: 'reply', ok: true });
    expect(p.host.game!.moves.length).toBe(2);
    same(p.host, p.guest);
    expect(myTurn(p.host)).toBe(true);
  });

  it('무르기 거절은 알림만, 상대가 두면 청한 무르기는 사라짐', () => {
    const { p, act } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    act('host', { t: 'ask', what: 'undo' });
    act('guest', { t: 'reply', ok: false });
    expect(p.host.notice).toContain('거절');
    expect(p.host.game!.moves.length).toBe(1);
  });

  it('새 판: 받아들이면 흑백이 바뀌고 판이 비워짐', () => {
    const { p, act } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    act('guest', { t: 'ask', what: 'rematch' });
    act('host', { t: 'reply', ok: true });
    expect(p.host.round).toBe(2);
    expect(p.guest.round).toBe(2);
    expect(mySide(p.guest)).toBe(0);
    expect(p.guest.game!.moves).toEqual([]);
  });

  it('기권하면 판이 끝나고 더 못 둠', () => {
    const { p, act } = pair();
    act('guest', { t: 'resign' });
    expect(p.guest.resigned).toBe('me');
    expect(p.host.resigned).toBe('peer');
    act('host', { t: 'place', i: 0 });
    expect(p.host.game!.moves).toEqual([]);
  });

  it('체스도 같은 흐름: 방장이 고른 게임으로 시작, 둘 수 없는 수는 판을 맞춤', () => {
    const { p, act, deliver } = pair('chess');
    expect(p.guest.kind).toBe('chess');
    act('host', { t: 'place', i: move(52, 36) }); // e2e4
    act('guest', { t: 'place', i: move(12, 28) }); // e7e5
    same(p.host, p.guest);
    expect(p.host.game!.moves.length).toBe(2);
    // 상대가 규칙에 없는 수 (룩이 폰을 넘어감)를 보내면 받지 않고 기록을 맞춤
    act('host', { t: 'place', i: move(62, 45) }); // Nf3
    deliver('host', [{ t: 'move', i: move(0, 32), n: 3, r: 1, e: 0 }]);
    same(p.host, p.guest);
    expect(p.host.game!.moves.length).toBe(3);
  });

  it('판본이 다르면 대전하지 않음', () => {
    const r = receive(newSession('host'), { t: 'hello', v: 999, name: 'x' });
    expect(r.s.mismatch).toBe(true);
    expect(r.send).toEqual([]);
  });

  it('둘이 동시에 새 판을 청하면 바로 새 판 (흑백 교대)', () => {
    const { p, act } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    // 서로의 요청이 아직 도착하기 전에 둘 다 청함: 메시지를 잠시 붙잡아 둠
    const hr = (({ s, send }) => ((p.host = s), send))(
      await_act(p.host, { t: 'ask', what: 'rematch' })
    );
    const gr = (({ s, send }) => ((p.guest = s), send))(
      await_act(p.guest, { t: 'ask', what: 'rematch' })
    );
    deliverAll(p, hr, gr);
    expect(p.host.round).toBe(2);
    expect(p.guest.round).toBe(2);
    expect(p.host.ask).toBeNull();
    expect(p.guest.ask).toBeNull();
    same(p.host, p.guest);
  });

  it('둘이 동시에 다른 것을 청하면 방장의 요청이 남음', () => {
    const { p, act } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    act('guest', { t: 'place', i: at(8, 8) });
    const hr = (({ s, send }) => ((p.host = s), send))(
      await_act(p.host, { t: 'ask', what: 'undo' })
    );
    const gr = (({ s, send }) => ((p.guest = s), send))(
      await_act(p.guest, { t: 'ask', what: 'rematch' })
    );
    deliverAll(p, hr, gr);
    expect(p.host.ask).toEqual({ what: 'undo', by: 'me' });
    expect(p.guest.ask).toEqual({ what: 'undo', by: 'peer' });
    act('guest', { t: 'reply', ok: true });
    same(p.host, p.guest);
    // 방장 차례에 청한 무르기: 상대 수와 내 수를 물러 내 수를 다시 둠
    expect(p.host.game!.moves.length).toBe(0);
  });

  it('상대가 무르기를 청했는데 내가 두면 거절한 셈', () => {
    const { p, act } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    act('guest', { t: 'place', i: at(8, 8) });
    act('guest', { t: 'ask', what: 'undo' });
    expect(p.host.ask?.by).toBe('peer');
    act('host', { t: 'place', i: at(9, 9) });
    expect(p.host.ask).toBeNull();
    expect(p.guest.ask).toBeNull();
    same(p.host, p.guest);
    expect(p.host.game!.moves.length).toBe(3);
  });

  it('새 판이 시작된 뒤 늦게 도착한 이전 판의 수·기권은 쓰지 않음', () => {
    const { p, act, deliver } = pair();
    act('host', { t: 'place', i: at(7, 7) });
    act('guest', { t: 'ask', what: 'rematch' });
    act('host', { t: 'reply', ok: true });
    expect(p.host.round).toBe(2);
    // 이제 상대가 흑 (먼저): 1판의 수 (n: 0) 가 늦게 도착
    deliver('host', [{ t: 'move', i: at(0, 0), n: 0, r: 1, e: 0 }]);
    expect(p.host.game!.moves).toEqual([]);
    deliver('host', [{ t: 'resign', r: 1, e: 0 }]);
    expect(p.host.resigned).toBeNull();
    same(p.host, p.guest);
  });

  it('기권도 판 맞추기로 전해짐 (sync)', () => {
    const { p, act, deliver } = pair();
    act('host', { t: 'resign' });
    // 상대가 무언가 어긋나 sync를 받아도 기권 상태는 그대로
    deliver('host', [{ t: 'syncReq' }]);
    expect(p.guest.resigned).toBe('peer');
    expect(p.host.resigned).toBe('me');
  });

  it('저장한 판으로 다시 연결: 새 상대 세션이 방장 기록을 받아 이어 둠', () => {
    const { p, act } = pair('chess');
    act('host', { t: 'place', i: move(52, 36) });
    act('guest', { t: 'place', i: move(12, 28) });
    const saved = snapshot(p.host)!;
    expect(saved.moves.length).toBe(2);
    // 방장이 새로 고침 → 저장에서 되살림, 상대도 새 세션으로 다시 연결
    const host = restore(JSON.parse(JSON.stringify(saved)))!;
    expect(host.game!.moves).toEqual(saved.moves);
    const q = { host, guest: newSession('guest') };
    deliverAll(q, receive(q.host, hello('상대')).send, []);
    const r = receive(q.host, hello('상대'));
    q.host = r.s;
    deliverAll(q, r.send, []);
    expect(q.guest.kind).toBe('chess');
    expect(q.guest.game!.moves).toEqual(saved.moves);
    expect(myTurn(q.host)).toBe(true);
  });

  it('저장이 망가졌으면 되살리지 않음', () => {
    expect(restore(null)).toBeNull();
    expect(
      restore({
        role: 'host',
        kind: 'chess',
        round: 1,
        guestFirst: false,
        moves: [1, 2, 3],
        resigned: null,
        peerName: null,
      })
    ).toBeNull();
    expect(restore({ role: 'x' })).toBeNull();
    expect(
      restore({
        role: 'host',
        kind: 'tetris',
        round: 1,
        guestFirst: false,
        moves: [],
        resigned: null,
      })
    ).toBeNull();
  });
});

/** 행동 하나 (상대에게는 아직 안 보냄) */
function await_act(s: Session, a: Action) {
  return act(s, a);
}

/** 붙잡아 둔 메시지를 양쪽에 차례로 전함 (전한 것에 대한 답도 끝까지) */
function deliverAll(
  p: { host: Session; guest: Session },
  toGuest: unknown[],
  toHost: unknown[]
) {
  const q = {
    guest: [...toGuest] as Parameters<typeof receive>[1][],
    host: [...toHost] as Parameters<typeof receive>[1][],
  };
  for (
    let guard = 0;
    guard < 1000 && (q.guest.length || q.host.length);
    guard++
  ) {
    for (const to of ['guest', 'host'] as const) {
      const m = q[to].shift();
      if (!m) continue;
      const r = receive(p[to], m);
      p[to] = r.s;
      q[to === 'host' ? 'guest' : 'host'].push(...r.send);
    }
  }
}

describe('온라인 알림 (야구: 상대 타격 손을 판 시작부터)', () => {
  it('상대에게 전해지고, 같은 값은 다시 안 보내고, 새 판엔 지난 값을 안 쓰고, 다시 인사하면 다시 보냄', () => {
    const { p, act, deliver } = pair();
    act('guest', { t: 'tell', v: 1 });
    expect(peerTell(p.host)).toBe(1);
    expect(peerTell(p.guest)).toBeNull();
    // 같은 판에 같은 값: 보낼 메시지가 없음
    expect(actOn(p.guest, { t: 'tell', v: 1 }).send).toEqual([]);
    // 새 판: 지난 판 값은 쓰지 않음
    act('host', { t: 'ask', what: 'rematch' });
    act('guest', { t: 'reply', ok: true });
    expect(p.host.round).toBe(2);
    expect(peerTell(p.host)).toBeNull();
    act('guest', { t: 'tell', v: 0 });
    expect(peerTell(p.host)).toBe(0);
    // 방장이 새로 고침 (알린 값을 잊음) → 다시 인사하면 상대가 다시 보냄
    p.host = { ...p.host, peerTell: null };
    deliver('guest', [hello('방장')]);
    expect(peerTell(p.host)).toBe(0);
  });
});

describe('감정 표현', () => {
  it('보내면 내 쪽·상대 쪽에 따로 남고, 상대가 아주 빨리 거듭 보내면 무시', () => {
    const { p, act } = pair();
    act('guest', { t: 'emote', id: 2 });
    expect(p.guest.emote.me?.id).toBe(2);
    expect(p.host.emote.peer?.id).toBe(2);
    act('host', { t: 'emote', id: 0 });
    // 둘 다 보임 (쪽마다 따로)
    expect(p.host.emote.me?.id).toBe(0);
    expect(p.host.emote.peer?.id).toBe(2);
    // 0.4초 안에 또 오면 무시
    act('guest', { t: 'emote', id: 5 });
    expect(p.host.emote.peer?.id).toBe(2);
  });
});
