/*
 * 채팅 (온라인·컴퓨터와·한 화면 둘이 모두 같은 모양): 메신저처럼 말풍선 + 빠른 말 + 입력 줄
 * - 단추 줄의 [말풍선 채팅 N] (새 글 수) → 팝업 (화면 배치는 그대로): 넓은 화면은 오른쪽 아래 창, 휴대폰은 아래 시트
 * - 닫기: 오른쪽 위 X·Esc·다시 [채팅] (휴대폰은 바깥을 눌러도)
 * - 빠른 말 (좋은 수!·GG …): 입력 위 한 줄, 누르면 그 말을 채팅으로 바로 보냄 (지금 말로)
 * - 휴대폰: 화면 키보드가 올라오면 창도 그만큼 올라감 (입력 칸이 키보드에 가리지 않게)
 * - 열면 입력 칸에 바로 초점, 보낸 뒤에도 초점 유지 (이어서 쓰기), 새 글이 오면 맨 아래로
 * 글은 세션 (온라인)이나 화면 (컴퓨터와)이 들고 있음, 새 글은 이름 옆 말풍선으로도 잠깐 보임 (Match)
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { CHAT_MAX } from '../net/protocol';
import type { Session } from '../net/session';
import { useEscape } from '../components/escape';
import { L } from '../app/i18n';
import { Icon } from '../components/icons';
import { Button, C, pixelBox } from '../app/theme';

type Props = {
  log: Session['chat'];
  peer: string;
  onSend: (text: string) => void;
  disabled?: boolean;
};

/** 창 안 줄 높이 (입력 칸·단추를 같게) */
const H = 32;

/** 빠른 말 (누를 때의 말로 보냄) */
const QUICK = () => [
  L('좋은 수!', 'Nice move!'),
  L('흠…', 'Hmm…'),
  L('잘 부탁해요', 'Good luck!'),
  L('잠깐만요', 'One sec'),
  L('한 게임 더?', 'Rematch?'),
  'GG',
];

/** 휴대폰 화면 키보드 높이 (창을 그만큼 올림), 없으면 0 */
function useKeyboardInset(on: boolean) {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = typeof visualViewport !== 'undefined' ? visualViewport : null;
    if (!on || !vv) return;
    const fit = () =>
      setInset(Math.max(0, innerHeight - vv.height - vv.offsetTop));
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
      setInset(0);
    };
  }, [on]);
  return inset;
}

export default function Chat({ log, peer, onSend, disabled = false }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const inset = useKeyboardInset(open);
  /** 마지막으로 본 글 (열려 있는 동안은 다 본 것), 그 뒤 상대 글이 새 글 */
  const last = log.at(-1);
  const [seen, setSeen] = useState(last);
  useEffect(() => {
    if (open) setSeen(last);
  }, [open, last]);
  const unread = open
    ? 0
    : log
        .slice(seen ? log.lastIndexOf(seen) + 1 : 0)
        .filter((m) => m.by === 'peer').length;
  useEscape(() => setOpen(false), open);
  // 열 때 입력 칸에 초점, 새 글마다 맨 아래로 (글 수는 30줄에서 멈추니 마지막 글로 봄)
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last, open, inset]);

  const send = () => {
    const t = text.trim();
    if (!t || disabled) return;
    onSend(t);
    setText('');
    input.current?.focus();
  };

  return (
    <>
      <ChatButton
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          unread > 0
            ? L(`채팅, 새 글 ${unread}개`, `Chat, ${unread} new`)
            : L('채팅', 'Chat')
        }
      >
        <Icon name="chat" />
        {L('채팅', 'Chat')}
        {unread > 0 && <b className="badge">{unread}</b>}
      </ChatButton>
      {open && (
        <Back
          onClick={() => setOpen(false)}
          style={{ paddingBottom: inset || undefined }}
        >
          <Pop
            role="dialog"
            aria-label={L('채팅', 'Chat')}
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              <h3>
                {L('채팅', 'Chat')} <small>· {peer}</small>
              </h3>
              <Flat
                className="x"
                onClick={() => setOpen(false)}
                aria-label={L('닫기', 'Close')}
                title={L('닫기', 'Close')}
              >
                <Icon name="close" size="0.9em" />
              </Flat>
            </header>
            <ol
              ref={list}
              aria-live="polite"
              aria-label={L('채팅 글', 'Messages')}
            >
              {log.length === 0 && (
                <li className="empty">
                  {L(
                    '아직 대화가 없어요. 먼저 인사해 보세요',
                    'No messages yet. Say hi!'
                  )}
                </li>
              )}
              {log.map((m, k) => (
                <li key={`${m.at}-${k}`} data-me={m.by === 'me'}>
                  {m.by === 'peer' && <small>{peer}</small>}
                  <span>{m.text}</span>
                </li>
              ))}
            </ol>
            <div className="quick" aria-label={L('빠른 말', 'Quick messages')}>
              {QUICK().map((q) => (
                <Flat
                  key={q}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSend(q);
                    input.current?.focus();
                  }}
                >
                  {q}
                </Flat>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <input
                ref={input}
                value={text}
                maxLength={CHAT_MAX}
                placeholder={
                  disabled
                    ? L('연결을 기다리는 중…', 'Waiting for connection…')
                    : L('메시지 보내기', 'Message')
                }
                disabled={disabled}
                onChange={(e) => setText(e.target.value)}
                aria-label={L('채팅 메시지', 'Chat message')}
                enterKeyHint="send"
                autoComplete="off"
              />
              <Flat
                className="send"
                type="submit"
                disabled={disabled || !text.trim()}
                aria-label={L('보내기', 'Send')}
                title={L('보내기', 'Send')}
              >
                <Icon name="send" size="0.95em" />
              </Flat>
            </form>
          </Pop>
        </Back>
      )}
    </>
  );
}

const ChatButton = styled(Button)`
  .badge {
    min-width: 1.4em;
    padding: 0 0.35em;
    font-weight: normal;
    color: ${C.ink};
    background: ${C.accent};
  }
`;

/**
 * 채팅 창 안 단추: 납작하게 (아래 두께 없음), 입력 칸과 같은 테두리·높이라 한 줄에 반듯이 맞음
 */
const Flat = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  height: ${H}px;
  padding: 0 0.65em;
  border: 0;
  font: inherit;
  font-size: 0.8em;
  white-space: nowrap;
  cursor: pointer;
  color: ${C.text};
  background: ${C.panelDeep};
  ${pixelBox(C.line)}
  &:hover:not(:disabled) {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }
  &:disabled {
    cursor: default;
    color: ${C.faint};
  }
`;

/* 팝업: 화면 위에 떠서 판·단추 자리는 그대로 (열고 닫아도 아무것도 움직이지 않음)
   넓은 화면은 오른쪽 아래 창 (바깥을 막지 않아 채팅하며 둘 수 있음), 휴대폰은 아래 시트 (바깥을 누르면 닫힘) */
const Back = styled.div`
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(4, 8, 18, 0.25);
  @media (min-width: 700px) {
    justify-content: flex-end;
    padding: 1em;
    background: none;
    pointer-events: none;
  }
`;

const Pop = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  height: min(40dvh, 19rem);
  padding: 8px 8px max(8px, env(safe-area-inset-bottom));
  pointer-events: auto;
  background: ${C.panel};
  ${pixelBox(C.lineStrong, '#040a16')}
  @media (min-width: 700px) {
    width: 18rem;
    height: 21rem;
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: ${H}px;
  }
  .x {
    width: ${H}px;
    padding: 0;
  }
  h3 {
    margin: 0;
    font-size: 0.85em;
    font-weight: normal;
    color: ${C.text};
    small {
      color: ${C.faint};
    }
  }
  ol {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-height: 0;
    margin: 0;
    padding: 8px;
    overflow-y: auto;
    overscroll-behavior: contain;
    list-style: none;
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
  }
  li {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    max-width: 82%;
    font-size: 0.82em;
    line-height: 1.4;
    word-break: break-word;
    small {
      font-size: 0.8em;
      color: ${C.faint};
    }
    span {
      padding: 3px 8px;
      color: ${C.text};
      background: ${C.panel};
      ${pixelBox(C.line)}
    }
  }
  li[data-me='true'] {
    align-self: flex-end;
    align-items: flex-end;
    span {
      color: ${C.ink};
      background: ${C.ice};
      ${pixelBox(C.ice)}
    }
  }
  li.empty {
    align-self: center;
    max-width: none;
    margin: auto 0;
    color: ${C.faint};
  }
  /* 빠른 말: 옆으로 밀어 보는 한 줄 (테두리가 잘리지 않게 위아래 1칸 여유) */
  .quick {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    padding: 2px;
    margin: -2px;
    scrollbar-width: none;
    > button {
      height: 26px;
      font-size: 0.75em;
    }
  }
  form {
    display: flex;
    gap: 6px;
  }
  input {
    flex: 1;
    min-width: 0;
    height: ${H}px;
    padding: 0 8px;
    border: 0;
    font: inherit;
    font-size: 16px; /* 휴대폰에서 누를 때 화면이 커지지 않게 */
    color: ${C.text};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    &:focus {
      outline: none;
      ${pixelBox(C.accent)}
    }
  }
  .send {
    width: ${H + 4}px;
    padding: 0;
  }
`;
