import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initMusic } from './ui/music';

// 배경 음악을 켜 두었으면 첫 누름에 시작
initMusic();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
