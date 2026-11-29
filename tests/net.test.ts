import { describe, expect, it } from 'vitest';
import { decode, encode } from '../src/net/code';
import { parse } from '../src/net/protocol';

const SDP =
  'v=0\r\no=- 46117317 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\na=group:BUNDLE 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nc=IN IP4 0.0.0.0\r\na=ice-ufrag:abcd\r\na=ice-pwd:efghijklmnopqrstuvwxyz12\r\na=fingerprint:sha-256 ' +
  'AB:'.repeat(31) +
  'AB\r\na=setup:actpass\r\na=mid:0\r\na=sctp-port:5000\r\na=candidate:1 1 udp 2122260223 192.168.0.10 54321 typ host\r\n';

describe('접속 코드', () => {
  it('연결 정보 → 코드 → 연결 정보 (원래보다 짧음)', async () => {
    const code = await encode('invite', SDP);
    expect(code.startsWith('ICE1I')).toBe(true);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThan(SDP.length);
    expect(await decode('invite', code)).toBe(SDP);
  });

  it('붙여 넣다 섞인 빈칸·줄바꿈·따옴표는 무시', async () => {
    const code = await encode('answer', SDP);
    const messy = ` "${code.slice(0, 20)}\n${code.slice(20)}" `;
    expect(await decode('answer', messy)).toBe(SDP);
  });

  it('반대 코드·잘린 코드·엉뚱한 글은 이유를 알려 줌', async () => {
    const invite = await encode('invite', SDP);
    await expect(decode('answer', invite)).rejects.toThrow('초대 코드예요');
    await expect(decode('invite', await encode('answer', SDP))).rejects.toThrow(
      '응답 코드예요'
    );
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
