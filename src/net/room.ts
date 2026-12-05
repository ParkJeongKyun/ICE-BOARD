/*
 * 방 번호로 연결 (일반적인 웹 P2P): 시그널링 서버 + STUN, 중계 서버 (TURN)는 쓰지 않음
 * - 시그널링: PeerJS 공개 서버 (0.peerjs.com, 무료·가입 없음)가 처음 연결 정보만 전해 줌, 게임 내용은 브라우저끼리 직접 (WebRTC 데이터 채널)
 * - 방장: 방 번호 6자리로 서버에 이름을 올려 두고 기다림 → 상대가 그 번호로 두드리면 연결
 * - 연결 정보는 찾는 대로 바로바로 주고받아 (trickle ICE) 두 쪽이 동시에 길을 뚫음 (사람이 코드를 나르며 생기던 엇갈림 없음)
 * - 연결된 뒤에도 서버와 방 번호는 붙잡아 둠: 잠깐 끊기면 (메신저에 다녀옴·와이파이↔LTE) 저절로 다시 이음
 *   상대가 같은 방 번호로 다시 두드리고 (처음 받은 표 token으로 같은 사람인지 확인), 방장은 새 연결로 바꿔 끼움
 *   다시 이어지면 대전 화면이 인사를 다시 보내 방장 기록으로 판을 맞춤 (session.ts)
 *   일부러 나가면 작별 (BYE)을 보내 상대가 기다리지 않게
 * PeerJS (MIT)는 연결 화면에 들어올 때만 불러옴
 */
import type { DataConnection, Peer } from 'peerjs';
import { RTC_CONFIG, type Conn, type LinkState } from './conn';
import { parse, type Msg } from './protocol';
import { L } from '../ui/i18n';
import { routeOf } from '../ui/match/route';
import { env, newSid, pcDiag, stopwatch, track } from './telemetry';

/** 방 번호 글자 (헷갈리는 0·O·1·I·L 뺌) */
const ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_LEN = 6;
/** 공개 서버의 다른 앱 이름과 겹치지 않게 */
const PREFIX = 'ice-board-0x1ce-';
/** 상대가 들어온 뒤 이 안에 열리지 않으면 실패 (두 쪽 다 화면에 있으니 길이 있으면 몇 초면 열림) */
const OPEN_MS = 30_000;
/** 끊긴 뒤 이만큼은 다시 이어 보다가 포기 (메신저에 다녀오는 사이를 넉넉히) */
const RESUME_MS = 180_000;
/** 다시 잇기 한 번의 기다림 (안 열리면 버리고 또 시도) */
const TRY_MS = 10_000;
/** 연결이 흔들린 (disconnected) 뒤 이만큼 안 돌아오면 끊긴 것으로 보고 새로 이음 */
const GRACE_MS = 6_000;
/** 일부러 나갈 때 보내는 작별 (게임 메시지가 아니라 연결 층의 신호) */
const BYE = '\u0000bye';

export const newRoomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(ROOM_LEN)),
    (b) => ALPHA[b % ALPHA.length]
  ).join('');
/** 넣은 글에서 방 번호만 (링크면 # 뒤, 소문자·빈칸 정리), 아니면 null */
/** loose: 공유한 글을 통째로 넣고 [들어가기]를 누름 → 글 속 여섯 자리 낱말도 찾음 (입력 중 저절로 들어가기엔 쓰지 않음) */
export function roomOf(text: string, loose = false) {
  const ok = (raw: string) =>
    raw.length === ROOM_LEN && [...raw].every((c) => ALPHA.includes(c));
  // 링크 뒤에 메신저가 글을 바로 붙여도 (…#room=K7Q2XMChess) 여섯 자리만
  const m = text.match(new RegExp(`#room=([A-Za-z0-9]{${ROOM_LEN}})`));
  const raw = (m ? m[1] : text).replace(/[\s-]/g, '').toUpperCase();
  if (ok(raw)) return raw;
  // 초대·응답 코드 링크 (#join= #answer=)는 방 번호가 아님 (코드 속 여섯 글자를 방 번호로 읽지 않게)
  if (!loose || /#(join|answer)=/.test(text)) return null;
  // 공유한 글을 통째로 붙여 넣음 ('방 번호 K7Q2XM' 등): 글 속의 여섯 자리 낱말
  for (const w of text.toUpperCase().match(/[A-Z0-9]+/g) ?? [])
    if (ok(w)) return w;
  return null;
}

/** 서버·방 문제를 사람 말로 */
function why(type: string) {
  if (type === 'peer-unavailable')
    return L(
      '방을 찾지 못했어요. 방 번호를 확인하거나 방장에게 새 방을 만들어 달라고 해 주세요',
      'Room not found. Check the room code or ask the host to create a new room.'
    );
  if (type === 'browser-incompatible')
    return L(
      '이 브라우저에서는 직접 연결을 쓸 수 없어요. 다른 브라우저로 열어 주세요',
      "This browser doesn't support direct connections. Please open it in another browser."
    );
  return L(
    '연결 서버에 닿지 못했어요. 잠시 뒤 다시 하거나 아래 [코드로 연결]을 써 주세요',
    "Couldn't reach the connection server. Try again later or use [Connect with codes] below."
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 버그 추적에 보내는 공통 값 */
const base = (role: 'host' | 'guest', sid: string | null) => ({
  role,
  mode: 'room',
  sid,
  ...env(),
});

/** 서버에 이 안에 붙지 못하면 포기 (막힌 망에서 PeerJS는 아무 소식 없이 기다리기만 함) */
const SERVER_MS = 15_000;
/** 서버와의 잠깐 끊김 (다시 붙으면 되는 것): 방을 실패로 보지 않음 */
const BLIP = new Set([
  'network',
  'socket-error',
  'socket-closed',
  'disconnected',
]);

async function makePeer(id?: string): Promise<Peer> {
  const { Peer } = await import('peerjs');
  const peer = id
    ? new Peer(id, { config: RTC_CONFIG, debug: 0 })
    : new Peer({ config: RTC_CONFIG, debug: 0 });
  try {
    await new Promise<void>((done, fail) => {
      const t = setTimeout(() => fail({ type: 'timeout' }), SERVER_MS);
      peer.once('open', () => {
        clearTimeout(t);
        done();
      });
      peer.once('error', (e) => {
        clearTimeout(t);
        fail(e);
      });
    });
  } catch (e) {
    peer.destroy();
    throw e;
  }
  return peer;
}

export class RoomLink implements Conn {
  state: LinkState = 'waiting';
  onState: (s: LinkState) => void = () => {};
  /** 서버·방 문제 (사람 말), 없으면 null */
  problem: string | null = null;
  private conn: DataConnection | null = null;
  /** 마지막 브라우저 연결 (실패하면 PeerJS가 지워 버려서, 안 된 이유를 보여 줄 수 있게 따로 쥠) */
  private lastPc: RTCPeerConnection | null = null;
  private inbox: Msg[] = [];
  private handler: ((m: Msg) => void) | null = null;
  /** 한 번이라도 열렸는지 (그 뒤 끊기면 다시 잇기) */
  private opened = false;
  /** 같은 상대인지 알아보는 표 (상대가 만들어 처음 연결에 실어 보냄) */
  private token: string | null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** 다시 잇기 마감 (처음 끊긴 때부터 한 번만 셈) */
  private deadline: ReturnType<typeof setTimeout> | undefined;
  /** 이번 끊김에서 다시 두드린 횟수 (처음은 바로, 그 뒤는 간격을 두고) */
  private tries = 0;
  /** 흔들림 기다림 */
  private grace: ReturnType<typeof setTimeout> | undefined;
  /** 서버에 다시 붙기: 기다림 (1, 2, 4 … 15초) */
  private backoff = 1000;
  private again: ReturnType<typeof setTimeout> | undefined;
  /** 버그 추적: 연결 한 번의 무작위 번호 (상대가 만들어 처음 연결에 실어 보냄, 두 쪽 기록을 잇기용) */
  private sid: string | null;
  /** 버그 추적: 지금 연결 시도·끊김이 시작된 때부터 잰 시계 */
  private clock = stopwatch();
  private dropClock: (() => { ms: number; hidden_ms: number }) | null = null;

  private constructor(
    private peer: Peer,
    /** 방장이면 방 번호 */
    readonly code: string | null,
    /** 상대면 들어갈 방 번호 */
    private room: string | null = null
  ) {
    this.token = room ? newRoomCode() + newRoomCode() : null;
    this.sid = room ? newSid() : null;
    // 시험 (nat-lab/smoke.mjs)이 연결을 일부러 끊어 볼 수 있게: 시험이 이 배열을 만들어 둔 때만
    (globalThis as { __iceLinks?: RoomLink[] }).__iceLinks?.push(this);
    peer.on('error', (e) => {
      // 열린 뒤의 서버 문제는 다시 잇기가 맡음
      if (this.opened) return;
      const type = (e as { type?: string }).type ?? '';
      // 서버와 잠깐 끊긴 것은 다시 붙으면 됨 (휴대폰이 공유하러 메신저에 다녀오는 사이 흔함)
      if (BLIP.has(type)) return;
      // 상대 쪽: 연결 중 생긴 브라우저 연결 문제는 시간 초과로 판단 (방장은 다시 기다림)
      if (type === 'webrtc' || type === 'negotiation-failed') return;
      this.problem = why(type);
      track('net_fail', {
        ...this.base(),
        stage: 'room',
        reason: type || 'unknown',
        ...this.clock(),
      });
      this.set('failed');
    });
    // 서버와 끊기면 조금씩 더 기다렸다 다시 붙음 (방 번호 유지, 대전 중에도: 다시 잇기에 필요)
    peer.on('disconnected', () => this.rejoin());
    peer.on('open', () => {
      this.backoff = 1000;
      // 상대: 서버에 다시 붙었고 끊긴 채면 바로 다시 두드림
      if (this.room && this.state === 'unstable' && !this.conn) this.retry();
    });
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('pagehide', this.farewell);
  }

  private base() {
    return base(this.code ? 'host' : 'guest', this.sid);
  }

  /** 버그 추적: 이 연결의 진단 (후보·NAT·연결 확인 수, 열렸으면 경로)과 함께 이벤트 */
  private async report(
    name: 'net_open' | 'net_fail',
    c: DataConnection,
    extra: Record<string, string | number | null>
  ) {
    const pc = c.peerConnection ?? this.lastPc;
    const time = this.clock();
    const [diag, route] = await Promise.all([
      pcDiag(pc),
      name === 'net_open' && pc ? routeOf(pc).catch(() => null) : null,
    ]);
    track(name, {
      ...this.base(),
      ...extra,
      ...diag,
      ...time,
      route: route?.kind ?? null,
      rtt: route?.rtt ?? null,
    });
  }

  private get done() {
    return this.state === 'closed' || this.state === 'failed';
  }

  private rejoin() {
    if (this.done || this.peer.destroyed) return;
    clearTimeout(this.again);
    this.again = setTimeout(() => {
      if (this.peer.disconnected && !this.peer.destroyed && !this.done)
        this.peer.reconnect();
    }, this.backoff);
    this.backoff = Math.min(15_000, this.backoff * 2);
  }
  /** 망이 돌아오거나 화면으로 돌아오면 바로 다시 붙음 (끊긴 대전이면 바로 다시 이음) */
  private wake = () => {
    if (document.visibilityState === 'hidden' || this.done) return;
    if (this.peer.disconnected && !this.peer.destroyed) {
      this.backoff = 1000;
      clearTimeout(this.again);
      this.peer.reconnect();
    } else if (this.room && this.state === 'unstable' && !this.conn)
      this.retry();
  };
  /** 창을 닫거나 다른 주소로 가면 작별 (상대가 3분 기다리지 않게) */
  private farewell = () => {
    if (this.conn?.open) this.conn.send(BYE);
  };

  get pc() {
    return this.conn?.peerConnection ?? this.lastPc;
  }

  /** 방장: 방을 만들고 (번호가 겹치면 다른 번호로) 상대를 기다림 */
  static async host(): Promise<RoomLink> {
    for (let k = 0; ; k++) {
      const code = newRoomCode();
      try {
        const link = new RoomLink(await makePeer(PREFIX + code), code);
        link.peer.on('connection', (c) => link.incoming(c));
        return link;
      } catch (e) {
        const type = (e as { type?: string }).type ?? '';
        if (type !== 'unavailable-id' || k >= 4) {
          track('net_fail', {
            ...base('host', null),
            stage: 'server',
            reason: type || 'unknown',
          });
          throw new Error(why(type));
        }
      }
    }
  }

  /** 상대: 방 번호로 들어감 */
  static async join(code: string): Promise<RoomLink> {
    let peer: Peer;
    const time = stopwatch();
    try {
      peer = await makePeer();
    } catch (e) {
      const type = (e as { type?: string }).type ?? '';
      track('net_fail', {
        ...base('guest', null),
        stage: 'server',
        reason: type || 'unknown',
        ...time(),
      });
      throw new Error(why(type));
    }
    const link = new RoomLink(peer, null, code);
    link.use(link.dial());
    return link;
  }

  /** 상대: 방장에게 데이터 연결을 걺 (표를 실어) */
  private dial() {
    return this.peer.connect(PREFIX + this.room, {
      reliable: true,
      serialization: 'raw',
      metadata: { token: this.token, sid: this.sid },
    });
  }

  /** 방장: 들어온 연결 */
  private incoming(c: DataConnection) {
    if (this.done) return void c.close();
    const token = (c.metadata as { token?: unknown } | undefined)?.token;
    if (!this.opened) {
      // 아직 이어지는 중이던 (안 될) 연결이면 새 것으로 바꿈 (상대가 다시 들어온 것)
      this.conn?.close();
      this.token = typeof token === 'string' ? token : null;
      // 버그 추적 번호: 상대가 보낸 것 (8자리 16진수만, 아니면 없음)
      const sid = (c.metadata as { sid?: unknown } | undefined)?.sid;
      this.sid =
        typeof sid === 'string' && /^[0-9a-f]{8}$/.test(sid) ? sid : null;
      return this.use(c);
    }
    // 대전 중: 같은 상대가 다시 이으러 온 것만 받음 (옛 연결은 버림), 다른 사람은 돌려보냄
    if (!this.token || token !== this.token) return void c.close();
    const old = this.conn;
    this.conn = null;
    old?.close();
    // 방장 쪽은 아직 '열림'이었을 수 있음: 흔들림으로 두고 마감을 걸어 둠
    // (이 연결이 안 열리면 마감에 끊김으로, 열리면 열림으로 돌아오며 대전 화면이 인사를 다시 보냄)
    this.set('unstable');
    if (this.deadline === undefined)
      this.deadline = setTimeout(() => {
        if (this.state === 'unstable') this.set('closed');
      }, RESUME_MS);
    this.use(c);
  }

  /** 상대: 끊긴 뒤 다시 두드리기 (마감 전까지) */
  private retry() {
    if (this.done || !this.room || this.conn) return;
    // 서버에 붙어 있지 않으면 붙은 뒤에 (open에서 다시 부름)
    if (this.peer.disconnected) return this.wake();
    this.use(this.dial());
  }

  private use(c: DataConnection) {
    this.conn = c;
    const keep = () => {
      if (c.peerConnection) this.lastPc = c.peerConnection;
    };
    keep();
    c.on('iceStateChanged', keep);
    const resuming = this.opened;
    if (!resuming) {
      this.set('connecting');
      this.clock = stopwatch();
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => {
        if (this.conn !== c || c.open) return;
        if (resuming) {
          // 이번 시도는 버리고 잠깐 뒤 또 (방장은 상대가 다시 오기를 기다림)
          this.conn = null;
          c.close();
          this.redial();
          return;
        }
        // 방장은 방을 그대로 열어 두고 다시 기다림 (상대가 다시 들어올 수 있게), 상대는 실패
        void this.report('net_fail', c, { stage: 'p2p', reason: 'timeout' });
        if (this.code) this.backToWaiting(c);
        else this.set('failed');
      },
      resuming ? TRY_MS : OPEN_MS
    );
    c.on('open', () => {
      if (this.conn !== c) return;
      // 버그 추적: 처음 열림은 연결 진단과 함께, 끊긴 뒤 다시 열림은 걸린 시간
      if (!this.opened) void this.report('net_open', c, {});
      else if (this.dropClock) {
        track('net_resume', { ...this.base(), ok: true, ...this.dropClock() });
        this.dropClock = null;
      }
      this.opened = true;
      clearTimeout(this.timer);
      clearTimeout(this.deadline);
      this.deadline = undefined;
      this.tries = 0;
      clearTimeout(this.grace);
      this.set('open');
      const pc = c.peerConnection;
      pc?.addEventListener('connectionstatechange', () => {
        if (this.conn !== c) return;
        const s = pc.connectionState;
        if (s === 'failed') this.lost(c, 'ice-failed');
        else if (s === 'disconnected') {
          // 흔들림: 잠깐은 저절로 돌아오기를 기다리고, 안 돌아오면 새로 이음
          this.set('unstable');
          clearTimeout(this.grace);
          this.grace = setTimeout(() => this.lost(c, 'disconnected'), GRACE_MS);
        } else if (s === 'connected') {
          clearTimeout(this.grace);
          this.set('open');
        }
      });
    });
    c.on('data', (d) => {
      if (this.conn !== c) return;
      if (d === BYE) {
        // 상대가 나감: 기다리지 않고 끝
        this.conn = null;
        this.set('closed');
        return;
      }
      const m = typeof d === 'string' ? parse(d) : null;
      if (!m) return;
      if (this.handler) this.handler(m);
      else this.inbox.push(m);
    });
    c.on('close', () => {
      if (this.conn !== c) return;
      // 대전 중 끊김: 다시 잇기, 방장 쪽 이어지는 중이던 연결이 닫힌 것은 끊김이 아님
      if (this.opened) this.lost(c, 'closed');
      else if (!this.code) this.set('closed');
    });
    c.on('error', () => {
      if (this.conn !== c) return;
      if (this.opened) return this.lost(c, 'error');
      void this.report('net_fail', c, { stage: 'p2p', reason: 'conn-error' });
      // 방장: 이 상대와는 안 됐으니 바로 다시 기다림, 상대: 실패
      if (this.code) this.backToWaiting(c);
      else this.set('failed');
    });
  }

  /**
   * 대전 중 끊김 (다시 잇는 연결이 안 열리고 닫힌 것도): 흔들림으로 두고 다시 이음
   * 상대는 다시 두드리고 방장은 기다림, 처음 끊긴 때부터 마감이 지나면 끊김
   */
  private lost(c: DataConnection, reason: string) {
    if (this.conn !== c || this.done) return;
    this.conn = null;
    clearTimeout(this.grace);
    clearTimeout(this.timer);
    c.close();
    this.set('unstable');
    if (this.deadline === undefined) {
      // 버그 추적: 이번 끊김의 처음 (다시 이어지면 net_resume ok, 마감이 지나면 ok 아님)
      this.dropClock = stopwatch();
      track('net_drop', { ...this.base(), reason });
      this.deadline = setTimeout(() => {
        if (this.state !== 'unstable') return;
        if (this.dropClock)
          track('net_resume', {
            ...this.base(),
            ok: false,
            tries: this.tries,
            ...this.dropClock(),
          });
        this.dropClock = null;
        this.set('closed');
      }, RESUME_MS);
    }
    this.redial();
  }

  /** 상대: 다시 두드리기 예약 (처음은 바로, 그 뒤는 2초 간격: 방장이 없을 때 서버를 쉬지 않고 두드리지 않게) */
  private redial() {
    if (!this.room || this.done) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.retry(), this.tries++ === 0 ? 0 : 2000);
  }

  /** 방장: 이어지지 않은 연결을 버리고 방을 연 채 다시 기다림 */
  private backToWaiting(c: DataConnection) {
    clearTimeout(this.timer);
    c.close();
    if (this.conn === c) this.conn = null;
    if (this.done) return;
    this.state = 'waiting';
    this.onState('waiting');
  }

  private set(s: LinkState) {
    // 끊긴 뒤에는 다시 열리지 않음 (그 뒤 다시 연결은 새 방으로)
    if (this.state === s || this.done) return;
    this.state = s;
    this.onState(s);
    if (this.done) this.cleanup();
  }

  /** 끝나면 타이머·듣기를 치움 (서버 연결은 close에서) */
  private cleanup() {
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    clearTimeout(this.grace);
    clearTimeout(this.again);
    removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    removeEventListener('pagehide', this.farewell);
  }

  listen(fn: ((m: Msg) => void) | null) {
    this.handler = fn;
    if (!fn) return;
    const old = this.inbox;
    this.inbox = [];
    old.forEach(fn);
  }

  send(m: Msg) {
    if (this.conn?.open) this.conn.send(JSON.stringify(m));
  }

  close() {
    const c = this.conn;
    // 버그 추적: 이어지는 중에 그만둠 (사람이 기다리다 나간 것도 실패로 셈, 닫기 전에 진단을 잼)
    const report =
      c && !this.opened && this.state === 'connecting'
        ? this.report('net_fail', c, { stage: 'p2p', reason: 'abandoned' })
        : null;
    this.conn = null;
    this.state = 'closed';
    this.cleanup();
    // 작별을 보낸 뒤 잠깐 있다 닫음 (바로 닫으면 보낼 것이 버려짐)
    if (c?.open) c.send(BYE);
    // 진단 (연결 통계)을 다 읽은 뒤에 닫음 (먼저 닫으면 통계가 비어 버림), 오래 걸려도 1초 안에
    const shut = () =>
      setTimeout(
        () => {
          c?.close();
          this.peer.destroy();
        },
        c?.open ? 150 : 0
      );
    if (report) void Promise.race([report, sleep(1000)]).finally(shut);
    else shut();
  }
}
