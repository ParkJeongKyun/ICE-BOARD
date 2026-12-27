/*
 * 버그 추적 (Google Analytics 이벤트): 온라인 연결이 안 되거나 끊긴 이유, 화면 오류를 모음
 * 개인을 알 수 없는 값만 보냄: 정해 둔 이름 (KEYS)의 짧은 값 (종류·개수·시간·버전)만, 그 밖의 이름은 버림
 * 연결 진단·화면 오류와 함께, 게임 시작·끝 (어떤 게임을 어떤 방식으로, 결과)도 셈
 *   보내지 않는 것: IP·포트, 연결 후보·SDP 원문, 방 번호, 이름, 채팅, 주소의 ?·# 뒤
 *   글 값은 주소처럼 보이는 것 (IP, 긴 숫자, 주소의 ?·# 뒤, 메일)을 지우고 100자까지
 * GA는 배포 주소 (board.ice-forensic.com)에서만 붙어서 (index.html) 로컬 개발·테스트에서는 아무것도 보내지 않음
 * 한 화면에서 너무 많이 보내지 않게: 이벤트 60개, 화면 오류는 같은 것 한 번씩 5개까지
 */
import { PROTOCOL } from './protocol';

export type Event =
  /** 연결됨 (처음): 걸린 시간·경로·연결 진단 */
  | 'net_open'
  /** 연결 안 됨: 단계 (server 연결 서버 · room 방 · p2p 브라우저끼리)·이유·연결 진단 */
  | 'net_fail'
  /** 대전 중 끊김 (다시 잇기 시작) */
  | 'net_drop'
  /** 끊긴 뒤 다시 이어졌는지 (ok)·걸린 시간 */
  | 'net_resume'
  /** 상대 판본이 다름 */
  | 'net_mismatch'
  /** 판이 어긋나 맞추기를 청함 */
  | 'net_desync'
  /** 화면 오류 (불러오기 실패·잡히지 않은 오류) */
  | 'app_error'
  /** 게임 시작 (새 판): 게임 종류·방식·난이도 */
  | 'game_start'
  /** 게임 끝: 결과 (이김·짐·비김·끝)·수 개수 */
  | 'game_end';

/** 게임 방식: 컴퓨터와 · 한 화면 둘이 · 온라인 · 혼자 (홈런더비·테트리스·슬래시 서바이벌) */
export type Play = 'ai' | 'local' | 'online' | 'solo';
/** 게임 결과 (내 쪽에서): 한 화면 둘이·혼자는 done */
export type GameResult = 'win' | 'lose' | 'draw' | 'done';

/** 보낼 수 있는 값의 이름 (GA 맞춤 측정기준으로 등록하는 이름) */
const KEYS = new Set([
  'role', // host · guest
  'mode', // room (P2P 연결) · server (서버로 연결)
  'stage', // server · room · p2p
  'reason', // 이유 (오류 종류·timeout 등)
  'ms', // 걸린 시간 (ms)
  'hidden_ms', // 그동안 화면이 꺼져 있던 시간 (ms)
  'tries', // 다시 두드린 횟수
  'ok', // 다시 이어졌는지
  'sid', // 연결 한 번의 무작위 번호 (두 쪽 기록을 잇기용, 방 번호와 상관없음)
  'cand_local', // 내 연결 후보 종류별 개수 (h 내부 · s 외부 · r 중계), 예: h2s1r0
  'cand_remote', // 상대 연결 후보 종류별 개수
  'nat', // cone · symmetric · none (외부 주소를 못 알아냄) · unknown
  'pairs', // 시도한 후보 짝 / 성공한 짝, 예: 6/0
  'checks', // 연결 확인 보낸 수 / 받은 응답 수, 예: 12/0
  'ice', // 브라우저 연결 상태 (new · checking · connected · failed …)
  'gather', // 주소 모으기 상태
  'route', // lan · direct · relay · none
  'rtt', // 왕복 시간 (ms)
  'net', // 네트워크 종류 (wifi · cellular …, 안드로이드 크롬만)
  'net_eff', // 체감 속도 (4g · 3g …)
  'inapp', // 앱 안 브라우저 (kakaotalk · naver · instagram · facebook · line · other)
  'game', // 게임 종류
  'peer_v', // 상대 통신 판본 (숫자)
  'where', // 오류가 난 코드 자리 (파일 이름:줄)
  'msg', // 오류 글 (주소·숫자 지움)
  'app_v',
  'net_v',
  'play', // 게임 방식: ai · local · online · solo
  'level', // 난이도: easy · normal · hard
  'result', // 게임 결과: win · lose · draw · done
  'moves', // 둔 수 개수
  'score', // 테트리스·슬래시 서바이벌 점수
]);

/** 글 값에서 개인을 알 수 있는 것을 지움: 주소의 ?·# 뒤, 메일, IPv4·IPv6, 5자리 넘는 숫자 (방 번호·포트·코드) */
export function scrub(v: string) {
  return v
    .replace(/[?#][^\s'")]*/g, '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[mail]')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[ip]')
    .replace(/\b(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}\b/gi, '[ip]')
    .replace(/\d{5,}/g, '[n]')
    .slice(0, 100);
}

type Val = string | number | boolean | null | undefined;
type Gtag = (
  cmd: 'event',
  name: string,
  params: Record<string, unknown>
) => void;

let sent = 0;
const MAX_EVENTS = 60;

/** 이벤트 하나 (정해 둔 이름의 값만, 글은 지우고 줄여서) */
export function track(name: Event, params: Record<string, Val> = {}) {
  const gtag = (globalThis as { gtag?: Gtag }).gtag;
  if (typeof gtag !== 'function' || sent >= MAX_EVENTS) return;
  const out: Record<string, string | number | boolean> = {
    app_v: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '',
    net_v: PROTOCOL,
  };
  for (const [k, v] of Object.entries(params)) {
    if (!KEYS.has(k) || v === null || v === undefined) continue;
    if (typeof v === 'number') out[k] = Number.isFinite(v) ? Math.round(v) : 0;
    else if (typeof v === 'boolean') out[k] = v;
    else out[k] = scrub(v);
  }
  sent++;
  try {
    gtag('event', name, out);
  } catch {
    // 보내지 못해도 게임은 그대로
  }
}

/* ---------- 환경 (기기·망) ---------- */

/** 앱 안 브라우저 (초대 링크를 메신저에서 열면 흔함, 브라우저 연결이 막히기도 함), 아니면 null */
export function inApp(
  ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
) {
  if (/KAKAOTALK/i.test(ua)) return 'kakaotalk';
  if (/NAVER\(inapp|NAVER/.test(ua)) return 'naver';
  if (/Instagram/i.test(ua)) return 'instagram';
  if (/FBAN|FBAV/.test(ua)) return 'facebook';
  if (/\bLine\//.test(ua)) return 'line';
  if (/; wv\)|DaumApps|everytimeApp/.test(ua)) return 'other';
  return null;
}

/** 네트워크 종류·체감 속도 (안드로이드 크롬만 알려 줌, 나머지는 빈 값) */
function netInfo() {
  const c = (
    navigator as Navigator & {
      connection?: { type?: string; effectiveType?: string };
    }
  ).connection;
  return { net: c?.type ?? null, net_eff: c?.effectiveType ?? null };
}

/** 이 화면이 꺼져 있던 시간을 셈 (휴대폰에서 링크를 공유하러 메신저에 다녀온 사이 연결이 멈추는지 보려고) */
let hiddenTotal = 0;
let hiddenAt: number | null = null;
if (typeof document !== 'undefined') {
  if (document.visibilityState === 'hidden') hiddenAt = performance.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = performance.now();
    else if (hiddenAt !== null) {
      hiddenTotal += performance.now() - hiddenAt;
      hiddenAt = null;
    }
  });
}
const hiddenNow = () =>
  hiddenTotal + (hiddenAt !== null ? performance.now() - hiddenAt : 0);

/** 연결 한 번을 재는 시계: 시작부터 걸린 시간과 그동안 화면이 꺼져 있던 시간 */
export function stopwatch() {
  const t0 = performance.now();
  const h0 = hiddenNow();
  return () => ({
    ms: performance.now() - t0,
    hidden_ms: hiddenNow() - h0,
  });
}

/** 환경 값 (연결 이벤트마다 함께) */
export const env = () => ({ ...netInfo(), inapp: inApp() });

/** 연결 한 번의 무작위 번호 (두 쪽 기록을 잇기용, 8자리 16진수) */
export function newSid() {
  const b = new Uint8Array(4);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/* ---------- 연결 진단 (브라우저 연결 통계에서 개수·종류만) ---------- */

type Stat = Record<string, unknown> & { type: string };

/**
 * 브라우저 연결 통계 → 진단 값: 후보 종류별 개수 (내·상대), NAT 종류 추정, 후보 짝·연결 확인 수, 상태
 * NAT: 같은 외부 주소에 포트가 둘 넘게 나오면 대칭형 (STUN 서버마다 다른 포트로 바뀜: 직접 연결이 어려운 망)
 *   주소·포트는 여기서 비교만 하고 보내지 않음
 */
export function diagnose(stats: Iterable<Stat>) {
  const cand = { local: { h: 0, s: 0, r: 0 }, remote: { h: 0, s: 0, r: 0 } };
  const srflx = new Map<unknown, Set<unknown>>();
  let pairs = 0;
  let okPairs = 0;
  let req = 0;
  let resp = 0;
  for (const s of stats) {
    if (s.type === 'local-candidate' || s.type === 'remote-candidate') {
      const side = s.type === 'local-candidate' ? cand.local : cand.remote;
      const t = s.candidateType;
      if (t === 'host') side.h++;
      else if (t === 'srflx' || t === 'prflx') side.s++;
      else if (t === 'relay') side.r++;
      if (s.type === 'local-candidate' && t === 'srflx') {
        const set = srflx.get(s.address ?? s.ip) ?? new Set();
        set.add(s.port);
        srflx.set(s.address ?? s.ip, set);
      }
    } else if (s.type === 'candidate-pair') {
      pairs++;
      if (s.state === 'succeeded') okPairs++;
      req += Number(s.requestsSent ?? 0);
      resp += Number(s.responsesReceived ?? 0);
    }
  }
  const nat = [...srflx.values()].some((p) => p.size >= 2)
    ? 'symmetric'
    : srflx.size
      ? 'cone'
      : cand.local.h || cand.local.r
        ? 'none'
        : 'unknown';
  const c = (x: { h: number; s: number; r: number }) => `h${x.h}s${x.s}r${x.r}`;
  return {
    cand_local: c(cand.local),
    cand_remote: c(cand.remote),
    nat,
    pairs: `${pairs}/${okPairs}`,
    checks: `${req}/${resp}`,
  };
}

/** 브라우저 연결의 진단 값과 상태 (없거나 닫혔으면 상태만) */
export async function pcDiag(pc: RTCPeerConnection | null | undefined) {
  if (!pc) return { ice: 'none' };
  const base = { ice: pc.iceConnectionState, gather: pc.iceGatheringState };
  try {
    const stats = await pc.getStats();
    return { ...base, ...diagnose(stats.values() as Iterable<Stat>) };
  } catch {
    return base;
  }
}

/* ---------- 화면 오류 ---------- */

const errSeen = new Set<string>();

/** 화면 오류 한 번 (같은 것은 한 번, 5개까지): 종류·글·코드 자리 (파일 이름:줄, 주소 앞부분은 뺌) */
export function trackError(reason: string, e: unknown) {
  const err = e instanceof Error ? e : null;
  const msg = scrub(err?.message ?? String(e ?? ''));
  const key = `${reason}:${msg}`;
  if (errSeen.has(key) || errSeen.size >= 5) return;
  errSeen.add(key);
  const frame = err?.stack
    ?.split('\n')
    .map((l) => l.match(/([\w.-]+\.(?:js|ts|tsx)):(\d+)/))
    .find(Boolean);
  track('app_error', {
    reason,
    msg,
    where: frame ? `${frame[1]}:${frame[2]}` : null,
  });
}

/** 잡히지 않은 오류를 모음 (한 번, 시작할 때) */
export function watchErrors() {
  addEventListener('error', (e) => trackError('error', e.error ?? e.message));
  addEventListener('unhandledrejection', (e) =>
    trackError('rejection', e.reason)
  );
}
