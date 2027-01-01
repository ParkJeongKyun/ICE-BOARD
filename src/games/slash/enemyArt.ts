/**
 * 적 네 종류의 그림. 시트는 주인공과 같은 0.6 게임 점짜리 도트·공통 28색으로 미리 만들어 둔 것
 * (큰 원본에서 줄이고 색을 옮기는 일은 tools/slash-motion/bake.py가 함: 여기서는 칸대로 자르기만)
 * 검·배경과 그림 준비 (preloadSlashArt)는 worldArt.ts
 */
import type { Foe } from './rules';
import { EnemyMotionClock, MOTION_FRAMES } from './enemyMotion';
import clubMotion from './art/enemies/club.png';
import shotMotion from './art/enemies/shot.png';
import slamMotion from './art/enemies/slam.png';
import bossMotion from './art/enemies/boss.png';
import { MOTION_META as motionMeta } from './art/enemies/frameMap';

type Kind = Foe['kind'];
const image = (src: string) =>
  typeof Image === 'undefined' ? null : Object.assign(new Image(), { src });
const motionImages = {
  club: image(clubMotion),
  shot: image(shotMotion),
  slam: image(slamMotion),
  boss: image(bossMotion),
};
/** 적 시트 넷 (그림 준비가 기다림) */
export const enemyImages = Object.values(motionImages);

/** 적 그림 한 점의 크기 (게임 점): 주인공과 같음 */
export const ENEMY_DOT = 0.6;
export function makeEnemyArt() {
  if (!Object.values(motionImages).every((img) => img?.naturalWidth))
    return null;
  const kind = (k: Kind) => [motionClip(k)![0]];
  return {
    foe: {
      club: kind('club'),
      shot: kind('shot'),
      slam: kind('slam'),
      boss: kind('boss'),
    },
  };
}
const motionClock = new EnemyMotionClock();
const frameAnchors = new WeakMap<HTMLCanvasElement, { x: number; y: number }>();
const clipCache = new Map<Kind, HTMLCanvasElement[][]>();
function motionClip(kind: Kind) {
  const cached = clipCache.get(kind);
  if (cached) return cached;
  const img = motionImages[kind];
  if (!img?.naturalWidth) return null;
  const meta = motionMeta[kind];
  const frames = meta.frames.map((f) => {
    // 시트의 한 점이 게임의 한 도트: 줄이지 않고 그대로 자름 (둘레의 빈 테 두 점도 시트에 들어 있음)
    const left = document.createElement('canvas');
    left.width = f.w;
    left.height = f.h;
    const lg = left.getContext('2d')!;
    lg.imageSmoothingEnabled = false;
    lg.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    const anchor = { x: f.ax, y: f.ay };
    frameAnchors.set(left, anchor);
    return [true, false].map((right) => {
      if (!right) return left;
      const c = document.createElement('canvas'),
        g = c.getContext('2d')!;
      c.width = left.width;
      c.height = left.height;
      g.imageSmoothingEnabled = false;
      g.translate(c.width, 0);
      g.scale(-1, 1);
      g.drawImage(left, 0, 0);
      frameAnchors.set(c, {
        x: c.width - anchor.x,
        y: anchor.y,
      });
      return c;
    });
  });
  clipCache.set(kind, frames);
  return frames;
}
export function enemySpriteFrame(kind: Kind, index: number, right: boolean) {
  if (!Number.isInteger(index) || index < 0 || index >= MOTION_FRAMES)
    return null;
  return motionClip(kind)?.[index][right ? 0 : 1] ?? null;
}
export function animatedEnemy(
  pic: HTMLCanvasElement,
  f: Foe,
  now: number,
  still: boolean
) {
  const motion = motionClock.sample(f, now, still);
  return enemySpriteFrame(f.kind, motion.frame, f.face > 0) ?? pic;
}
const castPoints = new WeakMap<HTMLCanvasElement, { x: number; y: number }>();
/** 자세마다 등불의 따뜻한 중심 (밝은 주황빛 점들의 무게 가운데)을 찾음: 불씨가 뻗은 손을 따라가게 */
export function enemyCastPoint(
  pic: HTMLCanvasElement,
  dot: number,
  face: 1 | -1
) {
  let point = castPoints.get(pic);
  const anchor = frameAnchors.get(pic) ?? { x: pic.width / 2, y: pic.height };
  if (!point) {
    const data = pic
      .getContext('2d')!
      .getImageData(0, 0, pic.width, pic.height).data;
    let sx = 0,
      sy = 0,
      total = 0;
    for (let y = Math.floor(pic.height * 0.3); y < pic.height * 0.87; y++)
      for (let x = 0; x < pic.width; x++) {
        if (face < 0 ? x > anchor.x - 1 : x < anchor.x + 1) continue;
        const i = (y * pic.width + x) * 4,
          [r, g, b, a] = data.subarray(i, i + 4);
        if (
          a < 160 ||
          r < 180 ||
          g < 110 ||
          g > 225 ||
          b > 150 ||
          r < g * 1.15 ||
          g < b * 1.1
        )
          continue;
        const weight = (r - b) * (r - g);
        sx += (x + 0.5) * weight;
        sy += (y + 0.5) * weight;
        total += weight;
      }
    point = total
      ? { x: sx / total, y: sy / total }
      : { x: anchor.x + (face * 8) / dot, y: anchor.y - 12 / dot };
    castPoints.set(pic, point);
  }
  return { x: (point.x - anchor.x) * dot, y: (point.y - anchor.y) * dot + 2 };
}
export function preserveEnemyAnchor(
  source: HTMLCanvasElement,
  tinted: HTMLCanvasElement
) {
  const anchor = frameAnchors.get(source);
  if (anchor) frameAnchors.set(tinted, anchor);
  return tinted;
}
export const enemyAnchor = (pic: HTMLCanvasElement) =>
  frameAnchors.get(pic) ?? { x: pic.width / 2, y: pic.height };
export function putEnemy(
  g: CanvasRenderingContext2D,
  pic: HTMLCanvasElement,
  x: number,
  y: number,
  dot: number
) {
  const anchor = enemyAnchor(pic);
  g.drawImage(
    pic,
    x - anchor.x * dot,
    y - anchor.y * dot + 2,
    pic.width * dot,
    pic.height * dot
  );
}
const particles = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function particleSprite(pic: HTMLCanvasElement, dot: number) {
  let c = particles.get(pic);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.round(pic.width * dot);
  c.height = Math.round(pic.height * dot);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(pic, 0, 0, c.width, c.height);
  particles.set(pic, c);
  return c;
}
