/*
 * 대전 화면이 쓰는 연결 (어떻게 이어졌는지는 모름): 방 번호 연결 (room.ts)·코드 연결 (link.ts)이 같은 모양
 */
import type { Msg } from './protocol';
import { lanSwitchedOff } from '../ui/online/lanAssist';

/** 브라우저 연결 설정: 내 공인 주소 알아내기 (STUN, 둘 중 하나만 닿아도 됨) */
export const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

/**
 * 같은 와이파이 연결을 일부러 꺼 두었으면 진짜 내부 주소를 상대에게 보내지 않음:
 * 마이크·카메라 권한이 남아 있으면 브라우저가 내부 IP를 그대로 후보에 넣는데, 끈 뒤엔 그 후보를 빼고
 * 외부 주소 후보 (STUN)에 딸린 내부 주소 (raddr)도 0.0.0.0으로 (권한이 없을 때 브라우저가 하는 것과 같게)
 * null이면 보내지 않음
 */
export function guardCandidate(c: string): string | null {
  if (!lanSwitchedOff()) return c;
  if (/ typ host/.test(c)) {
    const addr = c.split(' ')[4] ?? '';
    return addr.endsWith('.local') ? c : null;
  }
  return c.replace(/ raddr \S+ rport \d+/, ' raddr 0.0.0.0 rport 0');
}
/** SDP 안의 후보 줄에 같은 규칙 (코드 연결: 다 모은 연결 정보를 코드로 만들 때) */
export const guardSdp = (sdp: string) =>
  sdp
    .split(/\r?\n/)
    .flatMap((line) => {
      if (!line.startsWith('a=candidate:')) return [line];
      const c = guardCandidate(line.slice(2));
      return c === null ? [] : ['a=' + c];
    })
    .join('\r\n');

/**
 * 브라우저 연결을 감싸 내보내는 후보를 거름: 만드는 순간 가장 먼저 'icecandidate'를 들어
 * 뺄 후보는 뒤 듣는 쪽 (PeerJS의 onicecandidate·addEventListener, 호환 코드가 덧씌운 것까지)에 아예 안 가게 막고,
 * 고칠 후보 (내부 주소를 0.0.0.0으로)는 이벤트의 후보를 바꿔 넘김
 * (onicecandidate 설정자를 덮어쓰는 방식은 PeerJS가 불러오는 webrtc-adapter가 다시 덮어써서 새어 나갈 수 있음)
 * 한 번만, 이 파일을 불러오는 순간 (연결을 만들기 전에)
 */
const Base = globalThis.RTCPeerConnection as
  (typeof RTCPeerConnection & { guarded?: true }) | undefined;
if (Base && !Base.guarded) {
  class Guarded extends Base {
    static guarded = true as const;
    constructor(...args: ConstructorParameters<typeof RTCPeerConnection>) {
      super(...args);
      this.addEventListener('icecandidate', (e) => {
        const c = e.candidate;
        if (!c?.candidate) return;
        const kept = guardCandidate(c.candidate);
        if (kept === c.candidate) return;
        if (kept === null) {
          e.stopImmediatePropagation();
          return;
        }
        Object.defineProperty(e, 'candidate', {
          value: new RTCIceCandidate({
            candidate: kept,
            sdpMid: c.sdpMid,
            sdpMLineIndex: c.sdpMLineIndex,
            usernameFragment: c.usernameFragment,
          }),
        });
      });
    }
  }
  globalThis.RTCPeerConnection = Guarded;
}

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
  /** 브라우저 연결 (안 될 때 이유 짐작용), 아직 없으면 null */
  readonly pc: RTCPeerConnection | null;
}
