/*
 * 슬래시 서바이벌 그리기: 달밤의 얼음 마당, 긴 칼을 든 은빛 머리 검객과 붉은 도깨비 졸병·불덩이를 쏘는 보라 도깨비·둘레를 내려찍는 초록 도깨비·큰 보스, 칼자국·납도·깨짐 연출
 * - 주인공은 시트 그림 (art/hero-sheet.png, 칸 정보 art/heroSheet.ts): 동작마다 여러 장, 언제 어느 장을 그릴지는 아래 차례표 (Cue)
 *   시트의 점은 게임 점보다 작아서 (0.6), 캔버스는 게임 점 하나를 ZOOM점으로 그림 (주인공 점이 뭉개지지 않게)
 * - 도깨비는 글자 그림 (글자 하나 = 한 점, 아래 INK가 색), 칼자국·잔상·얼음 가루는 코드로 그림
 * - 연출 (Look)은 규칙과 따로 진짜 시각 (now)으로 흐름: 화면을 잠깐 멈춰도 (히트스톱) 조각은 계속 날림
 */
import { drawFx, iced, ring, shatter, type Fx } from '../../engine/iceFx';
import { seeded, shadowAt } from '../../engine/pixel';
import heroSheet from './art/hero-sheet.png';
import { HERO_SHEET } from './art/heroSheet';
import {
  BOSS,
  HP,
  SHOOTER,
  SLAM,
  CHAIN,
  FRENZY,
  SWORD,
  ZEN,
  WIND,
  guarding,
  need,
  onPath,
  pending,
  type Ev,
  type Foe,
  type Shot,
  type Slash,
  type Zone,
} from './rules';

/** 캔버스 점: 게임 점 하나를 가로·세로 ZOOM점으로 (캔버스 크기 = 판 크기 × ZOOM) */
export const ZOOM = 5;
/** 주인공 시트 한 점의 크기 (게임 점): 캔버스로는 3점 */
const HERO_DOT = 3 / ZOOM;
/** 발밑 진의 기력 고리 색 (찬 칸·빈 칸): 이 두 색은 여기에만 씀 (스모크 검사가 이 색으로 주인공 자리를 찾음) */
const KI_INK = '#8fe1ff';
const KI_OFF = '#31517a';

/** 깨지는 간격 (ms): 벤 차례대로 하나씩 */
export const BREAK_GAP = 38;

const INK: Record<string, string> = {
  k: '#1a2238',
  r: '#e0394a',
  w: '#f4faff',
  R: '#a81f35',
  y: '#ffe27a',
  g: '#59506e',
  G: '#3f3852',
  v: '#b072e8',
  V: '#7a45b8',
  o: '#ff9a3a',
  n: '#58b368',
  N: '#2f7a4a',
  c: '#c0283f',
  C: '#7d1730',
};

const heroImg =
  typeof Image !== 'undefined'
    ? Object.assign(new Image(), { src: heroSheet })
    : null;
/** 주인공 시트를 한 색으로 칠한 것 (색마다 한 번): 잔상은 얼음빛, 패링 순간은 흰색 */
const heroTints = new Map<string, HTMLCanvasElement>();
function heroTint(color: string) {
  const had = heroTints.get(color);
  if (had || !heroImg?.naturalWidth) return had ?? null;
  const c = document.createElement('canvas');
  c.width = heroImg.naturalWidth;
  c.height = heroImg.naturalHeight;
  const g = c.getContext('2d')!;
  g.drawImage(heroImg, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  heroTints.set(color, c);
  return c;
}
const ghostSheet = () => heroTint('#9fdcff');

const A = HERO_SHEET;
/** 차례표 한 줄: [장 번호, 길이 (ms), 발이 뜬 높이 (게임 점)] */
type Cue = readonly [n: number, ms: number, lift?: number];
const each = (list: readonly number[], ms: number) =>
  list.map((n): Cue => [n, ms]);
const span = (list: readonly Cue[]) => list.reduce((v, c) => v + c[1], 0);
/** 차례표에서 t (ms)째 줄, 끝났으면 null */
function cueAt(list: readonly Cue[], t: number) {
  for (const c of list) {
    if (t < c[1]) return c;
    t -= c[1];
  }
  return null;
}
/** 가만히 섬 (숨쉬기, 되풀이) */
const IDLE = A.idle.map((n, k): Cue => [
  n,
  [120, 120, 240, 240, 360, 120, 120, 120][k],
]);
const RUN = each(A.run, 60);
const SKID = each(A.skid, 70);
/** 겨눔: 자세를 낮춰 칼자루에 손을 얹고 기다림 */
const READY: Cue[] = [
  [A.ready[0], 50],
  [A.ready[1], 50],
  [A.ready[2], Infinity],
];
/** 벤 뒤: 칼을 뒤로 흘린 채 멈췄다가 몸을 일으킴 (그 뒤는 칼을 겨눈 채 납도를 기다림) */
const AFTER: Cue[] = [
  [A.cut[1], 60],
  [A.cut[2], 120],
  [A.rise[0], 70],
];
/** 칼을 칼집에 넣어 등 뒤로 */
const PUT_AWAY: Cue[] = [
  ...each(A.sheathe.slice(0, 2), 80),
  [A.sheathe[2], 110],
  ...each(A.sheathe.slice(3), 80),
];
/** 헛친 뒤: 잠깐 겨눴다가 칼을 넣음 */
const MISS: Cue[] = [...AFTER, [A.rise[1], 200], ...PUT_AWAY];
/** 깨지는 순간: 눈을 뜨고 칼을 치켜듦 (칼끝이 번쩍), 그리고 칼을 넣음 */
const BURST: Cue[] = [
  [A.burst[0], 70],
  [A.burst[1], 60],
  [A.burst[2], 60],
  [A.burst[3], 150],
  [A.burst[1], 60],
  ...PUT_AWAY,
];
/** 칼끝이 번쩍이기 시작하는 때 (BURST 안, ms) */
const GLINT = 130;
/** 강화를 고르면 폴짝 */
const HOP: Cue[] = [
  [A.hop[0], 70],
  [A.hop[1], 80, 3],
  [A.hop[2], 150, 6],
  [A.hop[1], 80, 3],
  [A.hop[0], 70],
];
/** 맞음: 주저앉았다가 일어섬 */
const HURT: Cue[] = [[A.hit[0], 130, 1], [A.hit[1], 110], ...SKID];
/** 쓰러짐: 구르며 날아가 눕고, 한참 뒤 일어나 앉음 */
const FALL: Cue[] = [
  [A.hit[0], 110, 2],
  [A.fall[0], 110, 8],
  [A.fall[1], 110, 9],
  [A.fall[2], 120, 3],
  [A.fall[3], 700],
  [A.down[0], 1700],
  [A.down[1], 170],
  [A.down[2], 170],
  [A.down[3], 800],
  [A.down[4], 800],
  [A.down[5], Infinity],
];
/** 들어올 때 달리는 빠르기 (게임 점/ms)·판 밖에서 떠나는 거리 */
const ENTER = { speed: 0.28, from: 14, skid: 5 };
/** 세워 든 칼 (시트 점): 발 자리에서 칼날까지 x, 칼끝·날밑 높이 */
const BLADE = { x: 6.5, tip: 71, guard: 38 };
/** 치켜든 칼의 칼끝 (시트 점) */
const BLADE_UP = { x: 8.5, tip: 77 };
/** 잔상이 남는 시간 (ms)·간격 (게임 점) */
const GHOST = { ms: 240, gap: 13 };
const ICE_INK = ['#ffffff', '#e4f6ff', '#bfe8ff', '#8fd2f5'];
const HIT_INK = ['#ffffff', '#ffd9a0', '#ff8f9a'];
const pick = (l: readonly string[]) => l[Math.floor(Math.random() * l.length)];

const ONI_TOP = [
  '..w......w..',
  '..ww....ww..',
  '..rrrrrrrr..',
  '.rrrrrrrrrr.',
  '.rrrkyrrkyr.',
  '.rrrrrrrrrr.',
  '.rrrwRRRwrr.',
  '..RrrrrrrR..',
  '.gggggggggg.',
  'rrggGgggGgrr',
  'RrggGgggGgrR',
  '..yyyyyyyy..',
  '..gggggggg..',
];
const ONI_LEGS = [
  ['..ggg..ggg..', '..rr....rr..', '..RR....RR..'],
  ['..ggg..ggg..', '..rr...rrr..', '.......RR...'],
  ['..ggg..ggg..', '..rrr...rr..', '...RR.......'],
];

/** 불덩이를 쏘는 도깨비: 외뿔에 보랏빛 살갗, 한 손에 불씨 */
const IMP_TOP = [
  '.....ww.....',
  '.....ww.....',
  '..vvvvvvvv..',
  '.vvvvvvvvvv.',
  '.vvkyvvkyvv.',
  '.vvvvvvvvvv.',
  '.vvvVwwVvvv.',
  '..VvvvvvvV..',
  '.gggggggggg.',
  'vvggGoogGgvv',
  'VvggGggGggvV',
  '..oooooooo..',
  '..gggggggg..',
];
/** 둘레를 내려찍는 도깨비: 굵은 두 뿔에 초록 살갗 (큰 메는 따로 그림) */
const OGRE_TOP = [
  '.ww......ww.',
  '.ww......ww.',
  '..nnnnnnnn..',
  '.nnnnnnnnnn.',
  '.nnkynnkynn.',
  '.nnnnnnnnnn.',
  '.nnwNNNNwnn.',
  '..NnnnnnnN..',
  'nggggggggggn',
  'nnggGggGggnn',
  'NnggGggGggnN',
  '..yyyyyyyy..',
  '..gggggggg..',
];
/** 보스: 금빛 뿔에 검붉은 살갗, 짙은 갑옷 (그림은 BOSS_ZOOM배로 키움) */
const BOSS_TOP = [
  '..y......y..',
  '..yy....yy..',
  '..cccccccc..',
  '.cccccccccc.',
  '.cckwcckwcc.',
  '.cccccccccc.',
  '.ccwCCCCwcc.',
  '..CccccccC..',
  '.kkkkkkkkkk.',
  'cckkyGGykkcc',
  'CckkyGGykkcC',
  '..yyyyyyyy..',
  '..kkkkkkkk..',
];
const BOSS_ZOOM = 3;
const FIRE_INK = ['#fff6c8', '#ffc24a', '#ff8a3a', '#ff5f3a'];

/** 글자 그림 → 캔버스 (둘레에 짙은 테두리 한 점) */
function sprite(rows: string[], flip = false) {
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = rows.length + 2;
  const g = c.getContext('2d')!;
  if (flip) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  const dots = (dx: number, dy: number, color?: string) =>
    rows.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch === '.') return;
        g.fillStyle = color ?? INK[ch];
        g.fillRect(x + 1 + dx, y + 1 + dy, 1, 1);
      })
    );
  for (const [x, y] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    dots(x, y, '#0a1428');
  dots(0, 0);
  return c;
}

type Art = ReturnType<typeof makeArt>;
let art: Art | null = null;
function makeArt() {
  /** 오른쪽·왼쪽 */
  const both = (rows: string[]) => [sprite(rows), sprite(rows, true)];
  /** 다리 색을 살갗 색에 맞춤 */
  const legs = (skin: string, dark: string) => (row: string) =>
    row.replace(/r/g, skin).replace(/R/g, dark);
  const kind = (top: string[], skin: string, dark: string) =>
    ONI_LEGS.map((l) => both([...top, ...l.map(legs(skin, dark))]));
  /** 그림을 k배로 (점이 뭉개지지 않게) */
  const grow = (c: HTMLCanvasElement, k: number) => {
    const big = document.createElement('canvas');
    big.width = c.width * k;
    big.height = c.height * k;
    const g = big.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(c, 0, 0, big.width, big.height);
    return big;
  };
  return {
    /** 적의 그림: 종류마다 [선 자세·걷는 두 장][오른쪽·왼쪽] */
    foe: {
      club: kind(ONI_TOP, 'r', 'R'),
      shot: kind(IMP_TOP, 'v', 'V'),
      slam: kind(OGRE_TOP, 'n', 'N'),
      boss: kind(BOSS_TOP, 'c', 'C').map((pair) =>
        pair.map((c) => grow(c, BOSS_ZOOM))
      ),
    },
  };
}
const side = (face: 1 | -1) => (face > 0 ? 0 : 1);

const px = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  c: string,
  w = 1,
  h = 1
) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
};

/** 도트 줄 */
function dots(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: string,
  size = 1
) {
  const n = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))
  );
  for (let k = 0; k <= n; k++)
    px(g, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, c, size, size);
}

/** 얼음 마당: 푸른 밤 얼음에 얼룩·금·눈 쌓인 가장자리 (칼자국이 여기에 쌓임) */
function makeFloor(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const rand = seeded(w * 7 + h);
  g.fillStyle = '#1d3d63';
  g.fillRect(0, 0, w, h);
  for (let k = 0; k < (w * h) / 420; k++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 6 + rand() * 26;
    const color = rand() < 0.5 ? '#214670' : '#1a3759';
    for (let j = 0; j < 3; j++)
      px(g, x + j * 2, y + j, color, Math.round(len - j * 4), 1);
  }
  // 얼음 결: 비스듬한 옅은 빛
  for (let k = 0; k < 12; k++) {
    const x = rand() * w;
    const y = 20 + rand() * (h - 30);
    const len = 5 + rand() * 12;
    dots(g, x, y, x + len, y - len * 0.5, '#2f5c8a');
  }
  // 금
  for (let k = 0; k < 5; k++) {
    let x = rand() * w;
    let y = 24 + rand() * (h - 40);
    let a = rand() * 6.3;
    for (let j = 0; j < 5; j++) {
      const nx = x + Math.cos(a) * 9;
      const ny = y + Math.sin(a) * 6;
      dots(g, x, y, nx, ny, '#152d4b');
      x = nx;
      y = ny;
      a += (rand() - 0.5) * 1.6;
    }
  }
  // 가장자리 눈
  for (let x = 0; x < w; x++) {
    const top = 7 + Math.round(Math.sin(x / 13) * 2 + Math.sin(x / 5) * 1.2);
    px(g, x, 0, '#c9e2f3', 1, top);
    px(g, x, top, '#7fa8c9', 1, 2);
    const low = 3 + Math.round(Math.sin(x / 11 + 2) * 1.4);
    px(g, x, h - low, '#c9e2f3', 1, low);
  }
  for (let y = 0; y < h; y++) {
    const l = 3 + Math.round(Math.sin(y / 9) * 1.5 + Math.sin(y / 4));
    const r = 3 + Math.round(Math.sin(y / 10 + 1) * 1.5 + Math.sin(y / 4));
    px(g, 0, y, '#c9e2f3', l, 1);
    px(g, l, y, '#7fa8c9', 1, 1);
    px(g, w - r, y, '#c9e2f3', r, 1);
    px(g, w - r - 1, y, '#7fa8c9', 1, 1);
  }
  return c;
}

/** 칼자국 (w: 굵기 배율, 칼이 넓어지면 굵어짐) */
type Trail = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0: number;
  w: number;
  /** 이어서 돌진한 단계 (가속이 없으면 늘 1): 높을수록 길게 뻗음 */
  thin: number;
};
/** 날리는 점 (얼음 가루·불똥): 처음 자리·빠르기 (점/초)·아래로 당기는 힘 */
type Bit = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ay: number;
  t0: number;
  life: number;
  c: string;
  s: number;
};
export type Look = {
  floor: HTMLCanvasElement;
  /** 칼자국 없는 바닥 (옛 칼자국을 덮어 지움) */
  clean: HTMLCanvasElement;
  fx: Fx[];
  trails: Trail[];
  bits: Bit[];
  /** 돌진하며 남긴 잔상 (n: 시트의 장) */
  ghosts: { n: number; x: number; y: number; f: 1 | -1; t0: number }[];
  /** 적에 그어진 칼금 (가운데·방향) */
  marks: { x: number; y: number; ux: number; uy: number; t0: number }[];
  /** 깨지기를 기다리는 얼어붙은 적 (차례대로) */
  waiting: {
    x: number;
    y: number;
    at: number;
    pic: HTMLCanvasElement;
    ux: number;
    uy: number;
  }[];
  /** 적마다 베인 방향과 때 (금 간 줄·하얗게 번쩍임·깨질 때 갈라지는 방향) */
  scars: Map<number, { ux: number; uy: number; t0: number }>;
  /** 깨지는 순간의 연출: 하얀 그림자 → 벤 줄을 따라 두 쪽으로 갈라짐 → 빛살·얼음 안개·큰 조각 */
  bursts: {
    x: number;
    y: number;
    at: number;
    pic: HTMLCanvasElement;
    ux: number;
    uy: number;
    turn: number;
    chips: { vx: number; vy: number; s: number; c: string }[];
  }[];
  /** 떠오르는 글 (콤보 수·점수) */
  pops: {
    x: number;
    y: number;
    t0: number;
    text: string;
    sub: string;
    /** 글 크기 (기본 22)·색 (기본 흰색): 큰 콤보일수록 조금 크고 금빛 */
    size?: number;
    color?: string;
  }[];
  /** 잠깐 시간을 늦춤 (큰 콤보·보스를 잡았을 때): 화면 쪽이 읽어서 규칙 시간을 k배로 */
  slow: { until: number; k: number };
  /** 큰 콤보: 화면을 가로지르는 칼빛 (지나는 점·방향) */
  sweep: { x: number; y: number; ux: number; uy: number; t0: number } | null;
  /** 화면이 길게 하얘짐 (보스가 깨질 때)·어두워짐 (보스가 나타날 때) */
  white: { t0: number; ms: number };
  dark: { t0: number; ms: number };
  /** 터진 자리에서 솟는 불기둥 */
  pillars: { x: number; y: number; r: number; t0: number }[];
  /** 불에 맞은 때·강화를 고른 때·마지막 발자국 자리 */
  burnAt: number;
  upAt: number;
  step: { x: number; y: number } | null;
  /** 이때까지 화면을 멈춤 (히트스톱)·흔들림·번쩍임 시작 */
  freeze: number;
  shake: { t0: number; k: number };
  flash: { t0: number; red: boolean };
  /** 마지막으로 돌진한 쪽 */
  dir: { x: number; y: number };
  /** 마지막으로 그린 주인공 자리 (맞아서 밀린 쪽을 알아냄)·맞을 때 보는 쪽 (때린 적 쪽) */
  at: { x: number; y: number } | null;
  hitFace: 1 | -1;
  /** 주인공 동작이 시작된 때: 돌진이 끝남 · 깨뜨림 · 맞음 · 폴짝 · 쓰러짐 · 겨눔 (0 = 아님) */
  swung: number;
  brokeAt: number;
  hurtAt: number;
  hopAt: number;
  overAt: number;
  aimAt: number;
  /** 판에 달려 들어옴: 시작한 때 (0 = 아직), 다 들어왔는지 */
  enter: number;
  entered: boolean;
  /** 보스가 칼을 맞아 체력이 깎인 때 (잠깐 하얗게) */
  bossHit: number;
  /** 달려감: 갈 자리를 정한 때·방금까지 달렸는지·멈춰 선 때 */
  goalAt: number;
  ran: boolean;
  stopAt: number;
  /** 흔들림·번쩍임을 줄임 (기기 설정) */
  still: boolean;
  /** 일섬: 칼줄이 그어지는 순간 판이 잠깐 어두워짐 (k: 짙기) */
  dim: { t0: number; k: number };
  /** 떠 있는 얼음 검마다: 지금 상태·그 상태가 된 때·그린 자리와 각·그 상태가 되기 전의 자리·꼬리 */
  swords: {
    st: string;
    at: number;
    x: number;
    y: number;
    a: number;
    from: { x: number; y: number; a: number };
    path: { x: number; y: number; t: number }[];
  }[];
  /** 패링 순간: 맞닿은 자리·내려치려던 적 (불덩이면 0)·돌진하던 쪽 */
  impact: {
    t0: number;
    x: number;
    y: number;
    id: number;
    ux: number;
    uy: number;
  };
  /** 검무가 터진 때 (버프 표시가 잠깐 뜸) */
  rainAt: number;
  /** 마지막으로 그린 주인공 (장·자리·보는 쪽): 패링 순간의 그림자에 씀 */
  pose: { n: number; x: number; y: number; f: 1 | -1 } | null;
};

export const newLook = (w: number, h: number): Look => ({
  floor: makeFloor(w, h),
  clean: makeFloor(w, h),
  fx: [],
  trails: [],
  bits: [],
  ghosts: [],
  marks: [],
  waiting: [],
  scars: new Map(),
  bursts: [],
  pops: [],
  slow: { until: 0, k: 1 },
  sweep: null,
  white: { t0: -1e9, ms: 1 },
  dark: { t0: -1e9, ms: 1 },
  pillars: [],
  burnAt: -1e9,
  upAt: -1e9,
  step: null,
  freeze: 0,
  shake: { t0: -1e9, k: 0 },
  flash: { t0: -1e9, red: false },
  dir: { x: 1, y: 0 },
  at: null,
  hitFace: 1,
  swung: -1e9,
  brokeAt: -1e9,
  hurtAt: -1e9,
  hopAt: -1e9,
  overAt: 0,
  aimAt: 0,
  enter: 0,
  entered: false,
  bossHit: -1e9,
  goalAt: -1e9,
  ran: false,
  stopAt: -1e9,
  still:
    typeof matchMedia !== 'undefined' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches,
  dim: { t0: -1e9, k: 0 },
  swords: [],
  rainAt: -1e9,
  impact: { t0: -1e9, x: 0, y: 0, id: 0, ux: 1, uy: 0 },
  pose: null,
});

/** 얼음 가루: (x, y)에서 (ux, uy)쪽으로 n개 튐 */
function spray(
  look: Look,
  now: number,
  x: number,
  y: number,
  ux: number,
  uy: number,
  n: number,
  speed = 60,
  ink = ICE_INK
) {
  for (let k = 0; k < n; k++) {
    const v = speed * (0.4 + Math.random() * 0.8);
    const side = (Math.random() - 0.5) * 0.9;
    look.bits.push({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 2,
      vx: (ux - uy * side) * v,
      vy: (uy + ux * side) * v * 0.6 - 20 - Math.random() * 30,
      ay: 170,
      t0: now,
      life: 260 + Math.random() * 220,
      c: pick(ink),
      s: Math.random() < 0.3 ? 2 : 1,
    });
  }
  if (look.bits.length > 400) look.bits.splice(0, look.bits.length - 400);
}

/** 규칙에서 일어난 일 하나를 연출로 (cutText: '7콤보' 같은 글, bossText: 보스를 잡았을 때 뜨는 글) */
export function react(
  look: Look,
  s: Slash,
  e: Ev,
  now: number,
  cutText: (n: number) => string,
  bossText = 'BOSS'
) {
  art ??= makeArt();
  const h = s.hero;
  switch (e.t) {
    case 'dash': {
      const d = Math.hypot(h.tx - e.x, h.ty - e.y) || 1;
      look.dir = { x: (h.tx - e.x) / d, y: (h.ty - e.y) / d };
      look.brokeAt = look.hurtAt = look.hopAt = -1e9;
      look.entered = true;
      // 떠난 자리에 낮춘 자세의 잔상, 박찬 얼음 가루는 뒤로
      look.ghosts.push({ n: A.ready[2], x: e.x, y: e.y, f: h.face, t0: now });
      spray(look, now, e.x, e.y, -look.dir.x, -look.dir.y, 5);
      break;
    }
    case 'move':
      look.goalAt = now;
      look.entered = true;
      break;
    case 'slash': {
      // 칼줄: 가속으로 이어서 돌진하면 길게 뻗고, 둘째 단계부터는 판이 잠깐 어두워짐
      const thin = e.st;
      look.trails.push({ ...e, t0: now, w: s.stat.reach / 14, thin });
      if (thin > 1)
        look.dim = {
          t0: now,
          k: (thin > 2 ? 0.42 : 0.26) * (look.still ? 0.5 : 1),
        };
      look.swung = now;
      // 바닥에 남는 칼자국 (새로 벨 때마다 옛것은 옅어짐)
      const g = look.floor.getContext('2d')!;
      g.globalAlpha = 0.12;
      g.drawImage(look.clean, 0, 0);
      g.globalAlpha = 0.35;
      dots(g, e.x0, e.y0 - 1, e.x1, e.y1 - 1, '#8fc4e8');
      g.globalAlpha = 1;
      // 멈춰 선 자리에서 앞으로 튀는 얼음 가루, 지나온 길에 흩날리는 빛
      spray(look, now, e.x1, e.y1, look.dir.x, look.dir.y, 6, 45);
      const len = Math.hypot(e.x1 - e.x0, e.y1 - e.y0);
      for (let k = 0; k < len / 9; k++) {
        const at = Math.random();
        const side = Math.random() < 0.5 ? 1 : -1;
        look.bits.push({
          x: e.x0 + (e.x1 - e.x0) * at,
          y: e.y0 - 8 + (e.y1 - e.y0) * at,
          vx: -look.dir.y * side * (10 + Math.random() * 28),
          vy: look.dir.x * side * (10 + Math.random() * 28) - 8,
          ay: 0,
          t0: now + at * 60,
          life: 240 + Math.random() * 260,
          c: pick(ICE_INK),
          s: 1,
        });
      }
      if (e.n) {
        look.freeze = now + 35 + Math.min(e.n, 6) * 8;
        look.shake = { t0: now, k: 1.5 };
      }
      break;
    }
    case 'cut': {
      look.fx.push(ring(now, e.x, e.y - 6, 9, 0.8));
      // 지나간 쪽에서 비스듬히 그어진 칼금
      // (얼음 검·반사한 불덩이·방어 자세에 베였으면 그 방향)
      const dir = e.dx === undefined ? look.dir : { x: e.dx, y: e.dy ?? 0 };
      const a =
        Math.atan2(dir.y, dir.x) +
        (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.5);
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      look.marks.push({ x: e.x, y: e.y - 8, ux, uy, t0: now });
      // 베인 적: 벤 방향을 기억 (금 간 줄·깨질 때 갈라지는 쪽), 잠깐 하얗게 번쩍임
      const hit = s.foes.find((f) => f.x === e.x && f.y === e.y);
      if (hit) look.scars.set(hit.id, { ux, uy, t0: now });
      if (look.scars.size > 300)
        for (const id of look.scars.keys())
          if (!s.foes.some((f) => f.id === id)) look.scars.delete(id);
      // 불똥: 지나간 쪽으로 길게, 벤 줄 양 끝으로도 조금
      spray(look, now, e.x, e.y - 8, dir.x, dir.y, 6, 85);
      for (const side of [-1, 1])
        spray(look, now, e.x, e.y - 8, ux * side, uy * side, 2, 55);
      break;
    }
    case 'break': {
      const n = e.foes.length;
      const first = now + 90;
      const gap = Math.min(BREAK_GAP, 520 / n);
      e.foes.forEach((f, k) => {
        const pic = art!.foe[f.kind][0][side(f.face)];
        const at = first + k * gap;
        const scar = look.scars.get(f.id) ?? { ux: 0.7, uy: -0.7 };
        look.scars.delete(f.id);
        look.waiting.push({
          x: f.x,
          y: f.y,
          at,
          pic,
          ux: scar.ux,
          uy: scar.uy,
        });
        // 깨지는 순간: 큰 얼음 조각이 사방으로 (보스는 더 많이)
        const chips = pic.width > 20 ? 18 : 8;
        look.bursts.push({
          x: f.x,
          y: f.y,
          at,
          pic,
          ux: scar.ux,
          uy: scar.uy,
          turn: Math.random() * Math.PI,
          chips: Array.from({ length: chips }, (_, j) => {
            const a = (j / chips) * Math.PI * 2 + Math.random() * 0.6;
            const v = 45 + Math.random() * 85;
            return {
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v * 0.7 - 35,
              s: Math.random() < 0.4 ? 2 : 1,
              c: pick(ICE_INK),
            };
          }),
        });
        // shatter는 처음 0.18초 동안 금이 가는데, 이미 금 간 적이라 바로 흩어지게 그만큼 앞당김
        const burst = shatter(at, f.x, f.y, pic);
        // 판이 넓으니 조각을 더 크고 멀리
        if (burst.kind === 'shatter')
          for (const c of burst.shards) {
            c.s += Math.random() < 0.5 ? 1 : 2;
            c.vx *= 1.7;
            c.vy *= 1.4;
          }
        look.fx.push({ ...burst, t0: at - 180 });
        look.fx.push(ring(at, f.x, f.y, 16, 0.6));
      });
      const mid = e.foes[n - 1];
      const boss = e.foes.find((f) => f.kind === 'boss');
      // 콤보가 클수록 글이 크고 금빛으로, 보스를 잡으면 가장 크게
      look.pops.push({
        x: mid.x,
        y: mid.y - (boss ? 40 : 22),
        t0: first,
        text: boss ? bossText : cutText(n),
        sub: `+${e.score.toLocaleString()}`,
        size: boss ? 20 : 14 + Math.min(4, Math.max(0, n - 3)),
        color: boss || n >= 8 ? '#ffb347' : n >= 5 ? '#ffe27a' : '#ffffff',
      });
      look.freeze = now + 90 + Math.min(n, 10) * 9;
      look.shake = { t0: first, k: Math.min(6, 1.5 + n * 0.5) };
      look.flash = { t0: now, red: false };
      if (boss) {
        // 보스가 깨짐: 한참 느려지며 여러 번 터지고 화면이 하얗게, 큰 고리가 퍼짐
        const at = first + (n - 1) * gap;
        look.slow = { until: now + 1300, k: 0.25 };
        look.white = { t0: at, ms: 700 };
        look.shake = { t0: at, k: 8 };
        const small = art!.foe.club[0][0];
        for (let k = 0; k < 7; k++) {
          const burst = shatter(
            at + 120 + k * 90,
            boss.x + (Math.random() - 0.5) * 34,
            boss.y - Math.random() * 30,
            small
          );
          look.fx.push({ ...burst, t0: burst.t0 - 180 });
          look.fx.push(
            ring(at + k * 110, boss.x, boss.y - 10, 50 + k * 12, 0.6)
          );
        }
      } else if (n >= 5) {
        // 큰 콤보: 잠깐 느려지고 칼빛이 화면을 가로지름
        look.slow = { until: now + 500 + Math.min(n, 12) * 30, k: 0.4 };
        look.sweep = {
          x: h.x,
          y: h.y - 10,
          ux: look.dir.x,
          uy: look.dir.y,
          t0: now,
        };
      }
      // 되찾는 기력: 깨진 적에게서 빛이 주인공 발밑으로 모여듦
      if (s.stat.regain)
        e.foes.forEach((f, k) =>
          look.bits.push({
            x: f.x,
            y: f.y - 8,
            vx: (h.x - f.x) / 0.32,
            vy: (h.y + 5 - (f.y - 8)) / 0.32,
            ay: 0,
            t0: first + k * gap,
            life: 320,
            c: '#c4f0ff',
            s: 2,
          })
        );
      // 주인공: 칼을 치켜들고, 발밑에서 서리 고리 두 겹과 얼음 가루가 퍼짐
      look.brokeAt = now;
      look.fx.push(ring(now, h.x, h.y, 34, 0.45));
      look.fx.push(ring(now + 110, h.x, h.y, 64, 0.45));
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        spray(look, now, h.x, h.y - 6, Math.cos(a), Math.sin(a) * 0.5, 1, 80);
      }
      break;
    }
    case 'up':
      // 강화를 고름: 빛이 모여들고, 칼을 다 넣고 나서 폴짝
      look.upAt = now;
      look.hopAt = Math.max(now, look.brokeAt + span(BURST)) + 80;
      break;
    case 'hurt':
      if (e.fire) look.burnAt = now;
      look.shake = { t0: now, k: 5 };
      look.flash = { t0: now, red: true };
      look.freeze = now + 110;
      look.hurtAt = now;
      // 밀려난 반대쪽 (때린 적)을 보며 뒤로 넘어짐
      look.hitFace =
        look.at && Math.abs(h.x - look.at.x) > 0.5
          ? h.x > look.at.x
            ? -1
            : 1
          : h.face;
      look.brokeAt = look.hopAt = look.swung = -1e9;
      look.entered = true;
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        spray(
          look,
          now,
          h.x,
          h.y - 10,
          Math.cos(a),
          Math.sin(a),
          1,
          70,
          HIT_INK
        );
      }
      break;
    case 'strike':
      look.fx.push(ring(now, e.x, e.y, 8, 0.5));
      break;
    case 'parry': {
      // 패링: 그림자만 남는 한순간 (놀이도 멈춤) → 실선, 그 뒤 잠깐 느리게 (역습이 있으면 더 길게)
      look.impact = {
        t0: now,
        x: e.x - look.dir.x * 6,
        y: e.y - 9,
        id: e.id,
        ux: look.dir.x,
        uy: look.dir.y,
      };
      look.freeze = now + IMPACT.hold;
      look.slow = {
        until: now + IMPACT.hold + (s.stat.zen ? 1500 : 320),
        k: s.stat.zen ? 0.45 : 0.35,
      };
      look.flash.t0 = look.shake.t0 = -1e9;
      // 그림자가 걷히면 그 자리에서 얼음 가루가 흩어짐
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        const v = 18 + Math.random() * 44;
        look.bits.push({
          x: e.x,
          y: e.y - 9,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 12,
          ay: 60,
          t0: now + IMPACT.hold,
          life: 280 + Math.random() * 300,
          c: pick(ICE_INK),
          s: 1,
        });
      }
      break;
    }
    case 'guard':
      // 방어 자세로 막음: 서리 고리가 퍼지고 판이 번쩍
      look.fx.push(ring(now, e.x, e.y - 6, e.r, 0.5));
      look.flash = { t0: now, red: false };
      look.shake = { t0: now, k: 3 };
      look.freeze = now + 70;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        spray(look, now, e.x, e.y - 8, Math.cos(a), Math.sin(a) * 0.6, 1, 95);
      }
      break;
    case 'frenzy':
      look.upAt = now;
      break;
    case 'rain':
      look.rainAt = now;
      break;
    case 'gust':
      // 칼바람: 멈춘 자리에서 서리 고리와 얼음 가루가 퍼짐
      look.fx.push(ring(now, e.x, e.y, e.r, 0.5));
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        spray(look, now, e.x, e.y - 4, Math.cos(a), Math.sin(a) * 0.5, 1, 90);
      }
      break;
    case 'shoot':
      spray(look, now, e.x, e.y - 12, 0, -1, 4, 40, FIRE_INK);
      break;
    case 'boom':
      // 터질 자리가 터짐: 불똥이 둘레로 튀고 판이 흔들림
      look.fx.push(ring(now, e.x, e.y, e.r, 1));
      for (let k = 0; k < e.r / 2; k++) {
        const a = (k / (e.r / 2)) * Math.PI * 2;
        spray(
          look,
          now,
          e.x + Math.cos(a) * e.r * 0.5,
          e.y + Math.sin(a) * e.r * 0.5,
          Math.cos(a),
          Math.sin(a),
          1,
          70,
          FIRE_INK
        );
      }
      look.shake = { t0: now, k: e.r > SLAM.r ? 4 : 2.5 };
      // 불기둥이 솟고, 바닥에 그을린 자국과 금이 남음 (칼자국처럼 차츰 옅어짐)
      look.pillars.push({ x: e.x, y: e.y, r: e.r, t0: now });
      {
        const g = look.floor.getContext('2d')!;
        g.fillStyle = 'rgba(8, 16, 34, 0.3)';
        for (let dy = -e.r * 0.55; dy <= e.r * 0.55; dy++) {
          const half = Math.sqrt((e.r * 0.55) ** 2 - dy * dy);
          g.fillRect(
            Math.round(e.x - half),
            Math.round(e.y + dy),
            Math.round(half * 2),
            1
          );
        }
        g.globalAlpha = 0.7;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.random();
          const len = e.r * (0.5 + Math.random() * 0.45);
          dots(
            g,
            e.x,
            e.y,
            e.x + Math.cos(a) * len,
            e.y + Math.sin(a) * len,
            '#10233f'
          );
        }
        g.globalAlpha = 1;
      }
      break;
    case 'boss': {
      // 보스가 나타남: 판이 어두워지고, 솟는 자리에서 서리 고리와 얼음 가루가 터져 나옴
      look.shake = { t0: now, k: 5 };
      look.dark = { t0: now, ms: 1700 };
      const b = s.foes.find((f) => f.kind === 'boss');
      if (!b) break;
      for (let k = 0; k < 3; k++)
        look.fx.push(ring(now + k * 260, b.x, b.y, 40 + k * 16, 0.5));
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        const at = now + Math.random() * 900;
        look.bits.push({
          x: b.x + Math.cos(a) * 10,
          y: b.y,
          vx: Math.cos(a) * (20 + Math.random() * 50),
          vy: -40 - Math.random() * 70,
          ay: 170,
          t0: at,
          life: 500 + Math.random() * 300,
          c: pick(ICE_INK),
          s: Math.random() < 0.4 ? 2 : 1,
        });
      }
      break;
    }
    case 'bossHit':
      // 칼을 넣어 보스 체력이 깎임: 주인공은 칼을 치켜들고, 보스는 잠깐 하얗게
      look.brokeAt = now;
      look.bossHit = now;
      look.flash = { t0: now, red: false };
      look.shake = { t0: now, k: 3 };
      // 깎인 만큼 글로 (다 닳아 깨질 때는 깨지는 연출이 대신함)
      if (e.hp > 0)
        look.pops.push({
          x: e.x,
          y: e.y - 62,
          t0: now,
          text: `-${e.n}`,
          sub: '',
        });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        spray(look, now, e.x, e.y - 24, Math.cos(a), Math.sin(a), 1, 90);
      }
      break;
    case 'pop':
      // 불덩이를 벰: 불똥이 튀고 흰 칼금
      look.fx.push(ring(now, e.x, e.y - 8, 7, 0.8));
      look.marks.push({
        x: e.x,
        y: e.y - 8,
        ux: -look.dir.y,
        uy: look.dir.x,
        t0: now,
      });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        spray(
          look,
          now,
          e.x,
          e.y - 8,
          Math.cos(a),
          Math.sin(a),
          1,
          60,
          FIRE_INK
        );
      }
      break;
    case 'stage':
      // 단계가 오름: 눈바람이 판을 가로질러 훑고 지나감
      for (let k = 0; k < 46; k++)
        look.bits.push({
          x: -10 - Math.random() * s.w * 0.5,
          y: Math.random() * s.h,
          vx: 380 + Math.random() * 260,
          vy: 30 + Math.random() * 40,
          ay: 0,
          t0: now + Math.random() * 350,
          life: 900,
          c: pick(ICE_INK),
          s: Math.random() < 0.25 ? 2 : 1,
        });
      break;
  }
}

/** 큰 콤보에 화면을 가로지르는 칼빛의 색 (바깥부터)과 굵기 */
const TRAIL_INK = [
  ['#3a86c8', 1],
  ['#8fd4ff', 0.68],
  ['#ffffff', 0.36],
] as const;
/** 주인공 그림과 같은 굵기의 점 하나 */
const fine = (g: CanvasRenderingContext2D, x: number, y: number) =>
  g.fillRect(
    Math.round(x / HERO_DOT) * HERO_DOT,
    Math.round(y / HERO_DOT) * HERO_DOT,
    HERO_DOT,
    HERO_DOT
  );

/** 그림을 한 색으로 칠한 것 (그림·색마다 한 번) */
const tintCache = new WeakMap<
  HTMLCanvasElement,
  Map<string, HTMLCanvasElement>
>();
function tinted(pic: HTMLCanvasElement, color: string) {
  let by = tintCache.get(pic);
  if (!by) tintCache.set(pic, (by = new Map()));
  let c = by.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = pic.width;
    c.height = pic.height;
    const g = c.getContext('2d')!;
    g.drawImage(pic, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    by.set(color, c);
  }
  return c;
}
/** 하얗게 칠한 것: 베이거나 깨지는 순간의 번쩍임 */
const whited = (pic: HTMLCanvasElement) => tinted(pic, '#ffffff');

/** 주인공 점 굵기의 가는 줄 */
function thread(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  c: string,
  size = HERO_DOT
) {
  g.fillStyle = c;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / HERO_DOT));
  for (let k = 0; k <= n; k++)
    g.fillRect(
      Math.round((x0 + ((x1 - x0) * k) / n) / HERO_DOT) * HERO_DOT,
      Math.round((y0 + ((y1 - y0) * k) / n) / HERO_DOT) * HERO_DOT,
      size,
      size
    );
}
/** 양 끝이 뾰족한 줄 (가운데 굵기 w) */
function spindle(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  c: string
) {
  g.fillStyle = c;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -(y1 - y0) / len;
  const ny = (x1 - x0) / len;
  const n = Math.ceil(len / HERO_DOT);
  for (let k = 0; k <= n; k++) {
    const half = (w * Math.sin((Math.PI * k) / n)) / 2;
    for (let v = -half; v <= half; v += HERO_DOT)
      fine(
        g,
        x0 + ((x1 - x0) * k) / n + nx * v,
        y0 + ((y1 - y0) * k) / n + ny * v
      );
  }
}
/** 실 같은 칼줄: 흰 심 한 줄에 옅은 푸른 테 (w: 테의 굵기, 0이면 심만) */
function hair(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w: number,
  alpha: number
) {
  if (alpha <= 0) return;
  if (w > 0.2) {
    g.globalAlpha = alpha * 0.5;
    spindle(g, x0, y0, x1, y1, 2.4 * w, '#3a86c8');
    g.globalAlpha = alpha * 0.8;
    spindle(g, x0, y0, x1, y1, 1.3 * w, '#8fd4ff');
  }
  g.globalAlpha = alpha;
  thread(g, x0, y0, x1, y1, '#ffffff');
  g.globalAlpha = 1;
}

/**
 * 칼줄 (일섬): 밝게 뻗은 시간·사라질 때까지·양 끝으로 더 뻗는 길이
 * 가속을 골라 이어서 돌진하면 단계마다 더 길게 뻗음 (셋째 단계는 판 끝까지)
 */
const THIN = { ms: 330, bright: 70, far: [14, 46, 480] };
/** 칼줄: 실선 하나가 곧게 뻗었다가, 두 줄로 벌어지며 양 끝부터 가운데로 닫힘 (테의 굵기는 칼이 닿는 폭만큼) */
function drawTrail(g: CanvasRenderingContext2D, t: Trail, now: number) {
  const len = Math.hypot(t.x1 - t.x0, t.y1 - t.y0) || 1;
  const ux = (t.x1 - t.x0) / len;
  const uy = (t.y1 - t.y0) / len;
  const ext = THIN.far[Math.min(3, Math.max(1, t.thin)) - 1];
  const x0 = t.x0 - ux * ext;
  const y0 = t.y0 - 8 - uy * ext;
  const x1 = t.x1 + ux * ext;
  const y1 = t.y1 - 8 + uy * ext;
  const age = now - t.t0;
  if (age < THIN.bright)
    return hair(g, x0, y0, x1, y1, 0.9 * Math.min(1.7, t.w), 1);
  const k = (age - THIN.bright) / (THIN.ms - THIN.bright);
  if (k >= 1) return;
  const gap = 0.5 + k * 1.1;
  const a = k * 0.5;
  g.globalAlpha = 1 - k;
  for (const sd of [-1, 1])
    thread(
      g,
      x0 + (x1 - x0) * a - uy * gap * sd,
      y0 + (y1 - y0) * a + ux * gap * sd,
      x1 - (x1 - x0) * a - uy * gap * sd,
      y1 - (y1 - y0) * a + ux * gap * sd,
      sd < 0 ? '#ffffff' : '#8fd4ff'
    );
  g.globalAlpha = 1;
  for (const q of [a, 1 - a])
    flare(g, Math.round(x0 + (x1 - x0) * q), Math.round(y0 + (y1 - y0) * q), 2);
}

/** 떠 있는 얼음 검의 날 길이 */
const BLADE_LEN = 19;
/** 곧고 가는 얼음 검 한 자루: (x, y)가 날밑, a 쪽으로 날이 뻗음 (짧은 자루, 가는 십자 날밑) */
function drawBlade(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  a: number
) {
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const part = (
    u0: number,
    u1: number,
    half: (u: number) => number,
    ink: (v: number, w: number) => string
  ) => {
    for (let u = u0; u <= u1; u += HERO_DOT * 0.8) {
      const w = half(u);
      for (let v = -w; v <= w + 0.001; v += HERO_DOT * 0.8) {
        g.fillStyle = ink(v, w);
        fine(g, x + ux * u - uy * v, y + uy * u + ux * v);
      }
    }
  };
  part(
    -3.6,
    -0.6,
    () => 0.3,
    () => '#3a86c8'
  );
  part(
    -0.6,
    0.2,
    () => 2.1,
    (v) => (Math.abs(v) > 1.5 ? '#ffffff' : '#9fdcff')
  );
  part(
    0.2,
    BLADE_LEN,
    (u) => 0.62 * (1 - (u / BLADE_LEN) ** 3) + 0.05,
    (v, w) => (v < -w + 0.4 ? '#ffffff' : v > w - 0.4 ? '#5aa8dc' : '#bfe8ff')
  );
}
/** a에서 b쪽으로 k만큼 돌린 각 (가까운 쪽으로) */
const turn = (a: number, b: number, k: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

/**
 * 떠 있는 얼음 검들: 등 뒤에 날개처럼 펼쳐 떠 있다가, 가는 빛줄을 끌며 적에게 날아가 꽂히고 돌아옴
 * 날아가는 자리는 규칙의 것 (날 끝), 곁에 떠 있는 자리와 돌아오는 길은 여기서
 */
function drawSwords(
  g: CanvasRenderingContext2D,
  s: Slash,
  look: Look,
  now: number
) {
  const h = s.hero;
  const hx = look.pose?.x ?? h.x;
  s.swords.forEach((w, i) => {
    // 검이 많아도 등 뒤에서 머리 위까지만 펼침
    const gap = Math.min(0.5, 1.5 / Math.max(1, s.swords.length - 1));
    const ang = h.face > 0 ? Math.PI + 0.18 + i * gap : -0.18 - i * gap;
    const home = {
      x: hx - h.face * 5 + Math.cos(ang) * 6,
      y: h.y - 15 + Math.sin(ang) * 6 + Math.sin(now / 260 + i * 1.3),
      a: ang,
    };
    const m = (look.swords[i] ??= {
      st: 'home',
      at: now,
      ...home,
      from: home,
      path: [],
    });
    if (m.st !== w.st) {
      m.from = { x: m.x, y: m.y, a: m.a };
      m.st = w.st;
      m.at = now;
      m.path = [];
    }
    if (w.st === 'home') Object.assign(m, home);
    else if (w.st === 'out') {
      const foe = s.foes.find((q) => q.id === w.foe);
      const tx = foe ? foe.x : w.x;
      const ty = (foe ? foe.y : w.y) - 9;
      const far = Math.hypot(tx - w.x, ty - (w.y - 9));
      const a = far > 2 ? Math.atan2(ty - (w.y - 9), tx - w.x) : m.a;
      // 날 끝이 규칙의 자리에 오게 날밑은 그만큼 뒤, 떠난 직후는 곁에 있던 자리에서 부드럽게
      const k = Math.min(1, (now - m.at) / 70);
      const gx = w.x - Math.cos(a) * BLADE_LEN * 0.7;
      const gy = w.y - 9 - Math.sin(a) * BLADE_LEN * 0.7;
      m.x = m.from.x + (gx - m.from.x) * k;
      m.y = m.from.y + (gy - m.from.y) * k;
      m.a = turn(m.from.a, a, k);
    } else {
      const k = 1 - Math.max(0, Math.min(1, w.t / SWORD.back)) ** 2;
      m.x = m.from.x + (home.x - m.from.x) * k;
      m.y = m.from.y + (home.y - m.from.y) * k - Math.sin(Math.PI * k) * 10;
      m.a = turn(m.from.a, home.a, k);
    }
    if (w.st !== 'home') {
      // 가는 빛줄 꼬리
      m.path.push({ x: m.x, y: m.y, t: now });
      while (m.path.length && now - m.path[0].t > 220) m.path.shift();
      for (let j = 1; j < m.path.length; j++) {
        const k = j / m.path.length;
        const [p, q] = [m.path[j - 1], m.path[j]];
        g.globalAlpha = k * 0.55;
        thread(g, p.x, p.y, q.x, q.y, '#3a86c8', HERO_DOT * 2);
        g.globalAlpha = k;
        thread(g, p.x, p.y, q.x, q.y, '#ffffff');
      }
      g.globalAlpha = 1;
    }
    drawBlade(g, m.x, m.y, m.a);
  });
}

/** 패링 순간: 그림자만 남는 시간·실선이 그어지는 때·실선이 사라질 때까지 */
const IMPACT = { hold: 120, line: 55, fade: 330 };
/**
 * 패링 순간 (임팩트 프레임): 판이 까맣게 가라앉고 그림자만 남음 (주인공은 흰색, 내려치려던 적은 얼음빛, 나머지 적은 어둡게)
 * → 맞닿은 자리를 지나는 실선이 판을 가로지르고, 양 끝부터 사라짐
 */
function drawImpact(
  g: CanvasRenderingContext2D,
  s: Slash,
  look: Look,
  now: number
) {
  const im = look.impact;
  const age = now - im.t0;
  if (age < 0 || age > IMPACT.line + IMPACT.fade) return;
  if (age < IMPACT.hold) {
    g.fillStyle = '#040918';
    g.fillRect(-8, -8, s.w + 16, s.h + 16);
    for (const f of [...s.foes].sort((a, b) => a.y - b.y)) {
      if (f.st === 'spawn') continue;
      const hot = f.id === im.id;
      const ink = hot ? '#8fd4ff' : '#26426e';
      const pic = tinted(art!.foe[f.kind][0][side(f.face)], ink);
      const x = Math.round(f.x);
      const y = Math.round(f.y);
      g.drawImage(pic, x - (pic.width >> 1), y - pic.height + 2);
      // 치켜들었던 방망이
      if (hot && (f.kind === 'club' || f.kind === 'slam'))
        dots(g, x + f.face * 6, y - 6, x + f.face * 5, y - 19, ink, 2);
    }
    const p = look.pose;
    if (p) stamp(g, heroTint('#ffffff'), p.n, p.x, p.y, p.f);
    // 맞닿은 자리의 가는 별빛
    for (const [dx, dy] of [
      [9, 0],
      [0, 9],
    ])
      thread(g, im.x - dx, im.y - dy, im.x + dx, im.y + dy, '#8fe1ff');
    spindle(g, im.x - 3, im.y, im.x + 3, im.y, 3, '#ffffff');
  }
  const t = age - IMPACT.line;
  if (t < 0) return;
  const k = Math.max(0, (t - 90) / (IMPACT.fade - 90));
  const half = (s.w + s.h) * (1 - k);
  hair(
    g,
    im.x - im.ux * half,
    im.y - im.uy * half,
    im.x + im.ux * half,
    im.y + im.uy * half,
    t < 90 ? 1 : 0.4,
    1 - k
  );
}

const MARK_MS = 240;
/** 적에 그어진 칼금: 가운데가 굵고 끝이 뾰족한 초승달 (세 겹)이 죽 그어졌다가 가늘어지며 사라짐, 처음엔 가운데가 번쩍 */
function drawMark(
  g: CanvasRenderingContext2D,
  m: Look['marks'][number],
  now: number
) {
  const k = (now - m.t0) / MARK_MS;
  const half = 15 * Math.min(1, k * 5);
  const nx = -m.uy;
  const ny = m.ux;
  for (const [color, wide] of [
    ['#3a86c8', 3.4],
    ['#8fd4ff', 2.3],
    ['#ffffff', 1.2],
  ] as const) {
    g.fillStyle = color;
    for (let j = -half; j <= half; j += HERO_DOT) {
      const arc = 1 - (j / 15) ** 2;
      const w = wide * arc * (1 - k);
      if (w < 0.3) continue;
      for (let v = -w / 2; v <= w / 2; v += HERO_DOT)
        fine(
          g,
          m.x + m.ux * j + nx * (arc * 2.2 + v),
          m.y + m.uy * j + ny * (arc * 2.2 + v)
        );
    }
  }
  if (now - m.t0 < 90) flare(g, Math.round(m.x), Math.round(m.y), 3);
}

const BURST_MS = 560;
/** 깨지는 순간: 하얀 그림자가 번쩍 → 벤 줄을 따라 두 쪽으로 갈라지며 → 빛살·얼음 안개가 퍼지고 큰 조각이 날림 */
function drawBurst(
  g: CanvasRenderingContext2D,
  b: Look['bursts'][number],
  now: number
) {
  const age = now - b.at;
  if (age < 0) return;
  const big = b.pic.width > 20;
  const left = Math.round(b.x) - (b.pic.width >> 1);
  const top = Math.round(b.y) - b.pic.height + 2;
  const cx = b.x;
  const cy = b.y - b.pic.height / 2;
  // 두 쪽으로 갈라져 미끄러짐
  if (age < 170) {
    const slip = (age / 170) * (big ? 9 : 5);
    const far = b.pic.width + b.pic.height;
    const nx = -b.uy;
    const ny = b.ux;
    for (const side of [-1, 1]) {
      g.save();
      g.beginPath();
      g.moveTo(cx - b.ux * far, cy - b.uy * far);
      g.lineTo(cx + b.ux * far, cy + b.uy * far);
      g.lineTo(
        cx + b.ux * far + nx * far * side,
        cy + b.uy * far + ny * far * side
      );
      g.lineTo(
        cx - b.ux * far + nx * far * side,
        cy - b.uy * far + ny * far * side
      );
      g.clip();
      g.globalAlpha = 1 - age / 170;
      g.drawImage(
        age < 60 ? whited(b.pic) : iced(b.pic),
        left + Math.round(nx * slip * side),
        top + Math.round(ny * slip * side)
      );
      g.restore();
    }
  }
  // 빛살
  if (age < 260) {
    const k = age / 260;
    g.globalAlpha = 1 - k;
    g.fillStyle = '#ffffff';
    const n = big ? 10 : 6;
    for (let j = 0; j < n; j++) {
      const a = b.turn + (j / n) * Math.PI * 2;
      const from = 3 + k * (big ? 16 : 8);
      const to = from + (big ? 14 : 7) * (1 - k * 0.6);
      for (let r = from; r <= to; r += HERO_DOT)
        fine(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8);
    }
  }
  // 얼음 안개: 옅은 고리가 퍼지며 사라짐
  if (age < 420) {
    const k = age / 420;
    g.globalAlpha = (1 - k) * 0.55;
    const r = (big ? 10 : 5) + (big ? 30 : 15) * k;
    for (let j = 0; j < (big ? 34 : 18); j++) {
      const a = b.turn + (j / (big ? 34 : 18)) * Math.PI * 2;
      px(
        g,
        cx + Math.cos(a) * r,
        cy + 4 + Math.sin(a) * r * 0.5,
        '#bfe8ff',
        2,
        2
      );
    }
  }
  // 큰 조각: 마름모꼴로 반짝이며 날아가 떨어짐
  const t = age / 1000;
  g.globalAlpha = Math.max(0, 1 - age / BURST_MS);
  for (const c of b.chips) {
    const x = cx + c.vx * t;
    const y = cy + c.vy * t + 170 * t * t;
    const lit = Math.floor(age / 70 + c.vx) % 3 === 0;
    px(g, x - c.s, y, lit ? '#ffffff' : c.c, c.s * 2 + 1, 1);
    px(g, x, y - c.s, lit ? '#ffffff' : c.c, 1, c.s * 2 + 1);
  }
  g.globalAlpha = 1;
}

/** 큰 콤보의 칼빛: 주인공을 지나 화면 끝에서 끝까지, 굵었다가 가늘어지며 사라짐 */
function drawSweep(
  g: CanvasRenderingContext2D,
  s: Slash,
  w: NonNullable<Look['sweep']>,
  now: number
) {
  const k = (now - w.t0) / 260;
  const far = s.w + s.h;
  for (const [color, part] of TRAIL_INK) {
    const size = Math.round(7 * (1 - k) * part);
    if (size < 1) continue;
    dots(
      g,
      w.x - w.ux * far - size / 2,
      w.y - w.uy * far - size / 2,
      w.x + w.ux * far - size / 2,
      w.y + w.uy * far - size / 2,
      color,
      size
    );
  }
}

/** 터진 자리의 불기둥: 가운데서 솟았다가 가늘어지며 꺼짐 */
function drawPillar(
  g: CanvasRenderingContext2D,
  p: Look['pillars'][number],
  now: number
) {
  const k = (now - p.t0) / 260;
  const tall = (30 + p.r * 0.6) * Math.sin(Math.PI * Math.min(1, k * 1.15));
  for (const [j, part] of [1, 0.66, 0.36].entries()) {
    const wide = Math.round(p.r * 0.7 * (1 - k) * part);
    if (wide < 1) continue;
    px(
      g,
      p.x - wide / 2,
      p.y - tall * (1 - j * 0.12),
      FIRE_INK[3 - j],
      wide,
      Math.round(tall * (1 - j * 0.12))
    );
  }
}

/** 흩날리는 눈: 늘 비스듬히 내리는 옅은 눈송이 (자리는 시각으로 정해져 따로 기억하지 않음) */
function drawSnow(g: CanvasRenderingContext2D, s: Slash, now: number) {
  g.globalAlpha = 0.55;
  for (let k = 0; k < 26; k++) {
    const speed = 9 + (k % 5) * 3;
    const x = (k * 53 + (now / 1000) * speed * 0.6) % (s.w + 8);
    const y = (k * 37 + (now / 1000) * speed) % (s.h + 8);
    px(
      g,
      x - 4 + Math.sin(now / 900 + k) * 2,
      y - 4,
      k % 3 ? '#bfe8ff' : '#ffffff'
    );
  }
  g.globalAlpha = 1;
}

/** 날리는 점 */
function drawBits(g: CanvasRenderingContext2D, look: Look, now: number) {
  look.bits = look.bits.filter((b) => now - b.t0 < b.life);
  for (const b of look.bits) {
    const age = now - b.t0;
    if (age < 0) continue;
    const t = age / 1000;
    g.globalAlpha = Math.min(1, (1 - age / b.life) * 2);
    px(g, b.x + b.vx * t, b.y + b.vy * t + (b.ay * t * t) / 2, b.c, b.s, b.s);
  }
  g.globalAlpha = 1;
}

function drawFoe(
  g: CanvasRenderingContext2D,
  s: Slash,
  look: Look,
  f: Foe,
  now: number
) {
  const pics = art!.foe[f.kind];
  const sd = side(f.face);
  const x = Math.round(f.x);
  const y = Math.round(f.y);
  const boss = f.kind === 'boss';
  const top = pics[0][sd].height;
  const put = (pic: HTMLCanvasElement, dx = 0, dy = 0) =>
    g.drawImage(pic, x - (pic.width >> 1) + dx, y - pic.height + 2 + dy);
  if (f.st === 'spawn') {
    // 얼음 아래에서 솟아오름
    const pic = pics[0][sd];
    const rise = boss ? 1.2 : 0.6;
    const up = Math.max(
      1,
      Math.round(pic.height * Math.max(0, 1 - f.t / rise))
    );
    px(g, x - (pic.width >> 1), y, '#0f2440', pic.width, 2);
    g.drawImage(
      pic,
      0,
      0,
      pic.width,
      up,
      x - (pic.width >> 1),
      y - up + 1,
      pic.width,
      up
    );
    return;
  }
  shadowAt(g, x, y, boss ? 18 : 7, boss ? 5 : 2.5, 0.6);
  if (f.st === 'cracked') {
    // 녹기 전 1초는 부르르 떪
    const dx = f.t < 1 && Math.floor(now / 45) % 2 ? 1 : 0;
    // 베인 순간은 하얗게 번쩍이고, 벤 방향대로 금이 남음
    const scar = look.scars.get(f.id) ?? { ux: 0.7, uy: -0.7, t0: -1e9 };
    put(now - scar.t0 < 70 ? whited(pics[0][sd]) : iced(pics[0][sd]), dx);
    const [mx, my] = [x + dx, y - 9];
    dots(
      g,
      mx - scar.ux * 5 + 1,
      my - scar.uy * 5 + 1,
      mx + scar.ux * 5 + 1,
      my + scar.uy * 5 + 1,
      '#4f9fd0'
    );
    dots(
      g,
      mx - scar.ux * 7,
      my - scar.uy * 7,
      mx + scar.ux * 7,
      my + scar.uy * 7,
      '#ffffff'
    );
    // 녹을 때까지 남은 시간
    const left = Math.ceil((f.t / s.stat.thaw) * 10);
    px(g, x - 5, y + 2, '#0a1428', 10, 1);
    px(g, x - 5, y + 2, '#8fe0ff', left, 1);
    return;
  }
  const walk = f.st === 'walk' ? 1 + (Math.floor(now / 130 + f.id) % 2) : 0;
  const wind = f.st === 'wind';
  const shiver = wind && Math.floor(now / 40) % 2 ? 1 : 0;
  // 보스는 칼을 맞은 직후 잠깐 하얗게
  const pic = pics[walk][sd];
  put(
    boss && now - look.bossHit < 140 ? iced(pic) : pic,
    shiver,
    walk === 1 ? -1 : 0
  );
  const hx = x + f.face * 6;
  const hy = y - 6;
  if (boss) {
    // 남은 칼금: 몸에 그어진 흰 줄
    for (let k = 0; k < f.marks; k++)
      dots(
        g,
        x - 14 + k * 5,
        y - 14 - k * 4,
        x + 6 + k * 5,
        y - 34 - k * 4,
        '#ffffff',
        2
      );
    // 불덩이를 모으는 동안: 머리 위에서 불이 커짐
    if (wind && f.act % 3 === 1)
      drawFire(g, x, y - top - 6, 3, now + f.id * 37);
    // 체력: 머리 위 칸 (칼금이 남은 칸은 깜박임)
    const left0 = x - f.hp * 3;
    for (let k = 0; k < f.hp; k++) {
      const due = k >= f.hp - f.marks && Math.floor(now / 120) % 2;
      px(g, left0 + k * 6, y - top - 2, '#0a1428', 6, 4);
      px(g, left0 + 1 + k * 6, y - top - 1, due ? '#ffffff' : '#ff5f6d', 4, 2);
    }
  } else if (f.kind === 'shot') {
    // 손의 불씨: 겨누는 동안 머리 위로 올리며 커지고, 주인공 쪽으로 겨눈 줄이 이어짐
    const k = wind ? 1 - f.t / SHOOTER.aim : 0;
    if (wind) {
      const d = Math.hypot(s.hero.x - f.x, s.hero.y - f.y) || 1;
      g.globalAlpha = 0.35 + 0.5 * k;
      for (let j = 10 + ((now / 25) % 7); j < d - 6; j += 7)
        px(
          g,
          f.x + ((s.hero.x - f.x) * j) / d,
          f.y - 8 + ((s.hero.y - f.y) * j) / d,
          Math.floor(j / 7) % 2 ? '#ffc24a' : '#ff8a3a'
        );
      g.globalAlpha = 1;
    }
    drawFire(g, hx, hy - 3 - k * 8, 1 + Math.round(k * 2), now + f.id * 37);
  } else {
    // 방망이 (내려찍는 적은 머리가 큰 메): 걸을 땐 어깨에, 예고 때 치켜들고, 내려치면 앞으로
    const slam = f.kind === 'slam';
    const down = f.st === 'rest' && f.t > (slam ? SLAM.rest : 0.7) - 0.25;
    const [ex, ey] = wind
      ? [hx - f.face * 1, hy - 13]
      : down
        ? [hx + f.face * 10, hy + 5]
        : [hx + f.face * 4, hy - 7];
    dots(g, hx, hy, ex, ey, '#0a1428', 3);
    dots(g, hx, hy, ex, ey, wind ? '#ffd9a0' : '#c98f6a', 2);
    if (slam) {
      px(g, ex - 3, ey - 3, '#0a1428', 7, 7);
      px(g, ex - 2, ey - 2, wind ? '#ffe27a' : '#9aa6b8', 5, 5);
    }
  }
  if (wind) {
    // 위험 표시: 채워지는 느낌표
    const of = boss
      ? BOSS.cast
      : f.kind === 'shot'
        ? SHOOTER.aim
        : f.kind === 'slam'
          ? SLAM.cast
          : WIND;
    const hot = f.t < of * 0.4;
    const iy = y - top - (boss ? 16 : 11);
    px(g, x - 1, iy, hot ? '#ffffff' : '#ffe27a', 2, 5);
    px(g, x - 1, iy + 6, hot ? '#ffffff' : '#ffe27a', 2, 2);
  }
}

/** 터질 자리 (광역기 예고): 붉은 둥근 자리가 깔리고 안쪽에서 차오름, 다 차면 터짐 (밖으로 나가야 함) */
function drawZone(g: CanvasRenderingContext2D, z: Zone, now: number) {
  const k = 1 - z.t / z.of;
  const disk = (r: number, color: string) => {
    g.fillStyle = color;
    for (let dy = -Math.floor(r); dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy));
      if (half > 0)
        g.fillRect(Math.round(z.x) - half, Math.round(z.y) + dy, half * 2, 1);
    }
  };
  disk(z.r, 'rgba(224, 57, 74, 0.2)');
  disk(z.r * k, 'rgba(255, 138, 58, 0.32)');
  // 테두리: 도는 점선, 터지기 직전엔 하얗게 깜박임
  const hot = z.t < 0.25 && Math.floor(now / 50) % 2;
  const n = Math.round(z.r * 1.6);
  for (let j = 0; j < n; j++) {
    const a = (j / n) * Math.PI * 2 + now / 500;
    px(
      g,
      z.x + Math.cos(a) * z.r,
      z.y + Math.sin(a) * z.r,
      hot ? '#ffffff' : j % 2 ? '#ff8a3a' : '#ffc24a'
    );
  }
}

/** 불꽃 한 덩이 (r: 크기 1~3): 겹겹이 밝아지고 일렁임 */
function drawFire(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  now: number
) {
  const lick = Math.floor(now / 70) % 2;
  px(g, x - r, y - r, FIRE_INK[3], r * 2 + 1, r * 2 + 1);
  px(g, x - r + 1 - lick, y - r - 1, FIRE_INK[3], r, 1);
  px(g, x + lick, y - r - 2, FIRE_INK[2]);
  if (r > 1) px(g, x - r + 1, y - r + 1, FIRE_INK[2], r * 2 - 1, r * 2 - 1);
  px(g, x - (r >> 1), y - (r >> 1), FIRE_INK[1], r, r);
  px(g, x, y, FIRE_INK[0]);
}

/** 날아오는 불덩이: 바닥 그림자 위로 떠서 불똥 꼬리를 끎 */
function drawShot(g: CanvasRenderingContext2D, b: Shot, now: number) {
  const x = Math.round(b.x);
  const y = Math.round(b.y);
  shadowAt(g, x, y, 3, 1.5, 0.5);
  const d = Math.hypot(b.vx, b.vy) || 1;
  if (b.own) {
    // 반사한 불덩이: 얼음 조각이 되어 흰 꼬리를 끎
    const [ux, uy] = [b.vx / d, b.vy / d];
    g.globalAlpha = 0.7;
    thread(g, x - ux * 12, y - 8 - uy * 12, x, y - 8, '#8fd4ff', HERO_DOT * 2);
    g.globalAlpha = 1;
    thread(g, x - ux * 7, y - 8 - uy * 7, x, y - 8, '#ffffff');
    spindle(
      g,
      x - ux * 3,
      y - 8 - uy * 3,
      x + ux * 4,
      y - 8 + uy * 4,
      3,
      '#bfe8ff'
    );
    px(g, x, y - 8, '#ffffff');
    return;
  }
  for (let k = 3; k > 0; k--) {
    g.globalAlpha = 0.75 - k * 0.2;
    px(
      g,
      x - (b.vx / d) * k * 3 + ((now / 50 + k) % 2) - 1,
      y - 8 - (b.vy / d) * k * 3,
      FIRE_INK[Math.min(3, k)],
      2,
      2
    );
  }
  g.globalAlpha = 1;
  drawFire(g, x, y - 8, 2, now + b.id * 53);
}

/** 주인공 시트의 n번째 장을, 발 자리가 (x, y)에 오게 (f < 0이면 좌우 뒤집음) */
function stamp(
  g: CanvasRenderingContext2D,
  img: CanvasImageSource | null,
  n: number,
  x: number,
  y: number,
  f: 1 | -1
) {
  if (!img || !heroImg?.naturalWidth) return;
  const [sx, sy, w, h, ax] = A.frames[n];
  g.save();
  g.translate(x, y);
  g.scale(f * HERO_DOT, HERO_DOT);
  g.drawImage(img, sx, sy, w, h, -ax, -h, w, h);
  g.restore();
}

/** 작은 반짝임 (십자) */
function twinkle(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  big: boolean
) {
  if (big) {
    px(g, x - 1, y, '#8fe0ff', 3, 1);
    px(g, x, y - 1, '#8fe0ff', 1, 3);
  }
  px(g, x, y, '#ffffff');
}

/** 네 갈래 빛 (r: 팔 길이) */
function flare(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  if (r > 0) {
    px(g, x - r, y, '#8fe0ff', r * 2 + 1, 1);
    px(g, x, y - r, '#8fe0ff', 1, r * 2 + 1);
  }
  const m = r >> 1;
  px(g, x - m, y, '#ffffff', m * 2 + 1, 1);
  px(g, x, y - m, '#ffffff', 1, m * 2 + 1);
  if (r > 3)
    for (const [dx, dy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ])
      px(g, x + dx * (m - 1), y + dy * (m - 1), '#bfe8ff');
}

/**
 * 발밑 진: 바닥에 누운 둥근 무늬 (세로로 squash만큼 눌림)
 * - 바깥 고리 = 기력: 칸 수만큼 나뉘고 쓴 칸은 어두움 (r: 반지름, 굵기는 게임 점의 0.8배)
 * - 가는 꽃잎 여섯 = 칼 넣기: 금 간 적이 없으면 옅게, 있는데 움직이면 회색, 가만히 서면 맨 위에서 시계 방향으로 하얗게 (한 바퀴 다 돌면 깨짐)
 *   꽃잎은 주인공 그림과 같은 굵기의 점으로 (len: 길이, wide: 가장 넓은 곳의 반너비)
 */
const SIGIL = { r: 14, squash: 0.38, len: 12, wide: 2.3 };
const SIGIL_INK = { rest: '#2f5c8a', wait: '#9aa6b8', lit: '#ffffff' };
function drawSigil(
  g: CanvasRenderingContext2D,
  s: Slash,
  x: number,
  y: number,
  /** 칼 넣기가 얼마나 찼는지 (0~1), 금 간 적이 없으면 null */
  k: number | null
) {
  const TOP = -Math.PI / 2;
  const TURN = Math.PI * 2;
  // 기력 고리
  const fine = 2 / ZOOM;
  for (let j = 0; j < 240; j++) {
    const u = (j / 240) * s.stat.ki;
    if (u - Math.floor(u) < 0.07) continue;
    const a = TOP + (j / 240) * TURN;
    g.fillStyle =
      s.hero.free > 0 && Math.floor(j / 8 + s.hero.free * 12) % 2
        ? '#ffffff'
        : Math.floor(u) < s.hero.ki || s.hero.free > 0
          ? KI_INK
          : KI_OFF;
    g.fillRect(
      Math.round((x + Math.cos(a) * SIGIL.r) / fine) * fine - fine,
      Math.round((y + 1 + Math.sin(a) * SIGIL.r * SIGIL.squash) / fine) * fine -
        fine,
      fine * 2,
      fine * 2
    );
  }
  // 꽃잎
  for (let p = 0; p < 6; p++) {
    const a = TOP + (p / 6) * TURN;
    for (let j = 0; j <= 46; j++) {
      const along = (SIGIL.len * j) / 46;
      const w = SIGIL.wide * Math.sin((Math.PI * j) / 46);
      for (const side of [-1, 1]) {
        const dx = Math.cos(a) * along - Math.sin(a) * w * side;
        const dy = Math.sin(a) * along + Math.cos(a) * w * side;
        // 맨 위에서 시계 방향으로 잰 방향 (0~1): 가운데 가까이는 꽃잎의 방향으로
        const turn =
          along > 2 ? (Math.atan2(dy, dx) - TOP + TURN * 2) % TURN : a - TOP;
        g.fillStyle =
          k === null
            ? SIGIL_INK.rest
            : turn / TURN < k
              ? SIGIL_INK.lit
              : k > 0
                ? SIGIL_INK.rest
                : SIGIL_INK.wait;
        g.fillRect(
          Math.round((x + dx) / HERO_DOT) * HERO_DOT,
          Math.round((y + 1 + dy * SIGIL.squash) / HERO_DOT) * HERO_DOT,
          HERO_DOT,
          HERO_DOT
        );
      }
    }
  }
}

function drawHero(
  g: CanvasRenderingContext2D,
  s: Slash,
  look: Look,
  now: number,
  aiming: boolean
) {
  const h = s.hero;
  const y = Math.round(h.y);
  const dashing = h.st === 'dash';
  if (s.over) look.overAt ||= now;
  const hit = s.over || now - look.hurtAt < span(HURT);
  const f = hit && !dashing ? look.hitFace : h.face;
  look.at = { x: h.x, y: h.y };
  if (aiming && !dashing && !s.over) {
    if (!look.aimAt) {
      look.aimAt = now;
      look.brokeAt = look.hopAt = look.swung = -1e9;
    }
  } else look.aimAt = 0;
  if (aiming || h.st !== 'idle' || s.over) look.entered = true;
  // 달리기 시작하면 하던 동작을 그만두고, 멈춰 서면 잠깐 미끄러짐
  const running = !s.over && h.st === 'run';
  if (running && !look.ran) look.brokeAt = look.hopAt = look.swung = -1e9;
  if (!running && look.ran && !dashing && !hit) look.stopAt = now;
  look.ran = running;
  // 아직 시작 전 (하는 법 창이 떠 있음): 판 밖에서 기다림
  if (!look.entered && !look.enter) return;

  // 지금 그릴 장 (c)과 옆으로 밀린 거리 (slide)
  const cracked = pending(s);
  const hold = (n: number): Cue => [n, 0];
  let c: Cue | null = null;
  let slide = 0;
  let calm = false;
  if (s.over) {
    const t = now - look.overAt;
    c = cueAt(FALL, t);
    // 뒤로 날아가며 미끄러짐
    slide = -f * 9 * (1 - (1 - Math.min(1, t / 460)) ** 2);
  } else if (dashing) {
    const all = Math.hypot(h.tx - h.x0, h.ty - h.y0) || 1;
    const p = Math.hypot(h.x - h.x0, h.y - h.y0) / all;
    c = hold(p < 0.45 ? A.run[0] : A.cut[0]);
    const last = look.ghosts[look.ghosts.length - 1];
    if (!last || Math.hypot(h.x - last.x, h.y - last.y) >= GHOST.gap)
      look.ghosts.push({ n: c[0], x: h.x, y: h.y, f, t0: now });
  } else if (hit) c = cueAt(HURT, now - look.hurtAt);
  else if (aiming) c = cueAt(READY, now - look.aimAt);
  else if (h.st === 'sheathe')
    c = hold(
      A.focus[
        Math.min(
          A.focus.length - 1,
          Math.floor((h.t / s.stat.sheathe) * A.focus.length)
        )
      ]
    );
  else if (running) {
    c = cueAt(RUN, now % span(RUN));
    // 얼음 위에 남는 발자국 (칼자국처럼 차츰 옅어짐)
    if (!look.step || Math.hypot(h.x - look.step.x, h.y - look.step.y) > 9) {
      const side = look.step && Math.round(h.x + h.y) & 1 ? 1 : -1;
      look.step = { x: h.x, y: h.y };
      const fg = look.floor.getContext('2d')!;
      fg.globalAlpha = 0.03;
      fg.drawImage(look.clean, 0, 0);
      fg.globalAlpha = 0.5;
      fg.fillStyle = '#16325a';
      fg.fillRect(Math.round(h.x) - 1, Math.round(h.y) + side, 2, 1);
      fg.globalAlpha = 1;
    }
    // 발밑에서 뒤로 튀는 얼음 가루
    if (s.going && Math.random() < 0.2)
      spray(look, now, h.x, h.y, s.going.x < h.x ? 1 : -1, 0, 1, 28);
  } else if (now - look.brokeAt < span(BURST))
    c = cueAt(BURST, now - look.brokeAt);
  else if (cracked) c = cueAt(AFTER, now - look.swung) ?? hold(A.rise[1]);
  else if (now - look.swung < span(MISS)) c = cueAt(MISS, now - look.swung);
  else if (now - look.stopAt < span(SKID)) c = cueAt(SKID, now - look.stopAt);
  else if (!look.entered) {
    // 왼쪽 밖에서 달려 들어와 미끄러지며 멈춤
    const far = h.x + ENTER.from;
    const t = now - look.enter;
    const run = (far - ENTER.skid) / ENTER.speed;
    if (t < run) {
      c = cueAt(RUN, t % span(RUN));
      slide = t * ENTER.speed - far;
    } else if (t < run + span(SKID)) {
      c = cueAt(SKID, t - run);
      slide = -ENTER.skid * (1 - (t - run) / span(SKID)) ** 2;
    } else look.entered = true;
  } else if (now >= look.hopAt && now - look.hopAt < span(HOP))
    c = cueAt(HOP, now - look.hopAt);
  if (!c) {
    c = cueAt(IDLE, now % span(IDLE))!;
    calm = true;
  }

  const x = Math.round(h.x + slide);
  const [n, , lift = 0] = c;
  // 그림 맨 아래 (발바닥)가 발밑 두 점 아래: 도깨비 테두리와 같은 높이
  const base = y + 2;
  const wide = A.frames[n][2] * HERO_DOT;
  shadowAt(g, x, y, Math.max(6, Math.min(13, wide * 0.42)), 3, 0.7);
  const focus = !s.over && h.st === 'sheathe';
  const k = focus ? Math.min(1, h.t / s.stat.sheathe) : 0;
  // 발밑 진: 기력 고리와 칼 넣기 꽃잎 (가만히 서 있어야 빛이 돌아가며 참)
  if (!s.over) {
    const all = s.stat.still + s.stat.sheathe;
    drawSigil(
      g,
      s,
      x,
      y,
      !cracked
        ? null
        : focus
          ? Math.min(1, (s.stat.still + h.t) / all)
          : h.st === 'idle' && !aiming
            ? h.t / all
            : 0
    );
  }
  // 방어 자세가 잡혔거나 (다음 한 대를 막음) 역습 중 (다음 돌진이 거저): 진 바깥에 흰 고리가 숨 쉬듯
  if (!s.over && (guarding(s) || h.zen > 0)) {
    const r = SIGIL.r + 4 + Math.sin(now / 200);
    g.fillStyle = '#ffffff';
    for (let j = 0; j < 72; j++) {
      if (h.zen <= 0 && j % 6 === 5) continue;
      const a = (j / 72) * Math.PI * 2 + now / 900;
      fine(g, x + Math.cos(a) * r, y + 1 + Math.sin(a) * r * SIGIL.squash);
    }
  }
  look.pose = { n, x, y: base - lift, f };
  // 맞고 일어선 뒤 잠깐은 깜박임
  if (!hit && h.inv > 0.4 && Math.floor(now / 60) % 2 === 1) return;
  stamp(g, heroImg, n, x, base - lift, f);

  if (calm || (aiming && !dashing)) {
    // 둘레를 떠도는 얼음 반짝임: 겨눌 때는 칼자루로 모여듦
    for (let j = 0; j < 3; j++) {
      const a = now / (aiming ? 260 : 1100) + j * 2.1;
      const r = aiming ? 12 - ((now / 45 + j * 4) % 12) : 13;
      twinkle(
        g,
        x + Math.cos(a) * r - (aiming ? f * 2 : 0),
        y - (aiming ? 9 : 18) + Math.sin(a * 1.3 + j) * (aiming ? r * 0.6 : 12),
        Math.floor(now / 170 + j * 1.7) % 4 === 0
      );
    }
  }
  if (focus) {
    // 날밑에서 칼끝으로 빛이 타고 오르고, 둘레에서 얼음 가루가 떠오름
    const gx = x + f * BLADE.x * HERO_DOT;
    const gy = base - (BLADE.guard + (BLADE.tip - BLADE.guard) * k) * HERO_DOT;
    px(g, gx - 2, gy, '#8fe0ff', 5, 1);
    px(g, gx, gy - 2, '#8fe0ff', 1, 5);
    px(g, gx - 1, gy - 1, '#ffffff', 3, 3);
    if (Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2;
      look.bits.push({
        x: x + Math.cos(a) * 15,
        y: y + Math.sin(a) * 6,
        vx: -Math.cos(a) * 14,
        vy: -30 - Math.random() * 40,
        ay: 0,
        t0: now,
        life: 320 + Math.random() * 200,
        c: pick(ICE_INK),
        s: 1,
      });
    }
  }
  // 불에 맞은 직후: 몸에 불이 붙어 일렁임
  if (now - look.burnAt < 700) {
    drawFire(g, x - 3, y - 10, 1, now);
    drawFire(g, x + 4, y - 19, 2, now + 90);
    drawFire(g, x - 1, y - 27, 1, now + 180);
  }
  // 강화를 고른 직후: 둘레에서 빛의 고리가 조여들고 머리 위에서 번쩍임
  const up = (now - look.upAt) / 520;
  if (up >= 0 && up < 1) {
    const r = 34 * (1 - up) ** 2 + 3;
    for (let j = 0; j < 20; j++) {
      const a = (j / 20) * Math.PI * 2 + now / 160;
      px(
        g,
        x + Math.cos(a) * r,
        y - 12 + Math.sin(a) * r * 0.6,
        j % 2 ? '#ffe27a' : '#ffffff'
      );
    }
    if (up > 0.6) flare(g, x, y - 36, Math.round(2 + (1 - up) * 10));
  }
  const t = now - look.brokeAt;
  if (n === A.burst[2] || n === A.burst[3]) {
    // 치켜든 칼끝이 번쩍: 커졌다 사그라듦
    const r = t < GLINT + 50 ? 3 : 7 - ((t - GLINT - 50) / 160) * 5;
    flare(
      g,
      x + f * BLADE_UP.x * HERO_DOT,
      base - BLADE_UP.tip * HERO_DOT,
      Math.max(1, Math.round(r))
    );
  }
}

/** 달려갈 자리: 누른 순간 조여드는 점선 고리 */
function drawGoal(
  g: CanvasRenderingContext2D,
  to: { x: number; y: number },
  look: Look,
  now: number
) {
  const r = 4 + 7 * Math.max(0, 1 - (now - look.goalAt) / 180);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + now / 300;
    px(
      g,
      to.x + Math.cos(a) * r,
      to.y + Math.sin(a) * r * 0.5,
      k % 2 ? '#8fd2f5' : '#ffffff'
    );
  }
}

/** 겨눌 때: 갈 길 점선·멈출 자리·베일 적 표시 */
function drawAim(
  g: CanvasRenderingContext2D,
  s: Slash,
  to: { x: number; y: number },
  now: number
) {
  const { x, y, ki } = s.hero;
  const color = ki > 0 ? '#e4f6ff' : '#ff7a86';
  const n = Math.hypot(to.x - x, to.y - y);
  for (let d = 8 + ((now / 30) % 6); d < n - 4; d += 6)
    px(g, x + ((to.x - x) * d) / n, y + ((to.y - y) * d) / n, color, 2, 2);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    px(g, to.x + Math.cos(a) * 7, to.y + Math.sin(a) * 3.5, color);
  }
  if (ki > 0)
    for (const f of onPath(s, to.x, to.y)) {
      px(g, f.x - 2, f.y - 23, '#ffffff', 5, 1);
      px(g, f.x - 1, f.y - 22, '#ffffff', 3, 1);
      px(g, f.x, f.y - 21, '#ffffff');
    }
}

const HEART = [
  '.##.##.',
  '#######',
  '#######',
  '.#####.',
  '..###..',
  '...#...',
];

// 레벨 표시에 쓰는 3×5 점 글씨
const TINY: Record<string, string[]> = {
  L: ['#..', '#..', '#..', '#..', '###'],
  v: ['...', '...', '#.#', '#.#', '.#.'],
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '###', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '..#', '..#', '..#'],
  8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
};

export function draw(
  g: CanvasRenderingContext2D,
  s: Slash,
  look: Look,
  now: number,
  aim: { x: number; y: number } | null,
  aiming: boolean
) {
  art ??= makeArt();
  g.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);
  g.drawImage(look.floor, 0, 0);
  const sh = 1 - (now - look.shake.t0) / 220;
  if (!look.still && sh > 0 && sh <= 1)
    g.translate(
      Math.round((Math.random() - 0.5) * 2 * look.shake.k * sh),
      Math.round((Math.random() - 0.5) * 2 * look.shake.k * sh)
    );
  if (s.hero.st === 'sheathe') {
    // 칼을 넣는 동안 둘레가 어두워짐
    g.fillStyle = `rgba(4, 10, 24, ${0.5 * Math.min(1, s.hero.t / s.stat.sheathe)})`;
    g.fillRect(-8, -8, s.w + 16, s.h + 16);
  }
  // 보스가 나타날 때: 판이 어두워졌다가 돌아옴
  const dk = (now - look.dark.t0) / look.dark.ms;
  if (dk >= 0 && dk < 1) {
    g.fillStyle = `rgba(4, 8, 20, ${0.55 * Math.sin(Math.PI * dk) ** 0.6})`;
    g.fillRect(-8, -8, s.w + 16, s.h + 16);
  }
  for (const z of s.zones) drawZone(g, z, now);
  if (aim) drawAim(g, s, aim, now);
  if (s.going && !s.over) drawGoal(g, s.going, look, now);
  // 잔상: 얼음빛 그림자가 옅어짐
  look.ghosts = look.ghosts.filter((q) => now - q.t0 < GHOST.ms);
  for (const q of look.ghosts) {
    g.globalAlpha = 0.5 * (1 - (now - q.t0) / GHOST.ms);
    stamp(g, ghostSheet(), q.n, Math.round(q.x), Math.round(q.y) + 2, q.f);
  }
  g.globalAlpha = 1;

  // 멀리 (위) 있는 것부터
  look.waiting = look.waiting.filter((p) => now < p.at);
  const list: { y: number; put: () => void }[] = [
    ...s.foes.map((f) => ({
      y: f.y,
      put: () => drawFoe(g, s, look, f, now),
    })),
    ...s.shots.map((b) => ({ y: b.y, put: () => drawShot(g, b, now) })),
    ...look.waiting.map((p) => ({
      y: p.y,
      put: () => {
        const c = iced(p.pic);
        g.drawImage(
          c,
          Math.round(p.x) - (c.width >> 1),
          Math.round(p.y) - c.height + 2
        );
        // 벤 줄이 굵게 빛남: 곧 이 줄을 따라 갈라짐
        const [mx, my] = [p.x, p.y - c.height / 2 + 1];
        const far = c.height * 0.55;
        dots(
          g,
          mx - p.ux * far,
          my - p.uy * far,
          mx + p.ux * far,
          my + p.uy * far,
          '#ffffff',
          2
        );
      },
    })),
  ];
  list.push({
    y: s.hero.y,
    put: () => drawHero(g, s, look, now, aiming),
  });
  list.sort((a, b) => a.y - b.y).forEach((o) => o.put());
  // 칼을 세운 동안: 깨질 적마다 반짝임
  if (s.hero.st === 'sheathe')
    for (const f of s.foes)
      if (f.st === 'cracked' || f.marks)
        twinkle(
          g,
          f.x,
          f.y - (f.marks ? 26 : 9),
          Math.floor(now / 90 + f.id) % 2 === 0
        );

  if (look.entered && !s.over) drawSwords(g, s, look, now);
  // 이어서 돌진한 칼줄 아래로 판이 잠깐 어두워짐
  const dm = (now - look.dim.t0) / 170;
  if (dm >= 0 && dm < 1) {
    g.fillStyle = `rgba(3, 8, 22, ${look.dim.k * (1 - dm)})`;
    g.fillRect(-8, -8, s.w + 16, s.h + 16);
  }
  look.trails = look.trails.filter((t) => now - t.t0 < THIN.ms);
  look.trails.forEach((t) => drawTrail(g, t, now));
  look.marks = look.marks.filter((m) => now - m.t0 < MARK_MS);
  look.marks.forEach((m) => drawMark(g, m, now));
  look.bursts = look.bursts.filter((b) => now - b.at < BURST_MS);
  look.bursts.forEach((b) => drawBurst(g, b, now));
  if (look.sweep && now - look.sweep.t0 < 260) drawSweep(g, s, look.sweep, now);
  look.pillars = look.pillars.filter((q) => now - q.t0 < 260);
  look.pillars.forEach((q) => drawPillar(g, q, now));
  drawBits(g, look, now);
  if (!look.still) drawSnow(g, s, now);

  // 아직 깨질 차례가 아닌 조각은 두고, 차례가 된 것만 그림
  const later = look.fx.filter((f) => f.kind === 'shatter' && now < f.t0 + 180);
  look.fx = [
    ...drawFx(
      g,
      look.fx.filter((f) => !later.includes(f)),
      now
    ),
    ...later,
  ];
  drawImpact(g, s, look, now);

  g.textAlign = 'center';
  // 떠오르는 글
  look.pops = look.pops.filter((p) => now - p.t0 < 1100);
  for (const p of look.pops) {
    const k = (now - p.t0) / 1100;
    if (k < 0) continue;
    g.font = '22px Galmuri11, sans-serif';
    const half = g.measureText(p.text).width / 2 + 8;
    const x = Math.round(Math.max(half, Math.min(s.w - half, p.x)));
    const y = Math.round(Math.max(50, p.y) - Math.min(1, k * 4) * 8);
    g.globalAlpha = Math.min(1, (1 - k) * 3);
    for (const [text, size, dy, color] of [
      [p.text, p.size ?? 22, 0, p.color ?? '#ffffff'],
      [p.sub, 11, 12, '#ffe27a'],
    ] as const) {
      g.font = `${size}px Galmuri11, sans-serif`;
      g.fillStyle = '#0a1428';
      for (const [ox, oy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        g.fillText(text, x + ox, y + dy + oy);
      g.fillStyle = color;
      g.fillText(text, x, y + dy);
    }
    g.globalAlpha = 1;
  }

  g.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);
  const fl = 1 - (now - look.flash.t0) / (look.flash.red ? 260 : 130);
  if (fl > 0 && fl <= 1) {
    const a = fl * (look.still ? 0.12 : look.flash.red ? 0.4 : 0.5);
    g.fillStyle = look.flash.red
      ? `rgba(224, 57, 74, ${a})`
      : `rgba(228, 246, 255, ${a})`;
    g.fillRect(0, 0, s.w, s.h);
  }
  // 보스가 깨질 때: 화면이 길게 하얘짐
  const wh = (now - look.white.t0) / look.white.ms;
  if (wh >= 0 && wh < 1) {
    g.fillStyle = `rgba(240, 250, 255, ${(look.still ? 0.2 : 0.85) * (1 - wh) ** 1.5})`;
    g.fillRect(0, 0, s.w, s.h);
  }
  // 체력
  for (let k = 0; k < HP; k++)
    HEART.forEach((row, y) =>
      [...row].forEach((ch, x) => {
        if (ch !== '#') return;
        px(g, 9 + k * 10 + x, 13 + y, '#0a1428');
        px(g, 8 + k * 10 + x, 12 + y, k < s.hero.hp ? '#ff5f6d' : '#31507a');
      })
    );
  // 경험치 막대와 레벨 (체력 오른쪽): 가득 차면 강화를 고름
  const bx = 12 + HP * 10;
  const full = 40;
  px(g, bx, 13, '#0a1428', full + 2, 4);
  px(g, bx + 1, 14, '#31405e', full, 2);
  px(
    g,
    bx + 1,
    14,
    '#ffe27a',
    Math.round(full * Math.min(1, s.xp / need(s.level))),
    2
  );
  // 레벨은 체력만 한 작은 점 글씨로
  [...`Lv${s.level}`].forEach((ch, k) =>
    TINY[ch]?.forEach((row, y) =>
      [...row].forEach((dot, x) => {
        if (dot !== '#') return;
        const tx = bx + full + 5 + k * 4 + (k > 1 ? 1 : 0) + x;
        px(g, tx + 1, 13 + y, '#0a1428');
        px(g, tx, 12 + y, '#ffe27a');
      })
    )
  );
  drawBuffs(g, s, look, now);
}

/** 버프 그림 (7×7): 가속 · 무쌍 · 검무 · 역습 · 방어 자세 */
const BUFF = {
  chain: [
    '#..#...',
    '.#..#..',
    '..#..#.',
    '...#..#',
    '..#..#.',
    '.#..#..',
    '#..#...',
  ],
  frenzy: [
    '...#...',
    '.#.#.#.',
    '..###..',
    '#######',
    '..###..',
    '.#.#.#.',
    '...#...',
  ],
  rain: [
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '.#####.',
    '...#...',
    '...#...',
  ],
  zen: [
    '#.....#',
    '.#...#.',
    '..#.#..',
    '...#...',
    '..#.#..',
    '.#...#.',
    '#.....#',
  ],
  guard: [
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '.#...#.',
    '..#.#..',
    '...#...',
  ],
};
/** 검무 표시가 떠 있는 시간 */
const RAIN_MS = 700;
/**
 * 켜져 있는 버프 (체력 아래 한 줄): 그림 칸과, 그 아래 남은 시간 막대
 * 가속 (이어서 돌진할 수 있는 틈, 오른쪽 위 점은 지금 단계) · 무쌍 · 검무 (터진 순간 잠깐) · 역습 · 방어 자세 (잡혀 있는 동안, 막대 없음)
 */
function drawBuffs(
  g: CanvasRenderingContext2D,
  s: Slash,
  look: Look,
  now: number
) {
  const h = s.hero;
  if (s.over) return;
  const on: { pic: string[]; k: number | null; pips?: number }[] = [];
  if (s.stat.chain && h.chain && (h.st === 'dash' || h.chainT < CHAIN.gap))
    on.push({
      pic: BUFF.chain,
      k: h.st === 'dash' ? 1 : 1 - h.chainT / CHAIN.gap,
      pips: h.chain,
    });
  if (h.free > 0) on.push({ pic: BUFF.frenzy, k: h.free / FRENZY.time });
  if (now - look.rainAt < RAIN_MS)
    on.push({ pic: BUFF.rain, k: 1 - (now - look.rainAt) / RAIN_MS });
  if (h.zen > 0) on.push({ pic: BUFF.zen, k: h.zen / ZEN.time });
  if (guarding(s)) on.push({ pic: BUFF.guard, k: null });
  on.forEach((b, i) => {
    const x = 8 + i * 14;
    const y = 23;
    px(g, x, y, '#0a1428', 11, 11);
    px(g, x + 1, y + 1, '#1d4f86', 9, 9);
    b.pic.forEach((row, dy) =>
      [...row].forEach((dot, dx) => {
        if (dot === '#') px(g, x + 2 + dx, y + 2 + dy, '#ffffff');
      })
    );
    for (let p = 0; p < (b.pips ?? 0); p++)
      px(g, x + 12, y + 8 - p * 3, '#ffe27a', 1, 2);
    if (b.k === null) return;
    px(g, x, y + 12, '#0a1428', 11, 2);
    px(
      g,
      x,
      y + 12,
      '#ffe27a',
      Math.round(11 * Math.max(0, Math.min(1, b.k))),
      2
    );
  });
}
