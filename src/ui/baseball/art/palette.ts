/*
 * 게임 도트 색 (빛깔 단계 RAMP·테두리 OUTLINE): 입체 그림과 영상 도트 그림을 이 색으로 칠함
 * BASEBALL 저장소 변환 스크립트가 이 파일의 RAMP를 읽어 영상을 같은 색으로 다시 칠함 (const RAMP … }; 모양을 바꾸지 말 것)
 */

/* ---------- 입체 (거리장) 그리기 ---------- */
export type Mat =
  | 'uni'
  | 'uniD'
  | 'cap'
  | 'skin'
  | 'glove'
  | 'belt'
  | 'sock'
  | 'shoe'
  | 'wood'
  | 'grip'
  | 'batGlove'
  | 'jersey'
  | 'logo'
  | 'sleeve'
  | 'eye'
  | 'gloveIn';

/** 재질마다 명암 5단계 (어두움 → 밝음) */
export const RAMP: Record<Mat, string[]> = {
  uni: ['#6a84a2', '#9cb4cc', '#c8dae9', '#e6f0f8', '#ffffff'],
  uniD: ['#56708e', '#8aa2bc', '#b4c8dc', '#d6e4f0', '#eef5fb'],
  cap: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#5a94e0'],
  logo: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#5a94e0'],
  sleeve: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#4a84d8'],
  skin: ['#94583e', '#c4805e', '#e2a684', '#f6c8a8', '#ffe2cc'],
  eye: ['#0a1426', '#0a1426', '#14213a', '#14213a', '#22304e'],
  glove: ['#3e2210', '#64381a', '#8a5428', '#ac713a', '#c98e52'],
  gloveIn: ['#5a3418', '#7e4c24', '#a06432', '#bc7e42', '#d49a5a'],
  belt: ['#0c1628', '#152440', '#1f3456', '#2c4670', '#3a5684'],
  sock: ['#0e2650', '#183e78', '#24569e', '#3470c4', '#4a84d8'],
  shoe: ['#080f1e', '#111c32', '#1c2a46', '#2a3c5e', '#3a5078'],
  wood: ['#5e3618', '#8e5a30', '#b8824e', '#d8a670', '#f0c890'],
  grip: ['#0c1628', '#18263e', '#26385a', '#34497a', '#46609a'],
  batGlove: ['#7a1a2a', '#a82a3e', '#d03e54', '#ee5e72', '#ff8a9a'],
  jersey: ['#56708e', '#8aa2bc', '#b4c8dc', '#d6e4f0', '#eef5fb'],
};

export const OUTLINE = '#081428';
