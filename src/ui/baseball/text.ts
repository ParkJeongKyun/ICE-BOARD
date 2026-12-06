/*
 * 야구 판 글: 구종·폼·타격 방향 이름 (영어), 결과 글, 고르기 창 설명
 */
import {
  comebacker,
  KIND_NAMES,
  PITCH_NAMES,
  BUNT,
  PULL,
  PUSH,
  derbyKind,
  isDerbyPitch,
  typeOf,
  type Batted,
  type Outcome,
} from '../../games/baseball';
import { L } from '../i18n';

export const TYPE_EN = [
  'Four-seam',
  'Curve',
  'Slider',
  'Changeup',
  'Cutter',
  'Sweeper',
  'Eephus',
  'Forkball',
  'Two-seam',
  'Knuckleball',
  'Splitter',
  'Slurve',
  'Knuckle curve',
];

export const KIND_EN = ['Pull', 'Opposite field', 'Bunt'];

/** 구종 이름 (배팅볼은 따로) */
export const pitchName = (pitch: number) =>
  isDerbyPitch(pitch) && derbyKind(pitch) === 0
    ? L('배팅볼', 'BP fastball')
    : L(PITCH_NAMES[typeOf(pitch)], TYPE_EN[typeOf(pitch)]);

/**
 * 보내고 싶은 쪽 (화면 왼쪽 'L' = 3루 쪽 · 오른쪽 'R' = 1루 쪽) → 타격 방식: 마우스 왼쪽·오른쪽 클릭, Z·X 키, 휴대폰 단추
 * 우타는 왼쪽이 당겨치기, 좌타는 오른쪽이 당겨치기
 */
export const kindToward = (side: 'L' | 'R', bats: number) =>
  (side === 'L') === (bats === 0) ? PULL : PUSH;

export const kindName = (kind: number) => L(KIND_NAMES[kind], KIND_EN[kind]);

export const OUT_TEXT = (o: Outcome): [string, boolean] => {
  switch (o) {
    case 'ball':
      return [L('볼', 'Ball'), false];
    case 'strike':
      return [L('스트라이크!', 'Strike!'), false];
    case 'whiff':
      return [L('헛스윙!', 'Swing and miss!'), false];
    case 'foul':
      return [L('파울', 'Foul'), false];
    case 'out':
      return [L('아웃', 'Out'), false];
    case 'sac':
      return [L('희생번트', 'Sacrifice bunt'), false];
    case 'dp':
      return [L('병살!', 'Double play!'), true];
    case 'sacfly':
      return [L('희생플라이', 'Sacrifice fly'), false];
    case 'error':
      return [L('실책!', 'Error!'), true];
    case 'single':
      return [L('안타!', 'Single!'), false];
    case 'double':
      return [L('2루타!', 'Double!'), true];
    case 'triple':
      return [L('3루타!', 'Triple!'), true];
    case 'homer':
      return [L('홈런!!', 'Home run!!'), true];
    case 'walk':
      return [L('볼넷', 'Walk'), false];
    case 'strikeout':
      return [L('삼진!', 'Strikeout!'), true];
  }
};

/** 안타에 붙는 방향 말 (당겨친·밀어친): 타구 방향 (도, + 당기는 쪽) */
export const sprayText = (spray: number) =>
  spray > 15
    ? L('당겨친 ', 'Pulled ')
    : spray < -15
      ? L('밀어친 ', 'Opposite-field ')
      : '';

/**
 * 결과 글: 아웃은 타구 모양 (땅볼·직선타·뜬공·팝플라이), 안타는 방향, 번트는 번트 안타
 * 그 뒤에 타구 속도·발사각 (중계 화면처럼)
 */
export function resultText(o: Outcome, ball: Batted | null, kind: number) {
  const [base, big] = OUT_TEXT(o);
  let text = base;
  if (ball && o === 'out')
    text =
      kind === BUNT
        ? ball.la > 30
          ? L('번트 뜬공 아웃', 'Bunt pop out')
          : L('번트 아웃', 'Bunt out')
        : ball.la >= 50
          ? L('팝플라이 아웃', 'Pop out')
          : ball.la >= 25
            ? L('뜬공 아웃', 'Fly out')
            : comebacker(ball)
              ? L('투수 직선타', 'Liner to the pitcher')
              : ball.la >= 10
                ? L('직선타 아웃', 'Line out')
                : L('땅볼 아웃', 'Ground out');
  else if (ball && o === 'single' && kind === BUNT)
    text = L('번트 안타!', 'Bunt single!');
  else if (ball && ['single', 'double', 'triple', 'homer'].includes(o))
    text = sprayText(ball.spray) + base;
  return { text, big };
}

export const SLOT_EN = ['Overhand', 'Three-quarter', 'Sidearm', 'Underhand'];

/** 투구 폼 설명 (고르기 창) */
export const SLOT_NOTE: [string, string][] = [
  ['가장 빠름 · 위아래로 크게 휨', 'Fastest · big drop'],
  ['빠르기·휨 고루 · 가장 흔함', 'Balanced · most common'],
  ['조금 느림 · 옆으로 크게 휨', 'Bit slower · big side run'],
  ['느림 · 아래에서 떠오름', 'Slow · rises from below'],
];

/** 비슷한 구종끼리 (고르기 창의 고를 구종 줄을 이 무리로 나눠 보여 줌): 빠른 공 · 휘는 공 · 떨어지는 공 · 특수 구종 */
export const PITCH_GROUPS: [string, string, number[]][] = [
  ['빠른 공', 'Fastballs', [0, 8, 4]],
  ['휘는 공', 'Breaking', [2, 5, 11, 1, 12]],
  ['떨어지는 공', 'Off-speed', [3, 10, 7]],
  ['특수', 'Specialty', [9, 6]],
];

/** 구종 한 줄 설명 (고르기 창) */
export const PITCH_NOTE: [string, string][] = [
  ['빠르고 곧게', 'Fast, straight'],
  ['떠올랐다 뚝', 'Loops and drops'],
  ['옆으로 크게', 'Big sideways break'],
  ['느리게 가라앉음', 'Slow and sinking'],
  ['끝에서 살짝', 'Late, small cut'],
  ['옆으로 훨씬 크게', 'Huge sweep'],
  ['느리게 무지개', 'Slow rainbow lob'],
  ['끝에서 뚝', 'Late, sharp drop'],
  ['팔 쪽으로 가라앉음', 'Runs and sinks'],
  ['이리저리 흔들림', 'Flutters unpredictably'],
  ['빠르게 뚝', 'Fast, late split'],
  ['대각선으로 크게', 'Big diagonal break'],
  ['날카롭게 뚝', 'Sharp, hard drop'],
];
