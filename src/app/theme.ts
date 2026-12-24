import styled, { createGlobalStyle, css } from 'styled-components';
import uiFont from './ui-font.woff2';

/** 휴대폰 (세로 화면): matchMedia용 조건 · CSS용 */
export const PHONE_Q = '(max-width: 640px)';
export const PHONE = `@media ${PHONE_Q}`;

/**
 * 도트 얼음 테마: 겨울밤 남색 바탕, 얼음판은 옅은 하늘색, 포인트는 맑은 얼음색
 * 단추·창은 도트 테두리 (모서리가 계단처럼 깎인 2칸 테두리) + 아래 두께 (2.5D)
 */
export const C = {
  bg: '#081022',
  panel: '#102040',
  panelDeep: '#0b1730',
  line: '#2c4f78',
  lineStrong: '#5d8fbf',
  text: '#eaf6ff',
  sub: '#9fbbd8',
  // 작은 글씨도 읽히게 (배경과 명암비 AA)
  faint: '#7c9aba',
  ice: '#c4ebff',
  iceDeep: '#7cbfe8',
  accent: '#8ee0ff',
  ink: '#081022',
  red: '#ff6b78',
};

export const Global = createGlobalStyle`
  /* block: 글꼴을 받는 잠깐 동안 다른 글꼴로 그렸다 바꾸지 않음 (새로 고칠 때 글자가 깜빡이지 않게, 받아 둔 뒤엔 바로) */
  @font-face {
    font-family: 'Galmuri11';
    src: url(${uiFont}) format('woff2');
    font-display: block;
  }
  * { box-sizing: border-box; }
  html, body, #root { height: 100%; }
  html { background: ${C.bg}; }
  body {
    margin: 0;
    background: transparent;
    color: ${C.text};
    font-family: 'Galmuri11', monospace;
    font-size: 15px;
    line-height: 1.5;
    -webkit-font-smoothing: none;
    -webkit-tap-highlight-color: transparent;
    overscroll-behavior: none;
  }
  button, textarea, input { font: inherit; color: inherit; }
  /* 두 번 눌러 확대하지 않게 (단추·판), 입력칸은 글 고르기 가능 */
  button, canvas { touch-action: manipulation; }
  textarea, input { user-select: text; }
  /* 화면이 바뀌면 새 화면이 살짝 나타남 (뚝 끊기지 않게) */
  @keyframes screen-in { from { opacity: 0; } to { opacity: 1; } }
  :where(#root) > * { animation: screen-in 0.18s ease-out; }
  :focus-visible { outline: 2px dashed ${C.accent}; outline-offset: 3px; }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
  }
`;

/** 도트 테두리: 네 변만 칠하고 모서리 한 칸은 비움 (계단 모서리), depth만큼 아래 두께 */
export const pixelBox = (edge: string, depth?: string) => css`
  box-shadow:
    0 -2px 0 0 ${edge},
    0 2px 0 0 ${edge},
    -2px 0 0 0 ${edge},
    2px 0 0 0 ${edge}
      ${depth ? `, 0 6px 0 0 ${depth}, -2px 4px 0 0 ${depth}, 2px 4px 0 0 ${depth}` : ''};
`;

/** 떠 있는 창의 바탕 (화면 전체를 어둡게, 가운데 창): 설정·규칙·확인·게임 고르기 */
export const backdrop = css`
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1em;
  background: rgba(4, 8, 18, 0.6);
`;
/** 떠 있는 창 (밝은 테두리 + 아래 그림자) */
export const dialogCard = css`
  background: ${C.panel};
  ${pixelBox(C.lineStrong, '#040a16')}
`;

/** 창: 짙은 남색 판 + 도트 테두리 */
export const panel = css`
  background: ${C.panel};
  ${pixelBox(C.line)}
`;

const TONE = {
  plain: {
    bg: C.panel,
    fg: C.text,
    edge: C.lineStrong,
    depth: '#06101f',
    hover: '#16294f',
  },
  ice: {
    bg: C.ice,
    fg: C.ink,
    edge: '#ffffff',
    depth: C.iceDeep,
    hover: '#dbf4ff',
  },
  red: {
    bg: C.panel,
    fg: C.red,
    edge: '#b04a5a',
    depth: '#3a1220',
    hover: '#2a1830',
  },
};

/** 단추: 도트 테두리 + 아래 두께, 누르면 두께만큼 내려앉음 */
export const Button = styled.button<{ $tone?: keyof typeof TONE }>`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45em;
  min-height: 2.6em;
  margin: 2px 2px 6px;
  padding: 0 1em;
  border: 0;
  border-radius: 0;
  cursor: pointer;
  white-space: nowrap;
  color: ${({ $tone = 'plain' }) => TONE[$tone].fg};
  background: ${({ $tone = 'plain' }) => TONE[$tone].bg};
  ${({ $tone = 'plain' }) => pixelBox(TONE[$tone].edge, TONE[$tone].depth)}
  transition: transform 0.05s;

  &:hover:not(:disabled) {
    background: ${({ $tone = 'plain' }) => TONE[$tone].hover};
  }
  &:active:not(:disabled) {
    transform: translateY(4px);
    ${({ $tone = 'plain' }) => pixelBox(TONE[$tone].edge)}
  }
  /* 못 누름: 어떤 빛깔이든 같은 흐린 모양 (얼음빛 단추가 더 눈에 띄는 일 없게)
     두께와 자리는 그대로 (누를 수 있다 없다가 자주 바뀌는 단추가 그때마다 4px 오르내리지 않게) */
  &:disabled {
    cursor: default;
    color: ${C.faint};
    background: ${C.panelDeep};
    ${pixelBox(C.line, '#06101f')}
  }
`;

/** 작은 영문 머리말 + 한글 제목 */
export const Heading = styled.h2<{ $over?: string }>`
  display: flex;
  flex-direction: column;
  gap: 0.3em;
  margin: 0;
  font-size: 1.6em;
  font-weight: 400;

  &::before {
    content: ${({ $over }) => ($over ? `'${$over}'` : 'none')};
    font-size: 0.5em;
    letter-spacing: 0.2em;
    color: ${C.accent};
  }
`;
