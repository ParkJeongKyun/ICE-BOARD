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
