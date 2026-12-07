import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import { initMusic } from './app/music';
import { initSfx } from './app/sfx';
import { watchErrors } from './net/telemetry';

// 배경 음악을 켜 두었으면 첫 누름에 시작, 효과음 장치도 첫 누름에 깨움
initMusic();
initSfx();
// 버그 추적: 잡히지 않은 오류 (배포 주소에서만 보냄)
watchErrors();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
