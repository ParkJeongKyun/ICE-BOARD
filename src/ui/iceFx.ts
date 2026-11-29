/*
 * 얼음 연출 (캔버스, 도트): 판 그리기 고리에서 매번 drawFx로 그림
 * - shatter: 잡힌 기물이 얼어붙어 금이 가고 얼음 조각으로 부서져 흩어짐
 * - ring: 판 위로 퍼지는 서리 고리 (원근으로 눌린 타원)
 * - crystals: 발밑에서 자라나는 얼음 결정 (체크메이트)
 * - snow: 판 위로 내리는 눈 (체크메이트·오목 완성)
 * - line: 두 점을 잇는 얼음 선이 빛나며 지나감 (오목 다섯 줄)
 */

export type Fx =
  | {
      kind: 'shatter';
      t0: number;
      x: number;
      y: number;
      sprite: HTMLCanvasElement;
      shards: Shard[];
    }
  | { kind: 'ring'; t0: number; x: number; y: number; r: number; q: number }
  | {
      kind: 'crystals';
      t0: number;
      x: number;
      y: number;
      k: number;
      spikes: { a: number; len: number }[];
    }
  | {
      kind: 'snow';
      t0: number;
      w: number;
      h: number;
      flakes: { x: number; y: number; v: number; d: number }[];
    }
  | {
      kind: 'line';
      t0: number;
      a: { x: number; y: number };
      b: { x: number; y: number };
    };

type Shard = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: string;
  s: number;
};

/** 연출 점 아래 그림자 (밝은 판 위에서도 보이게) */
const DARK = '#2f6591';
const ICE = ['#ffffff', '#e4f6ff', '#bfe8ff', '#8fd2f5', '#5fb4e6'];
const LIFE: Record<Fx['kind'], number> = {
  shatter: 900,
  ring: 650,
  crystals: 1e9,
  snow: 2600,
  line: 900,
};

const pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];

/** 얼어붙은 그림 (반투명 얼음빛을 덮고 위쪽에 반짝임), 그림마다 한 번 */
const icedCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function iced(sprite: HTMLCanvasElement) {
  const hit = icedCache.get(sprite);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = sprite.width;
  c.height = sprite.height;
  const g = c.getContext('2d')!;
  g.drawImage(sprite, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(190, 236, 255, 0.62)';
  g.fillRect(0, 0, c.width, c.height);
  // 얼음 결: 비스듬한 밝은 줄 몇 개
  g.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let k = -c.height; k < c.width; k += 5)
    for (let j = 0; j < c.height; j++)
      if ((j + k) % 9 === 0) g.fillRect(k + j * 0.5, j, 1, 1);
  icedCache.set(sprite, c);
  return c;
}

export function shatter(
  now: number,
  x: number,
  y: number,
  sprite: HTMLCanvasElement
): Fx {
  const shards: Shard[] = [];
  const n = 18 + Math.floor(sprite.width / 2);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 25 + Math.random() * 55;
    shards.push({
      x: x + (Math.random() - 0.5) * sprite.width * 0.6,
      y: y - Math.random() * sprite.height * 0.8,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 40,
      c: pick(ICE),
      s: Math.random() < 0.3 ? 2 : 1,
    });
  }
  return { kind: 'shatter', t0: now, x, y, sprite, shards };
}
export const ring = (
  now: number,
  x: number,
  y: number,
  r: number,
  q: number
): Fx => ({ kind: 'ring', t0: now, x, y, r, q });
export function crystals(now: number, x: number, y: number, k: number): Fx {
  const spikes = Array.from({ length: 9 }, (_, i) => ({
    a: (i / 9) * Math.PI * 2 + Math.random() * 0.4,
    len: (5 + Math.random() * 6) * k,
  }));
  return { kind: 'crystals', t0: now, x, y, k, spikes };
}
export function snow(now: number, w: number, h: number): Fx {
  const flakes = Array.from({ length: Math.round((w * h) / 500) }, () => ({
    x: Math.random() * w,
    y: -Math.random() * h * 0.8,
    v: 25 + Math.random() * 35,
    d: Math.random() * 6,
  }));
  return { kind: 'snow', t0: now, w, h, flakes };
}
export const line = (
  now: number,
  a: { x: number; y: number },
  b: { x: number; y: number }
): Fx => ({ kind: 'line', t0: now, a, b });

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

/** 연출 그리기 (끝난 것은 빼고 돌려줌) */
export function drawFx(
  g: CanvasRenderingContext2D,
  list: Fx[],
  now: number
): Fx[] {
  const keep: Fx[] = [];
  for (const f of list) {
    const age = now - f.t0;
    if (age > LIFE[f.kind]) continue;
    keep.push(f);
    // 늦게 시작하는 것 (t0가 앞날)은 그때까지 기다림
    if (age < 0) continue;
    const k = age / LIFE[f.kind];
    switch (f.kind) {
      case 'shatter': {
        // 처음 0.18초: 얼어붙은 기물에 금이 감 → 그다음 조각으로 흩어짐
        if (age < 180) {
          const s = iced(f.sprite);
          g.drawImage(
            s,
            Math.round(f.x - s.width / 2),
            Math.round(f.y - s.height + 1)
          );
          g.fillStyle = '#ffffff';
          const cx = f.x;
          const cy = f.y - s.height * 0.55;
          const grow = age / 180;
          for (let j = 0; j < 4; j++) {
            const a = j * 1.7 + 0.4;
            for (let t = 0; t < s.width * 0.45 * grow; t++)
              g.fillRect(
                Math.round(cx + Math.cos(a) * t + Math.sin(t * 1.3) * 0.6),
                Math.round(cy + Math.sin(a) * t),
                1,
                1
              );
          }
          break;
        }
        const dt = (age - 180) / 1000;
        g.globalAlpha = Math.max(0, 1 - (age - 180) / (LIFE.shatter - 180));
        for (const s of f.shards) {
          const x = s.x + s.vx * dt;
          const y = s.y + s.vy * dt + 160 * dt * dt;
          px(g, x, y + 1, DARK, s.s, s.s);
          px(g, x, y, s.c, s.s, s.s);
        }
        g.globalAlpha = 1;
        break;
      }
      case 'ring': {
        // 서리 고리: 퍼지며 옅어짐 (도트 점선 타원)
        const r = 3 + f.r * k;
        g.globalAlpha = 1 - k;
        const n = Math.max(12, Math.round(r * 3));
        // 짙은 그림자 점을 한 칸 아래에 먼저 (밝은 얼음판 위에서도 보이게)
        for (const pass of [0, 1])
          for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2;
            const x = f.x + Math.cos(a) * r;
            const y = f.y + Math.sin(a) * r * f.q;
            if (pass === 0) px(g, x, y + 1, DARK);
            else px(g, x, y, j % 3 === 0 ? '#ffffff' : '#bfe8ff');
          }
        g.globalAlpha = 1;
        break;
      }
      case 'crystals': {
        // 발밑에서 얼음 결정이 자라남 (0.5초), 그 뒤로는 가만히 반짝
        const grow = Math.min(1, age / 500);
        for (const s of f.spikes) {
          const len = s.len * grow;
          for (let t = 0; t < len; t++) {
            const x = f.x + Math.cos(s.a) * t;
            const y = f.y + Math.sin(s.a) * t * 0.45 - t * 0.6;
            px(
              g,
              x,
              y,
              t > len - 2 ? '#ffffff' : t % 2 ? '#bfe8ff' : '#8fd2f5'
            );
          }
        }
        if (Math.sin(age / 120) > 0.6)
          px(
            g,
            f.x + Math.sin(age / 300) * 6 * f.k,
            f.y - 9 * f.k,
            '#ffffff',
            1,
            1
          );
        break;
      }
      case 'snow': {
        const t = age / 1000;
        g.globalAlpha = Math.min(1, (LIFE.snow - age) / 600);
        for (const s of f.flakes) {
          const y = s.y + s.v * t;
          if (y < 0 || y > f.h) continue;
          px(
            g,
            s.x + Math.sin(t * 2 + s.d) * 3,
            y,
            s.d > 4 ? '#ffffff' : '#d4efff'
          );
        }
        g.globalAlpha = 1;
        break;
      }
      case 'line': {
        // 얼음 선: 빛 머리가 한쪽 끝에서 다른 끝으로 지나가고, 지나간 자리는 얼음 줄로 남았다 옅어짐
        const n = Math.ceil(Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y));
        const head = Math.min(1, age / 450) * n;
        const fade = Math.min(1, (LIFE.line - age) / 500);
        for (let j = 0; j <= head; j++) {
          const x = f.a.x + ((f.b.x - f.a.x) * j) / n;
          const y = f.a.y + ((f.b.y - f.a.y) * j) / n;
          const near = head - j < 5 && head < n;
          g.globalAlpha = near ? 1 : fade * 0.9;
          px(g, x, y - 2, DARK, 1, 4);
          px(
            g,
            x,
            y - 1,
            near || (j + Math.floor(age / 80)) % 7 === 0
              ? '#ffffff'
              : '#bfe8ff',
            1,
            2
          );
        }
        g.globalAlpha = 1;
        break;
      }
    }
  }
  return keep;
}
