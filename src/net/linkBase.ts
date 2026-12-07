/*
 * P2P 연결 (room.ts)·서버로 연결 (relay.ts)이 같이 쓰는 뼈대
 * - 상태 바꾸기 (끊긴 뒤엔 다시 열리지 않음), 듣는 쪽이 붙기 전에 온 메시지 모아 두기
 * - 대전 중 끊김: 흔들림 (unstable)으로 두고 마감 (3분)까지 다시 잇기, 지나면 끊김 (버그 추적 net_drop·net_resume)
 * - 망이 돌아오거나 화면으로 돌아오면 깨우기 (wake), 창을 닫으면 작별 (farewell)
 */
import type { Conn, LinkState } from './conn';
import type { Msg } from './protocol';
import { env, stopwatch, track } from './telemetry';

/** 끊긴 뒤 이만큼은 다시 이어 보다가 포기 (메신저에 다녀오는 사이를 넉넉히) */
export const RESUME_MS = 180_000;

export type Role = 'host' | 'guest';

export abstract class BaseLink implements Conn {
  state: LinkState = 'waiting';
  onState: (s: LinkState) => void = () => {};
  /** 서버·방 문제 (사람 말), 없으면 null */
  problem: string | null = null;
  abstract readonly pc: RTCPeerConnection | null;
  private inbox: Msg[] = [];
  private handler: ((m: Msg) => void) | null = null;
  /** 한 번이라도 열렸는지 (그 뒤 끊기면 다시 잇기) */
  protected opened = false;
  /** 이번 끊김에서 다시 시도한 횟수 */
  protected tries = 0;
  protected timer: ReturnType<typeof setTimeout> | undefined;
  /** 다시 잇기 마감 (처음 끊긴 때부터 한 번만 셈) */
  private deadline: ReturnType<typeof setTimeout> | undefined;
  /** 버그 추적: 지금 연결 시도가 시작된 때부터 잰 시계 · 이번 끊김부터 잰 시계 */
  protected clock = stopwatch();
  private dropClock: (() => { ms: number; hidden_ms: number }) | null = null;

  constructor(
    protected readonly role: Role,
    /** 버그 추적: 연결 한 번의 무작위 번호 (두 쪽 기록을 잇기용) */
    protected sid: string | null,
    private readonly mode: 'room' | 'server'
  ) {
    addEventListener('online', this.wakeUp);
    document.addEventListener('visibilitychange', this.wakeUp);
    addEventListener('pagehide', this.leaving);
  }

  /** 버그 추적에 보내는 공통 값 */
  protected base() {
    return { role: this.role, mode: this.mode, sid: this.sid, ...env() };
  }

  protected get done() {
    return this.state === 'closed' || this.state === 'failed';
  }

  /** 망이 돌아오거나 화면으로 돌아옴 (화면이 보일 때만, 끝난 연결은 부르지 않음) */
  protected abstract wake(): void;
  /** 창을 닫거나 다른 주소로 감: 작별을 보냄 */
  protected abstract farewell(): void;

  private wakeUp = () => {
    if (document.visibilityState === 'hidden' || this.done) return;
    this.wake();
  };
  private leaving = () => this.farewell();

  /** 받은 게임 메시지를 듣는 쪽에 (아직 없으면 모아 둠) */
  protected deliver(m: Msg) {
    if (this.handler) this.handler(m);
    else this.inbox.push(m);
  }

  /** 열림 (처음·다시 이어짐): 마감을 풀고, 다시 이어졌으면 걸린 시간을 버그 추적에 */
  protected opens() {
    if (this.opened && this.dropClock)
      track('net_resume', { ...this.base(), ok: true, ...this.dropClock() });
    this.dropClock = null;
    this.opened = true;
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    this.deadline = undefined;
    this.tries = 0;
    this.set('open');
  }

  /**
   * 대전 중 끊김: 흔들림으로 두고 마감을 걸어 둠 (이미 걸려 있으면 그대로)
   * reason이 있으면 이번 끊김의 처음으로 버그 추적에 (다시 이어지면 net_resume ok, 마감이 지나면 ok 아님)
   */
  protected drop(reason: string | null) {
    if (this.done) return;
    this.set('unstable');
    if (this.deadline !== undefined) return;
    if (reason) {
      this.dropClock = stopwatch();
      track('net_drop', { ...this.base(), reason });
    }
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

  protected set(s: LinkState) {
    // 끊긴 뒤에는 다시 열리지 않음 (그 뒤 다시 연결은 새 방으로)
    if (this.state === s || this.done) return;
    this.state = s;
    this.onState(s);
    if (this.done) this.cleanup();
  }

  /** 끝나면 타이머·듣기를 치움 (연결 자체는 close에서) */
  protected cleanup() {
    clearTimeout(this.timer);
    clearTimeout(this.deadline);
    removeEventListener('online', this.wakeUp);
    document.removeEventListener('visibilitychange', this.wakeUp);
    removeEventListener('pagehide', this.leaving);
  }

  listen(fn: ((m: Msg) => void) | null) {
    this.handler = fn;
    if (!fn) return;
    const old = this.inbox;
    this.inbox = [];
    old.forEach(fn);
  }

  abstract send(m: Msg): void;
  abstract close(): void;
}
