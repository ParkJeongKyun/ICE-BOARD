/*
 * 온라인 대전 연결: 서버 없이 접속 코드를 두 번 주고받음
 * 방장: ① 초대 코드 (또는 초대 링크)를 상대에게 보냄 → ② 상대가 보낸 응답 코드를 넣음 → 연결
 * 상대: ① 받은 초대 코드를 넣음 (초대 링크로 열면 자동) → ② 나온 응답 코드를 방장에게 보냄 → 방장이 넣으면 연결
 * 응답은 QR로도: 상대 화면의 QR을 방장이 [QR 찍기]로 찍거나, 휴대폰 카메라로 찍어 열린 창이 방장 화면으로 넘겨줌 (같은 브라우저)
 * 같은 와이파이인데 안 될 때: 둘 중 한 명이 이 기기 IP를 넣으면 코드에 담겨 바로 닿음
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { candidateKinds, encode, isLanIp } from '../../net/code';
import { guardSdp } from '../../net/conn';
import type { Conn } from '../../net/conn';
import type { LinkState } from '../../net/conn';
import { Link } from '../../net/link';
import { gameName } from '../games';
import { L, tr } from '../i18n';
import { hashLink, useWakeLock } from './links';
import Qr from './Qr';
import QrScan from './QrScan';
import { loadLan, saveLan } from '../store';
import type { GameId } from '../../games/rules';
import type { Role } from '../../net/session';
import { Button, C, Heading, PHONE, panel, pixelBox } from '../theme';

/**
 * 글을 클립보드로
 * 클립보드를 못 쓰는 곳 (https가 아닌 주소 등)에서는 그 글을 잠깐 만든 입력 칸에 넣고 골라 복사 명령
 */
export async function copy(text: string) {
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
const NO_RTC = () =>
  L(
    '이 브라우저에서는 직접 연결을 쓸 수 없어요. 다른 브라우저로 열어 주세요',
    "This browser doesn't support direct connections. Please open it in another browser."
  );

/** 초대 링크: 열면 바로 참가 화면 */
/** 응답 링크 (QR로 찍으면 열리는 주소): 연 창이 방장 화면으로 응답 코드를 넘겨줌 */
const answerLink = (code: string) => hashLink('answer', code);
/** 같은 브라우저의 창끼리 (응답 링크로 연 창 → 방장 화면) */
const CHANNEL = 'ice-board/connect';
/** 붙여 넣거나 찍은 글에서 코드만 (응답 링크면 # 뒤) */
const codeOf = (text: string) => {
  const m = text.match(/#(?:answer|join)=(.+)$/);
  return (m ? m[1] : text).trim();
};

export default function Connect({
  role,
  kind = null,
  initial,
  resuming = false,
  onReady,
  onBack,
}: {
  role: Role;
  /** 방장이 고른 게임 (초대 링크 미리 보기에 씀) */
  kind?: GameId | null;
  /** 초대 링크로 열었을 때의 초대 코드 */
  initial?: string;
  /** 끊긴 대국 다시 연결 (제목만 다름, 판은 연결된 뒤 방장 기록으로 이어 둠) */
  resuming?: boolean;
  onReady: (link: Conn) => void;
  onBack: () => void;
}) {
  /** 초대 링크: 게임 초대 페이지 (메신저 미리 보기 카드) + #join=초대 코드 (열면 바로 참가 화면) */
  const inviteLink = (code: string) => hashLink('join', code, kind);
  const [link, setLink] = useState<Link | null>(null);
  /** 내가 보낼 코드 (방장: 초대, 상대: 응답) */
  const [mine, setMine] = useState<string | null>(null);
  /** 상대에게 받아 넣는 코드 */
  const [theirs, setTheirs] = useState(initial ?? '');
  const [state, setState] = useState<LinkState>('waiting');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const done = useRef(false);
  /** 같은 와이파이용 이 기기 IP */
  const [lan, setLan] = useState(loadLan);
  const [scan, setScan] = useState(false);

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
      .catch(() => alive && setError(NO_RTC()));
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
      setError(tr((e as Error).message));
      joining.current = false;
    } finally {
      setBusy(false);
    }
  }

  // 이 기기 IP를 넣으면 내 코드를 다시 만듦 (그 IP 후보를 담아)
  useEffect(() => {
    saveLan(lan);
    const raw = link?.pc.localDescription?.sdp;
    if (!raw) return;
    const sdp = guardSdp(raw);
    let alive = true;
    void encode(
      role === 'host' ? 'invite' : 'answer',
      sdp,
      isLanIp(lan) ? lan : undefined
    ).then((c) => alive && setMine(c));
    return () => {
      alive = false;
    };
  }, [lan, link, role]);

  async function accept(code = theirs) {
    if (!link || link.pc.signalingState !== 'have-local-offer') return;
    setBusy(true);
    setError(null);
    try {
      await link.accept(codeOf(code));
    } catch (e) {
      setError(tr((e as Error).message));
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
          {
            title: kind
              ? L(
                  `ICE BOARD · ${gameName(kind)} 초대`,
                  `ICE BOARD · ${gameName(kind)} invite`
                )
              : L('ICE BOARD 초대', 'ICE BOARD invite'),
            url: inviteLink(mine),
          }
        : {
            title: L('ICE BOARD 응답 코드', 'ICE BOARD answer code'),
            text: mine,
          };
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

  // 방장: 응답 링크로 연 다른 창이 보낸 응답 코드를 받아 바로 연결
  const acceptRef = useRef(accept);
  acceptRef.current = accept;
  useEffect(() => {
    if (role !== 'host' || typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e: MessageEvent<{ t: string; code?: string }>) => {
      if (e.data?.t !== 'answer' || !e.data.code) return;
      ch.postMessage({ t: 'got' });
      setTheirs(e.data.code);
      void acceptRef.current(e.data.code);
    };
    return () => ch.close();
  }, [role]);

  const failed = state === 'failed' || state === 'closed';
  useWakeLock();
  const lanBox = (
    <details className="lan">
      <summary>
        {L('같은 와이파이인데 연결이 안 되면', "Same Wi-Fi but can't connect?")}
      </summary>
      <p>
        {L(
          '둘 중 한 명만 이 기기 IP를 넣어 주세요 (와이파이 설정 → IP 주소).',
          "Only one of you needs to enter this device's IP (Wi-Fi settings → IP address)."
        )}
        {role === 'host'
          ? L(
              ' 넣은 뒤 초대를 다시 보내 주세요',
              ' Then send the invite again.'
            )
          : ''}
      </p>
      <input
        inputMode="decimal"
        placeholder="192.168.0.12"
        value={lan}
        maxLength={15}
        onChange={(e) => setLan(e.target.value.replace(/[^\d.]/g, ''))}
      />
      {lan && (
        <small>
          {isLanIp(lan)
            ? L('코드에 담았어요', 'Added to the code')
            : L('내부 IP 모양이 아니에요', "That doesn't look like a local IP")}
        </small>
      )}
    </details>
  );

  return (
    <Wrap>
      <header>
        <Button onClick={onBack} aria-label={L('뒤로', 'Back')}>
          ←
        </Button>
        <Heading
          $over={L('서버 없이 코드로 연결', 'Connect with codes (no server)')}
        >
          {resuming
            ? L('다시 연결', 'Reconnect')
            : L('코드로 연결', 'Connect with codes')}
        </Heading>
      </header>

      {inKakao && (
        <Notice>
          <p>
            {L(
              '카카오톡 안에서 열면 대화방으로 돌아갈 때 연결이 끊겨요',
              'Opened inside KakaoTalk, the connection drops when you go back to the chat'
            )}
          </p>
          <Button
            $tone="ice"
            onClick={() =>
              openOutside(initial ? inviteLink(initial) : location.href)
            }
          >
            {L('다른 브라우저로 열기', 'Open in another browser')}
          </Button>
        </Notice>
      )}

      {role === 'host' ? (
        <>
          <Step data-done={!!theirs}>
            <b>1</b>
            <div>
              <h3>{L('초대 링크 보내기', 'Send the invite link')}</h3>
              <Code
                readOnly
                value={mine ?? '…'}
                onFocus={(e) => e.target.select()}
              />
              <div className="row">
                <Button $tone="ice" disabled={!mine} onClick={share}>
                  {copied === 'link'
                    ? L('링크 복사됨', 'Link copied')
                    : L('공유하기', 'Share')}
                </Button>
                <Button
                  disabled={!mine}
                  onClick={() => setShowQr((v) => !v)}
                  aria-expanded={showQr}
                >
                  {showQr ? L('QR 닫기', 'Hide QR') : L('QR 코드', 'QR code')}
                </Button>
                <Button disabled={!mine} onClick={() => doCopy('code')}>
                  {copied === 'code'
                    ? L('복사됨', 'Copied')
                    : L('코드 복사', 'Copy code')}
                </Button>
              </div>
              <p>
                {L(
                  '보낸 뒤 이 화면으로 돌아와 응답 코드를 기다려 주세요',
                  'After sending, come back here and wait for the answer code'
                )}
              </p>
              {showQr && mine && (
                <div className="qr">
                  <Qr text={inviteLink(mine)} />
                  <p>
                    {L(
                      '상대 휴대폰 카메라로 찍으면 바로 참가 화면이 열려요',
                      'Scanning it with a phone camera opens the join screen'
                    )}
                  </p>
                </div>
              )}
              {lanBox}
            </div>
          </Step>
          <Step>
            <b>2</b>
            <div>
              <h3>{L('응답 코드 넣기', 'Enter the answer code')}</h3>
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
                  onClick={() => accept()}
                >
                  {state === 'connecting'
                    ? L('연결하는 중…', 'Connecting…')
                    : L('연결', 'Connect')}
                </Button>
                <Button
                  disabled={!link || state === 'connecting'}
                  onClick={() => setScan((v) => !v)}
                  aria-expanded={scan}
                >
                  {L('QR 찍기', 'Scan QR')}
                </Button>
              </div>
              {scan && (
                <QrScan
                  onClose={() => setScan(false)}
                  onText={(text) => {
                    setScan(false);
                    setTheirs(codeOf(text));
                    void accept(text);
                  }}
                />
              )}
            </div>
          </Step>
        </>
      ) : (
        <>
          <Step data-done={!!mine}>
            <b>1</b>
            <div>
              <h3>{L('초대 코드 넣기', 'Enter the invite code')}</h3>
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
                  onClick={() => join(codeOf(theirs))}
                >
                  {busy && !mine ? '…' : L('다음', 'Next')}
                </Button>
              </div>
            </div>
          </Step>
          <Step data-off={!mine}>
            <b>2</b>
            <div>
              <h3>{L('응답 코드 보내기', 'Send the answer code')}</h3>
              <Code
                readOnly
                value={mine ?? ''}
                placeholder=""
                onFocus={(e) => e.target.select()}
              />
              <div className="row">
                <Button $tone="ice" disabled={!mine} onClick={share}>
                  {copied === 'code'
                    ? L('복사됨', 'Copied')
                    : L('공유하기', 'Share')}
                </Button>
                <Button
                  disabled={!mine}
                  onClick={() => setShowQr((v) => !v)}
                  aria-expanded={showQr}
                >
                  {showQr ? L('QR 닫기', 'Hide QR') : L('QR 코드', 'QR code')}
                </Button>
                <Button disabled={!mine} onClick={() => doCopy('code')}>
                  {L('복사', 'Copy')}
                </Button>
              </div>
              {showQr && mine ? (
                <div className="qr">
                  <Qr text={answerLink(mine)} />
                  <p>
                    {L(
                      '방장이 [QR 찍기]나 휴대폰 카메라로 찍으면 바로 연결돼요',
                      'Connects as soon as the host scans it with [Scan QR] or a phone camera'
                    )}
                  </p>
                </div>
              ) : (
                <p>
                  {L(
                    '보낸 뒤 이 화면으로 바로 돌아와 주세요 (닫으면 연결이 끊겨요)',
                    'After sending, come straight back here (closing it drops the connection)'
                  )}
                </p>
              )}
              {mine && lanBox}
            </div>
          </Step>
        </>
      )}

      {(error || failed || state === 'connecting') && (
        <Status data-tone={error || failed ? 'bad' : 'wait'} role="status">
          {error ??
            (failed
              ? L('연결하지 못했어요', "Couldn't connect")
              : role === 'guest'
                ? L(
                    '방장이 응답 코드를 넣으면 연결돼요 (3분까지 기다려요)',
                    'Connects once the host enters the answer code (waits up to 3 minutes)'
                  )
                : L('연결하는 중…', 'Connecting…'))}
        </Status>
      )}
      {failed && link && <Why pc={link.pc} />}
      {failed && <Button onClick={onBack}>{L('처음으로', 'Home')}</Button>}
    </Wrap>
  );
}

/**
 * 응답 링크 (QR)로 연 창: 같은 브라우저에 열린 방장 화면으로 응답 코드를 넘겨줌
 * 방장 화면이 받으면 '보냈어요', 1.5초 안에 답이 없으면 (다른 브라우저·다른 기기) 코드를 복사해 붙여 넣게
 */
export function AnswerRelay({
  code,
  onHome,
}: {
  code: string;
  onHome: () => void;
}) {
  const [got, setGot] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return setGot(false);
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e: MessageEvent<{ t: string }>) =>
      e.data?.t === 'got' && setGot(true);
    ch.postMessage({ t: 'answer', code: codeOf(code) });
    const t = setTimeout(() => setGot((v) => v ?? false), 1500);
    return () => {
      clearTimeout(t);
      ch.close();
    };
  }, [code]);
  return (
    <Wrap>
      <header>
        <Heading $over="ONLINE">{L('응답 코드', 'Answer code')}</Heading>
      </header>
      {got === null && (
        <Status data-tone="wait">
          {L('방장 화면으로 보내는 중…', "Sending to the host's screen…")}
        </Status>
      )}
      {got && (
        <Status data-tone="wait" role="status">
          {L(
            '방장 화면으로 보냈어요. 이 창은 닫고 원래 화면으로 돌아가 주세요',
            "Sent to the host's screen. Close this window and go back"
          )}
        </Status>
      )}
      {got === false && (
        <>
          <Status data-tone="bad" role="status">
            {L(
              '열려 있는 방장 화면을 찾지 못했어요. 코드를 복사해 방장 화면에 붙여 넣어 주세요',
              "Couldn't find an open host screen. Copy the code and paste it on the host's screen"
            )}
          </Status>
          <Code
            readOnly
            value={codeOf(code)}
            onFocus={(e) => e.target.select()}
          />
          <div className="row">
            <Button
              $tone="ice"
              onClick={async () => setCopied(await copy(codeOf(code)))}
            >
              {copied ? L('복사됨', 'Copied') : L('코드 복사', 'Copy code')}
            </Button>
            <Button onClick={onHome}>{L('처음으로', 'Home')}</Button>
          </div>
        </>
      )}
    </Wrap>
  );
}

/** 카카오톡 안 브라우저 (대화방으로 돌아가면 닫히거나 멈춤) */
export const inKakao =
  typeof navigator !== 'undefined' && /KAKAOTALK/i.test(navigator.userAgent);
/** 카카오톡 밖 브라우저 (크롬·사파리)로 열기 (주소의 초대 코드는 이미 지웠으므로 초대 링크를 다시 만들어 넘김) */
export const openOutside = (url: string) =>
  (location.href =
    'kakaotalk://web/openExternal?url=' + encodeURIComponent(url));

/** 진단용: 연결 정보 속 내부 주소 (진짜 IP는 그대로, 숨긴 이름은 '숨김') */
function hostsOf(sdp = '') {
  const all = [...sdp.matchAll(/ (\S+) \d+ typ host/g)].map((m) => m[1]);
  const ips = [...new Set(all.filter((a) => !a.endsWith('.local')))];
  const hidden = all.some((a) => a.endsWith('.local'));
  if (!all.length) return L('없음', 'none');
  return [...ips.slice(0, 2), ...(hidden ? [L('숨김', 'hidden')] : [])].join(
    ', '
  );
}

/**
 * 연결이 안 된 이유 짐작: 두 쪽 코드에 든 주소 후보 종류
 * 외부 주소가 없으면 STUN에 못 닿은 것, 둘 다 있는데 안 되면 네트워크 (휴대폰 데이터·회사 망)가 직접 연결을 막는 것
 */
export function Why({
  pc,
  lan,
}: {
  pc: RTCPeerConnection | null;
  /** 같은 와이파이 연결 단추: button 아래에 있음 · on 이미 켜짐 · 없으면 (코드 연결) IP 넣기 칸 */
  lan?: 'button' | 'on';
}) {
  const mine = candidateKinds(pc?.localDescription?.sdp ?? '');
  const theirs = candidateKinds(pc?.remoteDescription?.sdp ?? '');
  const noPublic = !mine.public || !theirs.public;
  // 두 쪽 바깥 주소가 같음 = 같은 공유기 (같은 와이파이): 공유기가 안쪽 기기끼리 이어 주지 않는 경우 (헤어핀 없음·손님 와이파이·AP 격리)
  const pubs = (sdp: string) =>
    new Set([...sdp.matchAll(/ (\S+) \d+ typ srflx/g)].map((m) => m[1]));
  const minePub = pubs(pc?.localDescription?.sdp ?? '');
  const samePlace = [...pubs(pc?.remoteDescription?.sdp ?? '')].some((a) =>
    minePub.has(a)
  );
  return (
    <p className="why">
      {samePlace
        ? lan === 'button'
          ? L(
              '같은 와이파이라 내부 주소로 이어야 해요. 아래 [같은 와이파이 연결 켜기]를 눌러 주세요 (한 사람만). 그래도 안 되면 공유기가 기기끼리 연결을 막는 것 (손님 와이파이·AP 격리)이라 한 사람만 데이터 (LTE)로 들어와 주세요.',
              "You're on the same Wi-Fi, so you need to connect by local address. Tap [Turn on same Wi-Fi mode] below (one of you). If it still fails, the router blocks devices from talking to each other (guest Wi-Fi / AP isolation): have one player join on mobile data."
            )
          : lan === 'on'
            ? L(
                '같은 와이파이 연결이 켜져 있는데도 안 이어져요. 공유기가 기기끼리 연결을 막는 것 (손님 와이파이·AP 격리)일 수 있어요. 한 사람만 데이터 (LTE)로 들어와 주세요.',
                'Same Wi-Fi mode is on but it still failed. The router may block devices from talking to each other (guest Wi-Fi / AP isolation). Have one player join on mobile data.'
              )
            : L(
                '같은 와이파이라 내부 주소로 이어야 해요. 아래 [같은 와이파이인데 연결이 안 되면]에 이 기기 IP를 넣거나 (한 사람만), 한 사람만 데이터 (LTE)로 들어와 주세요.',
                "You're on the same Wi-Fi, so you need to connect by local address. Enter this device's IP under [Same Wi-Fi but can't connect?] below (one of you), or have one player join on mobile data."
              )
        : noPublic
          ? L(
              '바깥 주소를 알아내지 못했어요. 와이파이·데이터가 켜져 있는지 확인하고 다시 해 주세요.',
              "Couldn't find your public address. Check that Wi-Fi or mobile data is on and try again."
            )
          : L(
              '두 네트워크가 서로 직접 닿지 않아요. 휴대폰 데이터·회사·학교 망에서 자주 생겨요. 한쪽을 와이파이로 바꿔 다시 해 보세요.',
              "The two networks can't reach each other directly. This often happens on mobile data or work/school networks. Switch one side to Wi-Fi and try again."
            )}
      <small>
        {L(
          `나: 내부 ${hostsOf(pc?.localDescription?.sdp)} · 외부 ${mine.public} / 상대: 내부 ${hostsOf(pc?.remoteDescription?.sdp)} · 외부 ${theirs.public}${samePlace ? ' · 같은 공유기' : ''}`,
          `Me: local ${hostsOf(pc?.localDescription?.sdp)} · public ${mine.public} / Them: local ${hostsOf(pc?.remoteDescription?.sdp)} · public ${theirs.public}${samePlace ? ' · same router' : ''}`
        )}
      </small>
    </p>
  );
}

export const Notice = styled.div`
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

export const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  gap: 1em;
  width: min(36rem, 100%);
  margin: 0 auto;
  padding: 1.6em 1em 3em;

  .lan {
    font-size: 0.85em;
    color: ${C.sub};
    summary {
      cursor: pointer;
      color: ${C.text};
    }
    p {
      margin: 0.4em 0;
    }
    input {
      width: min(12em, 100%);
      padding: 0.45em 0.6em;
      border: 0;
      font: inherit;
      color: ${C.text};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
    small {
      margin-left: 0.6em;
      color: ${C.faint};
    }
  }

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

export const Step = styled.section`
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

export const Code = styled.textarea`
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

export const Status = styled.p`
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
