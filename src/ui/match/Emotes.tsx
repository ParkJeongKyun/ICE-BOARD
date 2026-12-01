/*
 * 감정 표현: 평소엔 둥근 단추 하나, 누르면 여덟 가지가 단추에서 차례로 펼쳐짐 → 고르면 내 이름표 위에 잠깐 크게
 * - 온라인은 상대 화면에도 (상대 이름표 위), 컴퓨터와는 컴퓨터가 가끔 받아 줌
 * - 고른 뒤 잠깐 (COOLDOWN) 쉬어야 또 보낼 수 있음 (마구 눌러 화면을 어지럽히지 않게)
 * - 바깥을 누르거나 Esc면 접힘
 */
import { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { EMOTE_COUNT } from '../../net/protocol';
import { useEscape } from '../escape';
import { L } from '../i18n';
import { C, pixelBox } from '../theme';

/** 감정 표현 (번호는 통신에 실리니 차례를 바꾸지 않음) */
export const EMOTES: { char: string; ko: string; en: string }[] = [
  { char: '👋', ko: '안녕', en: 'Hi' },
  { char: '👍', ko: '좋아', en: 'Nice' },
  { char: '😆', ko: '하하', en: 'Haha' },
  { char: '😮', ko: '오!', en: 'Wow' },
  { char: '🤔', ko: '음…', en: 'Hmm' },
  { char: '😢', ko: '아쉽다', en: 'Oops' },
  { char: '😤', ko: '분하다', en: 'Grr' },
  { char: '🔥', ko: '불타오른다', en: 'On fire' },
];
if (EMOTES.length !== EMOTE_COUNT) throw new Error('EMOTES ≠ EMOTE_COUNT');

/** 보낸 뒤 쉬는 시간 (ms) */
const COOLDOWN = 1500;
/** 이름표 위에 떠 있는 시간 (ms) */
export const EMOTE_MS = 2200;

/** 컴퓨터가 받아 주는 감정 표현 (내 것 → 컴퓨터 것) */
const REPLY = [0, 2, 6, 4, 4, 1, 2, 7];
/** 컴퓨터가 받아 줄지와 그 표현 (절반쯤) */
export const cpuReply = (id: number) =>
  Math.random() < 0.55 ? REPLY[id] : null;

export default function Emotes({
  onPick,
  disabled = false,
}: {
  onPick: (id: number) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [resting, setResting] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEscape(() => setOpen(false), open);
  // 바깥을 누르면 접힘
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener('pointerdown', down);
    return () => removeEventListener('pointerdown', down);
  }, [open]);
  useEffect(() => {
    if (!resting) return;
    const t = setTimeout(() => setResting(false), COOLDOWN);
    return () => clearTimeout(t);
  }, [resting]);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  const pick = (id: number) => {
    setOpen(false);
    setResting(true);
    onPick(id);
    // 고른 단추가 사라져도 키보드 자리는 둥근 단추로 (쉬는 동안도 초점은 남게 disabled 대신 aria-disabled)
    toggle.current?.focus({ preventScroll: true });
  };
  return (
    <Wrap ref={box}>
      <button
        ref={toggle}
        className="toggle"
        aria-label={L('감정 표현', 'Emotes')}
        aria-expanded={open}
        aria-haspopup="menu"
        data-open={open}
        disabled={disabled}
        aria-disabled={resting || undefined}
        data-resting={resting}
        onClick={() => !resting && setOpen((v) => !v)}
      >
        {open ? '✕' : '🙂'}
      </button>
      {open && (
        <div
          className="fan"
          role="menu"
          aria-label={L('감정 표현 고르기', 'Pick an emote')}
        >
          {EMOTES.map((e, i) => (
            <button
              key={i}
              role="menuitem"
              title={L(e.ko, e.en)}
              aria-label={L(e.ko, e.en)}
              style={{ animationDelay: `${i * 28}ms` }}
              onClick={() => pick(i)}
            >
              {e.char}
            </button>
          ))}
        </div>
      )}
    </Wrap>
  );
}

/** 이름표 위에 뜨는 감정 표현 (톡 튀어나왔다 사라짐) */
export function EmotePop({ id }: { id: number }) {
  return (
    <Pop aria-label={L(EMOTES[id].ko, EMOTES[id].en)} role="img">
      {EMOTES[id].char}
    </Pop>
  );
}

const unfold = keyframes`
  from { opacity: 0; transform: translate(40%, -40%) scale(0.2); }
  to { opacity: 1; transform: none; }
`;

const Wrap = styled.div`
  position: relative;
  flex: none;
  align-self: center;
  .toggle {
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 50%;
    font-size: 1.3em;
    line-height: 1;
    cursor: pointer;
    color: ${C.text};
    background: ${C.panel};
    box-shadow:
      0 0 0 2px ${C.lineStrong},
      0 3px 0 2px ${C.panelDeep};
    -webkit-tap-highlight-color: transparent;
    transition: transform 0.12s;
    &[data-open='true'] {
      transform: rotate(90deg);
      background: #16305a;
      box-shadow:
        0 0 0 2px ${C.accent},
        0 3px 0 2px ${C.panelDeep};
    }
    &:disabled,
    &[data-resting='true'] {
      opacity: 0.45;
      cursor: default;
    }
  }
  /* 펼친 것: 단추 아래로 4×2 (오른쪽 위 = 단추 쪽에서 차례로 튀어나옴) */
  .fan {
    position: absolute;
    z-index: 30;
    top: calc(100% + 8px);
    right: 0;
    display: grid;
    grid-template-columns: repeat(4, 44px);
    gap: 6px;
    padding: 8px;
    background: rgba(11, 23, 48, 0.94);
    ${pixelBox(C.lineStrong)}
    button {
      width: 44px;
      height: 44px;
      border: 0;
      border-radius: 50%;
      font-size: 1.35em;
      line-height: 1;
      cursor: pointer;
      background: ${C.panelDeep};
      box-shadow: 0 0 0 2px ${C.line};
      animation: ${unfold} 0.18s ease-out both;
      -webkit-tap-highlight-color: transparent;
      &:hover,
      &:focus-visible {
        background: #16305a;
        box-shadow: 0 0 0 2px ${C.accent};
      }
      &:active {
        transform: scale(0.9);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      button {
        animation: none;
      }
    }
  }
`;

const pop = keyframes`
  0% { opacity: 0; transform: translate(-50%, 6px) scale(0.3); }
  14% { opacity: 1; transform: translate(-50%, -4px) scale(1.25); }
  24% { transform: translate(-50%, 0) scale(1); }
  82% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -8px) scale(0.9); }
`;

const Pop = styled.i`
  position: absolute;
  z-index: 5;
  left: 50%;
  bottom: calc(100% - 0.2em);
  font-style: normal;
  font-size: 2.1em;
  line-height: 1;
  pointer-events: none;
  filter: drop-shadow(0 2px 0 rgba(4, 8, 18, 0.6));
  animation: ${pop} ${EMOTE_MS}ms ease-out both;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    transform: translateX(-50%);
  }
`;
