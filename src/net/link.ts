/*
 * 브라우저끼리 직접 연결 (WebRTC 데이터 채널), 중개 서버 없이 접속 코드를 사람이 주고받음
 * 1. 방장: invite() → 초대 코드를 상대에게 보냄
 * 2. 상대: join(초대 코드) → 응답 코드를 방장에게 보냄
 * 3. 방장: accept(응답 코드) → 연결됨
 * 서로의 주소를 알아내려고 공개 STUN 서버에 한 번 물어봄 (게임 내용은 그 서버를 지나지 않음)
 * 같은 와이파이·같은 컴퓨터에서는 STUN 없이도 연결됨
 */
import { decode, encode } from './code';
import { parse, type Msg } from './protocol';

import { RTC_CONFIG, guardSdp, type Conn, type LinkState } from './conn';
import { L } from '../ui/i18n';

/** 주소 모으기를 이 이상 기다리지 않음 (모은 데까지로 코드를 만듦) */
const GATHER_MS = 2500;
/**
 * 처음 연결을 기다리는 시간: 상대는 응답 코드를 만든 때부터, 방장은 응답 코드를 넣은 때부터
 * 응답 코드를 메신저로 보내고 받는 동안 브라우저는 15초쯤에 '실패'로 바꾸지만,
 * 그 뒤 방장이 코드를 넣어 두드려 오면 다시 이어지므로 이 시간까지는 실패로 보지 않음
 */
const WAIT_MS = 3 * 60_000;
/**
 * 열리기 전 다시 두드리기: 브라우저는 15초쯤 실패하면 상대 주소로 신호 (STUN 확인)를 그만 보냄
 * 다른 망끼리는 두 쪽이 동시에 보내야 공유기에 길이 뚫리는데 (홀 펀칭), 방장은 사람이 응답 코드를 넣은 뒤에야 보내기 시작함
 * → 실패해 있으면 상대 주소 후보를 새 이름표 (foundation)로 다시 넣어 신호를 다시 보내게 함 (같은 이름표면 브라우저가 무시)
 */
const RETRY_MS = 4000;

export class Link implements Conn {
  pc = new RTCPeerConnection(RTC_CONFIG);
  private ch: RTCDataChannel | null = null;
  state: LinkState = 'waiting';
  onState: (s: LinkState) => void = () => {};
  /** 받은 메시지: 듣는 쪽 (대전 화면)이 붙기 전에 온 것은 모아 뒀다가 붙으면 넘김 */
  private inbox: Msg[] = [];
  /** 한 번이라도 열렸는지 (그 전의 '실패'는 기다림) */
  private opened = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private retry: ReturnType<typeof setInterval> | undefined;
  private round = 0;
  private handler: ((m: Msg) => void) | null = null;

  listen(fn: ((m: Msg) => void) | null) {
    this.handler = fn;
    if (!fn) return;
    const old = this.inbox;
    this.inbox = [];
    old.forEach(fn);
  }

  private constructor() {
    // 개발 중 확인용: 콘솔에서 연결 상태를 볼 수 있게
    if (import.meta.env.DEV)
      ((globalThis as { __links?: Link[] }).__links ??= []).push(this);
    this.pc.onconnectionstatechange = () => {
      // '연결 중'은 코드를 넣었을 때만 (상대가 먼저 두드려 오는 것으로는 바꾸지 않음: 방장이 응답 코드를 넣기 전에 단추가 막히지 않게)
      // 잠깐 끊김 (disconnected)은 저절로 돌아오기도 하므로 끊김으로 보지 않음
      const s = this.pc.connectionState;
      if (s === 'failed') {
        // 처음 열리기 전의 실패는 기다림 (WAIT_MS가 지나면 실패)
        if (this.opened) this.set('failed');
      } else if (s === 'closed') this.set('closed');
      else if (s === 'disconnected' && this.state === 'open')
        this.set('unstable');
      else if (s === 'connected' && this.state === 'unstable') this.set('open');
    };
  }

  private set(s: LinkState) {
    // 끊긴 뒤에는 다시 열리지 않음 (다시 연결은 새 코드로)
    if (this.state === s || this.state === 'closed' || this.state === 'failed')
      return;
    this.state = s;
    this.onState(s);
  }

  private use(ch: RTCDataChannel) {
    this.ch = ch;
    ch.onopen = () => {
      this.opened = true;
      clearTimeout(this.timer);
      clearInterval(this.retry);
      this.set('open');
    };
    ch.onclose = () => this.set('closed');
    ch.onmessage = (e) => {
      const m = typeof e.data === 'string' ? parse(e.data) : null;
      if (!m) return;
      if (this.handler) this.handler(m);
      else this.inbox.push(m);
    };
  }

  /** 주소 모으기가 끝날 때까지 (또는 GATHER_MS) 기다린 뒤 지금 연결 정보 */
  private async gathered() {
    if (this.pc.iceGatheringState !== 'complete')
      await new Promise<void>((done) => {
        const t = setTimeout(done, GATHER_MS);
        this.pc.addEventListener('icegatheringstatechange', () => {
          if (this.pc.iceGatheringState === 'complete') {
            clearTimeout(t);
            done();
          }
        });
      });
    return guardSdp(this.pc.localDescription!.sdp);
  }

  /** 방장: 방을 만들고 초대 코드 */
  static async invite() {
    const link = new Link();
    try {
      link.use(link.pc.createDataChannel('game', { ordered: true }));
      await link.pc.setLocalDescription(await link.pc.createOffer());
      return { link, code: await encode('invite', await link.gathered()) };
    } catch (e) {
      link.close();
      throw e;
    }
  }

  /** 상대: 초대 코드로 들어가고 응답 코드 (코드가 틀리면 오류) */
  static async join(inviteCode: string) {
    const sdp = await decode('invite', inviteCode);
    const link = new Link();
    try {
      link.pc.ondatachannel = (e) => link.use(e.channel);
      await link.pc.setRemoteDescription({ type: 'offer', sdp });
      await link.pc.setLocalDescription(await link.pc.createAnswer());
      link.set('connecting');
      link.waitOpen();
      return { link, code: await encode('answer', await link.gathered()) };
    } catch (e) {
      link.close();
      throw e;
    }
  }

  /** 방장: 상대의 응답 코드를 넣으면 연결 */
  async accept(answerCode: string) {
    const sdp = await decode('answer', answerCode);
    if (this.pc.signalingState !== 'have-local-offer')
      throw new Error(
        L('이미 응답 코드를 넣었어요', 'Answer code already entered')
      );
    await this.pc.setRemoteDescription({ type: 'answer', sdp });
    this.set('connecting');
    this.waitOpen();
  }

  send(m: Msg) {
    if (this.ch?.readyState === 'open') this.ch.send(JSON.stringify(m));
  }

  /** WAIT_MS 안에 열리지 않으면 실패 */
  private waitOpen() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      clearInterval(this.retry);
      if (!this.opened) this.set('failed');
    }, WAIT_MS);
    clearInterval(this.retry);
    this.retry = setInterval(() => this.knockAgain(), RETRY_MS);
  }

  /** 실패해 있으면 상대 주소 후보를 새 이름표로 다시 넣음 (신호를 다시 보내게) */
  private knockAgain() {
    if (this.opened || this.state === 'closed')
      return clearInterval(this.retry);
    const s = this.pc.iceConnectionState;
    if (s !== 'failed' && s !== 'disconnected') return;
    this.round++;
    for (const line of (this.pc.remoteDescription?.sdp ?? '').split(/\r?\n/)) {
      const m = line.match(/^a=candidate:(\S+)( .*)$/);
      if (!m) continue;
      void this.pc
        .addIceCandidate({
          candidate: `candidate:r${this.round}x${m[1]}${m[2]}`.slice(0, 400),
          sdpMLineIndex: 0,
        })
        .catch(() => {});
    }
  }

  close() {
    clearTimeout(this.timer);
    clearInterval(this.retry);
    this.state = 'closed';
    this.ch?.close();
    this.pc.close();
  }
}
