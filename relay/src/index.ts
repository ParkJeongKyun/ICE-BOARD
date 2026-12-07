/*
 * ICE BOARD 중계 서버 (서버로 연결): 방 번호 하나에 두 브라우저 (방장·상대)의 웹소켓을 이어 게임 메시지를 그대로 건네줌
 * - wss://…/room/방번호?role=host|guest&token=표 (표: 같은 사람이 다시 이을 때 알아보는 무작위 글, 브라우저가 만듦)
 * - 방 하나 = Durable Object 하나 (방 번호로 찾음), 메시지는 저장하지 않고 건네주기만
 * - 쉬는 동안 잠듦 (Hibernation): 메시지가 올 때만 깨어남, 살아 있는지 보는 ping은 깨우지 않고 바로 pong
 * 서버가 보내는 신호 (게임 메시지와 섞이지 않게 \u0000으로 시작)
 *   hi: 방에 들어옴 · open: 두 사람이 다 있음 · gone: 상대 연결이 끊김 (다시 올 수 있음) · bye: 상대가 나감
 * 들어가지 못하면 바로 닫으며 이유를 닫는 번호로: 4004 방 없음 · 4009 방 번호가 쓰이는 중 (방장) · 4010 방이 참
 * 막 쓰기 막기 (무료 한도를 남이 다 써 버리지 않게): IP마다 접속 횟수 제한 (방에 닿기 전에 429),
 *   연결마다 메시지 속도 제한 (넘으면 4008로 끊음)
 */
import { DurableObject } from 'cloudflare:workers';

export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ORIGINS: string;
  /** IP마다 접속 횟수 제한 (wrangler.jsonc ratelimits) */
  CONNECTS: RateLimit;
}

/** 방 번호 글자 (브라우저 room.ts와 같음) */
const CODE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
const TOKEN = /^[0-9A-Za-z]{8,32}$/;
/** 게임 메시지 한 개 상한 (판 기록 전체를 보내도 넉넉히) */
const MAX_MSG = 64 * 1024;
/** 연결 하나가 이 시간 (ms) 안에 보낼 수 있는 메시지 수 (게임은 몇 초에 한두 개, 넉넉히) */
const BURST_MS = 10_000;
const BURST = 60;
/** 두 사람 다 나간 뒤 방을 지우기까지 (끊긴 대전을 다시 잇는 시간보다 넉넉히) */
const KEEP_MS = 10 * 60_000;

const HI = '\u0000hi';
const OPEN = '\u0000open';
const GONE = '\u0000gone';
const BYE = '\u0000bye';

type Role = 'host' | 'guest';
type Seat = {
  host: string;
  guest: string | null;
  /** 두 사람이 한 번이라도 만났음 (그 뒤엔 끊겨도 자리를 지켜 다시 이을 수 있게) */
  met: boolean;
};

/** 개발용으로 늘 받는 주소: localhost·127.0.0.1·내부 IP (http) */
const DEV =
  /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

function allowed(origin: string | null, env: Env) {
  if (!origin) return false;
  if (DEV.test(origin)) return true;
  return env.ORIGINS.split(',').some((o) => o.trim() === origin);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('ICE BOARD relay\n');
    const m = url.pathname.match(/^\/room\/([^/]+)$/);
    if (!m || !CODE.test(m[1]))
      return new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket')
      return new Response('websocket only', { status: 426 });
    if (!allowed(req.headers.get('Origin'), env))
      return new Response('forbidden', { status: 403 });
    const role = url.searchParams.get('role');
    const token = url.searchParams.get('token') ?? '';
    if ((role !== 'host' && role !== 'guest') || !TOKEN.test(token))
      return new Response('bad request', { status: 400 });
    const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.CONNECTS.limit({ key: ip });
    if (!success) return new Response('too many', { status: 429 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
} satisfies ExportedHandler<Env>;

export class Room extends DurableObject<Env> {
  /** 연결마다 이번 구간 시작·메시지 수 (방이 잠들면 비워지지만, 잠들 만큼 조용하면 괜찮음) */
  private rate = new Map<WebSocket, { at: number; n: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // 살아 있는지 보기: 방을 깨우지 않고 바로 답함
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('\u0000ping', '\u0000pong')
    );
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const role = url.searchParams.get('role') as Role;
    const token = url.searchParams.get('token')!;
    const [client, server] = Object.values(new WebSocketPair());
    const reject = (code: number, why: string) => {
      // 받지 않은 연결은 방에 넣지 않음 (닫힘이 상대에게 끊김으로 가지 않게)
      server.accept();
      server.close(code, why);
      return new Response(null, { status: 101, webSocket: client });
    };
    const seat = await this.ctx.storage.get<Seat>('seat');
    if (role === 'host') {
      if (seat && seat.host !== token) return reject(4009, 'taken');
      if (!seat) await this.seat({ host: token, guest: null, met: false });
    } else {
      if (!seat) return reject(4004, 'no room');
      if (seat.guest && seat.guest !== token) return reject(4010, 'full');
      if (!seat.guest) await this.seat({ ...seat, guest: token });
    }
    this.ctx.acceptWebSocket(server, [role]);
    server.serializeAttachment({ role });
    await this.ctx.storage.deleteAlarm();
    // 같은 사람이 다시 이음: 옛 연결은 버림
    for (const ws of this.ctx.getWebSockets(role))
      if (ws !== server) ws.close(4000, 'replaced');
    server.send(HI);
    if (this.live('host') && this.live('guest')) {
      const now = await this.ctx.storage.get<Seat>('seat');
      if (now && !now.met) await this.seat({ ...now, met: true });
      for (const ws of this.ctx.getWebSockets())
        if (ws.readyState === WebSocket.OPEN) ws.send(OPEN);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  private seat(s: Seat) {
    return this.ctx.storage.put('seat', s);
  }

  /** 그 쪽 연결이 열려 있음 */
  private live(role: Role) {
    return this.ctx
      .getWebSockets(role)
      .some((ws) => ws.readyState === WebSocket.OPEN);
  }

  private other(ws: WebSocket) {
    const { role } = ws.deserializeAttachment() as { role: Role };
    return this.ctx.getWebSockets(role === 'host' ? 'guest' : 'host');
  }

  async webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer) {
    if (typeof msg !== 'string' || msg.length > MAX_MSG) return;
    const now = Date.now();
    const r = this.rate.get(ws);
    if (!r || now - r.at > BURST_MS) this.rate.set(ws, { at: now, n: 1 });
    else if (++r.n > BURST) return void ws.close(4008, 'too many');
    for (const to of this.other(ws))
      if (to.readyState === WebSocket.OPEN) to.send(msg);
    // 일부러 나감: 방을 지움 (같은 번호로 다시 들어올 수 없게)
    if (msg === BYE) await this.ctx.storage.deleteAll();
  }

  async webSocketClose(ws: WebSocket, code: number) {
    this.rate.delete(ws);
    try {
      ws.close(1000);
    } catch {
      // 이미 닫힘
    }
    // 다른 연결로 바뀐 것은 끊김이 아님
    if (code === 4000) return;
    const { role } = ws.deserializeAttachment() as { role: Role };
    const seat = await this.ctx.storage.get<Seat>('seat');
    // 만나기 전에 일부러 그만둠 (1000): 방장이면 방 번호를 풀고, 상대면 자리를 비움 (다른 사람이 들어올 수 있게)
    if (code === 1000 && seat && !seat.met) {
      if (role === 'host') return void (await this.ctx.storage.deleteAll());
      await this.seat({ ...seat, guest: null });
    }
    for (const s of this.other(ws))
      if (s.readyState === WebSocket.OPEN) s.send(GONE);
    const left = this.ctx
      .getWebSockets()
      .some((s) => s !== ws && s.readyState === WebSocket.OPEN);
    if (!left) await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws, 1006);
  }

  /** 아무도 없이 오래 지나면 방을 지움 */
  async alarm() {
    const anyone = this.ctx
      .getWebSockets()
      .some((ws) => ws.readyState === WebSocket.OPEN);
    if (!anyone) await this.ctx.storage.deleteAll();
  }
}
