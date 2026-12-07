import { describe, expect, it } from 'vitest';
import { CHAT_MAX, parse } from '../src/net/protocol';

describe('메시지 확인', () => {
  it('맞는 모양만 받음', () => {
    expect(parse('{"t":"move","i":112,"n":3,"r":1,"e":0}')).toEqual({
      t: 'move',
      i: 112,
      n: 3,
      r: 1,
      e: 0,
    });
    expect(parse('{"t":"move","i":112,"n":3}')).toBeNull();
    expect(parse('{"t":"move","i":99999999,"n":3}')).toBeNull();
    expect(parse('{"t":"move","i":1.5,"n":3}')).toBeNull();
    expect(
      parse('{"t":"sync","moves":[1,2,"x"],"guestBlack":true,"round":1}')
    ).toBeNull();
    expect(parse('{"t":"emote","id":"GG"}')).toBeNull();
    expect(parse('not json')).toBeNull();
    expect(
      parse('{"t":"hello","v":1,"name":"' + 'a'.repeat(50) + '"}')
    ).toEqual({ t: 'hello', v: 1, name: 'a'.repeat(16) });
  });
});

describe('채팅 메시지', () => {
  it('글만 받고, 제어 문자·빈 글은 걸러내고, 길이는 자름', () => {
    expect(parse('{"t":"chat","text":"안녕 👋"}')).toEqual({
      t: 'chat',
      text: '안녕 👋',
    });
    expect(parse('{"t":"chat","text":"  a\\nb  "}')).toEqual({
      t: 'chat',
      text: 'a b',
    });
    expect(parse('{"t":"chat","text":"   "}')).toBeNull();
    expect(parse('{"t":"chat","text":5}')).toBeNull();
    const long = parse(JSON.stringify({ t: 'chat', text: 'x'.repeat(500) }));
    expect(long && long.t === 'chat' && long.text.length).toBe(CHAT_MAX);
  });
  it('세션: 보낸 글·받은 글이 기록에 쌓이고 최근 30줄만', async () => {
    const { act, newSession, receive } = await import('../src/net/session');
    let s = newSession('host', 'omok');
    const out = act(s, { t: 'chat', text: ' 안녕 ' });
    expect(out.send).toEqual([{ t: 'chat', text: '안녕' }]);
    s = out.s;
    expect(act(s, { t: 'chat', text: '   ' }).send).toEqual([]);
    for (let k = 0; k < 40; k++)
      s = receive(s, { t: 'chat', text: `글 ${k}` }).s;
    expect(s.chat).toHaveLength(30);
    expect(s.chat.at(-1)).toMatchObject({ text: '글 39', by: 'peer' });
  });
});

describe('게임 바꾸기 메시지', () => {
  it('새 판 요청에 아는 게임만 실림 (모르는 게임이면 버림)', () => {
    const base = { t: 'ask', what: 'rematch', r: 1, n: 0, e: 0 };
    expect(parse(JSON.stringify({ ...base, game: 'chess' }))).toEqual({
      ...base,
      game: 'chess',
    });
    expect(parse(JSON.stringify(base))).toEqual(base);
    expect(parse(JSON.stringify({ ...base, game: 'tetris' }))).toBeNull();
    expect(parse(JSON.stringify({ ...base, game: 3 }))).toBeNull();
  });
});

describe('게임마다 수 상한 < 온라인 기록 상한', () => {
  it('어느 게임도 온라인 기록 상한 (MAX_MOVES)을 넘기 전에 끝남 (넘으면 수·판 맞추기가 거절돼 판이 멈춤)', async () => {
    const { MAX_MOVES } = await import('../src/net/protocol');
    const caps = [
      (await import('../src/games/chess/rules')).MAX_PLIES,
      (await import('../src/games/janggi/rules')).MAX_PLIES + 2, // 상차림 2수
      (await import('../src/games/baseball/rules/baseball')).MAX_PLIES,
      (await import('../src/games/onecard/rules')).MAX_MOVES,
    ];
    for (const c of caps) expect(c).toBeLessThan(MAX_MOVES);
  });
});

describe('방 번호 링크', () => {
  it('링크 뒤에 메신저가 글을 바로 붙여도 여섯 자리만 읽음, 소문자·빈칸 정리', async () => {
    const { roomOf } = await import('../src/net/room');
    expect(roomOf('https://x/0x1ce/i/chess.html#room=K7Q2XM')).toBe('K7Q2XM');
    expect(roomOf('…#room=K7Q2XMChess 한 판')).toBe('K7Q2XM');
    expect(
      roomOf('❄ 체스 한 판 해요! 방 번호 K7Q2XM\nhttps://x/#room=K7Q2XM')
    ).toBe('K7Q2XM');
    expect(roomOf('k7q 2xm')).toBe('K7Q2XM');
    expect(roomOf('❄ 체스 한 판 해요! 방 번호 K7Q2XM', true)).toBe('K7Q2XM');
    // 입력 중 (느슨하지 않게): 평범한 낱말로 저절로 들어가지 않음
    expect(roomOf('Thanks!')).toBeNull();
    // 서버로 연결 방 링크도 같은 번호
    expect(roomOf('https://x/i/chess.html#relay=K7Q2XM')).toBe('K7Q2XM');
    expect(roomOf('❄ 체스 한 판 해요! 방 번호 K7Q2XM')).toBeNull();
    expect(roomOf('#room=K7Q')).toBeNull();
  });
});
