/*
 * QR 찍기 (방장이 상대 화면의 응답 코드 QR을 카메라로): 뒤 카메라를 켜고 0.2초마다 읽음
 * 브라우저에 QR 읽기가 있으면 (크롬 등 BarcodeDetector) 그것으로, 없으면 jsQR (Apache-2.0)을 그때만 불러옴
 * 읽으면 카메라를 끄고 글을 넘김, 카메라를 못 쓰면 (권한 거절·https 아님) 이유를 보여 줌
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { Button, C, pixelBox } from '../theme';
import { L } from '../i18n';
import { markLanUnlocked } from './lanAssist';

type Detector = {
  detect(src: CanvasImageSource): Promise<{ rawValue: string }[]>;
};

export default function QrScan({
  onText,
  onClose,
}: {
  onText: (text: string) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const got = useRef(onText);
  got.current = onText;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let alive = true;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        // 권한을 묻는 사이 닫았으면 카메라를 바로 끔 (켜진 채 남지 않게)
        if (!alive) return stream.getTracks().forEach((t) => t.stop());
        // 카메라 권한을 받았으니 내부 IP도 보임 (같은 와이파이 연결)
        markLanUnlocked();
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const Native = (
          window as unknown as {
            BarcodeDetector?: new (o: { formats: string[] }) => Detector;
          }
        ).BarcodeDetector;
        const detector = Native ? new Native({ formats: ['qr_code'] }) : null;
        const jsqr = detector ? null : (await import('jsqr')).default;
        const cv = document.createElement('canvas');
        const g = cv.getContext('2d', { willReadFrequently: true })!;
        const tick = async () => {
          if (!alive) return;
          let text: string | null = null;
          // 한 번 읽기에 실패해도 (영상이 잠깐 없음 등) 계속 찍음
          if (v.videoWidth)
            try {
              if (detector)
                text = (await detector.detect(v))[0]?.rawValue ?? null;
              else if (jsqr) {
                // 너무 크면 줄여서 (빠르게)
                const k = Math.min(1, 640 / v.videoWidth);
                cv.width = Math.round(v.videoWidth * k);
                cv.height = Math.round(v.videoHeight * k);
                g.drawImage(v, 0, 0, cv.width, cv.height);
                const img = g.getImageData(0, 0, cv.width, cv.height);
                text = jsqr(img.data, img.width, img.height)?.data ?? null;
              }
            } catch {
              text = null;
            }
          if (text && alive) {
            alive = false;
            got.current(text);
            return;
          }
          timer = window.setTimeout(tick, 200);
        };
        void tick();
      } catch {
        if (alive)
          setError(
            L(
              '카메라를 쓸 수 없어요. 권한을 허용하거나 코드를 붙여 넣어 주세요',
              "Can't use the camera. Allow camera access or paste the code instead."
            )
          );
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <Box>
      {error ? (
        <p>{error}</p>
      ) : (
        <>
          <video
            ref={video}
            muted
            playsInline
            aria-label={L('QR 찍는 카메라', 'QR scanner camera')}
          />
          <p>
            {L(
              '상대 화면의 응답 QR을 네모 안에 비춰 주세요',
              "Point at the answer QR on your opponent's screen"
            )}
          </p>
        </>
      )}
      <Button onClick={onClose}>{L('닫기', 'Close')}</Button>
    </Box>
  );
}

const Box = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  padding: 0.6em;
  background: ${C.panelDeep};
  ${pixelBox(C.line)}

  video {
    width: min(100%, 320px);
    aspect-ratio: 1;
    object-fit: cover;
    background: #000;
  }
  p {
    margin: 0;
    font-size: 0.85em;
    color: ${C.sub};
    text-align: center;
  }
`;
