/*
 * 야구 선수 고르기 창 스타일 (styled-components): 창 틀·미리 보기·투구 폼·손·구종 줄 (내 구종·무리·스크롤 막대), 넓은 화면·휴대폰 가로·세로
 */
import styled from 'styled-components';
import { C, PHONE, backdrop, dialogCard, pixelBox } from '../../../app/theme';
import { LANDSCAPE_PHONE } from './common';

export const Setup = styled.div`
  ${backdrop}

  /* 제목 · 가운데 (넘치면 여기만 스크롤) · 시작 단추 (늘 보임) */
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.85em;
    width: min(36rem, 100%);
    max-height: calc(100dvh - 2em);
    overflow: hidden;
    padding: 1.1em 1.1em 0.9em;
    ${dialogCard}
  }
  .body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 0.85em;
    /* 단추의 바깥 테두리가 스크롤 칸 가장자리에서 잘리지 않게 안쪽 여유 (자리는 그대로) */
    margin: -4px;
    padding: 4px;
  }
  .go {
    flex: none;
  }
  /* 넓은 화면 (PC): 위에 선수 | 투구 폼 두 칸, 아래에 구종 줄 (스크롤 없이 시작 단추까지) */
  @media (min-width: 900px) {
    .card {
      width: min(56rem, 100%);
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      /* 오른쪽 손 고르기는 왼쪽 미리 보기·투구 폼 높이의 가운데에 (빈자리 없이) */
      align-items: stretch;
      gap: 1em 1.4em;
    }
    .pitch-sec {
      grid-column: 1 / -1;
    }
  }
  header {
    position: relative;
    /* 화면 전체를 덮는 창이라 대전 화면의 나가기 대신 여기서 (대전 화면과 같은 왼쪽 위) */
    &:has(.leave) {
      padding-left: 3.6em;
    }
    .leave {
      position: absolute;
      top: 0;
      left: 0;
    }
    small {
      font-size: 0.7em;
      letter-spacing: 0.2em;
      color: ${C.iceDeep};
    }
    h2 {
      margin: 0.1em 0 0.15em;
      font-size: 1.3em;
      color: ${C.ice};
    }
    p {
      margin: 0;
      font-size: 0.8em;
      color: ${C.sub};
    }
  }
  h3 {
    margin: 0 0 0.45em;
    font-size: 0.85em;
    font-weight: normal;
    color: ${C.sub};
    b {
      margin-left: 0.3em;
      color: #ffd36b;
    }
    b[data-full='true'] {
      color: ${C.accent};
    }
    /* 포심은 기본이라는 안내 */
    small {
      margin-left: 0.6em;
      font-size: 0.9em;
      color: ${C.faint};
    }
  }
  /* 고르는 단추: 첫 화면 난이도·쪽 고르기와 같은 모양 (시작 단추는 공통 Button 그대로)
     테두리는 바깥 2px라 단추 사이는 6px 이상 띄움 (붙으면 옆 단추가 테두리를 덮음) */
  .body button {
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    -webkit-tap-highlight-color: transparent;
  }
  /* 고른 것: 테두리·글자만 밝게 */
  .body button[data-on='true'] {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }
  /* 바꿀 수 없음 (홈런더비 1대1의 배팅볼 투수): 고른 것만 그대로, 나머지는 흐리게 */
  .body button:disabled {
    cursor: default;
  }
  .body button:disabled:not([data-on='true']) {
    opacity: 0.4;
  }

  /* 투수 미리 보기 | 투구 폼 (위에서 아래로 공을 놓는 높이 차례), 미리 보기는 투구 폼 칸 높이를 꽉 채움 */
  .top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 8.5em;
    gap: 0.9em;
  }
  .preview {
    position: relative;
    min-height: 5em;
    /* 배경은 캔버스에 경기장 도트 그림으로 (PitcherPreview) */
    background: #1b2c4c;
    ${pixelBox(C.line)}
    /* 그림은 칸 크기를 늘리지 않고 칸에 꽉 (PitcherPreview가 칸 비율대로 경기장을 더 그려 넣음) */
    canvas {
      position: absolute;
      inset: 3px;
      width: calc(100% - 6px);
      height: calc(100% - 6px);
      image-rendering: pixelated;
    }
  }
  .slots {
    display: flex;
    flex-direction: column;
    gap: 6px;
    h3 {
      margin: 0 0 1px;
    }
    button {
      flex: 1;
      min-height: 36px;
      padding: 0 0.4em;
      font-size: 0.85em;
    }
  }
  .hands {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.5em;
  }
  .pair {
    display: flex;
    align-items: center;
    gap: 0.6em;
    > span {
      /* 'Throws' 가 잘리지 않게 같은 너비로 (줄어들지 않음: 두 줄 단추가 나란히) */
      flex: none;
      width: 3.9em;
      white-space: nowrap;
      font-size: 0.8em;
      color: ${C.sub};
    }
    > div {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    button {
      min-height: 42px;
      font-size: 0.92em;
    }
  }
  /* 구속과 폼 특징을 한 줄에 (늘 한 줄 높이: 폼을 바꿔도 아래가 움직이지 않게, 넘치면 …) */
  .top-speed {
    margin: 0;
    font-size: 0.75em;
    line-height: 1.6;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${C.faint};
    b {
      font-size: 1.25em;
      line-height: 1;
      color: #ffe27a;
    }
    span {
      color: ${C.text};
      &::before {
        content: '·';
        margin: 0 0.45em;
        color: ${C.faint};
      }
    }
  }

  /* 구종: 내 구종 (고정, 포심 + 고른 2가지) + 고를 구종 줄 (좌우로 넘김), 휴대폰 세로는 위아래 · 넓으면 나란히 */
  .pitch-row {
    display: flex;
    flex-direction: column;
    /* 카드의 바깥 테두리가 잘리지 않게 둘레 여유 (자리는 그대로) */
    margin: 0 -4px;
  }
  .mine {
    display: flex;
    gap: 6px;
    padding: 4px 4px 4px;
    .card-pitch {
      flex: 1 1 0;
      min-width: 0;
    }
    /* 좁은 칸이라 긴 이름 (자이로 슬라이더 등)은 띄어 쓴 자리에서 두 줄로, ×와 겹치지 않게 */
    .card-pitch b {
      padding-right: 10px;
      line-height: 1.2;
      white-space: normal;
      word-break: keep-all;
      overflow-wrap: anywhere;
    }
  }
  .card-pitch {
    flex: 0 0 7.4em;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15em;
    padding: 0.45em 0.55em;
    text-align: left;
    b {
      font-size: 0.88em;
      font-weight: normal;
      white-space: nowrap;
    }
    small {
      font-size: 0.64em;
      line-height: 1.3;
      color: ${C.faint};
    }
    i {
      margin-top: auto;
      font-style: normal;
      font-size: 0.68em;
      white-space: nowrap;
      color: ${C.sub};
    }
  }
  .card-pitch[data-on='true'] i {
    color: #ffe27a;
  }
  /* 고른 구종: 누르면 빠짐 (오른쪽 위 작은 ×) */
  .card-pitch.picked {
    position: relative;
    &::after {
      content: '';
      position: absolute;
      top: 6px;
      right: 6px;
      width: 9px;
      height: 9px;
      opacity: 0.75;
      background:
        linear-gradient(
          45deg,
          transparent 40%,
          currentColor 40% 60%,
          transparent 60%
        ),
        linear-gradient(
          -45deg,
          transparent 40%,
          currentColor 40% 60%,
          transparent 60%
        );
    }
  }
  /* 빈 자리: 점선 (아래 줄에서 고르면 채워짐) */
  .card-pitch.empty {
    align-items: center;
    justify-content: center;
    font-size: 0.8em;
    color: ${C.faint};
    outline: 2px dashed ${C.line};
    outline-offset: 0;
  }
  /* 포심: 늘 가짐 (단추가 아님), 칠해진 카드 + '기본' 꼬리표 */
  .card-pitch.base {
    color: ${C.ice};
    background: #16305a;
    ${pixelBox(C.accent)}
    em {
      align-self: flex-start;
      padding: 0 0.35em;
      font-style: normal;
      font-size: 0.62em;
      line-height: 1.5;
      color: ${C.ink};
      background: ${C.accent};
    }
    i {
      color: #ffe27a;
    }
  }
  /* 넓은 화면: 내 구종 | 고를 구종 나란히 */
  @media (min-width: 900px) {
    .pitch-row {
      flex-direction: row;
    }
    .mine {
      flex: none;
      /* 고를 구종 카드 (이름표 아래, 스크롤 막대 위: 6 + 10 + 4px)와 아래 끝을 맞춤 */
      align-self: flex-end;
      padding: 4px 6px 20px 4px;
      .card-pitch {
        flex: 0 0 6.6em;
      }
    }
  }
  .pitches {
    flex: 1;
    min-width: 0;
    display: flex;
    /* 무리 사이 간격은 무리 안쪽 여백으로 (세로 줄 양옆이 같게) */
    gap: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
    /* 첫 카드가 둘레 여유 (4px)만큼 들어간 자리에 맞물리게 (처음에 저절로 4px 밀리지 않게) */
    scroll-padding-inline: 4px;
    /* 카드의 바깥 테두리가 잘리지 않게 둘레 여유 */
    padding: 4px 4px 6px;
    /* 브라우저 스크롤 막대는 숨기고 아래 늘 보이는 막대 (.sbar)로 (휴대폰·일부 PC는 막대를 저절로 숨김) */
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
    &[data-right='true'] {
      mask-image: linear-gradient(
        to right,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    &[data-left='true'] {
      mask-image: linear-gradient(
        to left,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    &[data-left='true'][data-right='true'] {
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 2.2em,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    .card-pitch {
      scroll-snap-align: start;
    }
  }
  /* 고를 구종 줄 + 그 아래 늘 보이는 스크롤 막대 */
  .strip {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .sbar {
    position: relative;
    flex: none;
    height: 10px;
    margin: 0 4px 4px;
    cursor: pointer;
    touch-action: none;
    background: ${C.panelDeep};
    box-shadow: inset 0 0 0 1px ${C.line};
    i {
      position: absolute;
      top: 0;
      bottom: 0;
      min-width: 24px;
      cursor: grab;
      background: ${C.lineStrong};
    }
    i:active {
      cursor: grabbing;
      background: ${C.accent};
    }
  }
  /* 고를 구종 무리: 위에 이름표, 무리 사이는 세로 줄로 확실히 나눔 */
  .fam {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 0 10px;
    border-left: 2px solid ${C.line};
    &:first-child {
      padding-left: 0;
      border-left: 0;
    }
    > span {
      font-size: 0.66em;
      letter-spacing: 0.05em;
      white-space: nowrap;
      color: ${C.iceDeep};
    }
    > div {
      display: flex;
      flex: 1;
      gap: 6px;
    }
  }
  /* 휴대폰 가로: 높이가 낮으니 제목을 줄이고, 위에 선수 | 투구 폼 두 칸, 아래 구종 줄 (설명은 빼고 짧게) */
  ${LANDSCAPE_PHONE} {
    padding: 0.4em;
    .card {
      width: min(52rem, 100%);
      max-height: calc(100dvh - 0.8em);
      gap: 0.45em;
      padding: 0.6em 0.75em 0.55em;
    }
    header {
      display: flex;
      align-items: baseline;
      gap: 0.6em;
      small,
      p {
        display: none;
      }
      h2 {
        margin: 0;
        font-size: 1.05em;
      }
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      /* 오른쪽 손 고르기는 왼쪽 미리 보기·투구 폼 높이의 가운데에 (빈자리 없이) */
      align-items: stretch;
      gap: 0.5em 0.9em;
    }
    .pitch-sec {
      grid-column: 1 / -1;
    }
    .pitch-row {
      flex-direction: row;
    }
    .mine {
      flex: none;
      /* 고를 구종 카드 (이름표 아래, 스크롤 막대 위: 6 + 10 + 4px)와 아래 끝을 맞춤 */
      align-self: flex-end;
      padding: 4px 6px 15px 4px;
      .card-pitch {
        flex: 0 0 5.4em;
      }
    }
    .top {
      grid-template-columns: minmax(0, 1fr) 7.5em;
      gap: 0.7em;
    }
    .pair button {
      min-height: 34px;
    }
    .slots button {
      min-height: 23px;
      font-size: 0.78em;
    }
    /* 스크롤 막대는 조금 얇게 (내 구종 칸 아래 여유도 같이: 6 + 7 + 2px) */
    .sbar {
      height: 7px;
      margin-bottom: 2px;
    }
    h3 {
      margin-bottom: 0.2em;
    }
    .card-pitch {
      flex-basis: 5.6em;
      padding: 0.3em 0.45em;
      small {
        display: none;
      }
      b {
        font-size: 0.78em;
      }
      i {
        font-size: 0.62em;
      }
    }
    .go {
      min-height: 2.4em;
      padding-top: 0.2em;
      padding-bottom: 0.2em;
    }
  }
  ${PHONE} {
    padding: 0.6em;
    .card {
      padding: 0.8em 0.75em 0.7em;
      gap: 0.6em;
    }
    header p {
      display: none;
    }
    .card-pitch {
      flex-basis: 6.4em;
      padding: 0.4em 0.5em;
      b {
        font-size: 0.8em;
      }
      small {
        font-size: 0.6em;
      }
      i {
        font-size: 0.62em;
      }
    }
  }
`;
