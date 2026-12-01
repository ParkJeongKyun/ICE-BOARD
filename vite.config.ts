/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

/**
 * ICE BOARD: 어디에 올려도 열리도록 상대 경로로 빌드 (정적 파일만, 서버 없음)
 * 대전은 브라우저끼리 직접 (WebRTC), 접속 코드는 사람이 주고받음
 */
export default defineConfig({
  base: './',
  server: { port: 3400 },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
    rolldownOptions: {
      output: {
        // 라이브러리는 따로 떼어, 게임만 바뀐 배포에서는 브라우저가 받아 둔 것을 다시 씀
        codeSplitting: {
          // jsQR (QR 찍기)·QR 그리기·PeerJS (방 번호 연결)는 그 화면에서만 불러오므로 따로 둠
          groups: [
            {
              name: 'vendor',
              test: /node_modules[\\/](?!(?:jsqr|qrcode-generator|peerjs|peerjs-js-binarypack|webrtc-adapter|sdp|eventemitter3)[\\/])/,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
