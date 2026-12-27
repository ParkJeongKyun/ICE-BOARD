/*
 * 슬래시 서바이벌 (발도술) 규칙: 화면·소리 없이 시간만 흘려도 돌아감 (같은 씨앗·같은 조작이면 같은 판)
 * - 돌진 (dash): 정한 자리까지 빠르게 지나가며 길에 있는 적을 벰, 돌진하는 동안은 안 맞음, 기력 한 칸
 * - 이동 (move): 정한 자리까지 달려감, 베지 못하고 맞을 수 있음, 기력은 안 듦 (달리는 동안은 칼을 넣지 않음)
 * - 베인 적은 얼어붙어 금만 감 (cracked), THAW초 안에 납도하지 않으면 녹아서 다시 움직임
 * - 납도: 겨누지 않고 가만히 있으면 저절로 칼을 넣음 (맞거나 다시 돌진하면 취소), 다 넣는 순간 금 간 적이 모두 깨짐
 * - 점수는 한 번에 깬 수의 제곱 × 10, 납도에 성공하면 기력이 가득
 * - 웨이브 (적을 다 깸)을 넘길 때마다 강화 셋 가운데 하나를 고름 (pick: 고를 때까지 시간이 멈춤), 고르면 다음 웨이브
 * - 셋째 웨이브부터는 멀리서 불덩이를 쏘는 적 (kind: 'shot')이 섞임: 불덩이는 피하거나 돌진으로 베어 없앰
 * 자리는 판 위의 점 (발 위치), 시간은 초
 */
import { seeded } from '../../engine/pixel';

/** 아래 값들은 강화를 고르기 전의 기본값 (지금 값은 Slash.stat) */
export const MAX_DASH = 100;
export const MIN_DASH = 26;
/** 처음에는 돌진을 두 번까지만 이어서 (강화로 늘림) */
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
const KI_TIME = 0.9;
/** 판 가장자리 여백 (위는 키만큼 더) */
const EDGE = { x: 12, top: 40, bottom: 8 };
/** 내려치기 전 예고 시간·닿는 거리 */
export const WIND = 0.5;
const STRIKE = 19;
/** 쏘는 적: 이 웨이브부터 나옴·겨누는 시간·쏘는 사이·다가오는 거리·물러나는 거리·불덩이 빠르기·맞는 거리 */
export const SHOOTER = {
  wave: 3,
  aim: 0.7,
  every: 2.6,
  far: 95,
  near: 50,
  speed: 80,
  hit: 7,
};

/** 강화: 기력 칸 · 기력 회복 · 돌진 거리 · 칼 넓이 · 빠른 납도 · 늦게 녹음 · 달리기 · 칼바람 · 얼음 파편 · 체력 회복 */
export const UPGRADES = [
  'ki',
  'flow',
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
  ki: 4,
  flow: 3,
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
  /** 기력 칸 수·한 칸 차는 시간 */
  ki: number;
  kiTime: number;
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
  /** 방망이로 내려침 · 멀리서 불덩이를 쏨 */
  kind: 'club' | 'shot';
  /** 쏘는 적: 다음에 쏠 때까지 */
  cool: number;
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
  | { t: 'hurt' }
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

const waveSize = (n: number) => 4 + n * 3;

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

/** 벨 수 있는 적: 아직 금 안 간 적, 솟아오르는 중이면 몸이 반쯤 나온 뒤부터 */
const canCut = (f: Foe) =>
  f.st !== 'cracked' && (f.st !== 'spawn' || f.t < 0.35);

/** 지금 자리에서 (x, y)로 돌진하면 새로 베일 적 (겨눌 때 표시) */
export const onPath = (g: Slash, x: number, y: number) =>
  g.foes.filter(
    (f) => canCut(f) && toPath(f, g.hero.x, g.hero.y, x, y) < g.stat.reach
  );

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

/** 적에 금이 감 */
function crack(g: Slash, f: Foe) {
  f.st = 'cracked';
  f.t = g.stat.thaw;
  f.cut = ++g.cuts;
  g.ev.push({ t: 'cut', x: f.x, y: f.y });
}

/** 지나간 길 (a → b)의 적을 베고, 불덩이는 없앰 */
function cutPath(g: Slash, ax: number, ay: number, bx: number, by: number) {
  for (const f of g.foes) {
    if (!canCut(f)) continue;
    if (toPath(f, ax, ay, bx, by) >= g.stat.reach) continue;
    crack(g, f);
    g.hero.n++;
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
  g.foes = g.foes.filter((f) => f.st !== 'cracked');
  const n = foes.length;
  const score = n * n * 10;
  g.score += score;
  g.kills += n;
  g.most = Math.max(g.most, n);
  g.hero.ki = g.stat.ki;
  g.hero.kiT = 0;
  g.hero.inv = Math.max(g.hero.inv, 0.35);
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
        if (canCut(f) && Math.hypot(f.x - x, f.y - y) < g.stat.gust) {
          crack(g, f);
          h.n++;
        }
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
  const cracked = g.foes.some((f) => f.st === 'cracked');
  if (aiming || !cracked) {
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

function hurt(g: Slash, by: { x: number; y: number }) {
  const h = g.hero;
  if (h.st === 'dash' || h.inv > 0) return;
  h.hp--;
  h.inv = 1.1;
  h.st = 'idle';
  h.t = 0;
  g.going = null;
  g.ev.push({ t: 'hurt' });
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
    if (f.st === 'cracked' || f.st === 'spawn' || r > 44) continue;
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

function stepFoes(g: Slash, dt: number) {
  const h = g.hero;
  for (const f of g.foes) {
    if (g.over) return;
    if (f.st === 'walk') {
      const dx = h.x - f.x;
      const dy = h.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      if (Math.abs(dx) > 2) f.face = dx > 0 ? 1 : -1;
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
      if (d < STRIKE - 4) {
        f.st = 'wind';
        f.t = WIND;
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
      // 지금 주인공이 있는 자리로 곧게 날아감
      const d = Math.hypot(h.x - f.x, h.y - f.y) || 1;
      g.shots.push({
        id: ++g.ids,
        x: f.x,
        y: f.y,
        vx: ((h.x - f.x) / d) * SHOOTER.speed,
        vy: ((h.y - f.y) / d) * SHOOTER.speed,
      });
      f.st = 'rest';
      f.t = 0.5;
      f.cool = SHOOTER.every;
      g.ev.push({ t: 'shoot', x: f.x, y: f.y });
    } else {
      f.st = 'rest';
      f.t = 0.7;
      g.ev.push({ t: 'strike', x: f.x + f.face * 9, y: f.y });
      if (Math.hypot(h.x - f.x, h.y - f.y) < STRIKE) hurt(g, f);
    }
  }
  // 겹치지 않게 서로 밀어냄 (금 간 적은 그대로)
  for (const a of g.foes)
    for (const b of g.foes) {
      if (a.id >= b.id) continue;
      const dx = b.x - a.x || 0.1;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= 11) continue;
      const k = ((11 - d) / d) * 0.25;
      if (a.st === 'walk') {
        a.x -= dx * k;
        a.y -= dy * k;
      }
      if (b.st === 'walk') {
        b.x += dx * k;
        b.y += dy * k;
      }
    }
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
    hurt(g, { x: h.x - b.vx, y: h.y - b.vy });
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
  nextWave(g);
  return true;
}

/** 무리 지어 나타남: 주인공에게서 떨어진 자리에 몇 명씩 */
function spawn(g: Slash, dt: number) {
  if (!g.left) {
    if (g.foes.length) return;
    // 웨이브를 넘김: 날아오던 불덩이는 사라지고, 강화를 고른 뒤 다음 웨이브
    g.shots = [];
    g.going = null;
    const pick = roll(g);
    if (!pick.length) return nextWave(g);
    g.pick = pick;
    g.ev.push({ t: 'pick', n: g.wave });
    return;
  }
  g.spawnT -= dt;
  if (g.spawnT > 0 || g.foes.length >= 26) return;
  g.spawnT = Math.max(1, 2.1 - g.wave * 0.12);
  const far = Math.min(80, Math.min(g.w, g.h) * 0.4);
  let c = { x: 0, y: 0 };
  for (let k = 0; k < 20; k++) {
    c = inside(g, g.rand() * g.w, g.rand() * g.h);
    if (Math.hypot(c.x - g.hero.x, c.y - g.hero.y) >= far) break;
  }
  const n = Math.min(g.left, 3 + Math.floor(g.wave / 3));
  g.left -= n;
  // 쏘는 적: 셋째 웨이브부터 섞이고, 웨이브가 깊을수록 자주·한꺼번에 여럿
  const odds = Math.min(0.5, 0.3 + (g.wave - SHOOTER.wave) * 0.05);
  const room = 1 + Math.floor(g.wave / 3);
  for (let k = 0; k < n; k++) {
    const p = inside(
      g,
      c.x + (g.rand() - 0.5) * 38,
      c.y + (g.rand() - 0.5) * 38
    );
    const f: Foe = {
      id: ++g.ids,
      ...p,
      st: 'spawn',
      t: 0.6 + g.rand() * 0.3,
      speed: Math.min(58, 26 + g.wave * 2.5) * (0.85 + g.rand() * 0.3),
      face: p.x < g.hero.x ? 1 : -1,
      cut: 0,
      kind: 'club',
      cool: 0,
    };
    if (
      g.wave >= SHOOTER.wave &&
      g.foes.filter((q) => q.kind === 'shot').length < room &&
      g.rand() < odds
    ) {
      f.kind = 'shot';
      f.speed *= 0.8;
      f.cool = 0.8 + g.rand();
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
  if (!g.over) spawn(g, dt);
}
