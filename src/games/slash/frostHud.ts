/** 승인한 겹서리꽃 HUD. 캐릭터 중심 배치와 실제 자원값을 사용한다. */
import * as hud from './hud';
import {
  need,
  guarding,
  CHAIN,
  FRENZY,
  ZEN,
  type Slash,
  type Upgrade,
} from './rules';
import {
  skillAtlasImage,
  SKILL_ICON_CELLS,
  type SkillIconId,
} from './skillIcons';
import type { CombatReadout } from './hud';
const c = hud.HUD_INK,
  d = 0.6;
export const FROST_PALETTE = {
  edge: '#7b9cb2',
  light: '#fff7ed',
  main: '#c1dfdf',
  shade: '#475c76',
  red: '#dba7b9',
  gold: '#d5e3d8',
} as const;
const p = () => FROST_PALETTE;
/** 중심 한 점의 색은 실제 사용 가능 여부. 기존 화면 기반 이동 검사도 이 두 색을 사용한다. */
export const DASH_READY_CORE = '#8fe1ff';
export const DASH_EMPTY_CORE = '#31517a';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const snap = (n: number) => Math.round(n / d) * d;
function rect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  if (w <= 0 || h <= 0) return;
  g.fillStyle = color;
  g.fillRect(snap(x), snap(y), Math.max(d, snap(w)), Math.max(d, snap(h)));
}
function sprite(
  g: CanvasRenderingContext2D,
  rows: readonly string[],
  colors: Record<string, string>,
  x: number,
  y: number,
  fraction = 1
) {
  const fill = rows.length - Math.round(rows.length * clamp(fraction));
  // 기준점만 한 번 격자에 맞춘다. 점마다 따로 맞추면 (x가 격자 한가운데일 때) 반올림이 엇갈려 그림이 깨진다.
  const ox = snap(x),
    oy = snap(y);
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const color = ch === 'o' || ch === 'g' || j >= fill ? colors[ch] : c.edge;
      g.fillStyle = color ?? c.outline;
      g.fillRect(ox + i * d, oy + j * d, d, d);
    })
  );
}
// 11×9 얼음 하트: 갈라진 윗부분·밝은 왼쪽 면·짙은 오른쪽 면.
const healthHeart = [
  '.ooo...ooo.',
  'oHHHo.oHHHo',
  'oHMMHoHMMmo',
  'oHMMMMMMmmo',
  '.oHMMMMmmo.',
  '..oHMMmmo..',
  '...oHmmo...',
  '....oHo....',
  '.....o.....',
];
export function frostResourceAnchor(s: Slash, x: number, y: number) {
  // 가장자리에서만 연속적으로 제한한다. 하단 진입·중앙선 통과 때
  // 좌우로 뒤집거나 위로 순간 이동하면 연속 돌진 중 표시가 튄다.
  // 아래쪽은 납도 꽃과 숫자 (발밑 29.4점)가 판 안에 들어올 만큼만 올린다:
  // 더 올리면 (아래 버프 칸을 피한다고) 판 아래쪽 내내 돌진 조각이 머리 위로 떠서 하트와 겹친다.
  return {
    x: Math.max(34.2, Math.min(s.w - 34.2, x)),
    y: Math.min(s.h - 30, y),
  };
}

function hp(
  g: CanvasRenderingContext2D,
  read: CombatReadout,
  x: number,
  y: number
) {
  const theme = p(),
    rows = healthHeart;
  for (let i = 0; i < 3; i++) {
    const full = i < read.hp;
    sprite(
      g,
      rows,
      {
        o: c.outline,
        H: full ? theme.light : c.muted,
        M: full ? '#a9deef' : c.edge,
        m: full ? '#4d7696' : c.edge,
      },
      x + (i - 1) * 8.4 - (rows[0].length * d) / 2,
      y
    );
  }
}
const DASH_TOKEN = { width: 7.8, pitch: 10.8 };
function drawFrostDashToken(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  fraction: number,
  free: boolean
) {
  const theme = p(),
    bright = free ? theme.gold : theme.main;
  // 조각과 가운데 핵이 같은 격자에 놓이게 기준점을 먼저 맞춘다.
  x = snap(x);
  y = snap(y);
  const rows = [
    '..........oo.',
    '.......oooHHo',
    '....oooHHMMo.',
    '..ooHHMMMmo..',
    'ooHHMMMmoo...',
    '.oommmoo.....',
    '...ooo.......',
  ];
  sprite(
    g,
    rows,
    { o: c.outline, H: theme.light, M: bright, m: theme.shade },
    x,
    y,
    fraction
  );
  // 조각의 밝은 핵: 찬 칸과 빈 칸 모두 같은 위치에 있어 이동·키 입력 검사와도 일치한다.
  rect(
    g,
    x + DASH_TOKEN.width / 2 - 0.3,
    y + 2.4,
    0.6,
    0.6,
    fraction >= 1 ? DASH_READY_CORE : DASH_EMPTY_CORE
  );
}
const glyphs = new Map<SkillIconId, HTMLCanvasElement>();
function glyph(
  g: CanvasRenderingContext2D,
  id: SkillIconId,
  x: number,
  y: number
) {
  if (!skillAtlasImage?.naturalWidth) return;
  let cached = glyphs.get(id);
  if (!cached) {
    cached = document.createElement('canvas');
    cached.width = cached.height = 24;
    const cg = cached.getContext('2d')!,
      index = SKILL_ICON_CELLS[id],
      w = skillAtlasImage.naturalWidth / 6,
      h = skillAtlasImage.naturalHeight / 4;
    cg.imageSmoothingEnabled = false;
    cg.drawImage(
      skillAtlasImage,
      (index % 6) * w + w / 8,
      Math.floor(index / 6) * h + h / 8,
      w * 0.75,
      h * 0.75,
      0,
      0,
      24,
      24
    );
    glyphs.set(id, cached);
  }
  g.drawImage(cached, snap(x), snap(y), 14.4, 14.4);
}

/** 판 위 가운데: 레벨 (3×5 점 글씨, 한 점 = 게임 한 점)과 경험치 막대 */
export function drawCombatHud(g: CanvasRenderingContext2D, s: Slash) {
  const theme = p(),
    label = 'LV' + s.level,
    wide = 42;
  const x = Math.round(s.w / 2 - (label.length * 4 + 2 + wide) / 2);
  hud.hudText(g, label, x + 0.6, 7.8, c.outline, 1);
  hud.hudText(g, label, x, 7.2, theme.gold, 1);
  const bx = x + label.length * 4 + 2;
  rect(g, bx, 7.8, wide, 3.6, c.outline);
  rect(g, bx + 0.6, 8.4, wide - 1.2, 2.4, theme.shade);
  rect(
    g,
    bx + 0.6,
    8.4,
    (wide - 1.2) * clamp(s.xp / need(s.level)),
    2.4,
    theme.main
  );
}
/** 주인공 머리 위의 체력과 발밑의 돌진 조각 */
export function drawLocalHealth(
  g: CanvasRenderingContext2D,
  s: Slash,
  x: number,
  y: number
) {
  if (s.over) return;
  const read = hud.combatReadout(s, false),
    at = frostResourceAnchor(s, x, y),
    theme = p();
  hp(
    g,
    read,
    Math.max(13.2, Math.min(s.w - 13.2, x)),
    Math.max(17.4, y - (s.hero.st === 'sheathe' ? 49.2 : 37.2))
  );
  const { width, pitch } = DASH_TOKEN;
  const start = at.x - ((read.capacity - 1) * pitch + width) / 2;
  for (let i = 0; i < read.capacity; i++)
    drawFrostDashToken(
      g,
      start + i * pitch,
      at.y + 4.8,
      i < read.charges ? 1 : i === read.charges ? read.recharge : 0,
      !!read.free
    );
  if (read.free) hud.hudText(g, 'FREE', at.x - 4.8, at.y + 11.4, theme.gold);
}
function shard(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  lit: number
) {
  const theme = p(),
    dx = x1 - x0,
    dy = y1 - y0,
    len = Math.hypot(dx, dy) || 1,
    nx = -dy / len,
    ny = dx / len;
  const half = Math.min(2.1, len * 0.17),
    mx = x0 + dx * 0.46,
    my = y0 + dy * 0.46;
  const points = [
    { x: x0, y: y0 },
    { x: mx + nx * half, y: my + ny * half },
    { x: x1, y: y1 },
    { x: mx - nx * half * 0.7, y: my - ny * half * 0.7 },
  ];
  const inside = (x: number, y: number) => {
    let positive = false,
      negative = false;
    for (let i = 0; i < 4; i++) {
      const a = points[i],
        b = points[(i + 1) % 4],
        z = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
      positive ||= z > 0.0001;
      negative ||= z < -0.0001;
    }
    return !(positive && negative);
  };
  const minX = snap(Math.min(...points.map((q) => q.x)) - d),
    maxX = Math.max(...points.map((q) => q.x)) + d;
  const minY = snap(Math.min(...points.map((q) => q.y)) - d),
    maxY = Math.max(...points.map((q) => q.y)) + d;
  for (let y = minY; y < maxY; y += d)
    for (let x = minX; x < maxX; x += d) {
      const px = x + d / 2,
        py = y + d / 2;
      if (!inside(px, py)) continue;
      const along = ((px - x0) * dx + (py - y0) * dy) / (len * len),
        side = (px - mx) * nx + (py - my) * ny;
      const color =
        along <= lit ? (side < 0 ? theme.light : theme.main) : theme.shade;
      rect(g, x, y, d, d, color);
    }
}
export function drawSheatheCue(
  g: CanvasRenderingContext2D,
  s: Slash,
  read: CombatReadout,
  x: number,
  y: number
) {
  if (read.phase === 'none') return;
  const at = frostResourceAnchor(s, x, y),
    theme = p(),
    active = read.phase === 'sheathe',
    blocked = read.phase === 'blocked';
  const fraction = active
    ? read.sheathe
    : read.phase === 'wait'
      ? read.prepare
      : 0;
  const color = blocked ? c.muted : active ? theme.main : theme.gold;
  // 안쪽 여섯 잎과 바깥 여섯 잎이 차례로 피는 겹서리꽃.
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.09 + (i / 5) * Math.PI * 0.82;
    shard(
      g,
      at.x + Math.cos(a) * 13.8,
      at.y + 10.8 + Math.sin(a) * 4.8,
      at.x + Math.cos(a) * 27,
      at.y + 10.8 + Math.sin(a) * 10.2,
      clamp(fraction * 12 - i * 2)
    );
    shard(
      g,
      at.x + Math.cos(a) * 6,
      at.y + 12 + Math.sin(a) * 2.4,
      at.x + Math.cos(a) * 16.8,
      at.y + 12 + Math.sin(a) * 7.2,
      clamp(fraction * 12 - i * 2 - 1)
    );
  }
  rect(
    g,
    at.x - 0.6,
    at.y + 18,
    1.2,
    1.2,
    fraction > 0.5 ? theme.light : theme.shade
  );
  if (blocked) {
    rect(g, at.x - 1.8, at.y + 23.4, 0.6, 2.4, c.muted);
    rect(g, at.x + 0.6, at.y + 23.4, 0.6, 2.4, c.muted);
  } else
    hud.hudText(
      g,
      String(read.targets).padStart(2, '0'),
      at.x - 2.4,
      at.y + 24.6,
      color
    );
}

type Buff = { key: Upgrade; k: number | null; pips?: number };
function buffs(s: Slash, rainAt: number, now: number): Buff[] {
  const h = s.hero,
    on: Buff[] = [];
  if (s.stat.chain && h.chain && (h.st === 'dash' || h.chainT < CHAIN.gap))
    on.push({
      key: 'chain',
      k: h.st === 'dash' ? 1 : 1 - h.chainT / CHAIN.gap,
      pips: h.chain,
    });
  if (h.free > 0) on.push({ key: 'frenzy', k: h.free / FRENZY.time });
  if (now - rainAt < 700) on.push({ key: 'rain', k: 1 - (now - rainAt) / 700 });
  if (h.zen > 0) on.push({ key: 'mirror', k: h.zen / ZEN.time });
  if (guarding(s)) on.push({ key: 'stance', k: null });
  return on;
}
function frame(g: CanvasRenderingContext2D, x: number, y: number) {
  const theme = p(),
    w = 18,
    h = 23.4;
  rect(g, x + 0.6, y, w - 1.2, h, c.outline);
  rect(g, x, y + 0.6, w, h - 1.2, c.outline);
  for (const side of [0, 1]) {
    const xx = x + (side ? w - 1.2 : 0.6),
      sign = side ? -1 : 1;
    shard(g, xx, y + 4.2, xx + sign * 4.2, y, 1);
    shard(g, xx, y + 13.8, xx + sign * 4.2, y + 18, 0.9);
  }
  rect(g, x + 7.2, y - 1.2, 4.2, 0.6, theme.main);
  rect(g, x + 9, y - 2.4, 0.6, 2.4, theme.light);
}
export function drawFrostBuffs(
  g: CanvasRenderingContext2D,
  s: Slash,
  rainAt: number,
  now: number
) {
  if (s.over) return;
  const on = buffs(s, rainAt, now),
    theme = p(),
    pitch = 21.6;
  on.forEach((b, i) => {
    const x = s.w / 2 - (on.length * pitch - 3.6) / 2 + i * pitch,
      y = s.h - 28.8;
    frame(g, x, y);
    glyph(g, b.key, x + 1.8, y + 1.8);
    for (let j = 0; j < (b.pips ?? 0); j++)
      rect(g, x + 2.4 + j * 2.4, y + 17.4, 1.2, 0.6, theme.gold);
    if (b.k === null) {
      rect(g, x + 7.2, y + 19.8, 3, 1.2, theme.light);
      return;
    }
    const k = clamp(b.k);
    for (let j = 0; j < 5; j++)
      rect(
        g,
        x + 2.4 + j * 2.4,
        y + 19.8,
        1.8,
        0.6,
        k * 5 > j ? theme.main : theme.shade
      );
  });
}
