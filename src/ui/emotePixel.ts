/*
 * 감정 표현 도트 그림 (16×16, 손으로 찍은 칸): 얼음빛 얼굴 + 짙은 남색 테두리 (게임 도트와 같은 빛깔)
 * 글자 하나가 한 칸: . 빈칸 · o 테두리 · f 얼굴 · s 그늘 · h 빛 · m 입 안 · p 볼·혀 · t 눈물 · w 흰 이 ·
 * g 김 · b 소매 · y·Y·R 불꽃 (노랑·주황·빨강)
 * 차례는 EMOTES (Emotes.tsx)와 같음: 번호가 통신에 실리니 바꾸지 않음
 */
const PAL: Record<string, string> = {
  o: '#0a1c33',
  f: '#d6f1ff',
  s: '#9fd3f2',
  h: '#ffffff',
  m: '#7a2c3c',
  p: '#ff8fa3',
  t: '#5fc3ff',
  w: '#ffffff',
  g: '#c7d6e6',
  b: '#4b88c4',
  y: '#fff1a8',
  Y: '#ffb347',
  R: '#e2463c',
};

const GRIDS: string[][] = [
  // 안녕 (흔드는 손)
  [
    '................',
    '......oo..oo....',
    '..oo.ohfoohfo...',
    '.ohfoofffoffo.oo',
    '.offoofffoffoohf',
    '.offoofffoffoffo',
    '.offoofffoffoffo',
    '.offfofffoffoffo',
    '.offffffffffffo.',
    '..offffffffffso.',
    'oooofffffffffso.',
    'ohfffffffffffso.',
    '.ooffffffffffso.',
    '...offfffffsso..',
    '....ossssssso...',
    '.....ooooooo....',
  ],
  // 좋아 (엄지 척)
  [
    '................',
    '.......oo.......',
    '......ohfo......',
    '......offo......',
    '.....offfo......',
    '.....offfo......',
    '..ooooffffooooo.',
    '.obbofffffffffo.',
    '.obbofffffffffo.',
    '.obboooooooooso.',
    '.obbofffffffsso.',
    '.obboooooooooso.',
    '.obbofffffffsso.',
    '.obbooooooooooo.',
    '..ooffffffffso..',
    '....oooooooooo..',
  ],
  // 하하 (눈웃음·벌린 입)
  [
    '................',
    '....oooooooo....',
    '...ohfffffffo...',
    '..ohfffffffffo..',
    '.ohfffffffffffo.',
    '.offoffffffoffo.',
    '.ofofoffffofofo.',
    '.offffffffffffo.',
    '.opffffffffffpo.',
    '.offooooooooffo.',
    '.offommmmmmofso.',
    '.offfomppmofsso.',
    '..offfoooofsso..',
    '...offffffsso...',
    '....oooooooo....',
    '................',
  ],
  // 오! (동그란 눈·입)
  [
    '................',
    '....oooooooo....',
    '...ohfffffffo...',
    '..oooffffffooo..',
    '.ohfffffffffffo.',
    '.offhoffffhoffo.',
    '.offooffffooffo.',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '.offfffoofffffo.',
    '.offffommofffso.',
    '.offffommoffsso.',
    '..offffooffsso..',
    '...offffffsso...',
    '....oooooooo....',
    '................',
  ],
  // 음… (한쪽 눈썹·삐뚠 입)
  [
    '................',
    '....oooooooo....',
    '...ohfffffffo...',
    '..ohffffffoofo..',
    '.ohoooffffffofo.',
    '.offffffffffffo.',
    '.offfofffffoffo.',
    '.offfofffffoffo.',
    '.offffffffffffo.',
    '.offffffffffffo.',
    '.offffffoooffso.',
    '.offffooffffsso.',
    '..offffffffssso.',
    '...offffffsso...',
    '....oooooooo....',
    '................',
  ],
  // 아쉽다 (처진 눈썹·눈물)
  [
    '................',
    '....oooooooo....',
    '...ohfffffffo...',
    '..ohfffffffffo..',
    '.ohfoffffffoffo.',
    '.ofoffffffffofo.',
    '.offffffffffffo.',
    '.offooffffooffo.',
    '.offtfffffffffo.',
    '.offtfffffffffo.',
    '.ofttffffffffso.',
    '.offffooooffsso.',
    '..offoffffosso..',
    '...offffffsso...',
    '....oooooooo....',
    '................',
  ],
  // 분하다 (찌푸린 눈썹·이 악문 입·김)
  [
    '.g............g.',
    'g...oooooooo...g',
    '.g.ohfffffffo.g.',
    '..ohfffffffffo..',
    '.ohoffffffffofo.',
    '.offooffffooffo.',
    '.offffffffffffo.',
    '.offooffffooffo.',
    '.opffffffffffpo.',
    '.offffffffffffo.',
    '.offoooooooofso.',
    '.offowwowwwosso.',
    '..ofooooooooso..',
    '...offffffsso...',
    '....oooooooo....',
    '................',
  ],
  // 불타오른다 (불꽃)
  [
    '........o.......',
    '.......oRo......',
    '......oRRo......',
    '.....oRRRo..o...',
    '.....oRYRRo.oo..',
    '....oRRYRRooRo..',
    '...oRRYYRRRRRo..',
    '...oRYYYYRRRRo..',
    '..oRRYyyYYRRRRo.',
    '..oRYYyyyYYRRRo.',
    '..oRYyyyyyYYRRo.',
    '..oRYyywyyyYRRo.',
    '..oRRYyyyyYYRRo.',
    '...oRRYYYYYRRo..',
    '....ooRRRRRoo...',
    '......ooooo.....',
  ],
];

const cache = new Map<number, string>();

/** 감정 표현 그림 (데이터 주소, 16×16: 화면에서는 image-rendering: pixelated로 키움) */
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
