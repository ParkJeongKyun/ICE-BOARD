/*
 * 접속 코드: WebRTC 연결 정보 (SDP)를 짧은 한 줄 글자로
 * - 초대 코드 (방장 → 상대): ICE2I…, 응답 코드 (상대 → 방장): ICE2A…
 * - SDP에서 연결에 꼭 필요한 것만 (ICE 이름·암호, DTLS 지문, 역할, 주소 후보) 바이트로 담고, 받는 쪽에서 SDP를 다시 만듦
 *   → 600자 남짓이던 코드가 130자 안팎 (지문 32바이트·암호는 보안상 줄일 수 없음)
 * - 바이트 안에 길이가 들어 있어 코드 뒤에 다른 글이 붙어도 (메신저가 링크 뒤에 글을 붙이는 경우) 무시함
 * - 담을 수 없는 SDP (예상과 다른 브라우저)는 예전처럼 SDP 전체를 압축 (ICE1I·ICE1A)
 */

export type CodeKind = 'invite' | 'answer';

const HEAD = { invite: 'ICE2I', answer: 'ICE2A' } as const;
const OLD = { invite: 'ICE1I', answer: 'ICE1A' } as const;

function toB64Url(bytes: Uint8Array) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(text: string) {
  // 4글자 묶음이 덜 찬 끝은 맞춰 줌 (앞 바이트는 그대로)
  let t = text.replace(/-/g, '+').replace(/_/g, '/');
  if (t.length % 4 === 1) t = t.slice(0, -1);
  t += '='.repeat((4 - (t.length % 4)) % 4);
  return Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
}

async function pipe(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream
) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/* ---------- SDP ↔ 바이트 ---------- */

const ROLES = ['actpass', 'active', 'passive'] as const;
/**
 * 주소 후보 종류: 0 내부 IPv4, 1 외부 IPv4 (STUN이 알려 준 주소), 2 mDNS 이름 (UUID.local), 3 내부 IPv6, 4 외부 IPv6
 * (IPv6는 휴대폰 데이터에서 IPv4가 막혀도 바로 닿는 경우가 많아 꼭 담음)
 */
type Cand = { t: 0 | 1 | 2 | 3 | 4; addr: number[]; port: number };
const LEN = [4, 4, 16, 16, 16];
const isPublic = (t: number) => t === 1 || t === 4;
/** 담는 후보 수 (외부 주소부터) */
const MAX_CANDS = 10;

/** IPv6 글자 → 16바이트 (아니면 null) */
function v6(s: string): number[] | null {
  const a = s.split('%')[0];
  if (!/^[0-9a-f:]+$/i.test(a) || !a.includes(':')) return null;
  const [l, r, extra] = a.split('::');
  if (extra !== undefined) return null;
  const left = l ? l.split(':') : [];
  const right = r !== undefined && r ? r.split(':') : [];
  const fill = r === undefined ? 0 : 8 - left.length - right.length;
  if (fill < 0 || (r === undefined && left.length !== 8)) return null;
  const groups = [...left, ...Array(fill).fill('0'), ...right];
  if (groups.length !== 8 || groups.some((x) => !/^[0-9a-f]{1,4}$/i.test(x)))
    return null;
  return groups.flatMap((x) => {
    const n = parseInt(x, 16);
    return [n >> 8, n & 255];
  });
}
export type Packed = {
  setup: (typeof ROLES)[number];
  ufrag: string;
  pwd: string;
  fp: number[];
  cands: Cand[];
};

const ASCII = /^[\x21-\x7e]{1,255}$/;
const UUID =
  /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;

/** 같은 와이파이 안 IPv4 주소인지 (10.x, 172.16~31.x, 192.168.x) */
export function isLanIp(s: string) {
  const m = s.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const n = m.slice(1).map(Number);
  if (n.some((x) => x > 255)) return false;
  return (
    n[0] === 10 ||
    (n[0] === 172 && n[1] >= 16 && n[1] <= 31) ||
    (n[0] === 192 && n[1] === 168)
  );
}

/**
 * SDP에서 필요한 것만 (담을 수 없으면 null)
 * lan: 사람이 넣은 이 기기 IP (같은 와이파이에서 mDNS 이름 찾기가 막혔을 때): mDNS 후보와 같은 포트로 그 IP 후보를 더함
 * (브라우저는 내부 주소를 이름으로 숨기지만 포트는 진짜라, IP만 알면 상대가 바로 닿음)
 */
export function pick(sdp: string, lan?: string): Packed | null {
  const get = (k: string) =>
    sdp.match(new RegExp(`^a=${k}:(.+)$`, 'm'))?.[1]?.trim();
  const ufrag = get('ice-ufrag');
  const pwd = get('ice-pwd');
  const fpLine = get('fingerprint');
  const setup = get('setup') as Packed['setup'] | undefined;
  if (!ufrag || !pwd || !fpLine || !setup) return null;
  if (!ASCII.test(ufrag) || !ASCII.test(pwd) || !ROLES.includes(setup))
    return null;
  const [hash, hex] = fpLine.split(' ');
  if (hash.toLowerCase() !== 'sha-256' || !hex) return null;
  const fp = hex.split(':').map((h) => parseInt(h, 16));
  if (fp.length !== 32 || fp.some((b) => !(b >= 0 && b <= 255))) return null;
  const cands: Cand[] = [];
  for (const m of sdp.matchAll(/^a=candidate:(.+)$/gm)) {
    // foundation component protocol priority address port typ type …
    const f = m[1].trim().split(/\s+/);
    if (f.length < 8 || f[1] !== '1' || f[2].toLowerCase() !== 'udp') continue;
    const port = +f[5];
    if (!(port > 0 && port < 65536)) continue;
    const v4 = f[4].match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    const uuid = f[4].match(UUID);
    // 링크 로컬 (fe80::)은 같은 기기 안에서만 뜻이 있어 뺌
    const six = v4 || uuid || /^fe80:/i.test(f[4]) ? null : v6(f[4]);
    if (six && (f[7] === 'host' || f[7] === 'srflx'))
      cands.push({ t: f[7] === 'host' ? 3 : 4, addr: six, port });
    else if (v4 && (f[7] === 'host' || f[7] === 'srflx'))
      cands.push({
        t: f[7] === 'host' ? 0 : 1,
        addr: v4.slice(1).map(Number),
        port,
      });
    else if (uuid && f[7] === 'host')
      cands.push({
        t: 2,
        addr: uuid
          .slice(1)
          .join('')
          .match(/../g)!
          .map((h) => parseInt(h, 16)),
        port,
      });
  }
  // 같은 주소·포트는 한 번만
  const seen = new Set<string>();
  const uniq = cands.filter((c) => {
    const k = `${c.addr}:${c.port}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
  if (!uniq.length) return null;
  const manual: Cand[] =
    lan && isLanIp(lan)
      ? uniq
          .filter((c) => c.t === 2)
          .map((c) => ({
            t: 0,
            addr: lan.trim().split('.').map(Number),
            port: c.port,
          }))
      : [];
  // 외부 주소 → 넣은 IP → 나머지 (후보가 많은 컴퓨터에서 잘려 나가지 않게)
  const ordered = [
    ...uniq.filter((c) => isPublic(c.t)),
    ...manual,
    ...uniq.filter((c) => !isPublic(c.t)),
  ];
  return { setup, ufrag, pwd, fp, cands: ordered.slice(0, MAX_CANDS) };
}

export function toBytes(p: Packed): Uint8Array {
  const out: number[] = [ROLES.indexOf(p.setup)];
  for (const s of [p.ufrag, p.pwd]) {
    out.push(s.length);
    for (const ch of s) out.push(ch.charCodeAt(0));
  }
  out.push(...p.fp, p.cands.length);
  for (const c of p.cands) out.push(c.t, ...c.addr, c.port >> 8, c.port & 255);
  return Uint8Array.from(out);
}

export function fromBytes(b: Uint8Array): Packed {
  let i = 0;
  const need = (n: number) => {
    if (i + n > b.length) throw new Error('짧음');
  };
  const byte = () => {
    need(1);
    return b[i++];
  };
  const str = () => {
    const n = byte();
    need(n);
    const s = String.fromCharCode(...b.slice(i, i + n));
    i += n;
    if (!ASCII.test(s)) throw new Error('글자');
    return s;
  };
  const setup = ROLES[byte()];
  if (!setup) throw new Error('역할');
  const ufrag = str();
  const pwd = str();
  need(32);
  const fp = [...b.slice(i, i + 32)];
  i += 32;
  const n = byte();
  if (!n || n > MAX_CANDS) throw new Error('후보');
  const cands: Cand[] = [];
  for (let k = 0; k < n; k++) {
    const t = byte();
    if (t > 4) throw new Error('후보 종류');
    const len = LEN[t];
    need(len + 2);
    const addr = [...b.slice(i, i + len)];
    i += len;
    const port = (b[i] << 8) | b[i + 1];
    i += 2;
    cands.push({ t: t as Cand['t'], addr, port });
  }
  // 그 뒤 바이트는 코드 뒤에 붙은 다른 글이므로 버림
  return { setup, ufrag, pwd, fp, cands };
}

/** 담아 온 것으로 데이터 채널 SDP를 다시 만듦 */
export function build(p: Packed): string {
  const hex = (x: number) => x.toString(16).padStart(2, '0');
  const lines = [
    'v=0',
    `o=- ${Date.now()} 2 IN IP4 127.0.0.1`,
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    `a=ice-ufrag:${p.ufrag}`,
    `a=ice-pwd:${p.pwd}`,
    `a=fingerprint:sha-256 ${p.fp.map((x) => hex(x).toUpperCase()).join(':')}`,
    `a=setup:${p.setup}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
  ];
  p.cands.forEach((c, k) => {
    const addr =
      c.t === 2
        ? c.addr
            .map(hex)
            .join('')
            .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') +
          '.local'
        : c.t >= 3
          ? Array.from({ length: 8 }, (_, j) =>
              ((c.addr[j * 2] << 8) | c.addr[j * 2 + 1]).toString(16)
            ).join(':')
          : c.addr.join('.');
    // 우선순위: 내부 (mDNS 포함) > 외부
    const pub = isPublic(c.t);
    const prio = (pub ? 100 : 126) * 2 ** 24 + (65535 - k) * 2 ** 8 + 255;
    const raddr = c.t === 4 ? '::' : '0.0.0.0';
    lines.push(
      `a=candidate:${k + 1} 1 udp ${prio} ${addr} ${c.port} typ ${
        pub ? `srflx raddr ${raddr} rport 0` : 'host'
      }`
    );
  });
  lines.push('a=end-of-candidates');
  return lines.join('\r\n') + '\r\n';
}

/** 코드에 든 주소 후보 종류 (연결이 안 될 때 까닭을 짐작하려고) */
export function candidateKinds(sdp: string) {
  const out = { local: 0, public: 0, relay: 0 };
  for (const m of sdp.matchAll(/ typ (host|srflx|prflx|relay)/g))
    if (m[1] === 'host') out.local++;
    else if (m[1] === 'relay') out.relay++;
    else out.public++;
  return out;
}

/* ---------- 코드 ---------- */

/** 연결 정보 → 접속 코드 */
export async function encode(
  kind: CodeKind,
  sdp: string,
  lan?: string
): Promise<string> {
  const p = pick(sdp, lan);
  if (p) return HEAD[kind] + toB64Url(toBytes(p));
  const packed = await pipe(
    new TextEncoder().encode(sdp),
    new CompressionStream('deflate-raw')
  );
  return OLD[kind] + toB64Url(packed);
}

/** 코드 글자만 (base64url), 그 뒤에 붙은 한글 등은 버림 */
const body = (s: string) => s.match(/^[A-Za-z0-9_-]+/)?.[0] ?? '';

/** 접속 코드 → 연결 정보. 틀리면 이유를 담은 오류 */
export async function decode(kind: CodeKind, code: string): Promise<string> {
  // 빈칸·줄바꿈·따옴표를 빼고 읽음: 새 코드는 길이가 바이트 안에 있어 뒤에 붙은 글은 저절로 버려짐
  const clean = code.replace(/[\s'"`]/g, '');
  const other = kind === 'invite' ? 'answer' : 'invite';
  if (clean.startsWith(HEAD[other]) || clean.startsWith(OLD[other]))
    throw new Error(
      kind === 'invite'
        ? '응답 코드예요. 상대에게 받은 초대 코드를 넣어 주세요'
        : '초대 코드예요. 상대가 보낸 응답 코드를 넣어 주세요'
    );
  const fresh = clean.startsWith(HEAD[kind]);
  if (!fresh && !clean.startsWith(OLD[kind]))
    throw new Error(
      '접속 코드가 아니에요. 처음부터 끝까지 다 복사됐는지 확인해 주세요'
    );
  try {
    if (fresh)
      return build(fromBytes(fromB64Url(body(clean.slice(HEAD[kind].length)))));
    const sdp = new TextDecoder().decode(
      await pipe(
        fromB64Url(body(clean.slice(OLD[kind].length))),
        new DecompressionStream('deflate-raw')
      )
    );
    if (!sdp.startsWith('v=0')) throw new Error();
    return sdp;
  } catch {
    throw new Error('코드가 잘렸거나 바뀌었어요. 다시 복사해 주세요');
  }
}
