/*
 * 서버로 연결: 게임 메시지를 중계 서버 (relay/, Cloudflare Workers + Durable Objects)를 거쳐 주고받음
 * - P2P 연결 (room.ts)이 막히는 망 (회사·학교·일부 휴대폰 데이터)에서도 웹소켓 하나면 됨
 * - 방장: 방 번호 6자리로 서버에 방을 만들고 기다림 → 상대가 그 번호로 들어오면 서버가 둘을 이어 줌 (open)
 * - 끊기면 같은 표 (token)로 다시 들어가 이어 둠 (서버가 같은 사람인지 확인), 다시 열리면 대전 화면이 인사를 다시 보내 판을 맞춤
 * - 서버는 메시지를 저장하지 않고 건네주기만, 일부러 나가면 작별 (bye)로 방을 지움
 */
import type { Conn, LinkState } from './conn';
import { parse, type Msg } from './protocol';
import { newRoomCode } from './room';
import { L } from '../ui/i18n';
import { env, newSid, stopwatch, track } from './telemetry';

/** 중계 서버 주소 (빌드 때 VITE_RELAY_URL, 개발 서버는 로컬 wrangler dev) */
export const RELAY_URL: string =
  import.meta.env.VITE_RELAY_URL ||
  (import.meta.env.DEV ? `ws://${location.hostname}:8787` : '');

/** 상대가 들어온 뒤 이 안에 이어지지 않으면 실패 */
const OPEN_MS = 30_000;
/** 끊긴 뒤 이만큼은 다시 이어 보다가 포기 (P2P 연결과 같음) */
const RESUME_MS = 180_000;
/** 서버에 이 안에 들어가지 못하면 실패 */
const SERVER_MS = 15_000;
/** 살아 있는지 보기 간격 · 답이 이만큼 없으면 끊긴 것으로 보고 다시 이음 */
const PING_MS = 15_000;
const DEAD_MS = 35_000;

/** 서버·상대 신호 (게임 메시지와 섞이지 않게 \u0000으로 시작) */
const HI = '\u0000hi';
const OPEN = '\u0000open';
const GONE = '\u0000gone';
const BYE = '\u0000bye';
const PING = '\u0000ping';
const PONG = '\u0000pong';

/** 서버가 들여보내지 않은 이유 (닫는 번호) */
function why(code: number) {
  if (code === 4004)
    return L(
      '방을 찾지 못했어요. 방 번호와 연결 방식 (P2P·서버)을 확인해 주세요',
      'Room not found. Check the room code and the connection type (P2P / server).'
    );
  if (code === 4010)
    return L(
      '이미 다른 사람이 들어간 방이에요',
      'Someone else has already joined this room.'
    );
  return L(
    '중계 서버에 닿지 못했어요. 잠시 뒤 다시 하거나 P2P 연결을 써 주세요',
    "Couldn't reach the relay server. Try again later or use P2P."
  );
}

const base = (role: 'host' | 'guest', sid: string | null) => ({
  role,
  mode: 'server',
  sid,
  ...env(),
});

/** 서버에 들어감: 들어가면 (hi) 웹소켓, 못 들어가면 닫는 번호와 함께 실패 */
function enter(room: string, role: 'host' | 'guest', token: string) {
  return new Promise<WebSocket>((done, fail) => {
    if (!RELAY_URL) return fail({ code: 0 });
    let ws: WebSocket;
    try {
      ws = new WebSocket(
        `${RELAY_URL}/room/${room}?role=${role}&token=${token}`
      );
    } catch {
      return fail({ code: 0 });
    }
    const t = setTimeout(() => {
      ws.close();
      fail({ code: 0 });
    }, SERVER_MS);
    ws.onmessage = (e) => {
      if (e.data !== HI) return;
      clearTimeout(t);
      ws.onmessage = ws.onclose = null;
      done(ws);
    };
    ws.onclose = (e) => {
      clearTimeout(t);
      fail({ code: e.code });
    };
  });
}

export class RelayLink implements Conn {
  state: LinkState = 'waiting';
  onState: (s: LinkState) => void = () => {};
  /** 서버·방 문제 (사람 말), 없으면 null */
  problem: string | null = null;
  readonly pc = null;
  readonly via = 'server';
  /** 서버까지 왕복 시간 (ms) */
  rtt: number | null = null;
  private ws: WebSocket | null = null;
  private inbox: Msg[] = [];
  private handler: ((m: Msg) => void) | null = null;
  private opened = false;
  private role: 'host' | 'guest';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private deadline: ReturnType<typeof setTimeout> | undefined;
  private pinger: ReturnType<typeof setInterval> | undefined;
  private pingAt = 0;
  private lastPong = 0;
  /** 다시 들어가기 기다림 (1, 2, 4 … 8초) */
  private backoff = 1000;
  private entering = false;
  private tries = 0;
  private clock = stopwatch();
  private dropClock: (() => { ms: number; hidden_ms: number }) | null = null;
  private sid = newSid();

  private constructor(
    /** 방장이면 방 번호 */
    readonly code: string | null,
    private room: string,
    private token: string
  ) {
    this.role = code ? 'host' : 'guest';
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    addEventListener('pagehide', this.farewell);
  }

  /** 방장: 방을 만들고 (번호가 겹치면 다른 번호로) 상대를 기다림 */
  static async host(): Promise<RelayLink> {
    const token = newRoomCode() + newRoomCode();
    for (let k = 0; ; k++) {
      const code = newRoomCode();
      try {
        const ws = await enter(code, 'host', token);
        const link = new RelayLink(code, code, token);
        link.attach(ws);
        return link;
      } catch (e) {
        const c = (e as { code: number }).code;
        if (c !== 4009 || k >= 4) {
          track('net_fail', {
            ...base('host', null),
            stage: 'server',
            reason: String(c),
          });
          throw new Error(why(c));
        }
      }
    }
  }

  /** 상대: 방 번호로 들어감 */
  static async join(code: string): Promise<RelayLink> {
    const token = newRoomCode() + newRoomCode();
    const time = stopwatch();
    let ws: WebSocket;
    try {
      ws = await enter(code, 'guest', token);
    } catch (e) {
      const c = (e as { code: number }).code;
      track('net_fail', {
        ...base('guest', null),
        stage: c === 4004 || c === 4010 ? 'room' : 'server',
        reason: String(c),
        ...time(),
      });
      throw new Error(why(c));
    }
    const link = new RelayLink(null, code, token);
    link.set('connecting');
    // 방장이 잠깐 없으면 (다시 잇는 중) 기다리다 안 오면 실패
    link.timer = setTimeout(() => {
      if (link.opened) return;
      link.problem = L(
        '방장이 응답하지 않아요. 방장에게 새 방을 만들어 달라고 해 주세요',
        "The host isn't responding. Ask them to create a new room."
      );
      track('net_fail', { ...link.base(), stage: 'room', reason: 'timeout' });
      link.set('failed');
    }, OPEN_MS);
    link.attach(ws);
    return link;
  }

  private base() {
    return base(this.role, this.sid);
  }

  private get done() {
    return this.state === 'closed' || this.state === 'failed';
  }

  /** 들어간 웹소켓을 붙임 (처음·다시 이을 때) */
  private attach(ws: WebSocket) {
    this.ws = ws;
    this.backoff = 1000;
    this.lastPong = Date.now();
    ws.onmessage = (e) => {
      if (this.ws !== ws || typeof e.data !== 'string') return;
      const d = e.data;
      if (d === PONG) {
        this.lastPong = Date.now();
        this.rtt = this.lastPong - this.pingAt;
      } else if (d === OPEN) this.met();
      else if (d === GONE) {
        if (this.opened) this.drop('peer-gone');
      } else if (d === BYE) {
        this.ws = null;
        ws.close(1000);
        this.set('closed');
      } else if (d[0] !== '\u0000') {
        const m = parse(d);
        if (!m) return;
        if (this.handler) this.handler(m);
        else this.inbox.push(m);
      }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.lost();
    };
    clearInterval(this.pinger);
    this.pinger = setInterval(() => {
      if (this.ws !== ws) return;
      // 답이 오래 없으면 (망이 바뀌어 소켓이 말없이 죽음) 버리고 다시 이음
      if (Date.now() - this.lastPong > DEAD_MS) {
        this.ws = null;
        ws.close();
        return this.lost();
      }
      this.pingAt = Date.now();
      ws.send(PING);
    }, PING_MS);
  }

  /** 두 사람이 다 들어옴 */
  private met() {
    if (!this.opened) {
      track('net_open', { ...this.base(), route: 'server', ...this.clock() });
    } else if (this.dropClock) {
      track('net_resume', { ...this.base(), ok: true, ...this.dropClock() });
      this.dropClock = null;
    }
    this.opened = true;
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    this.deadline = undefined;
    this.tries = 0;
    this.set('open');
  }

  /** 대전 중 끊김 (내 쪽이든 상대 쪽이든): 흔들림으로 두고 마감까지 기다림 */
  private drop(reason: string) {
    if (this.done) return;
    this.set('unstable');
    if (this.deadline !== undefined) return;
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

  /** 내 웹소켓이 끊김: 다시 들어감 (방장은 기다리는 중이어도 방을 지키려고) */
  private lost() {
    if (this.done) return;
    if (this.opened) this.drop('socket');
    this.reenter();
  }

  private reenter() {
    if (this.done || this.ws || this.entering) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(
      async () => {
        if (this.done || this.ws || this.entering) return;
        this.entering = true;
        this.tries++;
        let ws: WebSocket;
        try {
          ws = await enter(this.room, this.role, this.token);
        } catch (e) {
          this.entering = false;
          const c = (e as { code: number }).code;
          // 방이 사라짐 (오래 비었거나 상대가 나감): 더 기다리지 않음
          if (c === 4004 || c === 4009 || c === 4010) return this.set('closed');
          this.backoff = Math.min(8000, this.backoff * 2);
          return this.reenter();
        }
        this.entering = false;
        if (this.done) return void ws.close(1000);
        this.attach(ws);
      },
      this.tries === 0 ? 0 : this.backoff
    );
  }

  /** 망이 돌아오거나 화면으로 돌아오면 바로 다시 들어감 */
  private wake = () => {
    if (document.visibilityState === 'hidden' || this.done) return;
    if (!this.ws) {
      this.tries = 0;
      this.reenter();
    }
  };

  /** 창을 닫거나 다른 주소로 가면 작별 (상대가 3분 기다리지 않게) */
  private farewell = () => {
    if (this.opened && this.ws?.readyState === WebSocket.OPEN)
      this.ws.send(BYE);
  };

  private set(s: LinkState) {
    if (this.state === s || this.done) return;
    this.state = s;
    this.onState(s);
    if (this.done) this.cleanup();
  }

  private cleanup() {
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    clearInterval(this.pinger);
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
    if (this.state === 'open' && this.ws?.readyState === WebSocket.OPEN)
      this.ws.send(JSON.stringify(m));
  }

  close() {
    const ws = this.ws;
    if (!this.opened && this.state === 'connecting')
      track('net_fail', {
        ...this.base(),
        stage: 'room',
        reason: 'abandoned',
        ...this.clock(),
      });
    this.ws = null;
    this.state = 'closed';
    this.cleanup();
    if (ws?.readyState === WebSocket.OPEN) {
      if (this.opened) ws.send(BYE);
      ws.close(1000);
    } else ws?.close();
  }
}
