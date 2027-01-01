/** 슬래시 전용 이펙트. 다른 게임의 얼음 연출과 전투 판정은 바꾸지 않는다. */
import type { Zone } from './rules';
export const FX_DOT = 0.6;
export const FX_INK = {
  deep: '#22394f',
  edge: '#477d97',
  teal: '#91d3d6',
  ivory: '#fff4da',
  brass: '#d8b27a',
  red: '#b85e58',
  ember: '#da8c55',
};
const snap = (n: number) => Math.round(n / FX_DOT) * FX_DOT;
/** 이펙트 점 하나 (격자에 맞춤) */
export function dot(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  size = FX_DOT
) {
  g.fillStyle = color;
  g.fillRect(snap(x), snap(y), size, size);
}
/** 점으로 이은 줄 */
export function line(
  g: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  color: string,
  size = FX_DOT
) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / FX_DOT));
  for (let i = 0; i <= n; i++)
    dot(g, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, color, size);
}

/** 긴 면과 어두운 칼등이 있는 얼음 조각. 십자 점 대신 실제 결정 면을 표시한다. */
export function crystal(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  colors: readonly [string, string, string] = [
    FX_INK.ivory,
    FX_INK.teal,
    FX_INK.edge,
  ]
) {
  const ux = Math.cos(angle),
    uy = Math.sin(angle),
    half = Math.max(FX_DOT, length / 2);
  for (let u = -half; u <= half; u += FX_DOT) {
    const span = Math.max(0, (width * (1 - Math.abs(u) / half)) / 2);
    for (let v = -span; v <= span + 0.01; v += FX_DOT) {
      const color =
        v < -span + FX_DOT * 0.8
          ? colors[0]
          : v > span - FX_DOT * 0.8
            ? colors[2]
            : colors[1];
      dot(g, x + ux * u - uy * v, y + uy * u + ux * v, color);
    }
  }
}
export function contactStar(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  warm = false
) {
  const edge = warm ? FX_INK.brass : FX_INK.teal;
  line(g, x - r, y, x + r, y, edge);
  line(g, x, y - r * 0.65, x, y + r * 0.65, edge);
  dot(g, x, y, FX_INK.ivory, FX_DOT * 1.5);
  dot(g, x - r * 0.7, y - r * 0.4, FX_INK.brass);
}

const hitFlashes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** 맞는 순간의 빛: 온몸을 하얗게 덮지 않고 가면과 갑옷이 비치게 */
export function hitFlash(pic: HTMLCanvasElement) {
  const cached = hitFlashes.get(pic);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = pic.width;
  c.height = pic.height;
  const g = c.getContext('2d')!;
  g.drawImage(pic, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(255, 244, 218, 0.62)';
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  hitFlashes.set(pic, c);
  return c;
}

const frozen = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** 갑옷과 얼굴의 명암을 보존하는 얇은 얼음막. */
export function frosted(pic: HTMLCanvasElement) {
  const had = frozen.get(pic);
  if (had) return had;
  const c = document.createElement('canvas');
  c.width = pic.width;
  c.height = pic.height;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(pic, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(105, 181, 204, 0.38)';
  g.fillRect(0, 0, c.width, c.height);
  // 넓은 면은 어둡게 두고 작은 결정 능선만 밝게 표시.
  for (let y = 3; y < c.height; y += 8) {
    const x = (y * 7 + pic.width * 3) % Math.max(1, pic.width - 4);
    g.fillStyle = 'rgba(42, 91, 130, 0.24)';
    g.fillRect(x, y, 5, 4);
    g.fillStyle = 'rgba(219, 249, 241, 0.54)';
    for (let j = 0; j < 4; j++) g.fillRect(x + j, y + 3 - j, 1, 1);
    g.fillStyle = 'rgba(255, 248, 221, 0.7)';
    g.fillRect(x + 3, y, 1, 1);
  }
  const alpha = pic
    .getContext('2d')!
    .getImageData(0, 0, pic.width, pic.height).data;
  g.fillStyle = 'rgba(193, 237, 229, 0.48)';
  for (let y = 1; y < pic.height - 1; y++)
    for (let x = 1; x < pic.width - 1; x++) {
      const i = (y * pic.width + x) * 4;
      if (
        alpha[i + 3] > 180 &&
        alpha[i - pic.width * 4 + 3] < 40 &&
        (x + y) % 3 !== 0
      )
        g.fillRect(x, y, 1, 1);
    }
  g.globalCompositeOperation = 'source-over';
  frozen.set(pic, c);
  return c;
}

/** 위험 경계는 항상 z.r. 내부 색과 원주의 진행도만 변화. */
export function warningZone(
  g: CanvasRenderingContext2D,
  z: Zone,
  now: number,
  pass: 'all' | 'fill' | 'edge' = 'all'
) {
  const k = Math.max(0, Math.min(1, 1 - z.t / Math.max(0.001, z.of))),
    r = z.r;
  const hot = z.t < 0.25;
  const disk = (radius: number, color: string) => {
    g.fillStyle = color;
    for (let y = -radius; y <= radius; y += FX_DOT) {
      const half = Math.sqrt(Math.max(0, radius * radius - y * y));
      if (half > 0)
        g.fillRect(
          snap(z.x - half),
          snap(z.y + y),
          Math.max(FX_DOT, snap(half * 2)),
          FX_DOT
        );
    }
  };
  g.save();
  if (pass !== 'edge') {
    disk(r, 'rgba(104, 45, 57, 0.22)');
    disk(r * k, 'rgba(214, 118, 66, 0.13)');
  }
  if (pass === 'fill') {
    g.restore();
    return;
  }
  // 안쪽을 향한 쐐기가 곧 터질 것을 알림 (바깥 반지름은 판정 그대로)
  if (k > 0.35) {
    g.globalAlpha = 0.22 + 0.32 * k;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        near = r * (0.68 + 0.08 * k),
        far = r * 0.82;
      line(
        g,
        z.x + Math.cos(a) * far,
        z.y + Math.sin(a) * far,
        z.x + Math.cos(a) * near,
        z.y + Math.sin(a) * near,
        FX_INK.ember
      );
    }
    g.globalAlpha = 1;
  }
  const n = Math.max(64, Math.ceil(r * 5));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2,
      b = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const lit = i / n <= k;
    line(
      g,
      z.x + Math.cos(a) * r,
      z.y + Math.sin(a) * r,
      z.x + Math.cos(b) * r,
      z.y + Math.sin(b) * r,
      lit ? (hot ? '#ffe4b5' : '#d99e6b') : '#975353'
    );
  }
  // 네 방향의 짧은 눈금으로 적이 몰려도 경계를 구분.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    line(
      g,
      z.x + Math.cos(a) * (r - 3),
      z.y + Math.sin(a) * (r - 3),
      z.x + Math.cos(a) * r,
      z.y + Math.sin(a) * r,
      FX_INK.ivory
    );
  }
  const mark = 3 + (z.by === 0 ? 1 : 0);
  line(g, z.x, z.y - mark, z.x + mark, z.y, FX_INK.brass);
  line(g, z.x + mark, z.y, z.x, z.y + mark, FX_INK.brass);
  line(g, z.x, z.y + mark, z.x - mark, z.y, FX_INK.brass);
  line(g, z.x - mark, z.y, z.x, z.y - mark, FX_INK.brass);
  if (hot) contactStar(g, z.x, z.y, 1.8 + 0.3 * Math.sin(now / 75), true);
  g.restore();
}

export function flame(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  now: number
) {
  // 크기가 다른 세 갈래가 밝은 심을 함께 씀: 끝이 한꺼번에 오르내리지 않게
  const tongues = [
    [0, 1, 0],
    [r * 0.64, 0.58, 1.7],
    [-r * 0.55, 0.44, 3.1],
  ] as const;
  for (const [offset, power, phase] of tongues) {
    const high = (r * 3 + 2) * power;
    for (let row = 0; row < high; row += FX_DOT) {
      const t = row / high,
        wind = Math.sin(now / 135 + phase + row * 0.3) * r * 0.17 * (1 - t);
      const half = Math.max(
        FX_DOT * 0.4,
        r * power * (0.15 + 0.85 * Math.sin(Math.PI * t))
      );
      const xx = x + offset + wind,
        yy = y - high + row;
      g.fillStyle = '#70444c';
      g.fillRect(
        snap(xx - half),
        snap(yy),
        Math.max(FX_DOT, snap(half * 2) + FX_DOT),
        FX_DOT
      );
      g.fillStyle = '#c47b4f';
      g.fillRect(
        snap(xx - half * 0.68),
        snap(yy),
        Math.max(FX_DOT, snap(half * 1.36)),
        FX_DOT
      );
      if (t > 0.3 && t < 0.9) {
        g.fillStyle = t > 0.57 ? '#fff0c8' : '#e8bd74';
        g.fillRect(
          snap(xx - half * 0.25),
          snap(yy),
          Math.max(FX_DOT, snap(half * 0.5)),
          FX_DOT
        );
      }
    }
  }
  const drift = (now / 260) % 1;
  dot(
    g,
    x + Math.sin(now / 170) * r * 0.8,
    y - r * 3 - 2 - drift * 3,
    FX_INK.brass
  );
}

/** 가느다란 불기둥과 흩날리는 불씨. 인물을 가리는 면적을 줄임. */
export function eruption(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  age: number
) {
  if (age < 0 || age > 260) return;
  const k = age / 260,
    pulse = Math.sin(Math.PI * k) ** 0.65;
  g.save();
  g.globalAlpha = (1 - k) ** 0.7 * 0.88;
  // 큰 줄기 하나와 찢긴 작은 갈래들: 가운데가 트여 바닥이 보이게
  for (const i of [-1, 1, 0]) {
    const side = Math.abs(i),
      high = Math.min(48, 27 + radius * 0.55) * pulse * (1 - side * 0.22);
    const root = x + i * radius * 0.18,
      base = (3.5 + radius * 0.08) * (1 - side * 0.22);
    for (let row = 0; row < high; row += FX_DOT) {
      const t = row / Math.max(1, high),
        tooth = Math.floor(row / 3 + i + 5) % 3 === 0 ? 0.82 : 1,
        half = base * (1 - t) ** 0.75 * tooth;
      const bend =
        (Math.sin(t * 5 + i * 1.8 - k * 2) * t + t * t * i) *
        (2 + radius * 0.07);
      g.fillStyle = '#a35b4f';
      g.fillRect(
        snap(root + bend - half),
        snap(y - row),
        Math.max(FX_DOT, snap(half * 2)),
        FX_DOT
      );
      g.fillStyle = '#dfaa67';
      g.fillRect(
        snap(root + bend - half * 0.5),
        snap(y - row),
        Math.max(FX_DOT, snap(half)),
        FX_DOT
      );
      if (t < 0.62) dot(g, root + bend, y - row, FX_INK.ivory);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      travel = radius * (0.18 + k * 0.73),
      rise = pulse * (6 + (i % 3) * 5);
    const px = x + Math.cos(a) * travel,
      py = y + Math.sin(a) * travel * 0.38 - rise;
    g.fillStyle = i % 3 ? FX_INK.brass : FX_INK.ivory;
    g.fillRect(snap(px), snap(py), FX_DOT, FX_DOT * (i % 2 ? 2 : 3));
  }
  g.restore();
}

/** 파편 수를 제한한 슬래시 전용 결정 구름. 공유 이펙트는 그대로 둔다. */
export function shardCloud(
  g: CanvasRenderingContext2D,
  fx: Extract<import('../../engine/iceFx').Fx, { kind: 'shatter' }>,
  now: number,
  still = false
) {
  const age = now - fx.t0;
  if (age < 180) return true;
  if (age > 680) return false;
  const dt = (age - 180) / 1000,
    stride = Math.max(1, Math.ceil(fx.shards.length / (still ? 3 : 7)));
  g.save();
  g.globalAlpha = Math.max(0, 1 - (age - 180) / 500) * (still ? 0.45 : 1);
  for (let i = 0; i < fx.shards.length; i += stride) {
    const s = fx.shards[i],
      x = s.x + s.vx * dt,
      y = s.y + s.vy * dt + 160 * dt * dt;
    crystal(
      g,
      x,
      y,
      2 + s.s * 0.85,
      0.7 + s.s * 0.28,
      Math.atan2(s.vy + 320 * dt, s.vx) + age * 0.001 * (i % 2 ? 1 : -1)
    );
  }
  g.restore();
  return true;
}
