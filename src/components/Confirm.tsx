/*
 * 확인 창 (브라우저 기본 confirm 대신): 도트 창, 바깥을 누르거나 Esc면 취소, 열리면 확인 단추에 초점
 * const [dialog, ask] = useConfirm();  if (await ask('기권할까요?', '기권')) …;  그리고 dialog를 화면에 둠
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import styled from 'styled-components';
import { useEscape } from './escape';
import { L } from '../app/i18n';
import { Button, C, backdrop, dialogCard } from '../app/theme';

type Pending = {
  text: string;
  ok: string;
  danger: boolean;
  done: (yes: boolean) => void;
};

export function useConfirm(): [
  ReactNode,
  (text: string, ok?: string, danger?: boolean) => Promise<boolean>,
] {
  const [pending, setPending] = useState<Pending | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);

  const ask = useCallback(
    (text: string, ok = L('확인', 'OK'), danger = false) =>
      new Promise<boolean>((done) => setPending({ text, ok, danger, done })),
    []
  );
  const close = (yes: boolean) => {
    pending?.done(yes);
    setPending(null);
  };

  useEffect(() => {
    if (pending) okRef.current?.focus();
  }, [pending]);
  useEscape(() => {
    pending?.done(false);
    setPending(null);
  }, !!pending);

  const dialog = pending ? (
    <Back onClick={() => close(false)}>
      <div
        className="card"
        role="alertdialog"
        aria-modal="true"
        aria-label={pending.text}
        onClick={(e) => e.stopPropagation()}
      >
        <p>{pending.text}</p>
        <div className="row">
          <Button onClick={() => close(false)}>{L('취소', 'Cancel')}</Button>
          <Button
            ref={okRef}
            $tone={pending.danger ? 'red' : 'ice'}
            onClick={() => close(true)}
          >
            {pending.ok}
          </Button>
        </div>
      </div>
    </Back>
  ) : null;
  return [dialog, ask];
}

const Back = styled.div`
  ${backdrop}

  .card {
    display: flex;
    flex-direction: column;
    gap: 1em;
    min-width: min(18rem, 100%);
    padding: 1.3em 1.2em 1em;
    text-align: center;
    ${dialogCard}
  }
  p {
    margin: 0;
    font-size: 1.05em;
    color: ${C.text};
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 0.6em;
    > * {
      flex: 1;
    }
  }
`;
