/*
 * 서버로 연결 (net/relay.ts): 가짜 웹소켓 + 중계 서버 (relay/src/index.ts와 같은 규칙)를 메모리에 두고
 * 방 만들기·들어가기·메시지·끊김 뒤 다시 잇기·작별·마감을 네트워크 없이 확인
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Msg } from '../src/net/protocol';
import type { RelayLink as RelayLinkT } from '../src/net/relay';

const HI = '\u0000hi';
const OPEN = '\u0000open';
const GONE = '\u0000gone';
const BYE = '\u0000bye';

type Role = 'host' | 'guest';
type Room = {
  host: string;
  guest: string | null;
  met: boolean;
  socks: Map<Role, FakeWS>;
};
/** 메모리 중계 서버: 방 번호 → 자리·연결 */
const rooms = new Map<string, Room>();

class FakeWS {
  static readonly OPEN = 1;
  static all: FakeWS[] = [];
  readyState = 0;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  code: string;
  role: Role;
  token: string;
  constructor(url: string) {
    const u = new URL(url);
    this.code = u.pathname.split('/').pop()!;
    this.role = u.searchParams.get('role') as Role;
    this.token = u.searchParams.get('token')!;
    FakeWS.all.push(this);
    setTimeout(() => this.accept(), 0);
  }
  private room() {
    return rooms.get(this.code);
  }
  /** 서버가 받아들이기 (relay/src/index.ts의 Room.fetch와 같은 규칙) */
  private accept() {
    let r = this.room();
    if (this.role === 'host') {
      if (r && r.host !== this.token) return this.drop(4009);
      if (!r)
        rooms.set(
          this.code,
          (r = { host: this.token, guest: null, met: false, socks: new Map() })
        );
    } else {
      if (!r) return this.drop(4004);
      if (r.guest && r.guest !== this.token) return this.drop(4010);
      r.guest = this.token;
    }
    this.readyState = 1;
    const old = r.socks.get(this.role);
    r.socks.set(this.role, this);
    if (old) old.drop(4000);
    this.onmessage?.({ data: HI });
    if (r.socks.size === 2) {
      r.met = true;
      for (const s of r.socks.values()) s.onmessage?.({ data: OPEN });
    }
  }
  private other() {
    return this.room()?.socks.get(this.role === 'host' ? 'guest' : 'host');
  }
  send(d: string) {
    if (this.readyState !== 1 || d === '\u0000ping') return;
    this.other()?.onmessage?.({ data: d });
    if (d === BYE) rooms.delete(this.code);
  }
  /** 이 쪽이 닫음 */
  close(code = 1000) {
    if (this.readyState === 3) return;
    this.left(code);
  }
  /** 서버·망 쪽에서 끊김 */
  drop(code = 1006) {
    if (this.readyState === 3) return;
    this.left(code);
  }
  private left(code: number) {
    this.readyState = 3;
    const r = this.room();
    if (r?.socks.get(this.role) === this) {
      r.socks.delete(this.role);
      if (code === 1000 && !r.met) {
        if (this.role === 'host') rooms.delete(this.code);
        else r.guest = null;
      } else if (code !== 4000) this.other()?.onmessage?.({ data: GONE });
    }
    this.onclose?.({ code });
  }
}

let RelayLink: typeof RelayLinkT;
beforeAll(async () => {
  vi.stubEnv('VITE_RELAY_URL', 'wss://relay.test');
  vi.stubGlobal('WebSocket', FakeWS);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('removeEventListener', () => {});
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    documentElement: {},
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  ({ RelayLink } = await import('../src/net/relay'));
});
afterEach(() => {
  vi.useRealTimers();
  rooms.clear();
  FakeWS.all = [];
});

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const sockOf = (l: RelayLinkT) => (l as unknown as { ws: FakeWS | null }).ws;
const chat = (text: string): Msg => ({ t: 'chat', text });

async function pair() {
  const host = await RelayLink.host();
  const guest = await RelayLink.join(host.code!);
  await tick();
  return { host, guest };
}

describe('서버로 연결', () => {
  it('방장이 만든 방에 상대가 들어오면 둘 다 열리고, 듣기 전에 온 메시지도 받음', async () => {
    const host = await RelayLink.host();
    expect(host.state).toBe('waiting');
    expect(host.code).toMatch(/^[2-9A-Z]{6}$/);
    const guest = await RelayLink.join(host.code!);
    await tick();
    expect([host.state, guest.state]).toEqual(['open', 'open']);
    guest.send(chat('안녕'));
    const got: Msg[] = [];
    host.listen((m) => got.push(m));
    host.send(chat('반가워'));
    const back: Msg[] = [];
    guest.listen((m) => back.push(m));
    expect(got).toEqual([chat('안녕')]);
    expect(back).toEqual([chat('반가워')]);
  });

  it('없는 방은 이유와 함께 실패, 이미 찬 방도', async () => {
    await expect(RelayLink.join('K7Q2XM')).rejects.toThrow(
      /방을 찾지 못했어요|Room not found/
    );
    const { host } = await pair();
    await expect(RelayLink.join(host.code!)).rejects.toThrow(
      /다른 사람|Someone else/
    );
  });

  it('상대 연결이 끊기면 둘 다 흔들림, 저절로 다시 들어가 열림', async () => {
    const { host, guest } = await pair();
    sockOf(guest)!.drop();
    expect(guest.state).toBe('unstable');
    expect(host.state).toBe('unstable');
    await tick(20);
    expect([host.state, guest.state]).toEqual(['open', 'open']);
    const got: Msg[] = [];
    host.listen((m) => got.push(m));
    guest.send(chat('돌아왔어'));
    expect(got).toEqual([chat('돌아왔어')]);
  });

  it('나가면 상대는 바로 끊김 (기다리지 않음), 방도 사라짐', async () => {
    const { host, guest } = await pair();
    const code = host.code!;
    host.close();
    expect(guest.state).toBe('closed');
    expect(rooms.has(code)).toBe(false);
  });

  it('만나기 전에 방장이 그만두면 방 번호가 풀림', async () => {
    const host = await RelayLink.host();
    const code = host.code!;
    host.close();
    expect(rooms.has(code)).toBe(false);
  });

  it('상대가 3분 안에 돌아오지 않으면 끊김', async () => {
    const { host, guest } = await pair();
    vi.useFakeTimers();
    // 상대는 창을 닫음 (작별 없이): 방장은 흔들림으로 기다림
    (guest as unknown as { cleanup(): void }).cleanup();
    sockOf(guest)!.onclose = null;
    sockOf(guest)!.drop();
    expect(host.state).toBe('unstable');
    vi.advanceTimersByTime(179_000);
    expect(host.state).toBe('unstable');
    vi.advanceTimersByTime(2_000);
    expect(host.state).toBe('closed');
  });

  it('보낼 수 없을 때 (흔들림) 보낸 것은 버림', async () => {
    const { host, guest } = await pair();
    sockOf(guest)!.drop();
    const got: Msg[] = [];
    host.listen((m) => got.push(m));
    guest.send(chat('사라짐'));
    expect(got).toEqual([]);
  });
});
