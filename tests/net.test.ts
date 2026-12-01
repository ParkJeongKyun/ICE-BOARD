import { describe, expect, it } from 'vitest';
import { decode, encode, isLanIp } from '../src/net/code';
import { CHAT_MAX, parse } from '../src/net/protocol';

const SDP =
  'v=0\r\no=- 46117317 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\na=ice-ufrag:abcd\r\na=ice-pwd:efghijklmnopqrstuvwxyz12\r\na=fingerprint:sha-256 ' +
  'AB:'.repeat(31) +
  'AB\r\na=setup:actpass\r\na=mid:0\r\na=sctp-port:5000\r\na=candidate:1 1 udp 2122260223 192.168.0.10 54321 typ host\r\n';

/** 실제 크롬 SDP 모양 (mDNS 내부 주소 + STUN 외부 주소 + IPv6·TCP는 빠짐) */
const REAL = SDP.replace(
  'a=candidate:1 1 udp 2122260223 192.168.0.10 54321 typ host\r\n',
  'a=candidate:1 1 udp 2113937151 1dd205b7-bb50-4afe-8300-bd38a7aad2da.local 64062 typ host generation 0\r\n' +
    'a=candidate:2 1 udp 1677729535 118.220.1.79 64062 typ srflx raddr 0.0.0.0 rport 0 generation 0\r\n' +
    'a=candidate:3 1 udp 2113939711 fe80::1 50000 typ host generation 0\r\n' +
    'a=candidate:4 1 tcp 1518280447 192.168.0.10 9 typ host tcptype active\r\n'
);
const keyOf = (sdp: string) => ({
  ufrag: sdp.match(/ice-ufrag:(.+)/)![1].trim(),
  pwd: sdp.match(/ice-pwd:(.+)/)![1].trim(),
  fp: sdp.match(/fingerprint:(.+)/)![1].trim(),
  setup: sdp.match(/setup:(.+)/)![1].trim(),
  cands: [
    ...sdp.matchAll(/candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (\w+)/g),
  ].map((m) => `${m[1]} ${m[2]} ${m[3]}`),
});

describe('접속 코드', () => {
  it('연결 정보 → 짧은 코드 → 연결에 필요한 정보가 그대로', async () => {
    const code = await encode('invite', REAL);
    expect(code.startsWith('ICE2I')).toBe(true);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThan(140);
    const back = await decode('invite', code);
    expect(keyOf(back)).toEqual({
      ...keyOf(REAL),
      // 외부 주소부터, 링크 로컬 IPv6·TCP는 빠짐
      cands: [
        '118.220.1.79 64062 srflx',
        '1dd205b7-bb50-4afe-8300-bd38a7aad2da.local 64062 host',
      ],
    });
    expect(back).toContain('m=application 9 UDP/DTLS/SCTP webrtc-datachannel');
  });

  it('코드 뒤에 메신저가 붙인 글·빈칸·줄바꿈·따옴표가 있어도 읽음', async () => {
    const code = await encode('answer', REAL);
    const want = keyOf(await decode('answer', code));
    for (const messy of [
      code + 'ICE BOARD에서 한 판 해요!',
      code + '%20ICE',
      ` "${code.slice(0, 20)}\n${code.slice(20)}" `,
    ])
      expect(keyOf(await decode('answer', messy))).toEqual(want);
  });

  it('IPv6 주소도 담고, 후보가 많아도 외부 주소는 남김', async () => {
    const many = SDP.replace(
      'a=candidate:1 1 udp 2122260223 192.168.0.10 54321 typ host\r\n',
      Array.from(
        { length: 12 },
        (_, k) =>
          `a=candidate:${k + 1} 1 udp 2122260223 10.0.${k}.2 ${40000 + k} typ host\r\n`
      ).join('') +
        'a=candidate:20 1 udp 2122262783 2001:db8::1 50000 typ host\r\n' +
        'a=candidate:21 1 udp 1686052607 2001:db8:0:1::abcd 50001 typ srflx raddr :: rport 0\r\n' +
        'a=candidate:22 1 udp 1677729535 118.220.1.79 64062 typ srflx raddr 0.0.0.0 rport 0\r\n'
    );
    const back = keyOf(await decode('invite', await encode('invite', many)));
    expect(back.cands).toContain('2001:db8:0:1:0:0:0:abcd 50001 srflx');
    expect(back.cands).toContain('118.220.1.79 64062 srflx');
    expect(back.cands.length).toBeLessThanOrEqual(10);
  });

  it('같은 와이파이용 IP를 넣으면 mDNS 후보와 같은 포트로 그 IP 후보가 담김', async () => {
    expect(isLanIp('192.168.0.12')).toBe(true);
    expect(isLanIp('10.1.2.3')).toBe(true);
    expect(isLanIp('172.20.0.5')).toBe(true);
    expect(isLanIp('172.40.0.5')).toBe(false);
    expect(isLanIp('8.8.8.8')).toBe(false);
    expect(isLanIp('192.168.0.300')).toBe(false);
    const back = keyOf(
      await decode('answer', await encode('answer', REAL, '192.168.0.12'))
    );
    expect(back.cands).toContain('192.168.0.12 64062 host');
    // 이상한 IP는 무시
    const plain = keyOf(
      await decode('answer', await encode('answer', REAL, '8.8.8.8'))
    );
    expect(plain.cands.some((c) => c.startsWith('8.8.8.8'))).toBe(false);
  });

  it('담을 수 없는 SDP는 예전 방식 (전체 압축)으로', async () => {
    const odd = SDP.replace('sha-256', 'sha-1');
    const code = await encode('invite', odd);
    expect(code.startsWith('ICE1I')).toBe(true);
    expect(await decode('invite', code)).toBe(odd);
  });

  it('반대 코드·잘린 코드·엉뚱한 글은 이유를 알려 줌', async () => {
    const invite = await encode('invite', REAL);
    await expect(decode('answer', invite)).rejects.toThrow('초대 코드예요');
    await expect(
      decode('invite', await encode('answer', REAL))
    ).rejects.toThrow('응답 코드예요');
    await expect(decode('invite', invite.slice(0, 30))).rejects.toThrow(
      '잘렸거나'
    );
    await expect(decode('invite', 'hello')).rejects.toThrow(
      '접속 코드가 아니에요'
    );
  });
});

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
      (await import('../src/games/chess')).MAX_PLIES,
      (await import('../src/games/janggi')).MAX_PLIES + 2, // 상차림 2수
      (await import('../src/games/baseball')).MAX_PLIES,
      (await import('../src/games/onecard')).MAX_MOVES,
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
    // 응답·초대 코드 링크 속 낱말 (ANSWER 등)을 방 번호로 읽지 않음
    expect(roomOf('#answer=eJxABCDEF', true)).toBeNull();
    expect(roomOf('#answer=eJxABCDEF')).toBeNull();
    expect(roomOf('❄ 체스 한 판 해요! 방 번호 K7Q2XM')).toBeNull();
    expect(roomOf('#room=K7Q')).toBeNull();
  });
});
