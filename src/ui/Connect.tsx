/*
 * 온라인 대전 연결: 서버 없이 접속 코드를 두 번 주고받음
 * 방장: ① 초대 코드 (또는 초대 링크)를 상대에게 보냄 → ② 상대가 보낸 응답 코드를 넣음 → 연결
 * 상대: ① 받은 초대 코드를 넣음 (초대 링크로 열면 자동) → ② 나온 응답 코드를 방장에게 보냄 → 방장이 넣으면 연결
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { candidateKinds } from '../net/code';
import { Link, type LinkState } from '../net/link';
import Qr from './Qr';
import type { Role } from '../net/session';
import { Button, C, Heading, PHONE, panel, pixelBox } from './theme';

/**
 * 글을 클립보드로
 * 클립보드를 못 쓰는 곳 (https가 아닌 주소 등)에서는 그 글을 잠깐 만든 입력 칸에 넣고 골라 복사 명령
 */
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(box);
    box.focus();
    box.setSelectionRange(0, text.length);
    try {
      return document.execCommand?.('copy') ?? false;
    } finally {
      box.remove();
    }
  }
}

/** 브라우저가 직접 연결 (WebRTC)을 막아 둔 경우 */
const NO_RTC =
  '이 브라우저에서는 직접 연결을 쓸 수 없어요. 다른 브라우저로 열어 주세요';

/** 초대 링크: 지금 주소 + #join=초대 코드 (열면 바로 참가 화면) */
export const inviteLink = (code: string) =>
  `${location.href.split('#')[0]}#join=${code}`;
/** 주소에 들어 있는 초대 코드 */
export const joinFromHash = () =>
  location.hash.startsWith('#join=') ? location.hash.slice(6) : null;

export default function Connect({
  role,
  initial,
  resuming = false,
  onReady,
  onBack,
}: {
  role: Role;
  /** 초대 링크로 열었을 때의 초대 코드 */
  initial?: string;
  /** 끊긴 대국 다시 연결 (제목만 다름, 판은 연결된 뒤 방장 기록으로 이어 둠) */
  resuming?: boolean;
  onReady: (link: Link) => void;
  onBack: () => void;
}) {
  const [link, setLink] = useState<Link | null>(null);
  /** 내가 보낼 코드 (방장: 초대, 상대: 응답) */
  const [mine, setMine] = useState<string | null>(null);
  /** 상대에게 받아 넣는 코드 */
  const [theirs, setTheirs] = useState(initial ?? '');
  const [state, setState] = useState<LinkState>('waiting');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);

  // 연결 상태를 듣고, 열리면 대전으로
  useEffect(() => {
    if (!link) return;
    // 상태 듣기를 붙이기 전에 바뀐 것 (상대: 응답 코드를 만들자마자 '연결 중')
    setState(link.state);
    link.onState = (s) => {
      setState(s);
      if (s === 'open' && !done.current) {
        done.current = true;
        onReady(link);
      }
    };
    return () => {
      link.onState = () => {};
    };
  }, [link, onReady]);

  // 화면을 떠나는데 연결이 대전으로 넘어가지 않았으면 닫음
  const linkRef = useRef<Link | null>(null);
  linkRef.current = link;
  useEffect(() => () => void (!done.current && linkRef.current?.close()), []);

  // 방장: 들어오자마자 초대 코드 만들기
  useEffect(() => {
    if (role !== 'host') return;
    let alive = true;
    Link.invite()
      .then(({ link, code }) => {
        if (!alive) return link.close();
        setLink(link);
        setMine(code);
      })
      .catch(() => alive && setError(NO_RTC));
    return () => {
      alive = false;
    };
  }, [role]);

  // 상대: 초대 링크로 열었으면 바로 응답 코드까지
  useEffect(() => {
    if (role === 'guest' && initial) void join(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 참가는 한 번만 (개발 모드에서 효과가 두 번 돌아도 연결을 두 개 만들지 않게) */
  const joining = useRef(false);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  async function join(code: string) {
    if (joining.current) return;
    joining.current = true;
    setBusy(true);
    setError(null);
    try {
      const r = await Link.join(code);
      // 응답 코드를 만드는 사이에 화면을 떠났으면 닫음
      if (gone.current) return r.link.close();
      setLink(r.link);
      setMine(r.code);
    } catch (e) {
      setError((e as Error).message);
      joining.current = false;
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    if (!link) return;
    setBusy(true);
    setError(null);
    try {
      await link.accept(theirs);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const doCopy = async (what: 'code' | 'link') => {
    if (!mine) return;
    const text = what === 'link' ? inviteLink(mine) : mine;
    if (await copy(text)) {
      setCopied(what);
      setTimeout(() => setCopied(null), 1600);
    }
  };
  /**
   * 공유하기: 휴대폰 공유 창 (카카오톡·메시지 …), 공유 창이 없는 브라우저 (대부분의 컴퓨터)면 복사
   * 방장은 초대 링크, 상대는 응답 코드
   */
  const share = async () => {
    if (!mine) return;
    const data =
      role === 'host'
        ? // 링크만 (안내 글을 같이 넘기면 메신저가 링크 바로 뒤에 붙여 코드가 깨짐)
          { title: 'ICE BOARD 초대', url: inviteLink(mine) }
        : { title: 'ICE BOARD 응답 코드', text: mine };
    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare(data))
    ) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        // 사용자가 공유 창을 닫음 → 아무것도 안 함, 그 밖의 실패는 복사로
        if ((e as Error).name === 'AbortError') return;
      }
    }
    await doCopy(role === 'host' ? 'link' : 'code');
  };
  const [showQr, setShowQr] = useState(false);

  const failed = state === 'failed' || state === 'closed';
  useWakeLock();

  return (
    <Wrap>
      <header>
        <Button onClick={onBack} aria-label="뒤로">
          ←
        </Button>
        <Heading $over="ONLINE">
          {resuming
            ? '다시 연결'
            : role === 'host'
              ? '방 만들기'
              : '초대받아 들어가기'}
        </Heading>
      </header>

      {inKakao && (
        <Notice>
          <p>카카오톡 안에서 열면 대화방으로 돌아갈 때 연결이 끊겨요</p>
          <Button
            $tone="ice"
            onClick={() =>
              openOutside(initial ? inviteLink(initial) : location.href)
            }
          >
            다른 브라우저로 열기
          </Button>
        </Notice>
      )}

      {role === 'host' ? (
        <>
          <Step data-done={!!theirs}>
            <b>1</b>
            <div>
              <h3>초대 링크 보내기</h3>
              <Code
                ref={box}
                readOnly
                value={mine ?? '…'}
                onFocus={(e) => e.target.select()}
              />
              <div className="row">
                <Button $tone="ice" disabled={!mine} onClick={share}>
                  {copied === 'link' ? '링크 복사됨' : '공유하기'}
                </Button>
                <Button
                  disabled={!mine}
                  onClick={() => setShowQr((v) => !v)}
                  aria-expanded={showQr}
                >
                  {showQr ? 'QR 닫기' : 'QR 코드'}
                </Button>
                <Button disabled={!mine} onClick={() => doCopy('code')}>
                  {copied === 'code' ? '복사됨' : '코드 복사'}
                </Button>
              </div>
              <p>보낸 뒤 이 화면으로 돌아와 응답 코드를 기다려 주세요</p>
              {showQr && mine && (
                <div className="qr">
                  <Qr text={inviteLink(mine)} />
                  <p>상대 휴대폰 카메라로 찍으면 바로 참가 화면이 열려요</p>
                </div>
              )}
            </div>
          </Step>
          <Step>
            <b>2</b>
            <div>
              <h3>응답 코드 넣기</h3>
              <Code
                placeholder="ICE2A…"
                value={theirs}
                onChange={(e) => setTheirs(e.target.value)}
                disabled={state === 'connecting'}
              />
              <div className="row">
                <Button
                  $tone="ice"
                  disabled={
                    !theirs.trim() || busy || state === 'connecting' || !link
                  }
                  onClick={accept}
                >
                  {state === 'connecting' ? '연결하는 중…' : '연결'}
                </Button>
              </div>
            </div>
          </Step>
        </>
      ) : (
        <>
          <Step data-done={!!mine}>
            <b>1</b>
            <div>
              <h3>초대 코드 넣기</h3>
              <Code
                placeholder="ICE2I…"
                value={theirs}
                onChange={(e) => setTheirs(e.target.value)}
                disabled={!!mine}
              />
              <div className="row">
                <Button
                  $tone="ice"
                  disabled={!theirs.trim() || busy || !!mine}
                  onClick={() => join(theirs)}
                >
                  {busy && !mine ? '…' : '다음'}
                </Button>
              </div>
            </div>
          </Step>
          <Step data-off={!mine}>
            <b>2</b>
            <div>
              <h3>응답 코드 보내기</h3>
              <Code
                ref={box}
                readOnly
                value={mine ?? ''}
                placeholder=""
                onFocus={(e) => e.target.select()}
              />
              <div className="row">
                <Button $tone="ice" disabled={!mine} onClick={share}>
                  {copied === 'code' ? '복사됨' : '공유하기'}
                </Button>
                <Button disabled={!mine} onClick={() => doCopy('code')}>
                  복사
                </Button>
              </div>
              <p>
                보낸 뒤 이 화면으로 바로 돌아와 주세요 (닫으면 연결이 끊겨요)
              </p>
            </div>
          </Step>
        </>
      )}

      {(error || failed || state === 'connecting') && (
        <Status data-tone={error || failed ? 'bad' : 'wait'} role="status">
          {error ??
            (failed
              ? '연결하지 못했어요'
              : role === 'guest'
                ? '방장이 응답 코드를 넣으면 연결돼요 (3분까지 기다려요)'
                : '연결하는 중…')}
        </Status>
      )}
      {failed && link && <Why link={link} />}
      {failed && <Button onClick={onBack}>처음으로</Button>}
    </Wrap>
  );
}

/** 카카오톡 안 브라우저 (대화방으로 돌아가면 닫히거나 멈춤) */
const inKakao =
  typeof navigator !== 'undefined' && /KAKAOTALK/i.test(navigator.userAgent);
/** 카카오톡 밖 브라우저 (크롬·사파리)로 열기 (주소의 초대 코드는 이미 지웠으므로 초대 링크를 다시 만들어 넘김) */
const openOutside = (url: string) =>
  (location.href =
    'kakaotalk://web/openExternal?url=' + encodeURIComponent(url));

/** 연결 화면에서는 휴대폰 화면이 저절로 꺼지지 않게 (꺼지면 브라우저가 멈춰 연결이 끊김) */
function useWakeLock() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    let alive = true;
    const get = async () => {
      try {
        const l = await (
          navigator as Navigator & {
            wakeLock?: { request(t: 'screen'): Promise<typeof lock> };
          }
        ).wakeLock?.request('screen');
        if (alive) lock = l ?? null;
        else void l?.release();
      } catch {
        // 지원하지 않거나 막힌 브라우저
      }
    };
    // 다른 앱에 다녀오면 풀려 있으므로 돌아올 때 다시
    const back = () => document.visibilityState === 'visible' && void get();
    void get();
    document.addEventListener('visibilitychange', back);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', back);
      void lock?.release();
    };
  }, []);
}

/**
 * 연결이 안 된 까닭 짐작: 두 쪽 코드에 든 주소 후보 종류
 * 외부 주소가 없으면 STUN에 못 닿은 것, 둘 다 있는데 안 되면 네트워크 (휴대폰 데이터·회사 망)가 직접 연결을 막는 것
 */
function Why({ link }: { link: Link }) {
  const mine = candidateKinds(link.pc.localDescription?.sdp ?? '');
  const theirs = candidateKinds(link.pc.remoteDescription?.sdp ?? '');
  const noPublic = !mine.public || !theirs.public;
  return (
    <p className="why">
      {noPublic
        ? '바깥 주소를 알아내지 못했어요. 와이파이·데이터가 켜져 있는지 확인하고 다시 해 주세요.'
        : '두 네트워크가 서로 직접 닿지 않아요. 휴대폰 데이터·회사·학교 망에서 자주 생겨요. 한쪽을 와이파이로 바꿔 다시 해 보세요.'}
      <small>
        내 주소 내부 {mine.local} · 외부 {mine.public} / 상대 주소 내부{' '}
        {theirs.local} · 외부 {theirs.public}
      </small>
    </p>
  );
}

const Notice = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  padding: 0.8em 0.9em;
  background: ${C.panel};
  ${pixelBox(C.accent, '#040a16')}
  p {
    margin: 0;
    font-size: 0.85em;
    color: ${C.text};
  }
`;

const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  gap: 1em;
  width: min(36rem, 100%);
  margin: 0 auto;
  padding: 1.6em 1em 3em;

  .why {
    margin: 0;
    font-size: 0.85em;
    line-height: 1.6;
    color: ${C.sub};
    small {
      display: block;
      margin-top: 0.3em;
      color: ${C.faint};
    }
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.9em;
    margin-bottom: 0.4em;
  }
`;

const Step = styled.section`
  display: flex;
  gap: 0.9em;
  padding: 1.1em;
  ${panel}

  > b {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.8em;
    height: 1.8em;
    border-radius: 50%;
    font-size: 0.85em;
    color: ${C.ink};
    background: ${C.ice};
  }
  > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6em;
  }
  h3 {
    margin: 0.15em 0 0;
    font-size: 1em;
  }
  p {
    margin: 0;
    font-size: 0.85em;
    line-height: 1.5;
    color: ${C.sub};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
  }
  .qr {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
    padding: 0.4em 0;
    p {
      text-align: center;
    }
  }
  &[data-done='true'] > b {
    background: ${C.accent};
  }
  &[data-off='true'] {
    opacity: 0.45;
  }

  ${PHONE} {
    padding: 0.9em;
    .row > * {
      flex: 1;
    }
  }
`;

const Code = styled.textarea`
  width: 100%;
  height: 5.2em;
  padding: 0.6em 0.7em;
  border: 0;
  resize: none;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.78em;
  line-height: 1.4;
  word-break: break-all;
  color: ${C.ice};
  background: ${C.bg};
  ${pixelBox(C.lineStrong)}

  &::placeholder {
    color: ${C.faint};
    font-family: inherit;
  }
  &:disabled {
    opacity: 0.6;
  }
`;

const Status = styled.p`
  margin: 0;
  padding: 0.8em 1em;
  font-size: 0.88em;
  line-height: 1.5;
  color: ${C.sub};
  background: ${C.panelDeep};

  &[data-tone='wait'] {
    color: ${C.ice};
  }
  &[data-tone='bad'] {
    color: ${C.red};
    ${pixelBox('rgba(239, 111, 108, 0.35)')}
  }
`;
