/*
 * 대전 화면이 쓰는 연결 (어떻게 이어졌는지는 모름): P2P 연결 (room.ts)·서버로 연결 (relay.ts)이 같은 모양
 */
import type { Msg } from './protocol';

/** 브라우저 연결 설정: 내 공인 주소 알아내기 (STUN, 둘 중 하나만 닿아도 됨) */
export const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

/** waiting·connecting: 연결 전, open: 연결됨, unstable: 잠깐 끊김 (저절로 돌아올 수 있음), closed·failed: 끊김 */
export type LinkState =
  'waiting' | 'connecting' | 'open' | 'unstable' | 'closed' | 'failed';

export interface Conn {
  state: LinkState;
  onState: (s: LinkState) => void;
  /** 받은 메시지 듣기 (듣는 쪽이 붙기 전에 온 것은 붙으면 넘김), null이면 그만 듣기 */
  listen(fn: ((m: Msg) => void) | null): void;
  send(m: Msg): void;
  close(): void;
  /** 브라우저 연결 (안 될 때 이유 짐작용), 아직 없거나 서버로 연결이면 null */
  readonly pc: RTCPeerConnection | null;
  /** 서버로 연결이면 'server' (P2P는 없음) */
  readonly via?: 'server';
  /** 서버로 연결: 서버까지 왕복 시간 (ms) */
  readonly rtt?: number | null;
}
