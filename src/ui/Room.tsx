/*
 * 온라인 대전 연결 (방 번호): 방장은 방 번호 6자리를 보내고 기다림, 상대는 번호를 넣거나 링크·QR로 열면 바로 연결
 * 연결 정보는 시그널링 서버가 알아서 주고받음 (room.ts), 안 되면 아래 '코드로 연결' (서버 없이, Connect.tsx)
 * 상대는 여섯 자리를 다 넣으면 바로 들어감
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { Conn, LinkState } from '../net/conn';
import { ROOM_LEN, RoomLink, roomOf } from '../net/room';
import type { Role } from '../net/session';
import {
  Notice,
  Status,
  Step,
  Why,
  Wrap,
  copy,
  inKakao,
  openOutside,
} from './Connect';
import { hashLink, useWakeLock } from './links';
import Qr from './Qr';
import { L } from './i18n';
import { Button, C, Heading, pixelBox } from './theme';

/** 방 링크: 지금 주소 + #room=번호 (열면 바로 들어감) */
const roomLink = (code: string) => hashLink('room', code);

export default function Room({
  role,
  initial,
  resuming = false,
  onReady,
  onManual,
  onBack,
}: {
  role: Role;
  /** 링크로 열었을 때의 방 번호 */
  initial?: string;
  resuming?: boolean;
  onReady: (link: Conn) => void;
  /** 서버 없이 코드로 연결 (시그널링 서버에 닿지 못할 때) */
  onManual: () => void;
  onBack: () => void;
}) {
  const [link, setLink] = useState<RoomLink | null>(null);
  const [state, setState] = useState<LinkState>('waiting');
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState(initial ?? '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const done = useRef(false);
  const linkRef = useRef<RoomLink | null>(null);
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
    RoomLink.host()
      .then((l) => (alive ? setLink(l) : l.close()))
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [role, roomKey]);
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
  async function join(text: string) {
    const code = roomOf(text);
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
      const l = await RoomLink.join(code);
      if (gone.current) return l.close();
      setLink(l);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      joining.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (role === 'guest' && initial) void join(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** 들어가기에 실패하면 다시 넣을 수 있게 */
  const retry = () => {
    link?.close();
    setLink(null);
    setState('waiting');
    setError(null);
  };

  const code = link?.code ?? null;
  const share = async () => {
    if (!code) return;
    const data = {
      title: L('ICE BOARD 초대', 'ICE BOARD invite'),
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
    if (await copy(roomLink(code))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const failed = state === 'failed' || state === 'closed';
  const guestIdle = role === 'guest' && !link;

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
                e.key === 'Enter' && guestIdle && void join(typed)
              }
              disabled={!guestIdle || busy}
            />
            <div className="row">
              <Button
                $tone="ice"
                disabled={!typed.trim() || busy || !guestIdle}
                onClick={() => join(typed)}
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
      {failed && !error && <Why pc={link?.pc ?? null} />}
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
      <Fallback onClick={onManual}>
        {L('연결이 안 되나요?', "Can't connect?")}{' '}
        <u>{L('코드로 연결', 'Use codes')}</u>
      </Fallback>
    </Wrap>
  );
}

/** 서버 없이 연결로 가는 작은 글 단추 */
const Fallback = styled.button`
  align-self: center;
  padding: 0.6em 0.4em;
  border: 0;
  font: inherit;
  font-size: 0.85em;
  cursor: pointer;
  color: ${C.sub};
  background: none;
  u {
    color: ${C.ice};
    text-underline-offset: 3px;
  }
  &:hover u {
    color: ${C.text};
  }
`;

const Big = styled.div`
  padding: 0.35em 0.5em;
  font-size: 2.2em;
  letter-spacing: 0.25em;
  text-align: center;
  color: ${C.ice};
  background: ${C.panelDeep};
  ${pixelBox(C.line)}
`;

const BigInput = styled.input`
  width: 100%;
  padding: 0.35em 0.5em;
  border: 0;
  font: inherit;
  font-size: 2em;
  letter-spacing: 0.25em;
  text-align: center;
  text-transform: uppercase;
  color: ${C.ice};
  background: ${C.panelDeep};
  ${pixelBox(C.lineStrong)}
  &::placeholder {
    color: ${C.faint};
    opacity: 0.5;
  }
  &:disabled {
    color: ${C.sub};
  }
`;
