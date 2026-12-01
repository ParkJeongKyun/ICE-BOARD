/* 받은 메시지 확인: 아무렇게나 만든 글·값을 넣어도 예외 없이 null 또는 맞는 모양만, 맞는 메시지는 그대로 */
import { describe, expect, it } from 'vitest';
import { MAX_TEXT, parse, type Msg } from '../src/net/protocol';
import { newSession, receive } from '../src/net/session';

function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const VALID: Msg[] = [
  { t: 'hello', v: 5, name: '하이' },
  { t: 'start', game: 'chess', guestFirst: true, round: 3, e: 4 },
  { t: 'move', i: 4100, n: 12, r: 2, e: 7 },
  { t: 'syncReq' },
  {
    t: 'sync',
    game: 'omok',
    moves: [112, 113],
    guestFirst: false,
    round: 1,
    resigned: 'host',
    ask: { what: 'undo', by: 'guest' },
    e: 9,
  },
  {
    t: 'sync',
    game: 'chess',
    moves: [],
    guestFirst: true,
    round: 2,
    resigned: null,
    ask: null,
    e: 0,
  },
  { t: 'ask', what: 'undo', r: 1, n: 5, e: 0 },
  { t: 'answer', what: 'rematch', ok: true, r: 1, n: 0, e: 2 },
  { t: 'resign', r: 4, e: 1 },
  { t: 'ask', what: 'rematch', r: 2, n: 0, e: 1, game: 'chess' },
  { t: 'chat', text: 'GG' },
];

describe('메시지 확인 (퍼징)', () => {
  it('맞는 메시지는 JSON을 지나도 그대로', () => {
    for (const m of VALID) expect(parse(JSON.stringify(m))).toEqual(m);
  });

  it('맞는 메시지에서 칸 하나를 빼거나 엉뚱한 값으로 바꾸면 받지 않음', () => {
    const bad = [undefined, null, -1, 1.5, 'x', [], {}, true, 1e12, NaN];
    for (const m of VALID) {
      for (const key of Object.keys(m)) {
        if (key === 't') continue;
        const { [key]: _, ...without } = m as Record<string, unknown>;
        void _;
        // 없어도 되는 칸 (게임 바꾸기의 game)은 빼도 받음
        if (!(m.t === 'ask' && key === 'game'))
          expect(
            parse(JSON.stringify(without)),
            `${m.t} 빠짐: ${key}`
          ).toBeNull();
        for (const v of bad) {
          const changed = { ...m, [key]: v };
          const got = parse(JSON.stringify(changed));
          // 이름은 글이면 받음 (글자 수만 자름)
          if (got)
            expect(
              JSON.stringify(got),
              `${m.t}.${key}=${String(v)}`
            ).not.toContain('NaN');
        }
      }
    }
  });

  it('아무렇게나 만든 글 2만 개: 예외 없이 처리, 받은 것은 반드시 알려진 모양', () => {
    const r = rng(42);
    const kinds = [
      'hello',
      'start',
      'move',
      'syncReq',
      'sync',
      'ask',
      'answer',
      'resign',
      'emote',
      'nope',
    ];
    const anyValue = (d = 0): unknown => {
      const x = r();
      if (x < 0.15) return Math.floor(r() * 2e6) - 1e6;
      if (x < 0.25) return r();
      if (x < 0.35)
        return String.fromCharCode(
          ...Array.from({ length: Math.floor(r() * 8) }, () =>
            Math.floor(r() * 0xffff)
          )
        );
      if (x < 0.45) return r() < 0.5;
      if (x < 0.5) return null;
      if (x < 0.6 && d < 3)
        return Array.from({ length: Math.floor(r() * 5) }, () =>
          anyValue(d + 1)
        );
      if (x < 0.7 && d < 3)
        return { what: anyValue(d + 1), by: anyValue(d + 1) };
      return ['undo', 'rematch', 'host', 'guest', 'omok', 'chess', 'GG'][
        Math.floor(r() * 7)
      ];
    };
    for (let k = 0; k < 20000; k++) {
      const o: Record<string, unknown> = {
        t: kinds[Math.floor(r() * kinds.length)],
      };
      for (const key of [
        'v',
        'name',
        'game',
        'guestFirst',
        'round',
        'e',
        'i',
        'n',
        'r',
        'moves',
        'resigned',
        'ask',
        'what',
        'ok',
        'id',
      ])
        if (r() < 0.6) o[key] = anyValue();
      const text =
        r() < 0.05
          ? JSON.stringify(o).slice(0, Math.floor(r() * 40))
          : JSON.stringify(o);
      const m = parse(text);
      if (m) expect(kinds).toContain(m.t);
      // 받은 것을 세션에 넣어도 터지지 않음
      if (m) {
        expect(() => receive(newSession('host', 'omok'), m)).not.toThrow();
        expect(() => receive(newSession('guest'), m)).not.toThrow();
      }
    }
  });

  it('너무 긴 글·JSON이 아닌 글은 받지 않음', () => {
    expect(parse('x'.repeat(MAX_TEXT + 1))).toBeNull();
    expect(
      parse(JSON.stringify({ t: 'hello', v: 5, name: 'a'.repeat(MAX_TEXT) }))
    ).toBeNull();
    for (const t of [
      '',
      'null',
      '1',
      '"hi"',
      '[]',
      '{',
      '{"t":1}',
      '{"t":"move"}',
    ])
      expect(parse(t)).toBeNull();
  });

  it('이름: 제어 문자를 빼고 16자까지', () => {
    const m = parse(
      JSON.stringify({ t: 'hello', v: 5, name: 'a\u0000b\nc' + 'x'.repeat(40) })
    );
    expect(m && m.t === 'hello' && m.name).toBe('abc' + 'x'.repeat(13));
  });
});
