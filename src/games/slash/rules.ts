/*
 * 슬래시 서바이벌 (발도술) 규칙: 화면·소리 없이 시간만 흘려도 돌아감 (같은 씨앗·같은 조작이면 같은 판)
 * - 돌진 (dash): 정한 자리까지 빠르게 지나가며 길에 있는 적을 벰, 돌진하는 동안은 안 맞음, 기력 한 칸
 * - 이동 (move): 정한 자리까지 달려감, 베지 못하고 맞을 수 있음, 기력은 안 듦 (달리는 동안은 칼을 넣지 않음)
 * - 베인 적은 얼어붙어 금만 감 (cracked), THAW초 안에 납도하지 않으면 녹아서 다시 움직임
 * - 납도: 겨누지 않고 가만히 있으면 저절로 칼을 넣음 (맞거나 다시 돌진하면 취소), 다 넣는 순간 금 간 적이 모두 깨짐
 * - 점수는 한 번에 깬 수의 제곱 × 10 (기력은 시간이 지나야 참, 깰 때 되찾는 것은 강화로)
 * - 웨이브 (적을 다 깸)을 넘길 때마다 강화 셋 가운데 하나를 고름 (pick: 고를 때까지 시간이 멈춤), 고르면 다음 웨이브
 * - 둘째 웨이브부터는 둘레를 내려찍는 적 (kind: 'slam')과 멀리서 불덩이를 쏘는 적 (kind: 'shot')이 섞임
 *   내려찍기는 바닥에 터질 자리 (zones)가 먼저 보이니 밖으로 피하고 (그 적을 베면 사라짐), 불덩이는 피하거나 돌진으로 베어 없앰
 * - 다섯 웨이브마다 보스: 얼지 않고, 벨 때마다 칼금이 남아 칼을 넣으면 그만큼 체력이 깎임 (한 돌진에 한 번만 베임)
 *   보스가 있는 동안은 졸개가 끊이지 않고 나옴
 * 자리는 판 위의 점 (발 위치), 시간은 초
 */
import { seeded } from '../../engine/pixel';

/** 아래 값들은 강화를 고르기 전의 기본값 (지금 값은 Slash.stat) */
export const MAX_DASH = 100;
export const MIN_DASH = 26;
/** 처음에는 돌진을 두 번까지 이어서 (강화로 네 번까지) */
export const KI = 2;
export const HP = 3;
/** 금 간 적이 녹기까지 */
export const THAW = 5;
/** 칼을 넣는 데 걸리는 시간 */
export const SHEATHE = 0.4;
/** 멈춘 뒤 칼을 넣기 시작할 때까지 */
const STILL = 0.25;
const DASH_SPEED = 680;
/** 달리는 빠르기: 가장 빠른 적보다 조금 빠름 */
export const RUN_SPEED = 95;
/** 칼이 닿는 폭 (지나간 길에서) */
const REACH = 14;
const KI_TIME = 1.2;
/** 판 가장자리 여백 (위는 키만큼 더) */
const EDGE = { x: 12, top: 40, bottom: 8 };
/** 내려치기 전 예고 시간·닿는 거리 */
export const WIND = 0.45;
const STRIKE = 19;
/**
 * 쏘는 적: 이 웨이브부터 나옴·겨누는 시간·쏘는 사이·다가오는 거리·물러나는 거리·불덩이 빠르기·맞는 거리
 * fan: 이 웨이브부터는 한 번에 세 갈래로 (spread: 갈래 사이 각도)
 */
export const SHOOTER = {
  wave: 2,
  aim: 0.6,
  every: 1.9,
  far: 95,
  near: 50,
  speed: 80,
  hit: 7,
  fan: 4,
  spread: 0.32,
};

/** 내려찍는 적: 이 웨이브부터 나옴·이만큼 다가오면 내려찍음·터지는 반지름·예고 시간·내려찍은 뒤 쉼 */
export const SLAM = { wave: 2, near: 30, r: 34, cast: 0.85, rest: 0.8 };
/**
 * 보스: 이 웨이브마다 나옴·체력 (나올 때마다 +2)·몸집 (칼이 닿는 거리에 더함)·빠르기
 * 기술 셋을 차례로: 둘레 내려찍기 (r · cast) → 사방으로 불덩이 (ring개) → 주인공 자리에 잇달아 떨어뜨리기 (drops개, 반지름 drop · 예고 dropCast)
 * pause: 기술 사이 쉼 (나올 때마다 짧아짐) · score: 잡으면 더하는 점수
 * 보스가 있는 동안은 졸개가 끊이지 않음: 웨이브 몫이 다 나온 뒤에도 졸개가 guard마리 아래로 줄면 다시 나옴
 */
export const BOSS = {
  every: 5,
  hp: 4,
  body: 12,
  speed: 20,
  r: 44,
  cast: 1.1,
  ring: 10,
  drops: 4,
  drop: 22,
  dropCast: 0.8,
  pause: 1.2,
  score: 300,
  guard: 4,
};

/** 강화: 기력 칸 · 기력 회복 · 깰 때 기력 되찾기 · 돌진 거리 · 칼 넓이 · 빠른 납도 · 늦게 녹음 · 달리기 · 칼바람 · 얼음 파편 · 체력 회복 */
export const UPGRADES = [
  'ki',
  'flow',
  'surge',
  'stride',
  'edge',
  'draw',
  'frost',
  'swift',
  'gust',
  'shard',
  'heart',
] as const;
export type Upgrade = (typeof UPGRADES)[number];
/** 강화마다 고를 수 있는 횟수 (체력 회복은 닳았을 때만 나옴) */
export const UP_MAX: Record<Upgrade, number> = {
  ki: 2,
  flow: 3,
  surge: 2,
  stride: 3,
  edge: 3,
  draw: 2,
  frost: 2,
  swift: 2,
  gust: 3,
  shard: 2,
  heart: 99,
};

/** 강화로 달라지는 값 */
export type Stat = {
  /** 기력 칸 수·한 칸 차는 시간·칼을 넣어 적을 깨면 되찾는 칸 수 */
  ki: number;
  kiTime: number;
  regain: number;
  /** 돌진 거리·칼이 닿는 폭 */
  dash: number;
  reach: number;
  /** 멈춘 뒤 칼을 넣기 시작할 때까지·넣는 시간 */
  still: number;
  sheathe: number;
  thaw: number;
  run: number;
  /** 칼바람: 돌진을 멈춘 자리 둘레도 벰 (반지름, 0 = 없음) */
  gust: number;
  /** 얼음 파편: 깨진 적 둘레의 적에 금이 감 (반지름, 0 = 없음) */
  shard: number;
};
const baseStat = (): Stat => ({
  ki: KI,
  kiTime: KI_TIME,
  regain: 0,
  dash: MAX_DASH,
  reach: REACH,
  still: STILL,
  sheathe: SHEATHE,
  thaw: THAW,
  run: RUN_SPEED,
  gust: 0,
  shard: 0,
});

export type Foe = {
  id: number;
  x: number;
  y: number;
  /** 나타나는 중 · 걷기 · 내려치기 예고 · 내려친 뒤 쉼 · 금 감 */
  st: 'spawn' | 'walk' | 'wind' | 'rest' | 'cracked';
  /** 지금 상태의 남은 시간 */
  t: number;
  speed: number;
  face: 1 | -1;
  /** 베인 차례 (깨지는 차례) */
  cut: number;
  /** 방망이로 내려침 · 멀리서 불덩이를 쏨 · 둘레를 내려찍음 · 보스 */
  kind: 'club' | 'shot' | 'slam' | 'boss';
  /** 쏘는 적·보스: 다음에 쏠 (기술을 쓸) 때까지 */
  cool: number;
  /** 보스: 남은 체력 · 칼을 넣으면 깎일 칼금 수 · 다음에 쓸 기술 차례 · 마지막으로 베인 돌진 (한 돌진에 한 번만 베임) */
  hp: number;
  marks: number;
  act: number;
  hit: number;
};

/** 곧 터질 자리 (광역기): 가운데·반지름·남은 시간·처음 시간·만든 적 (그 적이 베이면 사라짐, 보스 것은 0) */
export type Zone = {
  id: number;
  x: number;
  y: number;
  r: number;
  t: number;
  of: number;
  by: number;
};

/** 날아가는 불덩이 (자리는 그림자, 빠르기는 점/초) */
export type Shot = { id: number; x: number; y: number; vx: number; vy: number };

export type Ev =
  | { t: 'dash'; x: number; y: number }
  /** 달려갈 자리를 정함 */
  | { t: 'move'; x: number; y: number }
  /** 돌진 끝: 지나간 길과 벤 수 */
  | { t: 'slash'; x0: number; y0: number; x1: number; y1: number; n: number }
  | { t: 'cut'; x: number; y: number }
  | { t: 'break'; foes: Foe[]; score: number }
  | { t: 'strike'; x: number; y: number }
  /** 칼바람이 퍼짐 */
  | { t: 'gust'; x: number; y: number; r: number }
  /** 불덩이를 쏨 · 불덩이를 베어 없앰 */
  | { t: 'shoot'; x: number; y: number }
  | { t: 'pop'; x: number; y: number }
  /** 터질 자리가 터짐 */
  | { t: 'boom'; x: number; y: number; r: number }
  /** 보스가 나타남 · 칼을 넣어 보스 체력이 n만큼 깎임 (hp: 남은 체력) */
  | { t: 'boss'; n: number }
  | { t: 'bossHit'; x: number; y: number; n: number; hp: number }
  /** 맞음 (fire: 불덩이·터진 자리에 맞음) */
  | { t: 'hurt'; fire: boolean }
  /** 강화를 고름 */
  | { t: 'up'; u: Upgrade }
  /** 웨이브 n을 넘김: 강화를 고를 차례 */
  | { t: 'pick'; n: number }
  | { t: 'wave'; n: number };

export type Slash = {
  w: number;
  h: number;
  rand: () => number;
  hero: {
    x: number;
    y: number;
    st: 'idle' | 'dash' | 'sheathe' | 'run';
    face: 1 | -1;
    /** 돌진: 떠난 자리·갈 자리·벤 수 */
    x0: number;
    y0: number;
    tx: number;
    ty: number;
    n: number;
    /** 가만히 있은 시간 / 칼을 넣은 시간 */
    t: number;
    inv: number;
    hp: number;
    ki: number;
    kiT: number;
  };
  /** 돌진 중에 받은 다음 돌진 (끝나면 바로) */
  queued: { dx: number; dy: number; len: number } | null;
  /** 달려가는 자리 (돌진 중에 받았으면 끝난 뒤부터) */
  going: { x: number; y: number } | null;
  /** 강화로 달라진 값·강화마다 고른 횟수·지금 고를 수 있는 강화 (null = 고를 차례 아님) */
  stat: Stat;
  ups: Record<Upgrade, number>;
  pick: Upgrade[] | null;
  foes: Foe[];
  shots: Shot[];
  zones: Zone[];
  /** 돌진한 횟수 (보스가 한 돌진에 한 번만 베이게)·이번 웨이브에 보스가 나왔는지 */
  dashes: number;
  boss: boolean;
  wave: number;
  /** 이번 웨이브에 더 나올 수·다음 무리까지 */
  left: number;
  spawnT: number;
  score: number;
  kills: number;
  /** 한 번에 가장 많이 깬 수 */
  most: number;
  cuts: number;
  ids: number;
  over: boolean;
  ev: Ev[];
};

/** 웨이브마다 나오는 적의 수 (보스 웨이브도 그대로: 보스와 함께 싸움) */
const waveSize = (n: number) => 6 + n * 5;

export function newSlash(w: number, h: number, seed: number): Slash {
  return {
    w,
    h,
    rand: seeded(seed),
    hero: {
      x: w / 2,
      y: h / 2 + 10,
      st: 'idle',
      face: 1,
      x0: 0,
      y0: 0,
      tx: 0,
      ty: 0,
      n: 0,
      t: 0,
      inv: 0,
      hp: HP,
      ki: KI,
      kiT: 0,
    },
    queued: null,
    going: null,
    stat: baseStat(),
    ups: Object.fromEntries(UPGRADES.map((u) => [u, 0])) as Record<
      Upgrade,
      number
    >,
    pick: null,
    foes: [],
    shots: [],
    zones: [],
    dashes: 0,
    boss: false,
    wave: 1,
    left: waveSize(1),
    spawnT: 0.6,
    score: 0,
    kills: 0,
    most: 0,
    cuts: 0,
    ids: 0,
    over: false,
    ev: [{ t: 'wave', n: 1 }],
  };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const inside = (g: Slash, x: number, y: number) => ({
  x: clamp(x, EDGE.x, g.w - EDGE.x),
  y: clamp(y, EDGE.top, g.h - EDGE.bottom),
});

/** 그쪽으로 돌진하면 멈출 자리 (판 끝에 닿으면 끝을 따라 미끄러짐), 너무 가까우면 null */
export function dashTo(g: Slash, dx: number, dy: number, len: number) {
  const d = Math.hypot(dx, dy);
  if (!d) return null;
  const l = clamp(len, MIN_DASH, g.stat.dash);
  const { x, y } = g.hero;
  const p = inside(g, x + (dx / d) * l, y + (dy / d) * l);
  return Math.hypot(p.x - x, p.y - y) < 6 ? null : p;
}

/** 점 p와 선분 a-b 사이 거리 */
function toPath(
  p: { x: number; y: number },
  ax: number,
  ay: number,
  bx: number,
  by: number
) {
  const vx = bx - ax;
  const vy = by - ay;
  const l = vx * vx + vy * vy;
  const k = l ? clamp(((p.x - ax) * vx + (p.y - ay) * vy) / l, 0, 1) : 0;
  return Math.hypot(p.x - ax - vx * k, p.y - ay - vy * k);
}

/** 벨 수 있는 적: 아직 금 안 간 적, 솟아오르는 중이면 몸이 반쯤 나온 뒤부터 (보스는 칼금이 체력만큼 차기 전까지) */
const canCut = (f: Foe) =>
  f.st !== 'cracked' &&
  (f.st !== 'spawn' || f.t < 0.35) &&
  (f.kind !== 'boss' || f.marks < f.hp);
/** 칼이 닿는 거리: 보스는 몸집만큼 더 */
const reachOf = (g: Slash, f: Foe) =>
  g.stat.reach + (f.kind === 'boss' ? BOSS.body : 0);

/** 지금 자리에서 (x, y)로 돌진하면 새로 베일 적 (겨눌 때 표시) */
export const onPath = (g: Slash, x: number, y: number) =>
  g.foes.filter(
    (f) => canCut(f) && toPath(f, g.hero.x, g.hero.y, x, y) < reachOf(g, f)
  );
/** 칼을 넣으면 깨질 것이 있는지 (금 간 적, 칼금이 남은 보스) */
export const pending = (g: Slash) =>
  g.foes.some((f) => f.st === 'cracked' || f.marks > 0);

/** 돌진 (돌진 중이면 다음 것으로 받아 둠), 기력이 없거나 갈 데가 없으면 false */
export function dash(g: Slash, dx: number, dy: number, len: number): boolean {
  const h = g.hero;
  if (g.over || g.pick) return false;
  if (h.st === 'dash') {
    g.queued = { dx, dy, len };
    g.going = null;
    return true;
  }
  const to = dashTo(g, dx, dy, len);
  if (!to || h.ki < 1) return false;
  g.going = null;
  g.dashes++;
  h.ki--;
  h.st = 'dash';
  h.x0 = h.x;
  h.y0 = h.y;
  h.tx = to.x;
  h.ty = to.y;
  h.n = 0;
  h.t = 0;
  if (Math.abs(to.x - h.x) > 1) h.face = to.x > h.x ? 1 : -1;
  g.ev.push({ t: 'dash', x: h.x, y: h.y });
  return true;
}

/** (x, y)로 달려감 (돌진 중이면 끝난 뒤부터, 받아 둔 다음 돌진은 버림), 이미 그 자리면 false */
export function move(g: Slash, x: number, y: number): boolean {
  const h = g.hero;
  if (g.over || g.pick) return false;
  const to = inside(g, x, y);
  if (h.st !== 'dash' && Math.hypot(to.x - h.x, to.y - h.y) < 2) return false;
  g.going = to;
  g.queued = null;
  if (h.st !== 'dash') {
    h.st = 'run';
    h.t = 0;
  }
  g.ev.push({ t: 'move', ...to });
  return true;
}

/** 적을 벰: 금이 가서 얼어붙고 내려찍으려던 자리도 사라짐, 보스는 칼금만 하나 남음 (같은 돌진에 이미 베였으면 false) */
function crack(g: Slash, f: Foe) {
  if (f.kind === 'boss') {
    if (f.hit === g.dashes) return false;
    f.hit = g.dashes;
    f.marks++;
  } else {
    f.st = 'cracked';
    f.t = g.stat.thaw;
    f.cut = ++g.cuts;
    g.zones = g.zones.filter((z) => z.by !== f.id);
  }
  g.ev.push({ t: 'cut', x: f.x, y: f.y });
  return true;
}

/** 지나간 길 (a → b)의 적을 베고, 불덩이는 없앰 */
function cutPath(g: Slash, ax: number, ay: number, bx: number, by: number) {
  for (const f of g.foes) {
    if (!canCut(f)) continue;
    if (toPath(f, ax, ay, bx, by) >= reachOf(g, f)) continue;
    if (crack(g, f)) g.hero.n++;
  }
  g.shots = g.shots.filter((b) => {
    if (toPath(b, ax, ay, bx, by) >= g.stat.reach) return true;
    g.ev.push({ t: 'pop', x: b.x, y: b.y });
    return false;
  });
}

function breakAll(g: Slash) {
  const foes = g.foes
    .filter((f) => f.st === 'cracked')
    .sort((a, b) => a.cut - b.cut);
  // 보스: 칼금만큼 체력이 깎이고, 다 닳으면 맨 나중에 같이 깨짐
  let bonus = 0;
  for (const b of g.foes) {
    if (b.kind !== 'boss' || !b.marks) continue;
    const n = b.marks;
    b.hp -= n;
    b.marks = 0;
    g.ev.push({ t: 'bossHit', x: b.x, y: b.y, n, hp: Math.max(0, b.hp) });
    if (b.hp > 0) continue;
    foes.push(b);
    bonus += BOSS.score;
  }
  g.foes = g.foes.filter((f) => !foes.includes(f));
  g.hero.ki = Math.min(g.stat.ki, g.hero.ki + g.stat.regain);
  g.hero.inv = Math.max(g.hero.inv, 0.35);
  const n = foes.length;
  if (!n) return;
  const score = n * n * 10 + bonus;
  g.score += score;
  g.kills += n;
  g.most = Math.max(g.most, n);
  g.ev.push({ t: 'break', foes, score });
  // 얼음 파편: 깨진 적 둘레의 적에 금이 감 (다시 칼을 넣으면 이어서 깨짐)
  if (g.stat.shard)
    for (const f of g.foes)
      if (
        canCut(f) &&
        foes.some((q) => Math.hypot(q.x - f.x, q.y - f.y) < g.stat.shard)
      )
        crack(g, f);
}

function stepHero(g: Slash, dt: number, aiming: boolean) {
  const h = g.hero;
  h.inv = Math.max(0, h.inv - dt);
  if (h.st === 'dash') {
    const d = Math.hypot(h.tx - h.x, h.ty - h.y);
    const go = Math.min(d, DASH_SPEED * dt);
    const x = d ? h.x + ((h.tx - h.x) / d) * go : h.tx;
    const y = d ? h.y + ((h.ty - h.y) / d) * go : h.ty;
    cutPath(g, h.x, h.y, x, y);
    h.x = x;
    h.y = y;
    if (d - go > 0.01) return;
    h.st = 'idle';
    h.t = 0;
    h.inv = Math.max(h.inv, 0.1);
    // 칼바람: 멈춘 자리 둘레도 벰
    if (g.stat.gust) {
      for (const f of g.foes)
        if (
          canCut(f) &&
          Math.hypot(f.x - x, f.y - y) <
            g.stat.gust + (f.kind === 'boss' ? BOSS.body : 0) &&
          crack(g, f)
        )
          h.n++;
      g.ev.push({ t: 'gust', x, y, r: g.stat.gust });
    }
    g.ev.push({ t: 'slash', x0: h.x0, y0: h.y0, x1: x, y1: y, n: h.n });
    const q = g.queued;
    g.queued = null;
    if (q) dash(g, q.dx, q.dy, q.len);
    else if (g.going) h.st = 'run';
    return;
  }
  if (h.ki < g.stat.ki) {
    h.kiT += dt;
    if (h.kiT >= g.stat.kiTime) {
      h.kiT = 0;
      h.ki++;
    }
  }
  // 겨누면 멈춰 섬
  if (aiming) g.going = null;
  if (g.going) {
    const { x, y } = g.going;
    const d = Math.hypot(x - h.x, y - h.y);
    const go = Math.min(d, g.stat.run * dt);
    if (Math.abs(x - h.x) > 1) h.face = x > h.x ? 1 : -1;
    h.x = d ? h.x + ((x - h.x) / d) * go : x;
    h.y = d ? h.y + ((y - h.y) / d) * go : y;
    h.st = 'run';
    h.t = 0;
    if (d - go > 0.01) return;
    g.going = null;
    h.st = 'idle';
    return;
  }
  if (aiming || !pending(g)) {
    h.st = 'idle';
    h.t = 0;
    return;
  }
  h.t += dt;
  if (h.st === 'idle' && h.t >= g.stat.still) {
    h.st = 'sheathe';
    h.t = 0;
  } else if (h.st === 'sheathe' && h.t >= g.stat.sheathe) {
    h.st = 'idle';
    h.t = 0;
    breakAll(g);
  }
}

function hurt(g: Slash, by: { x: number; y: number }, fire = false) {
  const h = g.hero;
  if (h.st === 'dash' || h.inv > 0) return;
  h.hp--;
  h.inv = 1.1;
  h.st = 'idle';
  h.t = 0;
  g.going = null;
  g.ev.push({ t: 'hurt', fire });
  const d = Math.hypot(h.x - by.x, h.y - by.y) || 1;
  const p = inside(
    g,
    h.x + ((h.x - by.x) / d) * 12,
    h.y + ((h.y - by.y) / d) * 12
  );
  h.x = p.x;
  h.y = p.y;
  // 둘러싼 적을 밀어내 빠져나갈 틈을 줌
  for (const f of g.foes) {
    const r = Math.hypot(f.x - h.x, f.y - h.y) || 1;
    if (f.st === 'cracked' || f.st === 'spawn' || f.kind === 'boss' || r > 44)
      continue;
    const q = inside(
      g,
      f.x + ((f.x - h.x) / r) * 22,
      f.y + ((f.y - h.y) / r) * 22
    );
    f.x = q.x;
    f.y = q.y;
    f.st = 'rest';
    f.t = 0.5;
  }
  if (h.hp <= 0) g.over = true;
}

/** 터질 자리를 놓음 (t초 뒤 터짐, by: 만든 적) */
function zone(g: Slash, x: number, y: number, r: number, t: number, by = 0) {
  g.zones.push({ id: ++g.ids, x, y, r, t, of: t, by });
}

/** (x, y)에서 (tx, ty)쪽으로 불덩이 */
function shoot(g: Slash, x: number, y: number, tx: number, ty: number) {
  const d = Math.hypot(tx - x, ty - y) || 1;
  g.shots.push({
    id: ++g.ids,
    x,
    y,
    vx: ((tx - x) / d) * SHOOTER.speed,
    vy: ((ty - y) / d) * SHOOTER.speed,
  });
}

/** 보스가 몇 번째로 나온 것인지 (1부터): 나올 때마다 세짐 */
const bossTier = (g: Slash) => Math.max(1, Math.floor(g.wave / BOSS.every));

/** 보스: 천천히 다가오다 때가 되면 기술을 차례로 씀 (기술은 시작할 때 자리를 잡고, 불덩이는 겨눈 뒤에 쏨) */
function bossWalk(g: Slash, f: Foe, dt: number) {
  const h = g.hero;
  const d = Math.hypot(h.x - f.x, h.y - f.y) || 1;
  f.cool -= dt;
  if (f.cool > 0) {
    if (d > 30) {
      f.x += ((h.x - f.x) / d) * f.speed * dt;
      f.y += ((h.y - f.y) / d) * f.speed * dt;
    }
    return;
  }
  f.st = 'wind';
  f.cool = Math.max(0.7, BOSS.pause - (bossTier(g) - 1) * 0.2);
  const act = f.act % 3;
  if (act === 0) {
    // 둘레 내려찍기
    f.t = BOSS.cast;
    zone(g, f.x, f.y, BOSS.r, BOSS.cast);
  } else if (act === 1) f.t = 0.8;
  else {
    // 주인공 자리와 그 둘레에 잇달아 떨어뜨리기
    f.t = BOSS.dropCast + 0.5;
    for (let k = 0; k < BOSS.drops; k++) {
      const p = k
        ? inside(g, h.x + (g.rand() - 0.5) * 70, h.y + (g.rand() - 0.5) * 70)
        : h;
      zone(g, p.x, p.y, BOSS.drop, BOSS.dropCast + k * 0.25);
    }
  }
}

function stepFoes(g: Slash, dt: number) {
  const h = g.hero;
  for (const f of g.foes) {
    if (g.over) return;
    if (f.st === 'walk') {
      const dx = h.x - f.x;
      const dy = h.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) f.face = dx > 0 ? 1 : -1;
      if (f.kind === 'boss') {
        bossWalk(g, f, dt);
        continue;
      }
      if (f.kind === 'shot') {
        // 쏠 때가 되면 멈춰서 겨눔, 아니면 멀 땐 다가오고 가까우면 물러남
        f.cool -= dt;
        if (f.cool <= 0) {
          f.st = 'wind';
          f.t = SHOOTER.aim;
          continue;
        }
        const go = d > SHOOTER.far ? 1 : d < SHOOTER.near ? -0.7 : 0;
        const p = inside(
          g,
          f.x + (dx / d) * f.speed * go * dt,
          f.y + (dy / d) * f.speed * go * dt
        );
        f.x = p.x;
        f.y = p.y;
        continue;
      }
      // 가까이 오면 멈춰서 예고: 내려찍는 적은 제 둘레에 터질 자리를 놓음
      if (f.kind === 'slam' ? d < SLAM.near : d < STRIKE - 4) {
        f.st = 'wind';
        f.t = f.kind === 'slam' ? SLAM.cast : WIND;
        if (f.kind === 'slam') zone(g, f.x, f.y, SLAM.r, SLAM.cast, f.id);
        continue;
      }
      f.x += (dx / d) * f.speed * dt;
      f.y += (dy / d) * f.speed * dt;
      continue;
    }
    f.t -= dt;
    if (f.t > 0) continue;
    if (f.st !== 'wind') f.st = 'walk';
    else if (f.kind === 'shot') {
      // 지금 주인공이 있는 자리로 곧게 날아감, 웨이브가 깊으면 양옆으로도 한 갈래씩
      const a0 = Math.atan2(h.y - f.y, h.x - f.x);
      for (const k of g.wave >= SHOOTER.fan ? [-1, 0, 1] : [0]) {
        const a = a0 + k * SHOOTER.spread;
        shoot(g, f.x, f.y, f.x + Math.cos(a), f.y + Math.sin(a));
      }
      f.st = 'rest';
      f.t = 0.5;
      f.cool = SHOOTER.every;
      g.ev.push({ t: 'shoot', x: f.x, y: f.y });
    } else if (f.kind === 'slam') {
      // 터지는 것은 터질 자리가 맡음
      f.st = 'rest';
      f.t = SLAM.rest;
    } else if (f.kind === 'boss') {
      // 둘째 기술: 사방으로 불덩이 (하나는 주인공 쪽으로)
      if (f.act % 3 === 1) {
        const n = BOSS.ring + (bossTier(g) - 1) * 2;
        const a0 = Math.atan2(h.y - f.y, h.x - f.x);
        for (let k = 0; k < n; k++) {
          const a = a0 + (k / n) * Math.PI * 2;
          shoot(g, f.x, f.y, f.x + Math.cos(a), f.y + Math.sin(a));
        }
        g.ev.push({ t: 'shoot', x: f.x, y: f.y });
      }
      f.act++;
      f.st = 'rest';
      f.t = 0.6;
    } else {
      f.st = 'rest';
      f.t = 0.7;
      g.ev.push({ t: 'strike', x: f.x + f.face * 9, y: f.y });
      if (Math.hypot(h.x - f.x, h.y - f.y) < STRIKE) hurt(g, f);
    }
  }
  // 겹치지 않게 서로 밀어냄 (금 간 적·보스는 그대로, 보스 곁은 더 넓게 비킴)
  for (const a of g.foes)
    for (const b of g.foes) {
      if (a.id >= b.id) continue;
      const gap = a.kind === 'boss' || b.kind === 'boss' ? 20 : 11;
      const dx = b.x - a.x || 0.1;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= gap) continue;
      const k = ((gap - d) / d) * 0.25;
      if (a.st === 'walk' && a.kind !== 'boss') {
        a.x -= dx * k;
        a.y -= dy * k;
      }
      if (b.st === 'walk' && b.kind !== 'boss') {
        b.x += dx * k;
        b.y += dy * k;
      }
    }
}

/** 터질 자리: 때가 되면 터지고, 그 안에 있으면 맞음 (돌진 중·맞은 직후는 괜찮음) */
function stepZones(g: Slash, dt: number) {
  const h = g.hero;
  g.zones = g.zones.filter((z) => {
    z.t -= dt;
    if (z.t > 0) return true;
    g.ev.push({ t: 'boom', x: z.x, y: z.y, r: z.r });
    if (
      !g.over &&
      h.st !== 'dash' &&
      h.inv <= 0 &&
      Math.hypot(h.x - z.x, h.y - z.y) < z.r
    )
      hurt(g, z, true);
    return false;
  });
}

/** 불덩이: 곧게 날아가 판 밖으로 나가면 사라짐, 닿으면 맞음 (돌진 중·맞은 직후는 그냥 지나감) */
function stepShots(g: Slash, dt: number) {
  const h = g.hero;
  g.shots = g.shots.filter((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -8 || b.x > g.w + 8 || b.y < -8 || b.y > g.h + 8) return false;
    if (g.over || h.st === 'dash' || h.inv > 0) return true;
    if (Math.hypot(b.x - h.x, b.y - h.y) >= SHOOTER.hit) return true;
    // 날아온 쪽의 반대로 밀려남
    hurt(g, { x: h.x - b.vx, y: h.y - b.vy }, true);
    return false;
  });
}

/** 고를 수 있는 강화 셋 (다 고른 강화는 빠짐, 체력 회복은 닳았을 때만) */
function roll(g: Slash) {
  const pool = UPGRADES.filter(
    (u) => g.ups[u] < UP_MAX[u] && (u !== 'heart' || g.hero.hp < HP)
  );
  const out: Upgrade[] = [];
  while (out.length < 3 && pool.length)
    out.push(...pool.splice(Math.floor(g.rand() * pool.length), 1));
  return out;
}

function nextWave(g: Slash) {
  g.boss = false;
  g.wave++;
  g.left = waveSize(g.wave);
  g.spawnT = 1;
  g.ev.push({ t: 'wave', n: g.wave });
}

/** 고를 차례에 k번째 강화를 고름: 값이 바뀌고 기력이 가득 찬 채 다음 웨이브 */
export function choose(g: Slash, k: number): boolean {
  const u = g.pick?.[k];
  if (!u || g.over) return false;
  const s = g.stat;
  g.ups[u]++;
  switch (u) {
    case 'ki':
      s.ki++;
      break;
    case 'flow':
      s.kiTime *= 0.8;
      break;
    case 'surge':
      s.regain++;
      break;
    case 'stride':
      s.dash += 18;
      break;
    case 'edge':
      s.reach += 4;
      break;
    case 'draw':
      s.still *= 0.7;
      s.sheathe *= 0.7;
      break;
    case 'frost':
      s.thaw += 2;
      break;
    case 'swift':
      s.run += 18;
      break;
    case 'gust':
      s.gust = 14 + 8 * g.ups.gust;
      break;
    case 'shard':
      s.shard = 12 + 10 * g.ups.shard;
      break;
    case 'heart':
      g.hero.hp = Math.min(HP, g.hero.hp + 1);
      break;
  }
  g.hero.ki = s.ki;
  g.hero.kiT = 0;
  g.pick = null;
  g.ev.push({ t: 'up', u });
  nextWave(g);
  return true;
}

/** 무리 지어 나타남: 주인공에게서 떨어진 자리에 몇 명씩 */
function spawn(g: Slash, dt: number) {
  const boss = g.foes.some((f) => f.kind === 'boss');
  if (!g.left && !boss) {
    if (g.foes.length) return;
    // 웨이브를 넘김: 날아오던 불덩이·터질 자리는 사라지고, 강화를 고른 뒤 다음 웨이브
    g.shots = [];
    g.zones = [];
    g.going = null;
    const pick = roll(g);
    if (!pick.length) return nextWave(g);
    g.pick = pick;
    g.ev.push({ t: 'pick', n: g.wave });
    return;
  }
  // 웨이브 몫이 다 나왔어도 보스가 있으면 졸개가 줄 때마다 다시 나옴
  if (!g.left && g.foes.length > BOSS.guard) return;
  g.spawnT -= dt;
  if (g.spawnT > 0 || g.foes.length >= 30) return;
  g.spawnT = Math.max(0.7, 1.7 - g.wave * 0.12);
  const far = Math.min(80, Math.min(g.w, g.h) * 0.4);
  let c = { x: 0, y: 0 };
  for (let k = 0; k < 20; k++) {
    c = inside(g, g.rand() * g.w, g.rand() * g.h);
    if (Math.hypot(c.x - g.hero.x, c.y - g.hero.y) >= far) break;
  }
  const born = (
    p: { x: number; y: number },
    t: number,
    speed: number
  ): Foe => ({
    id: ++g.ids,
    ...p,
    st: 'spawn',
    t,
    speed,
    face: p.x < g.hero.x ? 1 : -1,
    cut: 0,
    kind: 'club',
    cool: 0,
    hp: 1,
    marks: 0,
    act: 0,
    hit: 0,
  });
  // 보스 웨이브: 보스가 먼저 솟아오름
  if (g.wave % BOSS.every === 0 && !g.boss) {
    g.boss = true;
    g.spawnT = 2.5;
    g.foes.push({
      ...born(c, 1.2, BOSS.speed),
      kind: 'boss',
      cool: 1.5,
      hp: BOSS.hp + (bossTier(g) - 1) * 2,
    });
    g.ev.push({ t: 'boss', n: g.wave });
    return;
  }
  const group = 3 + Math.floor(g.wave / 2);
  const n = g.left ? Math.min(g.left, group) : 3;
  g.left = Math.max(0, g.left - n);
  // 쏘는 적·내려찍는 적은 둘째 웨이브부터 섞이고, 웨이브가 깊을수록 자주·한꺼번에 여럿
  const count = (kind: Foe['kind']) =>
    g.foes.filter((q) => q.kind === kind).length;
  for (let k = 0; k < n; k++) {
    const p = inside(
      g,
      c.x + (g.rand() - 0.5) * 38,
      c.y + (g.rand() - 0.5) * 38
    );
    const f = born(
      p,
      0.6 + g.rand() * 0.3,
      Math.min(70, 34 + g.wave * 3) * (0.85 + g.rand() * 0.3)
    );
    if (g.wave >= SLAM.wave) {
      const roll = g.rand();
      const shot = Math.min(0.45, 0.3 + (g.wave - SHOOTER.wave) * 0.03);
      const slam = Math.min(0.4, 0.28 + (g.wave - SLAM.wave) * 0.03);
      if (roll < shot && count('shot') < 1 + Math.floor(g.wave / 2)) {
        f.kind = 'shot';
        f.speed *= 0.8;
        f.cool = 0.6 + g.rand();
      } else if (
        roll > 1 - slam &&
        count('slam') < 2 + Math.floor(g.wave / 2)
      ) {
        f.kind = 'slam';
        f.speed *= 0.8;
      }
    }
    g.foes.push(f);
  }
}

/** 시간을 dt초 흘림, aiming: 겨누는 중 (칼을 넣지 않음), 일어난 일은 g.ev에 쌓임 (강화를 고를 차례에는 멈춤) */
export function step(g: Slash, dt: number, aiming: boolean) {
  if (g.over || g.pick || dt <= 0) return;
  stepHero(g, dt, aiming);
  stepFoes(g, dt);
  stepShots(g, dt);
  stepZones(g, dt);
  if (!g.over) spawn(g, dt);
}
