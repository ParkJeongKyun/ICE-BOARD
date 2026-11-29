/*
 * 접속 코드: WebRTC 연결 정보 (SDP)를 압축해 복사하기 쉬운 한 줄 글자로
 * - 초대 코드 (방장 → 상대): ICE1I…, 응답 코드 (상대 → 방장): ICE1A…
 * - deflate로 줄이고 URL에 써도 되는 base64 (+/= 없음)
 * 서버 없이 사람이 코드를 주고받는 대신, 코드가 길어지지 않게 하는 게 이 파일의 일
 */

export type CodeKind = 'invite' | 'answer';

const HEAD = { invite: 'ICE1I', answer: 'ICE1A' } as const;

function toB64Url(bytes: Uint8Array) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(text: string) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function pipe(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream
) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** 연결 정보 → 접속 코드 */
export async function encode(kind: CodeKind, sdp: string): Promise<string> {
  const packed = await pipe(
    new TextEncoder().encode(sdp),
    new CompressionStream('deflate-raw')
  );
  return HEAD[kind] + toB64Url(packed);
}

/** 접속 코드 → 연결 정보 (붙여 넣을 때 섞인 빈칸·줄바꿈·따옴표는 무시). 틀리면 이유를 담은 오류 */
export async function decode(kind: CodeKind, code: string): Promise<string> {
  const clean = code.replace(/[\s'"`]/g, '');
  const want = HEAD[kind];
  const wrong = HEAD[kind === 'invite' ? 'answer' : 'invite'];
  if (clean.startsWith(wrong))
    throw new Error(
      kind === 'invite'
        ? '응답 코드예요. 상대에게 받은 초대 코드를 넣어 주세요'
        : '초대 코드예요. 상대가 보낸 응답 코드를 넣어 주세요'
    );
  if (!clean.startsWith(want))
    throw new Error(
      '접속 코드가 아니에요. 처음부터 끝까지 다 복사됐는지 확인해 주세요'
    );
  try {
    const sdp = new TextDecoder().decode(
      await pipe(
        fromB64Url(clean.slice(want.length)),
        new DecompressionStream('deflate-raw')
      )
    );
    if (!sdp.startsWith('v=0')) throw new Error();
    return sdp;
  } catch {
    throw new Error('코드가 잘렸거나 바뀌었어요. 다시 복사해 주세요');
  }
}
