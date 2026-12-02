import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initMusic } from './ui/music';
import { initSfx } from './ui/sfx';

// 배경 음악을 켜 두었으면 첫 누름에 시작, 효과음 장치도 첫 누름에 깨움
initMusic();
initSfx();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
