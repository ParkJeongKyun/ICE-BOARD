/*
 * QR 코드 (초대 링크를 휴대폰 카메라로 찍어 바로 참가): qrcode-generator (MIT)로 칸을 만들고 캔버스에 또렷하게 그림
 * 흰 바탕 + 검은 칸, 둘레 여백 4칸 (카메라가 잘 읽게)
 */
import qrcode from 'qrcode-generator';
import { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { C, pixelBox } from '../app/theme';
import { L } from '../app/i18n';

export default function Qr({
  text,
  size = 240,
}: {
  text: string;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const q = qrcode(0, 'L');
    q.addData(text, 'Byte');
    q.make();
    const n = q.getModuleCount();
    const quiet = 4;
    // 칸 하나를 정수 픽셀로 (흐려지지 않게)
    const dpr = devicePixelRatio || 1;
    const cell = Math.max(1, Math.floor((size * dpr) / (n + quiet * 2)));
    const px = cell * (n + quiet * 2);
    cv.width = px;
    cv.height = px;
    cv.style.width = `${px / dpr}px`;
    cv.style.height = `${px / dpr}px`;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, px, px);
    g.fillStyle = '#0a1222';
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (q.isDark(r, c))
          g.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
  }, [text, size]);
  return (
    <Frame>
      <canvas
        ref={ref}
        role="img"
        aria-label={L('초대 링크 QR 코드', 'Invite link QR code')}
      />
    </Frame>
  );
}

const Frame = styled.div`
  display: inline-flex;
  padding: 6px;
  background: #ffffff;
  ${pixelBox(C.lineStrong)}
  canvas {
    display: block;
    image-rendering: pixelated;
  }
`;
