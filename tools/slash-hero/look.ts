/*
 * 슬래시 서바이벌 주인공 동작 확인 (npm run dev → http://localhost:3400/tools/slash-hero/):
 * 정해 둔 한 판을 규칙·그리기 함수 그대로 돌려, 때마다 주인공 둘레를 한 칸씩 찍어 늘어놓음 (시각은 가짜 시계)
 * 주소에 ?shot 을 붙이면 다른 판: 불덩이를 쏘는 적 → 피하기 → 불덩이 베기 → 칼바람·얼음 파편
 * 주소에 ?boss 를 붙이면 또 다른 판: 내려찍는 적의 터질 자리 → 보스 (내려찍기·사방 불덩이·잇달아 떨어뜨리기, 베고 칼 넣기)
 * 주소에 ?fx 를 붙이면 연출 모음: 눈바람 → 여섯 콤보 (칼빛·느려짐) → 강화 고르기 → 내려찍기에 맞음 (불기둥·자국·불붙음·위기 표시) → 보스 등장 → 보스 깨짐
 * 주소에 ?build=rush | blade | guard | smash | buffs | counter 를 붙이면 빌드 장면 (rush에 &plain 을 더하면 가속 없이): 가속으로 세 번 이어 돌진 (일섬) · 얼음 검 다섯이 날아가 금을 냄 · 내려치기 직전에 베어 패링
 * 주소에 ?hint 를 붙이면 베어 놓고 멈추지 않을 때: 발밑 진의 꽃잎이 회색이다가, 멈추면 시계 방향으로 하얗게 참
 * 주소에 ?clip=씨앗&part=0 (~4)을 붙이면 첫 화면 미리보기 (src/screens/preview/slash.webp)용 장면: 저절로 노는 판을 0.1초마다, 한 번에 16장씩 (찍는 법은 ART.md)
 */
import heroSheet from '../../src/games/slash/art/hero-sheet.png';
import { preloadSlashArt } from '../../src/games/slash/worldArt';
import { ZOOM, draw, newLook, react } from '../../src/games/slash/draw';
import {
  choose,
  dash,
  dashTo,
  move,
  newSlash,
  onPath,
  step,
  type Foe,
  type Slash,
  type Upgrade,
} from '../../src/games/slash/rules';

const W = 320;
const H = 208;
const q = new URLSearchParams(location.search);
/** 한 칸에 담는 넓이 (게임 점)·그리는 배율: 주인공 둘레만 크게, 주소에 ?full 을 붙이면 판 전체를 절반 크기로 */
const FULL = q.has('full');
/** 주소에 ?cam=x,y,w,h 를 붙이면 주인공을 따라가지 않고 그 자리만 (scale: 배율, cols: 한 줄 칸 수, shots: 찍을 때들) */
const CAM = q.get('cam')?.split(',').map(Number) ?? null;
const VIEW = CAM
  ? { w: CAM[2], h: CAM[3] }
  : FULL
    ? { w: W, h: H }
    : { w: 124, h: 78 };
const SCALE = Number(q.get('scale')) || (FULL ? 0.5 : 1);
const COLS = Number(q.get('cols')) || (FULL ? 2 : 3);
const FROM = Number(q.get('from') ?? 0);
const TO = Number(q.get('to') ?? 12000);
const STEP = Number(q.get('step') ?? 0);
/** 기본으로 찍는 때 (ms) */
const SHOTS = [
  200, 500, 700, 760, 900, 1300, 1530, 1580, 1800, 1930, 1960, 1990, 2020, 2060,
  2120, 2200, 2280, 2360, 2440, 2520, 2600, 2680, 2760, 2800, 2840, 2900, 2960,
  3040, 3120, 3220, 3320, 3420, 3520, 3640, 3720, 3800, 3900, 4530, 4580, 4640,
  4720, 4800, 4900, 5000, 5100, 5200, 5300, 5400, 5650, 5750, 5850, 5950, 6050,
  6150, 6250, 6330, 6400, 6480, 7050, 7150, 7250, 7350, 7480, 7700, 8400, 9500,
  9700, 9900, 10600, 11500,
];

const foe = (
  id: number,
  x: number,
  y: number,
  st: Foe['st'] = 'walk'
): Foe => ({
  id,
  x,
  y,
  st,
  t: st === 'wind' ? 0.05 : 0,
  speed: 0,
  face: -1,
  cut: 0,
  kind: 'club',
  cool: 0,
  hp: 1,
  marks: 0,
  act: 0,
  hit: 0,
});

/** 미리보기 한 장의 크기 (판 200×150점을 2.5배)·장 수·한 번에 찍는 장 수 (한 줄에 cols장)·간격 (ms) */
const CLIP = { w: 200, h: 150, k: 2.5, n: 80, page: 16, cols: 4, every: 100 };

/** 저절로 놀기: 가장 많이 벨 수 있는 쪽을 잠깐 겨눴다가 돌진, 벨 적이 없으면 가만히 (납도) */
function pilot(s: Slash) {
  let aim: { dx: number; dy: number; len: number; until: number } | null = null;
  return (t: number) => {
    const h = s.hero;
    if (aim && t >= aim.until) {
      dash(s, aim.dx, aim.dy, aim.len);
      aim = null;
    }
    if (!aim && h.st !== 'dash' && h.ki >= 1) {
      // 많이 베는 쪽, 비슷하면 판 가운데에서 멈추는 쪽
      let best = { n: 0, v: -Infinity, dx: 0, dy: 0, len: 0 };
      for (let k = 0; k < 32; k++)
        for (const len of [100, 70, 45]) {
          const dx = Math.cos((k / 32) * Math.PI * 2);
          const dy = Math.sin((k / 32) * Math.PI * 2);
          const to = dashTo(s, dx, dy, len);
          const n = to ? onPath(s, to.x, to.y).length : 0;
          const v = to
            ? n - Math.hypot(to.x - s.w / 2, to.y - s.h / 2 - 10) / 60
            : 0;
          if (n && v > best.v) best = { n, v, dx, dy, len };
        }
      const cracked = s.foes.some((f) => f.st === 'cracked');
      if (best.n >= (cracked ? 1 : 2))
        aim = { ...best, until: t + (cracked ? 160 : 320) };
    }
    return aim;
  };
}

/** 미리보기 장면: 저절로 노는 판을 0.1초마다 한 장씩, part번째 묶음 (CLIP.page장)만 늘어놓음 */
function clip(seed: number, part: number) {
  // 얼음 가루·흔들림도 묶음마다 똑같이 나오게 (묶음을 이어 붙여도 튀지 않음)
  let r = seed >>> 0 || 1;
  Math.random = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
    return r / 2 ** 32;
  };
  const s = newSlash(CLIP.w, CLIP.h, seed);
  const lk = newLook(CLIP.w, CLIP.h);
  const cv = document.createElement('canvas');
  cv.width = CLIP.w * ZOOM;
  cv.height = CLIP.h * ZOOM;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const out = document.getElementById('out') as HTMLCanvasElement;
  const tw = CLIP.w * CLIP.k;
  const th = CLIP.h * CLIP.k;
  out.width = CLIP.cols * tw;
  out.height = (CLIP.page / CLIP.cols) * th;
  const o = out.getContext('2d')!;
  o.imageSmoothingQuality = 'high';
  const auto = pilot(s);
  let picked = 0;
  const DT = 1000 / 60;
  for (let t = 0, shot = 0; shot < CLIP.n; t += DT) {
    const now = 1000 + t;
    const aim = auto(t);
    // 레벨이 오르면 잠깐 뒤 첫 강화를 고름
    if (s.pick && (picked ||= t + 800) <= t) {
      choose(s, 0);
      picked = 0;
    }
    if (!s.over) {
      if (now >= lk.freeze) step(s, DT / 1000, !!aim);
      lk.enter ||= now;
      for (const e of s.ev.splice(0))
        react(lk, s, e, now, (n) => `${n}콤보`, '보스 처치');
    }
    if (aim && s.hero.st !== 'dash' && Math.abs(aim.dx) > 0.02)
      s.hero.face = aim.dx > 0 ? 1 : -1;
    const to = aim && !s.over ? dashTo(s, aim.dx, aim.dy, aim.len) : null;
    draw(g, s, lk, now, s.hero.st === 'dash' ? null : to, !!aim);
    if (t < shot * CLIP.every) continue;
    const k = shot++ - part * CLIP.page;
    if (k >= 0 && k < CLIP.page)
      o.drawImage(
        cv,
        (k % CLIP.cols) * tw,
        Math.floor(k / CLIP.cols) * th,
        tw,
        th
      );
  }
  document.body.style.margin = '0';
  document.body.replaceChildren(out);
  console.log(`hp ${s.hero.hp} score ${s.score} most ${s.most}`);
}

async function main() {
  await Promise.all([
    Object.assign(new Image(), { src: heroSheet }).decode(),
    preloadSlashArt(),
  ]);
  await document.fonts.load('22px Galmuri11');
  await new Promise((r) => setTimeout(r, 50));
  if (q.has('clip'))
    return clip(Number(q.get('clip')), Number(q.get('part') ?? 0));
  // 주소에 ?floor 를 붙이면 바닥 그림만 (판 크기 그대로, 한 점 = 한 픽셀)
  if (q.has('floor')) {
    document.body.style.margin = '0';
    document.body.replaceChildren(newLook(W, H).floor);
    return;
  }
  const s = newSlash(W, H, 1);
  // 저절로 나오는 적 없이 정한 적만
  s.spawnT = 1e9;
  s.ev.length = 0;
  const lk = newLook(W, H);
  const cv = document.createElement('canvas');
  cv.width = W * ZOOM;
  cv.height = H * ZOOM;
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;

  const shots = q.get('shots')
    ? q.get('shots')!.split(',').map(Number)
    : STEP
      ? Array.from(
          { length: Math.ceil((TO - FROM) / STEP) },
          (_, k) => FROM + k * STEP
        )
      : SHOTS.filter((t) => t >= FROM && t <= TO);
  const out = document.getElementById('out') as HTMLCanvasElement;
  const tw = VIEW.w * ZOOM * SCALE;
  const th = VIEW.h * ZOOM * SCALE;
  out.width = COLS * tw;
  out.height = Math.ceil(shots.length / COLS) * th;
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = SCALE !== 1;

  /** 때마다 할 일 */
  const first: [number, () => void][] = [
    [
      1400,
      () =>
        s.foes.push(
          foe(1, 200, 110),
          foe(2, 222, 118),
          foe(3, 240, 112),
          foe(6, 212, 104)
        ),
    ],
    [1950, () => dash(s, 1, 0.03, 96)],
    [3000, () => react(lk, s, { t: 'stage', n: 2 }, now, String)],
    [4500, () => dash(s, -1, 0.2, 80)],
    [5600, () => move(s, s.hero.x + 60, s.hero.y - 16)],
    [6000, () => s.foes.push(foe(4, s.hero.x + 12, s.hero.y, 'wind'))],
    [
      7000,
      () => {
        s.foes.length = 0;
        s.hero.hp = 1;
        s.hero.inv = 0;
        s.foes.push(foe(5, s.hero.x + 12, s.hero.y, 'wind'));
      },
    ],
  ];
  /** 쏘는 적이 나오는 판: 불덩이를 옆으로 달려 피하고, 다음 것은 마주 돌진해 베고, 칼바람·얼음 파편으로 이어서 깸 */
  const second: [number, () => void][] = [
    [
      900,
      () => {
        s.pick = ['gust'];
        choose(s, 0);
        s.pick = ['shard'];
        choose(s, 0);
        s.spawnT = 1e9;
        s.foes.push(
          { ...foe(1, 262, 96), kind: 'shot', cool: 0.3 },
          foe(2, 250, 112),
          foe(3, 266, 124),
          foe(4, 236, 100)
        );
      },
    ],
    [2000, () => move(s, s.hero.x + 4, s.hero.y - 34)],
    [6300, () => dash(s, 1, 0.16, 100)],
  ];
  /** 내려찍는 적과 보스가 나오는 판 */
  const third: [number, () => void][] = [
    [
      900,
      () => {
        s.spawnT = 1e9;
        s.hero.inv = 1e9;
        s.foes.push(
          { ...foe(1, 186, 110), kind: 'slam' },
          { ...foe(2, 250, 80), kind: 'boss', hp: 4, cool: 1.2, speed: 0 }
        );
      },
    ],
    [2300, () => move(s, 120, 150)],
    [4200, () => dash(s, 1, -0.45, 100)],
    [4700, () => dash(s, 39, -29, 80)],
  ];
  /** 베어 놓고 멈추지 않는 판: 발밑 진의 꽃잎이 회색이다가, 멈추면 시계 방향으로 하얗게 차서 깨짐 */
  const fourth: [number, () => void][] = [
    [900, () => s.foes.push(foe(1, 200, 110), foe(2, 222, 118))],
    [1100, () => dash(s, 1, 0.05, 90)],
    [1400, () => move(s, 60, 150)],
  ];
  /** 연출 모음 */
  const still = (f: Foe): Foe => ({ ...f, st: 'rest', t: 99 });
  const fifth: [number, () => void][] = [
    [
      900,
      () => {
        react(lk, s, { t: 'stage', n: 2 }, now, String);
        for (let k = 0; k < 6; k++)
          s.foes.push(still(foe(k + 1, 188 + k * 14, 110 + (k % 2) * 6)));
      },
    ],
    [1500, () => dash(s, 1, 0, 100)],
    [
      3300,
      () => {
        s.pick = ['surge'];
        choose(s, 0);
        s.spawnT = 1e9;
      },
    ],
    [
      4300,
      () => {
        s.hero.hp = 2;
        s.hero.inv = 0;
        s.foes.push({ ...foe(10, s.hero.x - 20, s.hero.y), kind: 'slam' });
      },
    ],
    [
      6300,
      () => {
        s.foes.length = 0;
        s.foes.push({
          ...foe(11, 150, 96),
          kind: 'boss',
          st: 'spawn',
          t: 1.2,
          hp: 1,
          cool: 99,
        });
        react(lk, s, { t: 'boss', n: 5 }, now, String);
      },
    ],
    [8300, () => dash(s, 150 - s.hero.x, 96 - s.hero.y, 100)],
  ];
  /** 빌드 장면 */
  const take = (...ups: Upgrade[]) => {
    for (const u of ups) {
      s.pick = [u];
      choose(s, 0);
    }
    s.spawnT = 1e9;
    s.ev.length = 0;
  };
  const builds: Record<string, [number, () => void][]> = {
    rush: [
      [
        900,
        () => {
          // ?plain 을 붙이면 가속 없이 (기본 칼빛과 견줄 때)
          if (q.has('plain')) take('ki', 'ki');
          else take('chain', 'chain', 'ki');
          s.hero.x = 60;
          s.hero.y = 150;
          for (const [k, x, y] of [
            [1, 90, 146],
            [2, 96, 118],
            [3, 82, 104],
            [4, 120, 96],
            [5, 150, 100],
            [6, 185, 104],
            [7, 215, 108],
          ])
            s.foes.push(still(foe(k, x, y)));
        },
      ],
      [1100, () => dash(s, 1, -0.1, 60)],
      [1330, () => dash(s, -0.5, -0.9, 70)],
      [1590, () => dash(s, 1, 0.12, Number(q.get('len')) || 200)],
    ],
    buffs: [
      [
        900,
        () => {
          take(
            'chain',
            'frenzy',
            'stance',
            'sword',
            'sword',
            'rain',
            'parry',
            'mirror'
          );
          s.hero.x = 70;
          s.hero.y = 70;
          s.hero.inv = 1e9;
          for (let k = 0; k < 6; k++)
            s.foes.push(still(foe(k + 1, 100 + k * 12, 70 + (k % 2) * 5)));
        },
      ],
      [1100, () => dash(s, 1, 0, 100)],
    ],
    counter: [
      [
        900,
        () => {
          take('parry', 'mirror', 'reflect', 'sword', 'sword', 'rain');
          s.hero.x = 80;
          s.hero.y = 80;
          for (const w of s.swords) w.t = 99;
          s.foes.push(
            { ...foe(1, 112, 80, 'wind'), t: 0.45, face: -1 },
            still(foe(2, 150, 60)),
            still(foe(3, 160, 100))
          );
          s.shots.push({ id: 99, x: 125, y: 84, vx: -40, vy: 0 });
        },
      ],
      [1245, () => dash(s, 1, 0.05, 60)],
    ],
    smash: [
      [
        900,
        () => {
          take('smash', 'ki');
          s.hero.x = 60;
          s.hero.y = 80;
          for (let k = 0; k < 4; k++)
            s.foes.push(still(foe(k + 1, 95 + k * 14, 80 + (k % 2) * 5)));
        },
      ],
      [1100, () => dash(s, 1, 0, 100)],
      [1500, () => dash(s, -1, 0, 100)],
    ],
    blade: [
      [
        900,
        () => {
          take('sword', 'sword', 'sword', 'sword', 'sword');
          s.foes.push(
            still(foe(1, 225, 96)),
            still(foe(2, 232, 122)),
            still(foe(3, 205, 138))
          );
        },
      ],
    ],
    guard: [
      [
        900,
        () => {
          take('parry');
          s.hero.x = 110;
          s.hero.y = 110;
          s.foes.push(
            { ...foe(1, 143, 110, 'wind'), t: 0.45, face: -1 },
            still(foe(2, 200, 96)),
            still(foe(3, 206, 124))
          );
        },
      ],
      [1245, () => dash(s, 1, 0, 70)],
    ],
  };
  const plan = builds[q.get('build') ?? '']
    ? builds[q.get('build')!]
    : q.has('fx')
      ? fifth
      : q.has('hint')
        ? fourth
        : q.has('boss')
          ? third
          : q.has('shot')
            ? second
            : first;
  const aimingAt = (t: number) => plan === first && t >= 1500 && t < 1950;
  let now = 0;
  let shot = 0;
  const DT = 1000 / 60;
  for (let t = 0; shot < shots.length; t += DT) {
    now = 1000 + t;
    while (plan.length && t >= plan[0][0]) plan.shift()![1]();
    const aiming = aimingAt(t);
    if (!s.over) {
      if (now >= lk.freeze)
        step(s, (DT / 1000) * (now < lk.slow.until ? lk.slow.k : 1), aiming);
      lk.enter ||= now;
      for (const e of s.ev.splice(0))
        react(lk, s, e, now, (n) => `${n}콤보`, '보스 처치');
    }
    if (aiming) s.hero.face = 1;
    const to = aiming ? dashTo(s, 1, 0.03, 96) : null;
    draw(g, s, lk, now, s.hero.st === 'dash' ? null : to, aiming);
    while (shot < shots.length && t >= shots[shot]) {
      const x = (shot % COLS) * tw;
      const y = Math.floor(shot / COLS) * th;
      const sx =
        CAM?.[0] ?? Math.max(0, Math.min(W - VIEW.w, s.hero.x - VIEW.w / 2));
      const sy =
        CAM?.[1] ?? Math.max(0, Math.min(H - VIEW.h, s.hero.y - VIEW.h + 22));
      o.drawImage(
        cv,
        Math.round(sx) * ZOOM,
        Math.round(sy) * ZOOM,
        VIEW.w * ZOOM,
        VIEW.h * ZOOM,
        x,
        y,
        tw,
        th
      );
      o.fillStyle = '#ffe27a';
      o.font = '22px monospace';
      o.fillText(
        `${shots[shot]}ms ${s.over ? 'over' : s.hero.st}`,
        x + 8,
        y + 26
      );
      o.strokeStyle = '#0b1326';
      o.lineWidth = 2;
      o.strokeRect(x, y, tw, th);
      shot++;
    }
  }
  document.title = 'done';
}
main();
