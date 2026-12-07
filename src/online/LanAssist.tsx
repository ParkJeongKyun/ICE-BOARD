/*
 * 같은 와이파이 연결 켜기·끄기 (P2P 연결만): 마이크 권한을 받아 브라우저가 진짜 내부 주소를 내놓게 (net/lan.ts)
 * 켜짐 여부는 방 화면이 쥐고 (안 된 이유 짐작에도 씀), 켜지면 onChange(true) → 방 화면이 실패한 연결을 다시 시도
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { lockLan, probeLocalIps, unlockLan } from '../net/lan';
import type { Role } from '../net/session';
import { L } from '../app/i18n';
import { Button, C, pixelBox } from '../app/theme';

export default function LanAssist({
  role,
  lan,
  onChange,
}: {
  role: Role;
  /** 켜짐 */
  lan: boolean;
  onChange: (on: boolean) => void;
}) {
  /** 켠 뒤 이 브라우저가 실제로 내놓는 내부 주소 (진단: 비면 권한을 줘도 숨기는 브라우저) */
  const [myIps, setMyIps] = useState<string[] | null>(null);
  useEffect(() => {
    if (!lan) return setMyIps(null);
    let alive = true;
    void probeLocalIps().then((ips) => alive && setMyIps(ips));
    return () => {
      alive = false;
    };
  }, [lan]);
  const [lanAsk, setLanAsk] = useState<
    'idle' | 'busy' | 'denied' | 'none' | 'off'
  >('idle');
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  /** 끄기: 이제부터 만드는 연결엔 내부 주소를 넣지 않음 (마이크 권한 자체는 브라우저 설정에서만 지울 수 있음) */
  const turnOffLan = () => {
    lockLan();
    setLanAsk('off');
    onChange(false);
  };
  const turnOnLan = async () => {
    setLanAsk('busy');
    const r = await unlockLan();
    if (gone.current) return;
    setLanAsk(r === 'ok' ? 'idle' : r);
    if (r === 'ok') onChange(true);
  };

  return (
    <LanBox data-on={lan}>
      {lan ? (
        <>
          {myIps && myIps.length === 0 ? (
            <p className="warn">
              {L(
                '⚠ 켰지만 이 브라우저에서는 안 돼요. 크롬이나 사파리로 열어 보세요',
                "⚠ On, but it doesn't work in this browser. Try Chrome or Safari."
              )}
            </p>
          ) : (
            <p>
              {L('✓ 같은 와이파이 연결 켜짐', '✓ Same Wi-Fi mode on')}
              {myIps?.length ? (
                <small>
                  {' '}
                  · {L('내 기기 주소', 'My local address')} {myIps[0]}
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
                  '같은 와이파이에서 할 건가요? 방 번호를 보내기 전에 켜 두세요',
                  'Playing on the same Wi-Fi? Turn this on before sending the code.'
                )
              : L(
                  '같은 와이파이인데 연결이 안 되나요?',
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
                  '껐어요. 마이크 권한은 주소창 자물쇠 아이콘에서 끌 수 있어요',
                  'Turned off. You can remove microphone access from the lock icon in the address bar.'
                )
              : lanAsk === 'none'
                ? L(
                    '이 기기는 마이크가 없어서 켤 수 없어요. 상대가 켜거나, 한 명이 모바일 데이터(LTE)로 들어오거나, [서버로 연결]로 해 주세요',
                    'This device has no microphone. Ask your opponent to turn it on, have one of you use mobile data, or use [Via server].'
                  )
                : lanAsk === 'denied'
                  ? L(
                      '마이크 권한을 받지 못했어요. 자물쇠 아이콘에서 허용하거나, 한 명이 모바일 데이터(LTE)로 들어오거나, [서버로 연결]로 해 주세요',
                      'Microphone access was denied. Allow it from the lock icon, have one of you use mobile data, or use [Via server].'
                    )
                  : L(
                      '같은 와이파이끼리 연결하려면 마이크 권한이 필요해요. 소리를 듣거나 녹음하지는 않아요. 한 사람만 켜면 돼요',
                      'Connecting on the same Wi-Fi needs microphone access. Nothing is heard or recorded. Only one of you needs to do this.'
                    )}
          </small>
        </>
      )}
    </LanBox>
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
