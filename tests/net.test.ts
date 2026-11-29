import { describe, expect, it } from 'vitest';
import { decode, encode } from '../src/net/code';
import { parse } from '../src/net/protocol';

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
    expect(parse('{"t":"emote","id":"GG"}')).toEqual({ t: 'emote', id: 'GG' });
    expect(parse('{"t":"emote","id":"<script>"}')).toBeNull();
    expect(parse('not json')).toBeNull();
    expect(
      parse('{"t":"hello","v":1,"name":"' + 'a'.repeat(50) + '"}')
    ).toEqual({ t: 'hello', v: 1, name: 'a'.repeat(16) });
  });
});
