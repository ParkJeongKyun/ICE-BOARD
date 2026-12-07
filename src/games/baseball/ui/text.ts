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
} from '../rules/baseball';
import { L } from '../../../app/i18n';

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
  'Power curve',
  'Slow curve',
  '12-6 curve',
  'Yo-yo curve',
  'Circle changeup',
  'Sinker',
  'Shuuto',
  'Gyro slider',
  'Screwball',
  'Palmball',
  'Vulcan changeup',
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

/** 비슷한 구종끼리 (고르기 창의 고를 구종 줄을 이 무리로 나눠 보여 줌): 직구 · 슬라이더 · 커브 · 체인지업·포크 · 특수 구종 */
export const PITCH_GROUPS: [string, string, number[]][] = [
  ['직구 계열', 'Fastballs', [0, 8, 18, 19, 4]],
  ['슬라이더 계열', 'Sliders', [2, 20, 5, 11]],
  ['커브 계열', 'Curveballs', [1, 12, 13, 14, 15, 16]],
  ['체인지업·포크 계열', 'Changeups & splitters', [3, 17, 23, 10, 7, 22]],
  ['특수 구종', 'Specialty', [21, 9, 6]],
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
  ['빠르게 꺾임', 'Fast, tight break'],
  ['아주 느리게 크게', 'Slow, big loop'],
  ['위에서 아래로', 'Straight down'],
  ['떴다가 크게 뚝', 'Rises, then big drop'],
  ['더 흐르며 가라앉음', 'More fade and sink'],
  ['빠르게 가라앉음', 'Fast and sinking'],
  ['빠르게 팔 쪽으로', 'Fast arm-side run'],
  ['아래로 날카롭게', 'Sharp, downward'],
  ['팔 쪽으로 크게', 'Big arm-side break'],
  ['아주 느리게 뚝', 'Very slow drop'],
  ['떨어지며 흐름', 'Drops and fades'],
];

/** 판 아래 안내 한 줄: 지금 할 일 (선수 고르는 중·공수 교대·투구·타격·번트, 휴대폰·PC 조작이 다름) */
export function hintText({
  setup,
  peerChoosing,
  rest,
  readyBat,
  bunt,
  batting,
  touch,
  myTurn,
  pending,
  pitching,
  meter,
  derby,
  result,
}: {
  setup: boolean;
  peerChoosing: boolean;
  rest: 'play' | 'turn' | null;
  readyBat: boolean;
  bunt: boolean;
  batting: boolean;
  touch: boolean;
  myTurn: boolean;
  /** 던졌지만 아직 안 친 공 (없으면 null) */
  pending: number | null;
  pitching: boolean;
  /** 타이밍 막대가 움직이기 시작한 때 (null: 아직) */
  meter: number | null;
  derby: boolean;
  result: unknown;
}) {
  return !setup && peerChoosing
    ? L('상대가 선수를 고르는 중…', 'Opponent is choosing a player…')
    : rest === 'turn'
      ? L('공수 교대 중…', 'Switching sides…')
      : readyBat && bunt && !batting
        ? touch
          ? L(
              '번트: 누르고 있으면 공이 올 때 대요 · 끌어서 높이 맞추기',
              'Bunt: hold and it squares as the ball arrives · drag to match height'
            )
          : L(
              '번트: B를 누르고 있으면 공이 올 때 저절로 대요. 마우스·방향키로 배트 높이를 공에 맞춰요 (떼면 거둬들임)',
              'Bunt: hold B and the bat squares as the ball arrives. Move it to the ball with the mouse/arrows (let go to pull back)'
            )
        : rest && myTurn && pending === null
          ? L('다음 공 준비 중…', 'Getting ready…')
          : pitching
            ? touch
              ? meter !== null
                ? L(
                    '막대가 가운데일 때 [멈춰 던지기]·경기장을 눌러요 (어긋날수록 빗나감)',
                    'Tap Release (or the field) when the bar is centered (off-center = wild)'
                  )
                : L(
                    '경기장을 눌러 코스 · 아래에서 구종 · [던지기]로 타이밍 막대',
                    'Tap the field for a spot · pick a pitch below · Pitch for the timing bar'
                  )
              : meter !== null
                ? L(
                    '막대가 가운데일 때 Space·클릭 (어긋날수록 빗나감)',
                    'Space/click when the bar is centered (off-center = wild)'
                  )
                : L(
                    '코스: 클릭·방향키 · 구종: 1·2·3 · 던지기: 한 번 더 클릭·Space → 타이밍 막대',
                    'Spot: click/arrows · Pitch: 1·2·3 · Throw: click again/Space → timing bar'
                  )
            : batting
              ? touch
                ? L(
                    bunt
                      ? '번트: 누르고 있으면 공이 올 때 대요 · 끌어서 높이 맞추기'
                      : '공이 올 때 경기장을 톡 (일찍 당겨치기 · 늦게 밀어치기) · 방향은 아래 단추',
                    bunt
                      ? 'Bunt: hold and it squares as the ball arrives · drag to match height'
                      : 'Tap the field as the ball arrives (early pulls, late goes oppo) · or use the buttons'
                  )
                : bunt
                  ? L(
                      '번트: B를 누르고 있으면 공이 올 때 저절로 대요. 마우스·방향키로 배트 높이를 공에 맞춰요 (떼면 거둬들임)',
                      'Bunt: hold B and the bat squares as the ball arrives. Move it to the ball with the mouse/arrows (let go to pull back)'
                    )
                  : derby
                    ? L(
                        '배트: 마우스·방향키 · 왼쪽 클릭 (Z)은 왼쪽, 오른쪽 클릭 (X)은 오른쪽으로 침 · Space 당겨치기',
                        'Bat: mouse/arrows · Left click (Z) hits to the left, right click (X) to the right · Space pulls'
                      )
                    : L(
                        '배트: 마우스·방향키 · 왼쪽 클릭 (Z)은 왼쪽, 오른쪽 클릭 (X)은 오른쪽으로 침 · Space 당겨치기 · B 누르는 동안 번트',
                        'Bat: mouse/arrows · Left click (Z) hits to the left, right click (X) to the right · Space pulls · hold B to bunt'
                      )
              : result === null
                ? pending === null
                  ? readyBat
                    ? derby
                      ? L(
                          '배팅볼 투수가 준비 중… 배트 자리를 미리 맞춰 두세요',
                          'BP pitcher is getting ready… set your bat'
                        )
                      : L(
                          touch
                            ? '투수가 고르는 중… 배트를 미리 맞춰요 · 경기장을 꾹 누르면 번트'
                            : '투수가 공을 고르는 중… 배트 자리를 미리 맞춰 두세요',
                          touch
                            ? 'Pitcher is choosing… set your bat · hold the field to bunt'
                            : 'Pitcher is choosing… set your bat position'
                        )
                    : derby
                      ? L(
                          '배팅볼 투수가 준비 중…',
                          'BP pitcher is getting ready…'
                        )
                      : L('투수가 공을 고르는 중…', 'Pitcher is choosing…')
                  : L('타자가 치는 중…', 'Batter is up…')
                : '';
}
