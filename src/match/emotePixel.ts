/*
 * 감정 표현 도트 그림 (16×16): 단순한 얼굴 (한 가지 색 + 테두리)에 눈·입만
 * 글자 하나가 한 칸: . 빈칸 · o 테두리·눈·입 · f 얼굴 · r 붉은 얼굴 · p 혀 · t 눈물 · w 이 · y·Y·R 불꽃 (안 → 바깥)
 * 차례는 EMOTES (Emotes.tsx)와 같음: 번호가 통신에 실리니 바꾸지 않음
 */
const PAL: Record<string, string> = {
  o: '#0b1d36',
  f: '#cdeeff',
  r: '#ffb8a8',
  p: '#ff8fa3',
  t: '#4cb8ff',
  w: '#ffffff',
  y: '#ffe066',
  Y: '#ffa23e',
  R: '#e8503f',
};

/** 둥근 얼굴 틀 */
const FACE = [
  '................',
  '.....oooooo.....',
  '...ooffffffoo...',
  '..offffffffffo..',
  '.offffffffffffo.',
  '.offffffffffffo.',
  'offffffffffffffo',
  'offffffffffffffo',
  'offffffffffffffo',
  'offffffffffffffo',
  '.offffffffffffo.',
  '.offffffffffffo.',
  '..offffffffffo..',
  '...ooffffffoo...',
  '.....oooooo.....',
  '................',
];

/** 얼굴 틀 위에 표정 (같은 크기, . 은 틀 그대로) */
function withFace(marks: string[], skin = 'f'): string[] {
  return FACE.map((row, y) =>
    [...row]
      .map((c, x) => {
        const m = marks[y]?.[x] ?? '.';
        if (m !== '.') return m;
        return c === 'f' ? skin : c;
      })
      .join('')
  );
}

const GRIDS: string[][] = [
  // 안녕 (웃는 눈·입)
  withFace([
    '................',
    '................',
    '................',
    '................',
    '................',
    '....oo....oo....',
    '...o..o..o..o...',
    '................',
    '................',
    '.....o....o.....',
    '......oooo......',
  ]),
  // 좋아 (엄지 척)
  [
    '................',
    '.......oo.......',
    '......ofo.......',
    '......ofo.......',
    '.....offo.......',
    '..oooofffooooo..',
    '..offofffffffo..',
    '..offofffffffo..',
    '..offoffoooooo..',
    '..offofffffffo..',
    '..offoffoooooo..',
    '..offofffffffo..',
    '..offoffoooooo..',
    '..oooofffffffo..',
    '.....ooooooooo..',
    '................',
  ],
  // 하하 (감은 눈·벌린 입)
  withFace([
    '................',
    '................',
    '................',
    '................',
    '................',
    '....o......o....',
    '...o.o....o.o...',
    '................',
    '....oooooooo....',
    '....oppppppo....',
    '.....oppppo.....',
    '......oooo......',
  ]),
  // 오! (동그란 눈·입)
  withFace([
    '................',
    '................',
    '................',
    '................',
    '................',
    '....oo....oo....',
    '....oo....oo....',
    '................',
    '.......oo.......',
    '......o..o......',
    '.......oo.......',
  ]),
  // 음… (한 눈썹·삐뚠 입)
  withFace([
    '................',
    '................',
    '................',
    '..........ooo...',
    '...ooo..........',
    '................',
    '....o.....o.....',
    '....o.....o.....',
    '................',
    '.........oo.....',
    '.....oooo.......',
  ]),
  // 아쉽다 (처진 눈·눈물·입)
  withFace([
    '................',
    '................',
    '................',
    '................',
    '................',
    '...oo......oo...',
    '.....o....o.....',
    '....t......t....',
    '....t......t....',
    '......oooo......',
    '.....o....o.....',
  ]),
  // 분하다 (붉은 얼굴·찌푸린 눈썹·이)
  withFace(
    [
      '................',
      '................',
      '................',
      '................',
      '...oo......oo...',
      '.....o....o.....',
      '....oo....oo....',
      '................',
      '....oooooooo....',
      '....owowowwo....',
      '....oooooooo....',
    ],
    'r'
  ),
  // 불타오른다 (불꽃)
  [
    '.......o........',
    '......oRo.......',
    '.....oRRo.......',
    '.....oRRRo..o...',
    '....oRRYRo.oRo..',
    '....oRYYRRoRRo..',
    '...oRRYYRRRRRo..',
    '...oRYYyYRRRRo..',
    '..oRYYyyyYRRRo..',
    '..oRYyyyyyYRRo..',
    '..oRYyyyyyYRRo..',
    '..oRYYyyyYYRRo..',
    '...oRYYYYYRRo...',
    '....ooRRRRoo....',
    '......oooo......',
    '................',
  ],
];

const cache = new Map<number, string>();

/** 감정 표현 그림 (데이터 주소, 16×16: 화면에서는 image-rendering: pixelated로 정수 배) */
export function emoteIcon(id: number): string {
  const hit = cache.get(id);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d')!;
  GRIDS[id].forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const col = PAL[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}

export const EMOTE_ICONS = GRIDS.length;
