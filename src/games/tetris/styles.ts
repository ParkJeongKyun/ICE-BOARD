/*
 * 테트리스 화면 스타일 (styled-components): 틀·위 줄·점수·게임 끝 창
 */
import styled from 'styled-components';
import { C, PHONE, pixelBox } from '../../app/theme';

export const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  height: 100dvh;
  overflow: hidden;
  padding: max(0.8em, env(safe-area-inset-top)) 0.8em
    max(0.8em, env(safe-area-inset-bottom));
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  /* 손가락 조작 자리: 판 + 둘레 빈 곳 전부 */
  .touch {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
    width: 100%;
    min-height: 0;
    touch-action: none;
  }
  .stage {
    flex: 1 1 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
    overflow: hidden;
  }
  .frame {
    position: relative;
    canvas {
      display: block;
      image-rendering: pixelated;
    }
  }
  .keys {
    margin: 0;
    font-size: 0.78em;
    color: ${C.sub};
    text-align: center;
  }
  ${PHONE} {
    gap: 0.4em;
    padding: max(0.5em, env(safe-area-inset-top)) 0.6em
      max(0.6em, env(safe-area-inset-bottom));
    .keys {
      padding: 0.4em 0 0.2em;
      font-size: 0.74em;
      color: ${C.faint};
    }
  }
`;

export const Top = styled.header`
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: min(40rem, 100%);
  .title {
    display: flex;
    flex-direction: column;
    b {
      font-size: 1.15em;
    }
    small {
      font-size: 0.75em;
      color: ${C.sub};
    }
  }
  .rules {
    margin-left: auto;
    font-size: 0.85em;
  }
  .small {
    font-size: 0.85em;
  }
  ${PHONE} {
    gap: 0.5em;
    .title small {
      display: none;
    }
  }
`;

export const Stats = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4em;
  width: min(40rem, 100%);
  span {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.3em 0.2em;
    background: ${C.panel};
    ${pixelBox(C.line)}
    small {
      font-size: 0.7em;
      color: ${C.sub};
    }
    b {
      font-weight: 400;
      color: ${C.ice};
    }
  }
  .pause {
    margin: 0;
    min-width: 2.6em;
  }
  ${PHONE} {
    flex: 1;
    min-width: 0;
    .best {
      display: none;
    }
    gap: 0.35em;
    span {
      padding: 0.1em 0.1em;
      font-size: 0.92em;
      line-height: 1.15;
    }
    .pause {
      min-width: 2.4em;
      padding-top: 0.25em;
      padding-bottom: 0.25em;
    }
  }
`;

export const Over = styled.div`
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  padding: 0.8em;
  text-align: center;
  background: rgba(6, 12, 26, 0.76);
  h2 {
    margin: 0;
    font-weight: 400;
    font-size: 1.6em;
    color: ${C.ice};
  }
  p {
    margin: 0;
    color: ${C.sub};
    b {
      color: ${C.text};
    }
    em {
      font-style: normal;
      color: #ffd36b;
    }
  }
  .small {
    font-size: 0.85em;
  }
  .tip {
    font-size: 0.78em;
    line-height: 1.6;
  }
  .row {
    display: flex;
    gap: 0.5em;
  }
`;
