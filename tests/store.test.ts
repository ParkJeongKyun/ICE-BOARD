import { PROTOCOL } from '../src/net/protocol';
/* 저장: 새로 고침해도 남는 설정·하던 판, 망가진 저장은 버림 */
import { beforeEach, describe, expect, it } from 'vitest';
import { move, newChess, play } from '../src/games/chess/rules';
import { at, newOmok, place } from '../src/games/omok/rules';
import { newSession, receive, type Session } from '../src/net/session';
import * as store from '../src/app/store';

/** Node에는 localStorage가 없어 흉내 */
class Mem {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}
let mem: Mem;
beforeEach(() => {
  mem = new Mem();
  (globalThis as { localStorage?: unknown }).localStorage = mem;
});

describe('저장', () => {
  it('설정: 처음엔 기본값, 저장하면 그대로', () => {
    expect(store.loadName()).toBe('');
    expect(store.loadLevel()).toBe('normal');
    expect(store.loadKind()).toBe('baseball');
    expect(store.loadFlat()).toBe(false);
    store.saveName('얼음');
    store.saveLevel('hard');
    store.saveKind('chess');
    store.saveFlat(true);
    expect([
      store.loadName(),
      store.loadLevel(),
      store.loadKind(),
      store.loadFlat(),
    ]).toEqual(['얼음', 'hard', 'chess', true]);
  });

  it('설정이 망가졌으면 기본값', () => {
    mem.setItem('ice-board/level', '"impossible"');
    mem.setItem('ice-board/game', '{broken');
    mem.setItem('ice-board/name', '123');
    expect(store.loadLevel()).toBe('normal');
    expect(store.loadKind()).toBe('baseball');
    expect(store.loadName()).toBe('');
  });

  it('한 화면 2인: 게임마다 따로 이어 둠', () => {
    const o = place(place(newOmok(), at(7, 7)), at(8, 8));
    const c = play(newChess(), move(52, 36))!;
    store.saveLocal('omok', o);
    store.saveLocal('chess', c);
    expect(store.loadLocal('omok')!.moves).toEqual(o.moves);
    expect(store.loadLocal('chess')!.moves).toEqual(c.moves);
    store.saveLocal('omok', newOmok());
    expect(store.loadLocal('omok')).toBeNull();
    expect(store.loadLocal('chess')!.moves).toEqual(c.moves);
  });

  it('규칙에 맞지 않는 기록은 버림 (같은 칸에 두 번, 엉뚱한 체스 수)', () => {
    mem.setItem(
      'ice-board/save/local',
      JSON.stringify({ omok: [112, 112], chess: [1, 2, 3] })
    );
    expect(store.loadLocal('omok')).toBeNull();
    expect(store.loadLocal('chess')).toBeNull();
    mem.setItem('ice-board/save/local', 'not json');
    expect(store.loadLocal('omok')).toBeNull();
  });

  it('컴퓨터와: 판·난이도·내 쪽을 이어 둠, 망가졌으면 버림', () => {
    const g = play(newChess(), move(52, 36))!;
    store.saveAi({ kind: 'chess', level: 'hard', me: 1, game: g });
    const got = store.loadAi()!;
    expect([got.kind, got.level, got.me, got.game.moves]).toEqual([
      'chess',
      'hard',
      1,
      g.moves,
    ]);
    mem.setItem(
      'ice-board/save/ai',
      JSON.stringify({ kind: 'chess', level: 'hard', me: 3, moves: [] })
    );
    expect(store.loadAi()).toBeNull();
    store.saveAi(null);
    expect(store.loadAi()).toBeNull();
  });

  it('온라인: 시작된 대국만 저장, 되살리면 같은 판·같은 쪽', () => {
    let s: Session = newSession('host', 'omok');
    store.saveOnline(s);
    expect(store.loadOnline()).toBeNull();
    s = receive(s, { t: 'hello', v: PROTOCOL, name: '상대' }).s;
    s = { ...s, game: place(s.game as ReturnType<typeof newOmok>, at(7, 7)) };
    store.saveOnline(s);
    const back = store.loadOnline()!;
    expect(back.role).toBe('host');
    expect(back.kind).toBe('omok');
    expect(back.game!.moves).toEqual([at(7, 7)]);
    expect(back.peerName).toBe('상대');
  });

  it('규칙이 바뀐 게임 (야구)은 옛 규칙으로 하던 판을 불러오지 않음, 다른 게임의 옛 저장은 그대로', async () => {
    const {
      newBaseball,
      pitchMove,
      play: playBall,
    } = await import('../src/games/baseball/rules/baseball');
    const b = playBall(newBaseball(), pitchMove(0, 40))!;
    // 지금 규칙으로 저장한 판: 이어 둠
    store.saveAi({ kind: 'baseball', level: 'normal', me: 1, game: b });
    expect(store.loadAi()?.game.moves).toEqual(b.moves);
    // 규칙 버전이 없는 옛 야구 판: 버림
    mem.setItem(
      'ice-board/save/ai',
      JSON.stringify({
        kind: 'baseball',
        level: 'normal',
        me: 1,
        moves: b.moves,
      })
    );
    expect(store.loadAi()).toBeNull();
    // 규칙 버전이 없는 옛 체스 판: 그대로
    const c = play(newChess(), move(52, 36))!;
    mem.setItem(
      'ice-board/save/ai',
      JSON.stringify({ kind: 'chess', level: 'hard', me: 1, moves: c.moves })
    );
    expect(store.loadAi()?.game.moves).toEqual(c.moves);
    // 온라인도 같음: 규칙 버전이 없는 옛 야구 대국은 버림
    let s: Session = newSession('host', 'baseball');
    s = receive(s, { t: 'hello', v: PROTOCOL, name: '상대' }).s;
    s = { ...s, game: b };
    store.saveOnline(s);
    expect(store.loadOnline()?.game!.moves).toEqual(b.moves);
    const raw = JSON.parse(mem.getItem('ice-board/save/online')!);
    delete raw.rv;
    mem.setItem('ice-board/save/online', JSON.stringify(raw));
    expect(store.loadOnline()).toBeNull();
  });

  it('야구 선수: 고른 선수를 기억 (새 판 처음 값), 규칙에 맞지 않는 저장은 버림', () => {
    expect(store.loadBaseballPlayer()).toBeNull();
    const p = { throws: 1, slot: 2, bats: 1, pitches: [0, 8, 5] };
    store.saveBaseballPlayer(p);
    expect(store.loadBaseballPlayer()).toEqual(p);
    for (const bad of [
      '{"throws":2,"slot":1,"bats":0,"pitches":[0,1,2]}', // 손은 0·1
      '{"throws":0,"slot":4,"bats":0,"pitches":[0,1,2]}', // 폼은 0~3
      '{"throws":0,"slot":1,"bats":0,"pitches":[1,2,3]}', // 포심이 없음
      '{"throws":0,"slot":1,"bats":0,"pitches":[0,0,2]}', // 같은 구종
      '{"throws":0,"slot":1,"bats":0,"pitches":[0,1,24]}', // 없는 구종
      '{"throws":0,"slot":1,"bats":0}',
      'not json',
    ]) {
      mem.setItem('ice-board/baseball-player', bad);
      expect(store.loadBaseballPlayer()).toBeNull();
    }
  });

  it('마지막 화면', () => {
    expect(store.loadScreen()).toBeNull();
    store.saveScreen({ t: 'local', kind: 'chess' });
    expect(store.loadScreen()).toEqual({ t: 'local', kind: 'chess' });
    store.saveScreen({ t: 'ai' });
    expect(store.loadScreen()).toEqual({ t: 'ai' });
    mem.setItem('ice-board/screen', JSON.stringify({ t: 'local', kind: 'go' }));
    expect(store.loadScreen()).toBeNull();
  });

  it('저장이 막힌 브라우저에서도 예외 없이 (저장 안 됨)', () => {
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem() {
        throw new Error('막힘');
      },
      setItem() {
        throw new Error('막힘');
      },
      removeItem() {
        throw new Error('막힘');
      },
    };
    expect(() => store.saveName('x')).not.toThrow();
    expect(store.loadName()).toBe('');
    expect(store.loadAi()).toBeNull();
  });
});
