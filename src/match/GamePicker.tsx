/*
 * 게임 바꾸기 창 (온라인 방): 같은 방·연결 그대로 다른 게임으로 새 판을 청함
 * 게임 그림 + 이름 칸, 지금 게임은 표시만 (고를 수 없음), X·바깥·Esc로 닫힘
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { GameId } from '../games/rules';
import { useEscape } from '../components/escape';
import { gameIcon } from '../screens/gameIcon';
import { GAME_ORDER, gameName } from '../games/registry';
import { L } from '../app/i18n';
import { IconButton } from '../components/icons';
import { isFontReady, whenFontReady } from '../games/janggi/pixel';
import { C, backdrop, dialogCard, pixelBox } from '../app/theme';

export default function GamePicker({
  current,
  onPick,
  onClose,
}: {
  current: GameId;
  onPick: (k: GameId) => void;
  onClose: () => void;
}) {
  const [font, setFont] = useState(isFontReady);
  useEffect(() => whenFontReady(() => setFont(true)), []);
  useEscape(onClose);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const others = GAME_ORDER.filter((k) => k !== current);
  return (
    <Back onClick={onClose}>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={L('게임 바꾸기', 'Switch game')}
        onClick={(e) => e.stopPropagation()}
      >
        <IconButton
          className="x"
          icon="close"
          label={L('닫기', 'Close')}
          onClick={onClose}
        />
        <h2>{L('게임 바꾸기', 'Switch game')}</h2>
        <p>
          {L(
            '상대가 받으면 같은 방에서 바로 시작해요',
            'Starts right away in this room once your opponent accepts'
          )}
        </p>
        <div className="grid">
          {GAME_ORDER.map((k) => (
            <button
              key={k}
              ref={k === others[0] ? first : undefined}
              disabled={k === current}
              aria-current={k === current}
              onClick={() => onPick(k)}
            >
              <img src={gameIcon(k, font)} alt="" />
              <span>{gameName(k)}</span>
              {k === current && <small>{L('지금', 'Now')}</small>}
            </button>
          ))}
        </div>
      </div>
    </Back>
  );
}

const Back = styled.div`
  /* 결과 창 (55)보다 위, 확인 창 (60)보다 아래 */
  ${backdrop}
  z-index: 58;

  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
    width: min(24rem, 100%);
    padding: 1.2em 1em 1em;
    text-align: center;
    ${dialogCard}
  }
  .x {
    position: absolute;
    top: 0.3em;
    right: 0.3em;
  }
  h2 {
    margin: 0;
    font-size: 1.3em;
    font-weight: 400;
    color: ${C.ice};
  }
  p {
    margin: 0 0 0.4em;
    font-size: 0.85em;
    color: ${C.sub};
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5em;
    width: 100%;
  }
  button {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25em;
    padding: 0.6em 0.2em 0.5em;
    border: 0;
    font: inherit;
    font-size: 0.85em;
    color: ${C.text};
    cursor: pointer;
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    img {
      width: 60px;
      height: 45px;
      image-rendering: pixelated;
    }
    &:hover:not(:disabled),
    &:focus-visible {
      background: #17305a;
      ${pixelBox(C.lineStrong)}
    }
    &:disabled {
      cursor: default;
      opacity: 0.5;
    }
    small {
      position: absolute;
      top: 0.2em;
      right: 0.35em;
      font-size: 0.75em;
      color: ${C.ice};
    }
  }
`;
