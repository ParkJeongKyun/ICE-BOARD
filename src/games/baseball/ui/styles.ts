/*
 * 야구 판 스타일 (styled-components): 판 틀·구종 칩·휴대폰 단추·점수판·피치 클락 등
 */
import styled from 'styled-components';
import { C, PHONE, pixelBox } from '../../../app/theme';
import { LANDSCAPE_PHONE } from './common';

export const Wrap = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  /* 큰 화면에서는 남는 높이만큼 경기장이 커지게 넉넉히 (경기장은 높이에도 맞춰 줄어듦) */
  width: min(100%, 80rem);
  /* 대전 화면의 남은 높이를 채우고, 경기장만 남은 자리에 맞춰 줄어듦 (나머지는 제 높이 그대로) */
  height: 100%;
  min-height: 0;
  > * {
    flex-shrink: 0;
  }
  > .field {
    flex: 1 1 0;
    min-height: 0;
    align-items: center;
  }
  /* 터치 단추 칸은 늘 같은 높이 (투구·타격 단추가 바뀌거나 공수 교대로 잠깐 비어도 경기장이 위아래로 움직이지 않게) */
  > .pads {
    flex: none;
    height: var(--pad-h, 132px);
  }
  /* 터치 단추·터치패드 높이 */
  --pad-h: 132px;
  /*
   * 휴대폰 가로: 엄지 배치. 가운데 경기장 (세로를 다 씀), 왼쪽은 점수판과 배트 터치패드 (던질 때는 구종),
   * 오른쪽은 피치 클락·구속과 스윙 단추 (던질 때는 던지기), 아래 안내 한 줄
   * 단추 칸 (BatPad·PitchPad)은 풀어 놓고 (display: contents) 안의 것을 왼쪽·오른쪽 칸에 둠
   */
  ${LANDSCAPE_PHONE} {
    display: grid;
    grid-template-columns: minmax(7rem, 1fr) minmax(0, 2.6fr) minmax(7rem, 1fr);
    /* 첫 줄은 높이를 정해 둠 (경기장이 두 줄에 걸쳐 있어 auto면 경기장 크기와 줄 높이가 서로 따라 커짐) */
    grid-template-rows: 5.2rem minmax(0, 1fr) auto;
    grid-template-areas:
      'score field clock'
      'lpad field rpad'
      'hint hint hint';
    gap: 0.35em 0.5em;
    > .score {
      grid-area: score;
      align-self: stretch;
      width: 100%;
      overflow: hidden;
      flex-wrap: wrap;
      gap: 0.2em 0.5em;
      padding: 0.3em 0.45em;
      font-size: 0.72em;
    }
    > .clock {
      grid-area: clock;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
      height: 4.4em;
      line-height: 1.4em;
      font-size: 0.72em;
    }
    /* 피치 클락·직전 공·투구 수 세 줄: 줄마다 제 높이 그대로 (좁다고 눌려 글 아래가 잘리지 않게),
       직전 공 (구종·구속)은 칸이 좁으면 두 줄로 (줄임표로 자르지 않게) */
    > .clock > * {
      flex-shrink: 0;
      max-width: 100%;
    }
    > .clock {
      height: auto;
      min-height: 4.4em;
    }
    > .clock > .last {
      white-space: normal;
      text-align: right;
      line-height: 1.25;
    }
    > .field {
      grid-area: field;
      /* 칸을 꽉 채움 (가운데 맞춤이면 그림 크기를 따라 커져 경기장이 칸 밖으로 넘침) */
      align-self: stretch;
      width: 100%;
    }
    > .pads {
      display: contents;
    }
    .pads .pad,
    .pads .types {
      grid-area: lpad;
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    .pads .swings,
    .pads .throw {
      grid-area: rpad;
      width: 100%;
      height: 100%;
      min-height: 0;
    }
    .pads .swings .row {
      flex-direction: column;
    }
    > .hint {
      grid-area: hint;
      font-size: 0.72em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
  /* 휴대폰: 경기장에 자리를 더 주려고 둘레를 줄임 (간격, 터치 단추 높이)
     안내 글은 두 줄 자리를 늘 잡아 둠: 좁은 화면에서 긴 글도 잘리지 않고, 글이 한 줄 ↔ 두 줄로 바뀌어도 아래 단추가 움직이지 않게 */
  ${PHONE} {
    --pad-h: 104px;
    gap: 0.3em;
    .hint {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 2.6em;
      overflow: hidden;
      font-size: 0.72em;
    }
  }
  .frame {
    position: relative;
    /* 큰 글 (홈런!·안타 이름)이 판 너비에 맞춰 줄어들게 (Banner가 cqw로 크기를 정함) */
    container-type: inline-size;
  }
  /* 방금 던진 공의 타이밍 결과: 노린 칸 바로 위에 잠깐 떴다가 올라가며 사라짐 */
  .grade {
    position: absolute;
    transform: translate(-50%, -100%);
    font-size: 0.85em;
    white-space: nowrap;
    pointer-events: none;
    text-shadow:
      0 2px 0 #0b1f3a,
      2px 0 0 #0b1f3a,
      -2px 0 0 #0b1f3a,
      0 -2px 0 #0b1f3a;
    animation: grade 0.9s steps(6) forwards;
  }
  @keyframes grade {
    0% {
      opacity: 0;
      transform: translate(-50%, -80%);
    }
    20%,
    70% {
      opacity: 1;
      transform: translate(-50%, -100%);
    }
    100% {
      opacity: 0;
      transform: translate(-50%, -150%);
    }
  }
  .hint {
    margin: 0;
    max-width: 100%;
    /* 한 줄 높이는 늘 잡아 둠 (글이 없을 때·바뀔 때도 아래 단추가 움직이지 않게) */
    min-height: 1.3em;
    padding: 0 0.4em;
    font-size: 0.78em;
    line-height: 1.3;
    text-align: center;
    /* 두 줄로 넘어갈 때 낱말 가운데서 끊지 않게 ("누르 / 면") */
    word-break: keep-all;
    color: ${C.sub};
  }
`;

/** 구종 칩 (화면 왼쪽 위) + 던지기 */
export const Types = styled.div`
  position: absolute;
  left: 0.5em;
  top: 0.5em;
  display: flex;
  flex-direction: column;
  gap: 4px;
  /* 좌타자 (화면 오른쪽에 섬)면 단추도 오른쪽 위로: 단추는 타자 쪽, 정보 (구속·방금 공·타구 지도)는 반대쪽 */
  &[data-flip='true'] {
    left: auto;
    right: 0.5em;
    align-items: flex-end;
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.35em;
    min-height: 30px;
    padding: 0 0.6em;
    border: 0;
    font: inherit;
    font-size: 0.78em;
    cursor: pointer;
    color: ${C.sub};
    background: rgba(13, 26, 51, 0.85);
    ${pixelBox(C.line)}
  }
  button[aria-checked='true'],
  button[aria-pressed='true'] {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }
  /* 클릭한 쪽으로 친다는 안내 (PC) */
  .legend {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0.25em 0.5em;
    font-size: 0.7em;
    color: ${C.sub};
    background: rgba(13, 26, 51, 0.7);
    pointer-events: none;
    b {
      font-weight: normal;
      color: ${C.ice};
    }
  }
  kbd {
    padding: 0 0.3em;
    font: inherit;
    font-size: 0.85em;
    color: ${C.ink};
    background: ${C.sub};
  }
  button[aria-checked='true'] kbd,
  button[aria-pressed='true'] kbd {
    background: ${C.ice};
  }
  .throw {
    justify-content: center;
    color: ${C.ink};
    background: ${C.ice};
    ${pixelBox('#ffffff')}
  }
  /* 전력투구: 켜면 주황 (구종 고름과 다른 색으로 한눈에) */
  .effort[aria-checked='true'] {
    color: #ffb36b;
    ${pixelBox('#ff8a5c')}
    kbd {
      background: #ffb36b;
    }
  }
  /* 휴대폰: 위쪽 한 줄로 작게 (경기장을 덜 가리게) */
  ${PHONE} {
    left: 0.3em;
    right: 0.3em;
    top: 0.3em;
    flex-direction: row;
    /* 타자 칩 (번트 자세)은 왼쪽만 (오른쪽 위를 눌러도 판을 누른 것이 되게) */
    &[data-kind='intent'] {
      right: 36%;
    }
    gap: 3px;
    button {
      flex: 1;
      min-width: 0;
      justify-content: center;
      min-height: 26px;
      padding: 0.15em 0.3em;
      font-size: 0.68em;
      /* 긴 구종 이름 (자이로 슬라이더 등)은 띄어 쓴 자리에서 두 줄로 (칸을 넘지 않게) */
      line-height: 1.15;
      text-align: center;
      word-break: keep-all;
      overflow-wrap: anywhere;
    }
    kbd {
      display: none;
    }
  }
`;

/** 휴대폰 타자 단추: 왼쪽 높이 셋 (위에서 아래 순), 오른쪽 큰 스윙 */
/** 휴대폰 투수 단추: 왼쪽 구종 셋 (세로), 오른쪽 큰 던지기 */
export const PitchPad = styled.div`
  display: flex;
  align-items: stretch;
  gap: 0.8em;
  width: 100%;
  max-width: 28rem;
  padding: 0 0.3em;
  button {
    border: 0;
    font: inherit;
    color: ${C.text};
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, C.panelDeep)}
    &:disabled {
      opacity: 0.45;
      cursor: default;
    }
  }
  .types {
    flex: none;
    width: 8.5em;
    ${LANDSCAPE_PHONE} {
      width: 100%;
    }
    display: flex;
    flex-direction: column;
    /* 구종 셋 + 전력이 터치 단추 높이 안에 */
    gap: 6px;
    button {
      flex: 1;
      /* 세 개가 터치 단추 높이 안에 나눠 들어감 (투구 칸이 타격 칸보다 높아지지 않게) */
      min-height: 0;
      padding: 0.2em 0.3em;
      font-size: 0.92em;
      /* 긴 구종 이름은 띄어 쓴 자리에서 두 줄로 */
      line-height: 1.15;
      word-break: keep-all;
      overflow-wrap: anywhere;
    }
    button[data-on='true'] {
      color: ${C.ink};
      background: #ffe27a;
      ${pixelBox('#ffffff', '#b88a2a')}
    }
    /* 전력투구 (구종 셋 아래): 켜면 주황 */
    .effort[data-on='true'] {
      color: ${C.ink};
      background: #ffb36b;
      ${pixelBox('#ffffff', '#b8662a')}
    }
  }
  .throw {
    flex: 1;
    min-height: var(--pad-h, 132px);
    font-size: 1.4em;
    ${LANDSCAPE_PHONE} {
      min-height: 0;
    }
    background: #1a3a66;
    &:active:not(:disabled) {
      color: ${C.ink};
      background: ${C.ice};
      transform: translateY(3px);
    }
  }
`;

export const BatPad = styled.div`
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 0.8em;
  width: 100%;
  max-width: 28rem;
  padding: 0 0.3em;
  button {
    border: 0;
    font: inherit;
    color: ${C.text};
    cursor: pointer;
    touch-action: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    user-select: none;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, C.panelDeep)}
  }
  /* 터치패드: 둥근 네모 판 (노트북 터치패드처럼, 옅은 격자), 손가락 자리에 빛 */
  .pad {
    position: relative;
    flex: none;
    /* 좁은 화면 (320px)에서도 스윙 단추가 잘리지 않게 줄어듦 */
    width: min(150px, 40%);
    height: var(--pad-h, 132px);
    border-radius: 14px;
    ${LANDSCAPE_PHONE} {
      width: 100%;
      height: auto;
      flex: 1;
      min-height: 60px;
    }
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    background:
      repeating-linear-gradient(
        0deg,
        transparent 0 21px,
        rgba(140, 190, 240, 0.08) 21px 22px
      ),
      repeating-linear-gradient(
        90deg,
        transparent 0 24px,
        rgba(140, 190, 240, 0.08) 24px 25px
      ),
      linear-gradient(#16305a, #0e2244);
    box-shadow:
      0 0 0 2px ${C.lineStrong},
      0 0 0 4px ${C.panelDeep},
      inset 0 4px 0 rgba(0, 0, 0, 0.25);
    .dot {
      position: absolute;
      left: -24px;
      top: -24px;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s;
      background: radial-gradient(
        circle,
        rgba(255, 226, 122, 0.9) 0 22%,
        rgba(255, 226, 122, 0.35) 40%,
        rgba(255, 226, 122, 0) 70%
      );
    }
    .dot[data-on='true'] {
      opacity: 1;
      transition: none;
    }
  }
  /* 스윙 단추: 위에 왼쪽·오른쪽 둘, 아래에 누르고 있는 번트 (합쳐 터치패드 높이) */
  .swings {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    height: var(--pad-h, 132px);
    ${LANDSCAPE_PHONE} {
      height: auto;
      flex: 1.3;
    }
  }
  .swings .row {
    flex: 1;
    display: flex;
    gap: 0.5em;
  }
  .swing {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.25em;
    min-width: 0;
    padding: 0 0.2em;
    font-size: 1em;
    /* 긴 이름 (영어 'Opposite field')은 조금 작게, 단추 안에서 낱말 사이로 두 줄 (넘쳐 나가지 않게) */
    line-height: 1.15;
    text-align: center;
    background: #1a3a66;
    &:lang(en) {
      font-size: 0.85em;
    }
    /* 아주 좁은 화면: 글자를 조금 줄여 단추 안에 (잘리지 않게) */
    @media (max-width: 360px) {
      font-size: 0.85em;
      &:lang(en) {
        font-size: 0.75em;
      }
    }
    i {
      font-style: normal;
      font-size: 0.8em;
      color: ${C.iceDeep};
    }
    &.bunt {
      flex: none;
      height: calc(var(--pad-h, 132px) * 0.3);
      font-size: 0.85em;
      background: #3a3214;
    }
    /* 누르고 있는 동안 (:active가 안 먹는 브라우저에서도) 눌린 모양 */
    &.bunt[data-on='true'] {
      color: ${C.ink};
      background: ${C.ice};
    }
    &:active:not(:disabled) {
      color: ${C.ink};
      background: ${C.ice};
      transform: translateY(3px);
    }
    &:disabled {
      opacity: 0.45;
    }
  }
`;

/** 상대 타자 손 표시: 타자가 선 타석 쪽 아래에 작게 */
export const BatterTag = styled.div`
  position: absolute;
  bottom: 0.4em;
  padding: 0.15em 0.5em;
  font-size: 0.72em;
  color: ${C.text};
  background: rgba(8, 19, 41, 0.78);
  ${pixelBox(C.lineStrong)}
  pointer-events: none;
  &[data-side='left'] {
    left: 0.5em;
  }
  &[data-side='right'] {
    right: 0.5em;
  }
  b {
    color: #ffe27a;
    font-weight: normal;
  }
`;

export const SpeedTag = styled.div`
  position: absolute;
  right: 0.5em;
  /* 숫자 폭을 같게 (111 ↔ 148처럼 구속이 바뀌어도 칸이 늘었다 줄었다 하지 않게) */
  font-variant-numeric: tabular-nums;
  /* 좌타자면 왼쪽 위로 (타자를 가리지 않게) */
  &[data-flip='true'] {
    right: auto;
    left: 0.5em;
  }
  /* 위쪽 구종·타격 단추 아래 */
  top: 3.4em;
  display: grid;
  grid-template-columns: auto auto;
  align-items: baseline;
  column-gap: 0.2em;
  padding: 0.25em 0.6em 0.3em;
  color: ${C.text};
  background: rgba(8, 19, 41, 0.86);
  ${pixelBox('#ffe27a')}
  pointer-events: none;
  animation: tagIn 3.2s steps(8) forwards;
  b {
    /* 도트 글꼴은 숫자 폭이 달라 세 자리 폭을 잡아 둠 */
    min-width: 2.2em;
    text-align: right;
    font-size: 1.5em;
    font-weight: 400;
    line-height: 1;
    color: #ffe27a;
  }
  small {
    font-size: 0.7em;
    color: ${C.sub};
  }
  span {
    grid-column: 1 / -1;
    font-size: 0.72em;
    color: ${C.sub};
  }
  em {
    grid-column: 1 / -1;
    font-style: normal;
    font-size: 0.72em;
    color: ${C.ice};
  }
  @keyframes tagIn {
    0% {
      opacity: 0;
      transform: translateY(-4px);
    }
    8%,
    85% {
      opacity: 1;
      transform: none;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  /* 전력투구: 구속 숫자가 불꽃색 */
  &[data-fire='true'] b {
    color: #ff8a3c;
    text-shadow:
      0 0 0 #000,
      1px 1px 0 #7a2a10;
  }
`;

/** 피치 클락 (남은 시간, 10초 남으면 빨갛게 깜빡임) · 투구 수 */
export const Clock = styled.div`
  /* 피치 클락 칸은 늘 같은 너비 (시계가 있다 없다 해도 구종·구속 글이 옆으로 움직이지 않게),
     구종·구속은 그 오른쪽에 왼쪽 맞춤, 투구 수·삼진은 오른쪽 끝 */
  display: grid;
  grid-template-columns: 4.2em minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.4em;
  /* 점수판처럼 경기장보다 넓지 않게 */
  width: min(100%, max(var(--field-w, 100%), 20rem));
  padding: 0 0.3em;
  font-size: 0.8em;
  /* 줄 높이를 고정 (피치 클락의 ⏱가 다른 글꼴이라 보일 때만 줄이 높아져 경기장이 2px 움직이지 않게) */
  height: 1.5em;
  line-height: 1.5em;
  overflow: hidden;
  color: ${C.sub};
  .left {
    font-variant-numeric: tabular-nums;
    color: ${C.ice};
  }
  .last {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: #ffe27a;
  }
  /* 아주 좁은 휴대폰 (320px쯤): 긴 구종 이름 ("Vulcan changeup 79mph")도 한 줄에 들어가게 조금 작게 */
  @media (max-width: 340px) {
    .last {
      font-size: 0.82em;
    }
  }
  .pc {
    white-space: nowrap;
  }
  .ks {
    margin-left: 0.4em;
    letter-spacing: 0.05em;
    color: #ff6b7a;
  }
  .left[data-hurry='true'] {
    color: ${C.red};
    animation: hurry 0.5s steps(2) infinite;
  }
  @keyframes hurry {
    50% {
      opacity: 0.35;
    }
  }
  b {
    font-weight: 400;
    color: ${C.text};
  }
  @media (prefers-reduced-motion: reduce) {
    .left[data-hurry='true'] {
      animation: none;
    }
  }
`;

export const Board = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6em;
  /* 경기장보다 넓지 않게 (경기장이 아주 작아도 글이 눌리지 않게 20rem까지는 둠) */
  width: min(100%, max(var(--field-w, 100%), 20rem));
  padding: 0.35em 0.7em;
  font-size: 0.85em;
  /* 점수판은 테두리 없이 바탕만 (누르는 것이 아님) */
  background: ${C.panelSoft};
  .inn {
    color: ${C.ice};
    small {
      color: ${C.sub};
    }
  }
  .score {
    display: flex;
    gap: 0.8em;
    span[data-me='true'] {
      color: ${C.ice};
    }
    b {
      font-size: 1.25em;
    }
  }
  .count {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .dots {
    display: flex;
    align-items: center;
    gap: 3px;
    small {
      width: 1em;
      font-size: 0.75em;
      color: ${C.sub};
    }
    i {
      width: 7px;
      height: 7px;
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
  }
  .dots[data-tone='ball'] i[data-on='true'] {
    background: #5fd39a;
  }
  .dots[data-tone='strike'] i[data-on='true'] {
    background: #ffd36b;
  }
  .dots[data-tone='out'] i[data-on='true'] {
    background: #ff6b7a;
  }
  /* 주자: 다이아몬드 (2루 위, 3루 왼쪽, 1루 오른쪽) */
  .bases {
    position: relative;
    width: 34px;
    height: 26px;
    i {
      position: absolute;
      width: 9px;
      height: 9px;
      transform: rotate(45deg);
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
    i[data-on='true'] {
      background: #ffd36b;
    }
    .b2 {
      left: 12px;
      top: 1px;
    }
    .b3 {
      left: 2px;
      top: 12px;
    }
    .b1 {
      left: 22px;
      top: 12px;
    }
  }
  /* 홈런더비: 라운드 · 홈런 수 (넘길 기록) · 남은 스윙, 높이는 보통 점수판과 같게 */
  &[data-derby] {
    min-height: calc(26px + 0.7em);
  }
  .swings {
    color: ${C.sub};
  }
`;
