import { afterEach, describe, expect, it } from 'vitest';
import {
  diagnose,
  inApp,
  newSid,
  scrub,
  track,
  trackError,
} from '../src/net/telemetry';

const g = globalThis as { gtag?: unknown };
afterEach(() => {
  delete g.gtag;
});
/** GA 대신 받은 이벤트 */
function capture() {
  const got: [string, Record<string, unknown>][] = [];
  g.gtag = (_: string, name: string, p: Record<string, unknown>) =>
    got.push([name, p]);
  return got;
}

describe('버그 추적: 개인정보를 보내지 않음', () => {
  it('GA가 없으면 (로컬·테스트) 아무것도 안 보냄', () => {
    expect(() => track('net_fail', { stage: 'p2p' })).not.toThrow();
  });

  it('정해 둔 이름의 값만 보내고 나머지 (방 번호·이름·주소·후보)는 버림', () => {
    const got = capture();
    track('net_fail', {
      stage: 'p2p',
      reason: 'timeout',
      ms: 1234.6,
      code: '123456',
      name: '홍길동',
      ip: '203.0.113.7',
      candidate: 'candidate:1 1 udp 2122 192.168.0.10 54321 typ host',
      sdp: 'v=0',
    } as never);
    expect(got).toHaveLength(1);
    const [name, p] = got[0];
    expect(name).toBe('net_fail');
    expect(p).toMatchObject({ stage: 'p2p', reason: 'timeout', ms: 1235 });
    for (const k of ['code', 'name', 'ip', 'candidate', 'sdp'])
      expect(p).not.toHaveProperty(k);
    // 판본은 늘 함께
    expect(p).toHaveProperty('net_v');
  });

  it('글 값에서 IP·긴 숫자 (방 번호·포트)·주소의 ?·# 뒤·메일을 지움', () => {
    expect(scrub('from 192.168.0.10 to 8.8.8.8')).toBe('from [ip] to [ip]');
    expect(scrub('fe80::1c2b:3d4e then 2001:db8::1')).not.toMatch(/fe80|db8/);
    expect(scrub('room 123456 port 54321')).toBe('room [n] port [n]');
    expect(scrub('https://board.ice-forensic.com/#join=AbC123xyz failed')).toBe(
      'https://board.ice-forensic.com/ failed'
    );
    expect(scrub('a.js?code=999 x')).toBe('a.js x');
    expect(scrub('mail me@example.com')).toBe('mail [mail]');
    expect(scrub('x'.repeat(300))).toHaveLength(100);
    // 오류 종류·개수 같은 값은 그대로
    expect(scrub('peer-unavailable')).toBe('peer-unavailable');
    expect(scrub('h2s1r0')).toBe('h2s1r0');
  });

  it('연결 진단은 종류·개수만 (주소·포트는 비교만 하고 결과에 없음)', () => {
    const stats = [
      {
        type: 'local-candidate',
        candidateType: 'host',
        address: 'abc.local',
        port: 5000,
      },
      {
        type: 'local-candidate',
        candidateType: 'srflx',
        address: '203.0.113.7',
        port: 40001,
      },
      {
        type: 'local-candidate',
        candidateType: 'srflx',
        address: '203.0.113.7',
        port: 40002,
      },
      {
        type: 'remote-candidate',
        candidateType: 'host',
        address: '10.0.0.2',
        port: 6000,
      },
      {
        type: 'candidate-pair',
        state: 'failed',
        requestsSent: 5,
        responsesReceived: 0,
      },
      {
        type: 'candidate-pair',
        state: 'waiting',
        requestsSent: 3,
        responsesReceived: 0,
      },
    ];
    const d = diagnose(stats);
    expect(d).toEqual({
      cand_local: 'h1s2r0',
      cand_remote: 'h1s0r0',
      nat: 'symmetric',
      pairs: '2/0',
      checks: '8/0',
    });
    const text = JSON.stringify(d);
    for (const bad of ['203.0', '10.0', '.local', '40001', '5000'])
      expect(text).not.toContain(bad);
  });

  it('NAT 종류: 외부 주소 포트가 하나면 cone, 외부 주소를 못 알아내면 none', () => {
    expect(
      diagnose([
        {
          type: 'local-candidate',
          candidateType: 'srflx',
          address: 'a',
          port: 1,
        },
      ]).nat
    ).toBe('cone');
    expect(
      diagnose([{ type: 'local-candidate', candidateType: 'host', port: 1 }])
        .nat
    ).toBe('none');
    expect(diagnose([]).nat).toBe('unknown');
  });

  it('앱 안 브라우저 알아보기', () => {
    expect(inApp('Mozilla/5.0 ... KAKAOTALK 10.4.5')).toBe('kakaotalk');
    expect(inApp('Mozilla/5.0 ... Instagram 300.0')).toBe('instagram');
    expect(inApp('Mozilla/5.0 (Linux; Android 14; wv) Chrome/120')).toBe(
      'other'
    );
    expect(inApp('Mozilla/5.0 (iPhone) Safari/604.1')).toBeNull();
  });

  it('연결 번호는 8자리 16진수 (방 번호와 상관없는 무작위)', () => {
    expect(newSid()).toMatch(/^[0-9a-f]{8}$/);
    expect(newSid()).not.toBe(newSid());
  });

  it('화면 오류: 글은 지우고, 코드 자리는 파일 이름:줄만, 같은 오류는 한 번', () => {
    const got = capture();
    const e = new Error(
      'Failed to fetch https://x.test/a.js#join=SECRET 1234567'
    );
    e.stack = `Error: x\n    at f (https://board.ice-forensic.com/assets/Room-AbC12.js:3:120)`;
    trackError('render', e);
    trackError('render', e);
    expect(got).toHaveLength(1);
    const p = got[0][1];
    expect(p.reason).toBe('render');
    expect(p.where).toBe('Room-AbC12.js:3');
    expect(String(p.msg)).not.toMatch(/SECRET|1234567/);
  });
});
