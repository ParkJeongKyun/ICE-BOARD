/*
 * 감정 표현 도트 그림 (32×32): 얼굴은 코드로 둥글게 칠하고 (위 왼쪽에서 빛, 4단 명암 + 점묘), 눈·입·손 등은 작은 글자 그림을 얹음
 * 글자 그림: 글자 하나가 한 칸, 어느 글자가 어느 색인지는 PAL (. 빈칸)
 * 차례는 EMOTES (Emotes.tsx)와 같음: 번호가 통신에 실리니 바꾸지 않음
 */
const N = 32;

const PAL: Record<string, string> = {
  o: '#0b1d36', // 테두리·눈
  O: '#1d3a63', // 옅은 테두리 (손 안쪽 선)
  W: '#ffffff', // 반짝임
  m: '#6b1f33', // 입 안
  M: '#9b2f45', // 입 안 밝은 쪽
  p: '#ff7f9a', // 혀
  P: '#ffb3c3', // 볼
  w: '#f4fbff', // 이
  t: '#4cb8ff', // 눈물
  T: '#a9e2ff', // 눈물 빛
  g: '#d7e4f0', // 김
  G: '#a8bccf', // 김 그늘
  r: '#e2463c', // 빨강
  R: '#ff7a5c', // 주황빛 빨강
  y: '#ffd24a', // 노랑
  Y: '#fff3b0', // 연노랑
  h: '#ffe1c2', // 손 (밝음)
  H: '#f2b98f', // 손 (그늘)
  b: '#3f7fc0', // 소매
  B: '#2a5d96', // 소매 그늘
};

/** 얼굴 명암 (밝음 → 어두움) */
const FACE = ['#ffffff', '#e4f6ff', '#bfe5fb', '#93cdef', '#64a9da'];
/** 화난 얼굴 (붉게 달아오름) */
const HOT = ['#fff4f0', '#ffd9cf', '#ffb3a1', '#f08a76', '#c9604f'];
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

type G = CanvasRenderingContext2D;
const dot = (g: G, x: number, y: number, c: string) => {
  g.fillStyle = c;
  g.fillRect(x, y, 1, 1);
};

/** 글자 그림을 (x, y)에 얹음 (뒤집기: 좌우) */
function stamp(g: G, rows: string[], x0: number, y0: number, flip = false) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = PAL[row[flip ? row.length - 1 - x : x]];
      if (c) dot(g, x0 + x, y0 + y, c);
    }
  });
}

/** 둥근 얼굴: 테두리 + 빛 방향 명암 (점묘로 단을 섞음) + 위 왼쪽 반짝임 */
function face(g: G, cx = 16, cy = 16.5, r = 14, tone = FACE) {
  const lx = -0.5;
  const ly = -0.7;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > r) continue;
      if (d > r - 1.15) {
        dot(g, x, y, PAL.o);
        continue;
      }
      const nx = dx / r;
      const ny = dy / r;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      // 빛: 0 (그늘) ~ 1 (밝음), 가장자리는 조금 더 어둡게
      const lit = 0.62 + 0.5 * ((nx * lx + ny * ly) * 0.9 + nz * 0.3 - 0.3);
      const v = (1 - Math.max(0, Math.min(1, lit))) * (tone.length - 1.01);
      const k = Math.floor(v);
      // 단 경계 가까이만 점묘 (판 전체가 자글거리지 않게)
      const f = v - k;
      const step =
        f > 0.62
          ? 1
          : f < 0.38
            ? 0
            : (f - 0.38) * 4 * 16 > BAYER[y % 4][x % 4]
              ? 1
              : 0;
      dot(g, x, y, tone[Math.min(tone.length - 1, k + step)]);
    }
  // 반짝임 (위 왼쪽)
  stamp(
    g,
    ['.WW', 'WWW', 'WW.'],
    Math.round(cx - r * 0.55),
    Math.round(cy - r * 0.62)
  );
}

/** 볼 (분홍 두 점씩) */
function cheeks(g: G, y = 20) {
  stamp(g, ['PP.', 'PPP'], 5, y);
  stamp(g, ['.PP', 'PPP'], 24, y);
}

/** 동그란 눈 (반짝임) */
const EYE = ['.oo.', 'oWoo', 'oooo', 'oooo', '.oo.'];
/** 꼭 감은 눈 (> <) */
const SHUT_L = ['oo..', '..oo', 'oo..'];

const ICONS: ((g: G) => void)[] = [
  // 안녕: 웃는 얼굴 + 흔드는 손바닥 (오른쪽, 흔들림 선)
  (g) => {
    face(g, 14.5, 17.5, 13.5);
    stamp(g, EYE, 7, 12);
    stamp(g, EYE, 16, 12);
    cheeks(g, 19);
    stamp(g, ['o.......o', '.o.....o.', '..ooooo..'], 7, 22);
    stamp(
      g,
      [
        '.o.o.o..',
        'ohohoho.',
        'ohohohoo',
        'ohohohho',
        'ohhhhhho',
        'ohhhhhHo',
        '.ohhhHo.',
        '..oHHo..',
      ],
      23,
      3
    );
    stamp(g, ['o', '.', 'o'], 21, 4);
    stamp(g, ['.o', 'o.'], 29, 11);
  },
  // 좋아: 엄지 척 (소매 + 주먹 + 엄지)
  (g) => {
    stamp(
      g,
      [
        '..........oo.........',
        '.........ohho........',
        '.........ohhHo.......',
        '........ohhhHo.......',
        '........ohhhHo.......',
        '.......ohhhhHo.......',
        '......ohhhhhHoooooo..',
        'oooo.ohhhhhhhhhhhhHo.',
        'obbBoohhhhhhhhhhhhHo.',
        'obbBoohhhhhhOOOOOOOo.',
        'obbBoohhhhhhhhhhhhHo.',
        'obbBoohhhhhhOOOOOOOo.',
        'obbBoohhhhhhhhhhhhHo.',
        'obbBoohhhhhhOOOOOOOo.',
        'obbBoohhhhhhhhhhhHHo.',
        'obbBoohhhhhhOOOOOOo..',
        'obbBoohhhhhhhhhhHHo..',
        'oooo.oHHHHHHHHHHHo...',
        '......ooooooooooo....',
      ],
      5,
      6
    );
    // 반짝 (위 오른쪽)
    stamp(g, ['..y..', '..y..', 'yyYyy', '..y..', '..y..'], 24, 2);
    stamp(g, ['.y.', 'yYy', '.y.'], 3, 3);
  },
  // 하하: 꼭 감은 눈 + 크게 벌린 입 + 혀 + 기쁨의 눈물
  (g) => {
    face(g);
    stamp(g, SHUT_L, 8, 11);
    stamp(g, SHUT_L, 20, 11, true);
    cheeks(g, 17);
    stamp(
      g,
      [
        'oooooooooooooo',
        'owwwwwwwwwwwwo',
        'oMmmmmmmmmmmMo',
        '.oMmmmmmmmmMo.',
        '.omMmppppmMmo.',
        '..omppppppmo..',
        '...oppppppo...',
        '....oooooo....',
      ],
      9,
      17
    );
    stamp(g, ['.T', 'tt', 'tt', '.t'], 4, 14);
    stamp(g, ['T.', 'tt', 'tt', 't.'], 26, 14);
  },
  // 오!: 올라간 눈썹 + 동그란 눈 + 동그란 입 + 반짝
  (g) => {
    face(g);
    stamp(g, ['.oooo', 'o....'], 7, 7);
    stamp(g, ['oooo.', '....o'], 20, 7);
    stamp(g, ['.ooo.', 'oWWoo', 'oWooo', 'ooooo', '.ooo.'], 8, 10);
    stamp(g, ['.ooo.', 'oWWoo', 'oWooo', 'ooooo', '.ooo.'], 19, 10);
    cheeks(g, 17);
    stamp(g, ['.oooo.', 'oMmmmo', 'omMmmo', 'ommmmo', '.oooo.'], 13, 20);
    stamp(g, ['.y.', 'yYy', '.y.'], 27, 2);
  },
  // 음…: 한쪽 눈썹 올림 + 위로 보는 눈 + 삐뚠 입 + 생각 점
  (g) => {
    face(g);
    stamp(g, ['oooo.'], 7, 10);
    stamp(g, ['..ooo', '.o...', 'o....'], 20, 7);
    stamp(g, ['.oo.', 'ooWo', 'oooo', '.oo.'], 9, 12);
    stamp(g, ['.oo.', 'ooWo', 'oooo', '.oo.'], 20, 12);
    stamp(g, ['.........oo', '....oooooo.', 'ooo........'], 10, 21);
    stamp(g, ['.ooo.', 'oWWWo', 'oWWWo', '.ooo.'], 26, 1);
    stamp(g, ['.o.', 'oWo', '.o.'], 23, 5);
  },
  // 아쉽다: 처진 눈썹 + 감은 눈 + 흐르는 눈물 + 떨리는 입
  (g) => {
    face(g);
    stamp(g, ['...oo', '.oo..', 'o....'], 6, 8);
    stamp(g, ['oo...', '..oo.', '....o'], 21, 8);
    stamp(g, ['o..o', '.oo.'], 8, 13);
    stamp(g, ['o..o', '.oo.'], 20, 13);
    stamp(g, ['T', 't', 't', 'tT', 'tt', 'tt', 'tt', '.t'], 8, 15);
    stamp(g, ['.T', '.t', '.t', 'Tt', 'tt', 'tt', 'tt', 't.'], 22, 15);
    stamp(g, ['..oo..oo..', '.o..oo..o.', 'o........o'], 11, 21);
  },
  // 분하다: 달아오른 얼굴 + 찌푸린 눈썹 + 이 악문 입 + 김 + 핏대
  (g) => {
    face(g, 16, 17, 13.5, HOT);
    stamp(g, ['oo...', '.ooo.', '...oo'], 7, 9);
    stamp(g, ['...oo', '.ooo.', 'oo...'], 20, 9);
    stamp(g, ['oo.', 'ooo'], 9, 13);
    stamp(g, ['.oo', 'ooo'], 21, 13);
    stamp(
      g,
      [
        'oooooooooooo',
        'owwowwowwowo',
        'oooooooooooo',
        'owwowwowwowo',
        'oooooooooooo',
      ],
      10,
      19
    );
    stamp(g, ['.r.r.', 'rr.rr', '.....', 'rr.rr', '.r.r.'], 23, 3);
    stamp(g, ['.gg.', 'gggG', 'GgG.'], 0, 24);
    stamp(g, ['.gg.', 'Gggg', '.GgG'], 28, 24);
    stamp(g, ['.gg', 'ggG'], 2, 20);
  },
  // 불타오른다: 불꽃 + 불꽃 속 의지의 눈
  (g) => {
    // 불꽃 모양 (위로 갈수록 좁고 혀가 셋): 바깥 빨강 → 주황 → 노랑 → 연노랑
    const tongue = (x: number) =>
      Math.max(
        0,
        Math.cos((x - 16) / 2.2) * 2.5 + Math.cos((x - 9) / 1.6) * 1.2
      );
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = (x + 0.5 - 16) / 13;
        const v = (y + 0.5 - 20) / 11; // 아래 둥근 몸통 가운데
        const body = u * u + Math.max(0, v) * v * 1.1;
        const top = y + 0.5 < 20 ? Math.abs(u) - (20 - y) / 30 + 0.04 : -1;
        const rise = y + 0.5 > 3 + (8 - tongue(x) * 2.4) || Math.abs(u) < 0.08;
        const inside =
          (body < 1 && v >= 0) ||
          (v < 0 &&
            Math.abs(u) < 1 - -v * 0.75 - Math.abs(Math.sin(x * 0.9)) * 0.12 &&
            rise);
        if (!inside) continue;
        const heat = 1 - Math.min(1, Math.hypot(u * 1.2, (y + 0.5 - 22) / 10));
        const t =
          heat > 0.72 ? 'Y' : heat > 0.5 ? 'y' : heat > 0.26 ? 'R' : 'r';
        dot(g, x, y, PAL[t]);
        void top;
      }
    // 테두리: 칠한 칸 옆이 비어 있으면 짙게
    const img = g.getImageData(0, 0, N, N).data;
    const filled = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < N && y < N && img[(y * N + x) * 4 + 3] > 0;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++)
        if (
          !filled(x, y) &&
          (filled(x - 1, y) ||
            filled(x + 1, y) ||
            filled(x, y - 1) ||
            filled(x, y + 1))
        )
          dot(g, x, y, PAL.o);
    stamp(g, ['oo..', '.ooo'], 9, 17);
    stamp(g, ['..oo', 'ooo.'], 19, 17);
    stamp(g, ['ooo', 'oWo', 'ooo'], 10, 19);
    stamp(g, ['ooo', 'oWo', 'ooo'], 20, 19);
    stamp(g, ['o.....o', '.ooooo.'], 13, 24);
  },
];

const cache = new Map<number, string>();

/** 감정 표현 그림 (데이터 주소, 32×32: 화면에서는 image-rendering: pixelated로 정수 배) */
export function emoteIcon(id: number): string {
  const hit = cache.get(id);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = N;
  c.height = N;
  ICONS[id](c.getContext('2d', { willReadFrequently: true })!);
  const url = c.toDataURL();
  cache.set(id, url);
  return url;
}

export const EMOTE_ICONS = ICONS.length;
