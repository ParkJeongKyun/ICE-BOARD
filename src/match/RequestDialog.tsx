/*
 * 상대의 요청 (무르기·새 게임·게임 바꾸기)에 답하는 창: 화면 가운데 떠서 답할 때까지 판을 막음
 * Esc면 거절, 바깥을 눌러도 닫히지 않음 (실수로 거절하지 않게), 열리면 받기 단추에 초점
 */
import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { useEscape } from '../components/escape';
import { L } from '../app/i18n';
import { Button, C, backdrop, dialogCard } from '../app/theme';

export default function RequestDialog({
  text,
  onReply,
}: {
  text: string;
  onReply: (ok: boolean) => void;
}) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => okRef.current?.focus(), []);
  useEscape(() => onReply(false));
  return (
    <Back>
      <div
        className="card"
        role="alertdialog"
        aria-modal="true"
        aria-label={text}
      >
        <p>{text}</p>
        <div className="row">
          <Button onClick={() => onReply(false)}>{L('거절', 'Decline')}</Button>
          <Button ref={okRef} $tone="ice" onClick={() => onReply(true)}>
            {L('받기', 'Accept')}
          </Button>
        </div>
      </div>
    </Back>
  );
}

const Back = styled.div`
  ${backdrop}

  .card {
    display: flex;
    flex-direction: column;
    gap: 1em;
    width: min(22rem, 100%);
    padding: 1.3em 1.2em 1em;
    text-align: center;
    ${dialogCard}
  }
  p {
    margin: 0;
    font-size: 1.05em;
    line-height: 1.5;
    color: ${C.text};
  }
  .row {
    display: flex;
    gap: 0.6em;
    > * {
      flex: 1;
    }
  }
`;
