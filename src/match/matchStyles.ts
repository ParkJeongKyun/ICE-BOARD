/*
 * 대전 화면 (MatchView) 꾸밈: 틀·윗줄·선수 칸·단추 줄·결과 창
 */
import styled, { keyframes } from 'styled-components';
import { C, PHONE, panel, pixelBox } from '../app/theme';

export const pop = keyframes`
  0% { opacity: 0; transform: translate(-50%, 0.3em) scale(0.9); }
  15%, 85% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -0.3em); }
`;
export const rise = keyframes`
  from { opacity: 0; transform: translateY(0.6em); }
  to { opacity: 1; transform: none; }
`;

export const Wrap = styled.main<{ $fill: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  min-height: 100dvh;
  /* 꽉 채우는 게임: 화면 높이 그대로, 넘치는 것 없이 (판이 남은 자리에 맞춰 줄어듦) */
  ${(p) =>
    p.$fill &&
    `
    height: 100dvh;
    min-height: 0;
    overflow: hidden;
    && .stage {
      align-items: stretch;
    }
    /* 휴대폰: 경기장에 자리를 더 주려고 둘레를 조금씩 줄임 */
    ${PHONE} {
      gap: 0.35em;
      && .side {
        gap: 0.35em;
      }
      && .p {
        padding: 0.35em 0.7em;
      }
      && .bar {
        padding-top: 0.3em;
        padding-bottom: max(0.5em, env(safe-area-inset-bottom));
      }
    }
  `}
  padding: max(0.8em, env(safe-area-inset-top)) 0.8em 0;
  overflow-x: hidden;
  user-select: none;

  .side,
  .bar {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    width: min(40rem, 100%);
  }
  /* 판: 남은 자리 가운데 */
  .stage {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
  }
  /* 단추 줄: 아래 (휴대폰은 화면 아래에 붙여 엄지로) */
  .bar {
    padding-bottom: max(1em, env(safe-area-inset-bottom));
  }
  ${PHONE} {
    .bar {
      position: sticky;
      bottom: 0;
      z-index: 5;
      padding-top: 0.5em;
      background: ${C.bg};
    }
  }
  /* 휴대폰 가로: 판은 왼쪽, 나머지는 오른쪽 */
  @media (orientation: landscape) and (max-height: 540px) {
    display: grid;
    grid-template-columns: 1fr minmax(14rem, 38%);
    grid-template-rows: auto 1fr;
    grid-template-areas: 'stage side' 'stage bar';
    align-items: start;
    padding: max(0.5em, env(safe-area-inset-top))
      max(0.8em, env(safe-area-inset-right)) 0.5em
      max(0.8em, env(safe-area-inset-left));
    .side {
      grid-area: side;
      width: 100%;
    }
    .stage {
      grid-area: stage;
      height: 100%;
    }
    .bar {
      grid-area: bar;
      position: static;
      width: 100%;
      align-self: end;
    }
  }

  /*
   * 꽉 채우는 게임 (야구)의 휴대폰 가로: 위에 얇은 줄 하나 (나가기·이름·두 사람·상태 | 단추),
   * 그 아래는 판이 화면을 다 씀 (판 안에서 왼쪽·오른쪽 엄지 단추와 가운데 경기장)
   */
  ${(p) =>
    p.$fill &&
    `
    @media (orientation: landscape) and (max-height: 540px) {
      && {
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-rows: auto minmax(0, 1fr);
        grid-template-areas: 'side bar' 'stage stage';
        gap: 0.3em 0.6em;
        padding-top: max(0.35em, env(safe-area-inset-top));
        padding-bottom: max(0.35em, env(safe-area-inset-bottom));
      }
      && .side {
        flex-direction: row;
        align-items: center;
        gap: 0.5em;
        min-width: 0;
        font-size: 0.78em;
      }
      && .side > header {
        width: auto;
        flex: none;
        gap: 0.45em;
      }
      && .side > header button {
        padding-left: 0.55em;
        padding-right: 0.55em;
      }
      /* 게임 이름이 글자마다 줄바꿈되지 않게 한 줄로 */
      && .side > header .title {
        white-space: nowrap;
      }
      && .players {
        width: auto;
        flex: none;
      }
      && .players .p {
        flex: none;
        padding: 0.25em 0.55em;
      }
      /* 이름은 줄이지 않음 ("컴퓨터…"처럼 잘리지 않게): 자리가 모자라면 상태 글이 두 줄로 */
      && .players .who > span:first-child {
        overflow: visible;
        text-overflow: clip;
      }
      /* 말풍선·감정 표현은 이름표 아래로 (위는 화면 끝) */
      && .players .p > em {
        bottom: auto;
        top: calc(100% + 0.3em);
      }
      && .players .p > img:not(.chip) {
        bottom: auto;
        top: calc(100% - 0.3em);
      }
      && .status {
        flex: 1;
        /* 두 줄 안에 들어가게 너무 좁아지지 않고 조금 작은 글씨로 ("Choosing your player…"가 세 줄로 잘리지 않게),
           아주 작은 화면에서는 화면 밖으로 밀려나지 않게 화면 폭에 맞춰 줄어듦 */
        min-width: min(9em, 18vw);
        overflow: hidden;
        font-size: 0.92em;
        line-height: 1.2;
        max-height: 2.4em;
      }
      /* 아주 좁은 가로 화면 (568px쯤): 위 줄에 자리가 없어 상태 글은 숨김 (같은 안내가 경기장 아래 줄에도 나옴) */
      @media (max-width: 640px) {
        && .status {
          /* 눈에만 안 보이게 (화면 읽기 프로그램에는 그대로 알림) */
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }
      }
      && .bar {
        flex-direction: row;
        align-self: center;
        width: auto;
        padding: 0;
        font-size: 0.78em;
      }
      && .bar > div {
        flex-wrap: nowrap;
        gap: 0.35em;
      }
      /* 위 줄 단추는 낮게 (경기장에 높이를 더 주려고) */
      && .side button,
      && .bar button {
        min-height: 0;
        height: 2.5em;
        padding-top: 0;
        padding-bottom: 0;
      }
      && .bar .toggle {
        width: 2.5em;
        height: 2.5em;
        padding: 0;
      }
      && .bar .toggle img {
        width: 70%;
        height: auto;
      }
      /* 감정 표현 고르기는 단추 아래로 펼침 */
      && .bar .fan {
        bottom: auto;
        top: calc(100% + 10px);
      }
    }
  `}
  .status {
    margin: 0;
    font-size: 0.95em;
    font-weight: 650;
    color: ${C.ice};
  }
  .notice {
    margin: 0;
    padding: 0.4em 0.8em;
    font-size: 0.85em;
    color: ${C.sub};
    background: ${C.panelDeep};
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
      display: flex;
      align-items: center;
      gap: 0.35em;
      font-size: 0.75em;
      color: ${C.sub};
    }
  }
  .rules,
  .view {
    margin-left: auto;
    font-size: 0.85em;
  }
  .small {
    font-size: 0.85em;
  }
  .dot {
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: ${C.red};
  }
  .dot[data-on='true'] {
    background: #5fd39a;
  }
`;

export const Players = styled.div`
  display: flex;
  gap: 0.5em;
  width: min(40rem, 100%);

  .p {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.55em;
    min-width: 0;
    padding: 0.6em 0.8em;
    ${panel}
    color: ${C.sub};
    transition:
      box-shadow 0.2s,
      color 0.2s;
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    > span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  /* 잡은 기물: 작은 그림 줄 + 점수 차 */
  .took {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1px;
    min-height: 14px;
    img {
      height: 14px;
      width: auto;
      image-rendering: pixelated;
    }
    b {
      margin-left: 4px;
      font-weight: 400;
      font-size: 0.8em;
      color: ${C.ice};
    }
  }
  .p[data-active='true'] {
    color: ${C.text};
    background: #15305a;
    ${pixelBox(C.accent)}
  }
  .chip {
    flex-shrink: 0;
    width: auto;
    height: 28px;
    image-rendering: pixelated;
  }
  em {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 0.3em);
    z-index: 5;
    padding: 0.3em 0.7em;
    font-style: normal;
    font-size: 0.85em;
    white-space: nowrap;
    color: ${C.ink};
    background: ${C.ice};
    animation: ${pop} 2.2s ease forwards;
    pointer-events: none;
  }
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5em;

  ${PHONE} {
    width: 100%;
    > * {
      flex: 1;
      padding: 0 0.6em;
    }
  }
`;

export const Prompt = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5em;
  padding: 0.5em 0.6em 0.5em 1em;
  background: ${C.panel};
  ${pixelBox(C.accent)}
  span {
    font-size: 0.9em;
  }
`;

/* 결과 창: 아래쪽에 (끝난 판이 보이게) */
export const ResultBox = styled.div`
  position: fixed;
  inset: 0;
  /* 채팅 창 (50)보다 위: 결과 창이 보이는 맨 위 창이라 Esc도 이것부터 닫힘 */
  z-index: 55;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1em 1em max(14dvh, 1em + env(safe-area-inset-bottom));
  background: rgba(6, 11, 22, 0.4);

  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    min-width: min(20rem, 100%);
    padding: 1.4em 1.4em 1.2em;
    text-align: center;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, '#040a16')}
    animation: ${rise} 0.3s ease-out;
  }
  .x {
    position: absolute;
    top: 0.3em;
    right: 0.3em;
  }
  h2 {
    margin: 0;
    font-size: 2em;
    font-weight: 400;
    color: ${C.ice};
  }
  p {
    margin: 0 0 0.5em;
    color: ${C.sub};
    /* 한글은 낱말 사이에서만 줄바꿈 (이름이 글자 중간에서 끊기지 않게) */
    word-break: keep-all;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5em;
  }
`;
