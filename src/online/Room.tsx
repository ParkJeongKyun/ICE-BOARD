/*
 * 온라인 대전 연결 (방 번호): 방장은 방 번호 6자리를 보내고 기다림, 상대는 번호를 넣거나 링크·QR로 열면 바로 연결
 * 연결 방식 두 가지 (위에서 고름, 늘 P2P 연결로 시작)
 * - P2P 연결: 브라우저끼리 바로 (room.ts, 시그널링 서버는 처음 소개만), 막히는 망이 있음
 * - 서버로 연결: 중계 서버 (relay.ts → relay/)를 거쳐, 웹소켓만 되면 어디서나
 * 방 링크에 방식이 들어 있어 (#room= · #relay=) 링크로 열면 저절로 맞춤, 상대는 여섯 자리를 다 넣으면 바로 들어감
 */
import { useEffect, useRef, useState } from 'react';
import type { Conn, LinkState } from '../net/conn';
import { RelayLink } from '../net/relay';
import { ROOM_LEN, RoomLink, roomOf } from '../net/room';
import type { GameId } from '../games/rules';
import type { Role } from '../net/session';
import {
  Big,
  BigInput,
  Fallback,
  Notice,
  Status,
  Step,
  ViaPick,
  Why,
  Wrap,
  copy,
  inKakao,
  openOutside,
} from './parts';
import { hashLink, useWakeLock } from './links';
import { lanUnlocked, restoreLan } from '../net/lan';
import LanAssist from './LanAssist';
import Qr from './Qr';
import { gameName } from '../games/registry';
import { L } from '../app/i18n';
import type { Via } from '../app/store';
import { Button, Heading } from '../app/theme';

type Link = RoomLink | RelayLink;

export default function Room({
  role,
  kind = null,
  initial,
  initialVia,
  resuming = false,
  onReady,
  onBack,
}: {
  role: Role;
  /** 방장이 고른 게임 (초대 링크 미리 보기·공유 글에 씀) */
  kind?: GameId | null;
  /** 링크로 열었을 때의 방 번호 */
  initial?: string;
  /** 링크로 열었을 때의 연결 방식 */
  initialVia?: Via;
  resuming?: boolean;
  onReady: (link: Conn) => void;
  onBack: () => void;
}) {
  const [via, setVia] = useState<Via>(initialVia ?? 'p2p');
  const [link, setLink] = useState<Link | null>(null);
  const [state, setState] = useState<LinkState>('waiting');
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState(initial ?? '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  /** 방 링크: 게임 초대 페이지 (메신저 미리 보기 카드) + #room=번호 (열면 바로 들어감) */
  const roomLink = (code: string) =>
    hashLink(via === 'server' ? 'relay' : 'room', code, kind);
  const done = useRef(false);
  const linkRef = useRef<Link | null>(null);
  /** 같은 와이파이 연결 (내부 IP 보이기) 켜짐 */
  const [lan, setLan] = useState(lanUnlocked);
  linkRef.current = link;
  useWakeLock();

  // 연결 상태 듣기, 열리면 대전으로
  useEffect(() => {
    if (!link) return;
    const on = (s: LinkState) => {
      setState(s);
      if (s === 'failed' && link.problem) setError(link.problem);
      if (s === 'open' && !done.current) {
        done.current = true;
        onReady(link);
      }
    };
    link.onState = on;
    // 듣기를 붙이기 전에 이미 바뀐 상태도 (열림·실패)
    on(link.state);
    return () => {
      link.onState = () => {};
    };
  }, [link, onReady]);
  // 화면을 떠나는데 대전으로 넘어가지 않았으면 닫음
  useEffect(() => () => void (!done.current && linkRef.current?.close()), []);

  // 방장: 들어오자마자 방 만들기 (실패하면 [새 방 만들기]로 다시)
  const [roomKey, setRoomKey] = useState(0);
  useEffect(() => {
    if (role !== 'host') return;
    let alive = true;
    (via === 'server' ? RelayLink.host() : RoomLink.host())
      .then((l) => (alive ? setLink(l) : l.close()))
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [role, roomKey, via]);
  const newRoom = () => {
    link?.close();
    setLink(null);
    setState('waiting');
    setError(null);
    setRoomKey((k) => k + 1);
  };

  /** 상대: 방 번호로 들어가기 (한 번에 하나) */
  const joining = useRef(false);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  async function join(text: string, loose = false, how = via) {
    const code = roomOf(text, loose);
    if (!code)
      return setError(
        L(
          `방 번호 ${ROOM_LEN}자리를 넣어 주세요`,
          `Enter the ${ROOM_LEN}-character room code`
        )
      );
    if (joining.current) return;
    joining.current = true;
    setBusy(true);
    setError(null);
    try {
      const l = await (how === 'server'
        ? RelayLink.join(code)
        : RoomLink.join(code));
      if (gone.current) return l.close();
      setLink(l);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      joining.current = false;
      setBusy(false);
    }
  }
  // 전에 같은 와이파이 연결을 켜 두었으면 (권한이 남아 있으면) 묻지 않고 다시 켠 뒤 들어감
  useEffect(() => {
    void restoreLan().then((on) => {
      if (on) setLan(true);
      if (role === 'guest' && initial && !gone.current)
        void join(initial, false, initialVia);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** 들어가기에 실패하면 다시 넣을 수 있게 */
  const retry = () => {
    link?.close();
    setLink(null);
    setState('waiting');
    setError(null);
  };

  /** 연결 방식 바꾸기: 방장은 그 방식으로 새 방, 상대는 넣어 둔 번호로 다시 들어감 */
  const pick = (v: Via) => {
    if (v === via) return;
    setVia(v);
    link?.close();
    setLink(null);
    setState('waiting');
    setError(null);
    if (role === 'guest' && !joining.current && roomOf(typed))
      void join(typed, false, v);
  };

  const code = link?.code ?? null;
  const share = async () => {
    if (!code) return;
    const game = kind ? gameName(kind) : null;
    const text = game
      ? L(
          `❄ ${game} 한 게임 해요! 방 번호 ${code}`,
          `❄ Let's play ${game}! Room code ${code}`
        )
      : L(`❄ ICE BOARD 방 번호 ${code}`, `❄ ICE BOARD room code ${code}`);
    const data = {
      title: game
        ? L(`ICE BOARD · ${game} 초대`, `ICE BOARD · ${game} invite`)
        : L('ICE BOARD 초대', 'ICE BOARD invite'),
      text,
      url: roomLink(code),
    };
    if (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare(data))
    ) {
      try {
        await navigator.share(data);
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    // 복사: 안내 글 + 링크 (상대가 통째로 붙여 넣어도 방 번호를 찾음)
    if (await copy(`${text}\n${roomLink(code)}`)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const failed = state === 'failed' || state === 'closed';
  const guestIdle = role === 'guest' && !link;

  /** 같은 와이파이 연결을 켜거나 끔: 켰는데 이미 실패했으면 바로 다시 연결 */
  // 권한 창이 떠 있는 사이 바뀐 상태 (그사이 연결 실패)를 권한을 받은 뒤에 읽게
  const now = useRef({ failed, error, link, typed });
  now.current = { failed, error, link, typed };
  const lanChanged = (on: boolean) => {
    setLan(on);
    if (!on || gone.current) return;
    const c = now.current;
    if (role === 'guest' && c.link && (c.failed || c.error)) {
      const again = c.typed || initial || '';
      retry();
      if (again) void join(again);
    } else if (role === 'host' && (c.failed || c.error)) newRoom();
  };

  return (
    <Wrap>
      <header>
        <Button onClick={onBack} aria-label={L('뒤로', 'Back')}>
          ←
        </Button>
        <Heading $over={L('온라인', 'Online')}>
          {resuming
            ? L('다시 연결', 'Reconnect')
            : role === 'host'
              ? L('방 만들기', 'Create room')
              : L('방 들어가기', 'Join room')}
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
              openOutside(initial ? roomLink(initial) : location.href)
            }
          >
            {L('다른 브라우저로 열기', 'Open in another browser')}
          </Button>
        </Notice>
      )}

      <ViaPick role="radiogroup" aria-label={L('연결 방식', 'Connection type')}>
        {(['p2p', 'server'] as const).map((v) => (
          <button
            key={v}
            role="radio"
            aria-checked={via === v}
            disabled={busy}
            onClick={() => pick(v)}
          >
            <b>
              {v === 'p2p'
                ? L('P2P 연결', 'P2P')
                : L('서버로 연결', 'Via server')}
            </b>
            <small>
              {v === 'p2p'
                ? L(
                    '브라우저끼리 바로 · 가장 빠름',
                    'Browser to browser · fastest'
                  )
                : L(
                    '어느 망에서나 · 조금 느림',
                    'Works on any network · a bit slower'
                  )}
            </small>
          </button>
        ))}
      </ViaPick>
      {via === 'server' && (
        <p className="via-note">
          {L(
            '게임 메시지가 중계 서버를 거쳐 가요 (저장하지 않음). 상대도 [서버로 연결]을 골라야 해요 (링크·QR로 열면 저절로)',
            'Game messages pass through the relay server (never stored). Your opponent must pick [Via server] too (automatic with the link or QR)'
          )}
        </p>
      )}

      {role === 'host' ? (
        <Step>
          <div>
            <h3>{L('방 번호 보내기', 'Send the room code')}</h3>
            <Big aria-label={L('방 번호', 'Room code')}>{code ?? '······'}</Big>
            <div className="row">
              <Button $tone="ice" disabled={!code} onClick={share}>
                {copied
                  ? L('링크 복사됨', 'Link copied')
                  : L('공유하기', 'Share')}
              </Button>
              <Button
                disabled={!code}
                onClick={() => setShowQr((v) => !v)}
                aria-expanded={showQr}
              >
                {showQr ? L('QR 닫기', 'Hide QR') : L('QR 코드', 'QR code')}
              </Button>
            </div>
            {showQr && code && (
              <div className="qr">
                <Qr text={roomLink(code)} />
                <p>
                  {L(
                    '상대 휴대폰 카메라로 찍으면 바로 들어와요',
                    'Your opponent can scan it with their phone camera to join'
                  )}
                </p>
              </div>
            )}
            <p>
              {L(
                '상대가 들어오면 바로 시작해요. 이 화면을 켜 두세요',
                'The game starts as soon as your opponent joins. Keep this screen open'
              )}
            </p>
          </div>
        </Step>
      ) : (
        <Step>
          <div>
            <h3>{L('방 번호 넣기', 'Enter the room code')}</h3>
            <BigInput
              value={typed}
              placeholder="K7Q2XM"
              maxLength={512}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              aria-label={L('방 번호', 'Room code')}
              onChange={(e) => {
                setTyped(e.target.value);
                // 여섯 자리 (또는 방 링크)를 다 넣으면 바로 들어감
                if (guestIdle && roomOf(e.target.value))
                  void join(e.target.value);
              }}
              onKeyDown={(e) =>
                e.key === 'Enter' && guestIdle && void join(typed, true)
              }
              disabled={!guestIdle || busy}
            />
            <div className="row">
              <Button
                $tone="ice"
                disabled={!typed.trim() || busy || !guestIdle}
                onClick={() => join(typed, true)}
              >
                {busy ? '…' : L('들어가기', 'Join')}
              </Button>
            </div>
          </div>
        </Step>
      )}

      {(error ||
        failed ||
        state === 'connecting' ||
        (role === 'host' && code)) && (
        <Status data-tone={error || failed ? 'bad' : 'wait'} role="status">
          {error ??
            (failed
              ? L('연결하지 못했어요', "Couldn't connect")
              : state === 'connecting'
                ? L('연결하는 중…', 'Connecting…')
                : L('상대가 들어오기를 기다리는 중…', 'Waiting for opponent…'))}
        </Status>
      )}
      {failed && !error && via === 'p2p' && (
        <Why pc={link?.pc ?? null} lan={lan ? 'on' : 'button'} />
      )}
      <div className="row">
        {role === 'guest' && (failed || error) && link && (
          <Button onClick={retry}>{L('다시 넣기', 'Try again')}</Button>
        )}
        {role === 'host' && (failed || error) && (
          <Button $tone="ice" onClick={newRoom}>
            {L('새 방 만들기', 'New room')}
          </Button>
        )}
      </div>
      {via === 'p2p' && (
        <LanAssist role={role} lan={lan} onChange={lanChanged} />
      )}
      {via === 'p2p' && (
        <Fallback onClick={() => pick('server')}>
          {L('연결이 안 되나요?', "Can't connect?")}{' '}
          <u>{L('서버로 연결', 'Connect via server')}</u>
        </Fallback>
      )}
    </Wrap>
  );
}
