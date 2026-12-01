/*
 * 같은 와이파이 연결 돕기: 브라우저는 내부 IP를 숨기고 (연결 후보에 xxxx.local 이름만), 그 이름을 다른 기기가 못 찾으면
 * 같은 와이파이끼리 연결이 안 됨. 마이크 권한을 한 번 받으면 브라우저가 진짜 내부 IP를 후보에 넣어 줌 (웹 표준 RFC 8828:
 * 마이크·카메라를 허락받은 사이트는 내부 주소를 써도 됨)
 * → 소리는 받지 않고 권한만 받고 바로 끔. 둘 중 한 사람만 켜도 됨 (그쪽 내부 IP로 상대가 두드리면 이어짐)
 * - QR 찍기 (코드 연결)로 카메라를 쓴 적이 있으면 그 뒤에 만드는 연결부터 켜진 것 (카메라 권한도 같은 효과)
 *   이미 만들어 둔 연결 정보 (코드 연결의 초대 코드 등)에는 소용없음 → 방장이 방 번호·QR을 보내기 전에 켜 두는 게 가장 확실
 * - 한 번 켜 두면 다음부터는 (권한이 남아 있으면) 묻지도 마이크를 켜지도 않고 저절로
 * - 웹페이지가 권한을 스스로 지울 수는 없음 (지우면 다시 숨겨짐): 한 번만 쓰고 싶으면 권한 창에서 '이번만 허용'
 * - 끄기: 권한이 남아 있어도 이 앱이 진짜 내부 주소를 상대에게 보내지 않음 (net/conn.ts가 연결 후보에서 뺌), 다음에도 꺼진 채
 *   (켜지도 끄지도 않았으면 브라우저 기본대로)
 */
const KEY = 'ice-board/lan-unlock';
/** 사파리 엔진 (맥 사파리·아이폰의 모든 브라우저) */
const webkit =
  typeof navigator !== 'undefined' &&
  (/iP(hone|ad|od)/.test(navigator.userAgent) ||
    (/Safari\//.test(navigator.userAgent) &&
      !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent)));
let unlocked = false;

export const lanUnlocked = () => unlocked;

function remember(v: '1' | '0') {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // 저장이 막힌 브라우저
  }
}
/** 일부러 꺼 두었는지 (그러면 카메라를 써도 저절로 켜지 않고, 진짜 내부 주소를 보내지 않음): 처음 한 번 읽어 둠 */
let off = (() => {
  try {
    return localStorage.getItem(KEY) === '0';
  } catch {
    return false;
  }
})();
export const lanSwitchedOff = () => off;

/** 카메라를 쓴 적이 있음 (QR 찍기 등): 이미 내부 IP가 보임 (일부러 꺼 두었으면 그대로 꺼짐) */
export function markLanUnlocked() {
  if (off) return;
  unlocked = true;
  remember('1');
}

/** 끄기: 이제부터 만드는 연결엔 진짜 내부 주소를 넣지 않음 (다음에 와도 꺼진 채) */
export function lockLan() {
  unlocked = false;
  off = true;
  remember('0');
}

/** 마이크 권한을 받고 바로 끔: ok 켜짐 · denied 거절 · none 마이크가 없음 (또는 못 씀) */
export async function unlockLan(): Promise<'ok' | 'denied' | 'none'> {
  if (unlocked) return 'ok';
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia) return 'none';
  try {
    const s = await md.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    unlocked = true;
    off = false;
    remember('1');
    return 'ok';
  } catch (e) {
    return (e as Error).name === 'NotAllowedError' ? 'denied' : 'none';
  }
}

/** 전에 켜 두었고 권한이 아직 있으면 묻지 않고 다시 켬 */
export async function restoreLan() {
  if (unlocked) return true;
  try {
    if (localStorage.getItem(KEY) !== '1') return false;
  } catch {
    return false;
  }
  // 마이크 (같은 와이파이 단추) 또는 카메라 (QR 찍기) 권한이 남아 있으면
  for (const name of ['microphone', 'camera'])
    try {
      const st = await navigator.permissions?.query({
        name: name as PermissionName,
      });
      if (st?.state !== 'granted') continue;
      // 크롬 계열: 권한이 남아 있으면 그것만으로 내부 IP가 보임 → 마이크를 다시 켜지 않음
      // 사파리 (아이폰 브라우저는 모두 사파리 엔진): 이 페이지에서 한 번 켜야 보임 → 묻지 않고 잠깐 켰다 끔
      if (!webkit) {
        markLanUnlocked();
        return true;
      }
      if (name === 'microphone') return (await unlockLan()) === 'ok';
    } catch {
      // 이 권한 이름을 모르는 브라우저
    }
  return false;
}

/**
 * 지금 이 브라우저가 연결 후보로 내놓는 내부 주소 (진단용): 숨기면 [] (xxxx.local 이름만)
 * 같은 와이파이 연결을 켰는데도 []면 이 브라우저 (카카오톡 안 브라우저 등)가 권한을 줘도 숨기는 것
 */
export async function probeLocalIps(): Promise<string[]> {
  if (typeof RTCPeerConnection === 'undefined') return [];
  const pc = new RTCPeerConnection({ iceServers: [] });
  const ips = new Set<string>();
  try {
    pc.createDataChannel('probe');
    pc.onicecandidate = (e) => {
      const m = e.candidate?.candidate.match(/ (\S+) \d+ typ host/);
      if (m && !m[1].endsWith('.local')) ips.add(m[1]);
    };
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise<void>((done) => {
      const t = setTimeout(done, 1500);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(t);
          done();
        }
      };
    });
  } catch {
    // 진단 실패는 숨김과 같게
  } finally {
    pc.close();
  }
  // IPv4 먼저 (사람이 알아보기 쉽게)
  return [...ips].sort(
    (a, b) => Number(a.includes(':')) - Number(b.includes(':'))
  );
}
