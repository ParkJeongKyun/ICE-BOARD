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
  // 방 링크로 들어왔으면 바로 들어감
  useEffect(() => {
    if (role === 'guest' && initial && !gone.current)
      void join(initial, false, initialVia);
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

  // 기다린 시간: 지금 단계 (상대 기다림·연결하는 중)가 시작된 때부터, 단계가 바뀌면 0부터
  const phase = error
    ? 'error'
    : failed
      ? 'failed'
      : state === 'connecting'
        ? 'connecting'
        : role === 'host' && code
          ? 'waiting'
          : 'idle';
  const [since, setSince] = useState({ phase, at: Date.now() });
  if (since.phase !== phase) setSince({ phase, at: Date.now() });
  const [now, setNow] = useState(() => Date.now());
  const ticking = phase === 'waiting' || phase === 'connecting';
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ticking]);
  const waited = Math.max(0, Math.floor((now - since.at) / 1000));
  const clock = `${Math.floor(waited / 60)}:${String(waited % 60).padStart(2, '0')}`;
  /**
   * 서버로 연결 권하기 (P2P일 때): 실패했거나, 연결하는 중이 10초를 넘거나, 방장이 45초 넘게 기다림
   * (방장은 상대 쪽 실패를 모르니 오래 기다리면 상대가 막혔을 수 있음)
   */
  const nudge =
    via === 'p2p' &&
    (phase === 'failed' ||
      // 번호를 덜 넣은 것 같은 내 실수는 빼고 (방장 쪽 오류·번호를 다 넣고 난 오류만)
      (phase === 'error' && (role === 'host' || !!roomOf(typed))) ||
      (phase === 'connecting' && waited >= 10) ||
      (phase === 'waiting' && waited >= 45));

  return (
    <Wrap>
      <header>
        <Button $tone="ghost" onClick={onBack} aria-label={L('뒤로', 'Back')}>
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
                ? L('브라우저끼리 바로 연결', 'Direct, browser to browser')
                : L('직접 연결이 안 될 때', "When direct doesn't work")}
            </small>
          </button>
        ))}
      </ViaPick>
      {via === 'server' && (
        <p className="via-note">
          {L(
            '상대도 서버로 연결이어야 해요. 링크나 QR로 들어오면 저절로 맞춰져요',
            'Your opponent needs Via server too. Opening the link or QR sets it automatically.'
          )}
        </p>
      )}

      {role === 'host' ? (
        <Step>
          <div>
            <h3>{L('방 번호 보내기', 'Send the room code')}</h3>
            <Big aria-label={L('방 번호', 'Room code')}>{code ?? '······'}</Big>
            <div className="row split">
              <Button $tone="ice" disabled={!code} onClick={share}>
                {copied
                  ? L('링크를 복사했어요', 'Link copied')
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
          {ticking && !error && <span className="timer">{clock}</span>}
        </Status>
      )}
      {failed && !error && via === 'p2p' && <Why pc={link?.pc ?? null} />}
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
      {nudge && (
        <Notice role="note">
          <p>
            {phase === 'waiting'
              ? L(
                  '상대가 못 들어오나요? 서버로 연결해 보세요.',
                  'Opponent stuck? Try Via server.'
                )
              : L(
                  '서버로 연결하면 대부분 돼요.',
                  'Via server usually works.'
                )}{' '}
            {role === 'host'
              ? L('바꾼 뒤 새 링크를 보내요.', 'Then send the new link.')
              : L('방장도 바꿔야 해요.', 'The host must switch too.')}
          </p>
          <Button $tone="ice" onClick={() => pick('server')}>
            {L('서버 연결로 바꾸기', 'Switch to Via server')}
          </Button>
        </Notice>
      )}
      {via === 'p2p' && !nudge && (
        <Fallback onClick={() => pick('server')}>
          {L('연결이 안 되나요?', "Can't connect?")}{' '}
          <u>{L('서버로 연결', 'Connect via server')}</u>
        </Fallback>
      )}
    </Wrap>
  );
}
