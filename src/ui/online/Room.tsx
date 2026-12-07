/*
 * 온라인 대전 연결 (방 번호): 방장은 방 번호 6자리를 보내고 기다림, 상대는 번호를 넣거나 링크·QR로 열면 바로 연결
 * 연결 방식 두 가지 (위에서 고름, 기억해 둠)
 * - P2P 연결: 브라우저끼리 바로 (room.ts, 시그널링 서버는 처음 소개만), 막히는 망이 있음
 * - 서버로 연결: 중계 서버 (relay.ts → relay/)를 거쳐, 웹소켓만 되면 어디서나
 * 방 링크에 방식이 들어 있어 (#room= · #relay=) 링크로 열면 저절로 맞춤, 상대는 여섯 자리를 다 넣으면 바로 들어감
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { Conn, LinkState } from '../../net/conn';
import { RelayLink } from '../../net/relay';
import { ROOM_LEN, RoomLink, roomOf } from '../../net/room';
import type { GameId } from '../../games/rules';
import type { Role } from '../../net/session';
import {
  Notice,
  Status,
  Step,
  Why,
  Wrap,
  copy,
  inKakao,
  openOutside,
} from './parts';
import { hashLink, useWakeLock } from './links';
import {
  lanUnlocked,
  lockLan,
  probeLocalIps,
  restoreLan,
  unlockLan,
} from './lanAssist';
import Qr from './Qr';
import { gameName } from '../games';
import { L } from '../i18n';
import { loadVia, saveVia, type Via } from '../store';
import { Button, C, Heading, pixelBox } from '../theme';

type Link = RoomLink | RelayLink;

/** 방 링크: 지금 주소 + #room=번호 (열면 바로 들어감) */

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
  const [via, setVia] = useState<Via>(() => initialVia ?? loadVia());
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
  /** 켠 뒤 이 브라우저가 실제로 내놓는 내부 주소 (진단: 비면 권한을 줘도 숨기는 브라우저) */
  const [myIps, setMyIps] = useState<string[] | null>(null);
  useEffect(() => {
    if (!lan) return;
    let alive = true;
    void probeLocalIps().then((ips) => alive && setMyIps(ips));
    return () => {
      alive = false;
    };
  }, [lan]);
  const [lanAsk, setLanAsk] = useState<
    'idle' | 'busy' | 'denied' | 'none' | 'off'
  >('idle');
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
    saveVia(v);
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

  /** 같은 와이파이 연결 켜기: 권한을 받고, 이미 실패했으면 바로 다시 연결 */
  // 권한 창이 떠 있는 사이 바뀐 상태 (그사이 연결 실패·화면 떠남)를 권한을 받은 뒤에 읽게
  const now = useRef({ failed, error, link, typed });
  now.current = { failed, error, link, typed };
  /** 끄기: 이제부터 만드는 연결엔 내부 주소를 넣지 않음 (마이크 권한 자체는 브라우저 설정에서만 지울 수 있음) */
  const turnOffLan = () => {
    lockLan();
    setLan(false);
    setMyIps(null);
    setLanAsk('off');
  };
  const turnOnLan = async () => {
    setLanAsk('busy');
    const r = await unlockLan();
    if (gone.current) return;
    setLanAsk(r === 'ok' ? 'idle' : r);
    if (r !== 'ok') return;
    setLan(true);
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
        <LanBox data-on={lan}>
          {lan ? (
            <>
              {myIps && myIps.length === 0 ? (
                <p className="warn">
                  {L(
                    '⚠ 켰지만 이 브라우저가 내부 주소를 계속 숨겨요. 카카오톡 등 앱 안에서 열었다면 크롬·사파리로 다시 열거나, 상대가 켜 주세요',
                    '⚠ On, but this browser still hides its local address. If opened inside an app (KakaoTalk etc.), reopen in Chrome/Safari, or ask your opponent to turn it on'
                  )}
                </p>
              ) : (
                <p>
                  {L('✓ 같은 와이파이 연결 켜짐', '✓ Same Wi-Fi mode on')}
                  {myIps?.length ? (
                    <small>
                      {' '}
                      · {L('내 내부 주소', 'My local address')} {myIps[0]}
                    </small>
                  ) : null}
                </p>
              )}
              <button
                className="off"
                role="switch"
                aria-checked="true"
                aria-label={L('같은 와이파이 연결', 'Same Wi-Fi mode')}
                onClick={turnOffLan}
              >
                {L('끄기', 'Turn off')}
              </button>
            </>
          ) : (
            <>
              <p>
                {role === 'host'
                  ? L(
                      '상대가 같은 와이파이인가요? 방 번호·QR을 보내기 전에 켜 두면 바로 이어져요',
                      'Same Wi-Fi as your opponent? Turn this on before sending the code or QR'
                    )
                  : L(
                      '같은 와이파이에서 연결이 안 되나요?',
                      "Same Wi-Fi and can't connect?"
                    )}
              </p>
              {/* 권한 창을 그냥 닫으면 (파이어폭스) 답이 안 와도 다시 누를 수 있게 막지 않음 */}
              <Button onClick={turnOnLan}>
                {L('같은 와이파이 연결 켜기', 'Turn on same Wi-Fi mode')}
              </Button>
              <small>
                {lanAsk === 'off'
                  ? L(
                      '꺼졌어요. 이제부터 만드는 연결엔 내부 주소를 넣지 않아요 (마이크 권한까지 지우려면 주소창 옆 자물쇠 → 권한)',
                      'Off. New connections no longer include your local address (to remove microphone access too: lock icon by the address bar → permissions)'
                    )
                  : lanAsk === 'none'
                    ? L(
                        '이 기기에서는 마이크를 쓸 수 없어 켤 수 없어요. 상대가 켜거나, 한 사람만 데이터 (LTE)로 들어와 주세요',
                        'No microphone available here. Ask your opponent to turn it on, or have one player join on mobile data'
                      )
                    : lanAsk === 'denied'
                      ? L(
                          '권한을 받지 못했어요. 주소창 옆 자물쇠에서 마이크를 허용하거나, 한 사람만 데이터 (LTE)로 들어와 주세요',
                          'Permission was not granted. Allow the microphone from the lock icon by the address bar, or have one player join on mobile data'
                        )
                      : L(
                          "브라우저는 마이크 권한이 있어야 내부 주소를 알려 줘요. 소리는 듣지도 녹음하지도 않고 권한만 받아요. 둘 중 한 사람만 켜도 돼요. 이번 한 번만 쓰려면 권한 창에서 '이번만 허용'을 고르세요",
                          'Browsers only reveal your local address once microphone access is allowed. Nothing is heard or recorded. Only one of you needs to do this. To use it just once, choose "Allow this time"'
                        )}
              </small>
            </>
          )}
        </LanBox>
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

/** 같은 와이파이 연결 켜기 */
const LanBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4em;
  padding: 0.6em 0.8em;
  text-align: center;
  background: ${C.panelDeep};
  ${pixelBox(C.line)}
  p {
    margin: 0;
    font-size: 0.85em;
    color: ${C.text};
  }
  small {
    font-size: 0.72em;
    line-height: 1.5;
    color: ${C.sub};
  }
  &[data-on='true'] p {
    color: #5fd39a;
  }
  &[data-on='true'] p.warn {
    color: #ffd36b;
  }
  .off {
    min-height: 36px;
    padding: 0 1em;
    border: 0;
    font: inherit;
    font-size: 0.8em;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panel};
    ${pixelBox(C.line)}
  }
`;

/** 연결 방식 고르기 (P2P · 서버) */
const ViaPick = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25em;
    min-height: 56px;
    padding: 0.55em 0.5em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
  }
  button[aria-checked='true'] {
    color: ${C.ice};
    background: ${C.panel};
    ${pixelBox(C.ice)}
  }
  button:disabled {
    cursor: default;
  }
  b {
    font-size: 0.95em;
    font-weight: normal;
  }
  small {
    font-size: 0.72em;
    color: ${C.faint};
    text-align: center;
  }
`;

/** 서버로 연결로 가는 작은 글 단추 */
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
