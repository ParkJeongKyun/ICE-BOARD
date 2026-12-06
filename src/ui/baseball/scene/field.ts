/*
 * 경기장 그림 (한 번 그려 둠): 잔디·흙·마운드·파울 라인, 먼 배경 (art/stadiumBackdrop), 관중 움직임
 */
import {
  STADIUM_PALETTE,
  STADIUM_WALL,
  STADIUM_STANDS,
  STADIUM_GROUND,
  STADIUM_GROUND_PALETTE,
} from '../art/stadiumBackdrop';
import { CAM, H, MOUND_C, PLATE, RUBBER_Z, W, moundH, ray } from './camera';
import { V, add, dot, lerp, mul, norm } from './math';
import { MOUND_TOP } from './pitcher';
import { cache } from './render';

export function hex(c: string): V {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 고정 잡음 (0~1): 땅·관중 결을 자리마다 같게 (그릴 때마다 바뀌지 않게) */
export function hash2(a: number, b: number) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 부드러운 잡음 (0~1): 칸 꼭짓점의 고정 잡음을 이어 섞음 (얼룩이 네모로 보이지 않게) */
export function vnoise(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = x - i;
  const v = z - j;
  const a = hash2(i, j) + (hash2(i + 1, j) - hash2(i, j)) * u;
  const b = hash2(i, j + 1) + (hash2(i + 1, j + 1) - hash2(i, j + 1)) * u;
  return a + (b - a) * v;
}

/** 4×4 순서 점무늬 (0~1): 색 사이를 도트답게 섞음 */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16
);

export const tint = (c: V, k: number): V =>
  c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))) as V;

export const mixC = (a: V, b: V, k: number): V =>
  lerp(a, b, k).map(Math.round) as V;

/**
 * 경기장 (실제 구장, 포수 뒤 망원): 땅은 광선 → 바닥 (마운드는 솟음), 위는 높이각·방위각으로
 * - 잔디: 홈에서 중견수 쪽으로 깎은 줄무늬 (1.5m), 가까운 곳은 풀결, 멀수록 어둡게
 * - 흙: 알갱이·얼룩, 잔디와 닿는 가장자리는 짙게, 마운드는 언덕 명암 (투수판은 디딤발 바로 뒤)
 * - 투수 뒤: 실제 영상에서 딴 구장 펜스·가운데 외야 관중석과 배터스 아이 (stadiumBackdrop: 심판 캠이 홈에서 본 방향 그대로)
 */
export function stadium() {
  const hit = cache.get('stadium');
  if (hit) return hit.c;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  const put = (x: number, y: number, col: V) => {
    const i = (y * W + x) * 4;
    img.data[i] = col[0];
    img.data[i + 1] = col[1];
    img.data[i + 2] = col[2];
    img.data[i + 3] = 255;
  };
  const MOUND: V = [0, 0, MOUND_C];
  const FENCE = 98;
  const GRASS_L = hex('#5aa84a');
  const GRASS_D = hex('#489340');
  const FOG = hex('#2a5e33');
  const DIRT = hex('#b9784a');
  const DIRT_D = hex('#9a6038');
  const MOUND_L = hex('#cc915e');
  const CHALK = hex('#f4f2ea');
  // 위쪽 (펜스·관중석) 높이각: 카메라 높이에서 그 높이·거리를 보는 각
  const elevOf = (h: number, dist: number) => Math.atan2(h - CAM[1], dist);
  /** 내야 흙인지: 홈 둘레·베이스 길·내야 둥근 띠 (그 안쪽 다이아몬드는 잔디), 파울 지역은 잔디 */
  const isDirt = (x: number, z: number) => {
    if (Math.abs(x) > z + 0.3) return false;
    const fromMound = Math.hypot(x, z - MOUND_C);
    if (fromMound < 2.745 || Math.hypot(x, z) < 4) return true;
    if (
      Math.hypot(x - 19.4, z - 19.4) < 2.2 ||
      Math.hypot(x + 19.4, z - 19.4) < 2.2 ||
      Math.hypot(x, z - 38.8) < 2.2
    )
      return true;
    return fromMound < 29 && Math.abs(x) + Math.abs(z - 19.4) >= 17.2;
  };
  // 언덕 명암: 위·앞 (카메라 쪽)에서 비추는 조명
  const LAMP = norm([0.25, 0.9, -0.45]);
  const moundLight = (x: number, z: number) => {
    const e = 0.05;
    const dx = (moundH(x + e, z) - moundH(x - e, z)) / (2 * e);
    const dz = (moundH(x, z + e) - moundH(x, z - e)) / (2 * e);
    return 0.82 + 0.3 * dot(norm([-dx, 1, -dz]), LAMP);
  };
  // 실제 구장 먼 배경 (펜스·외야 관중석 도트 그림): 화면 가로 = 방위각, 세로 = 펜스 높이 / 펜스 위 높이각
  const pal = STADIUM_PALETTE.map(hex);
  const unpack = (b64: string) =>
    Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  const wallTex = unpack(STADIUM_WALL.data);
  const groundTex = unpack(STADIUM_GROUND.data);
  const groundPal = STADIUM_GROUND_PALETTE.map(hex);
  // 영상에서 딴 칸 (바닥·펜스·관중석): 그 자체에 낮 햇빛이 있어 밤 조명 (가장자리 어둡게)을 안 씀
  let fromVideo = false;
  const standTex = unpack(STADIUM_STANDS.data);
  const azOf = (q: V) => Math.atan2(q[0], q[2]);
  const elOf = (q: V) => Math.atan2(q[1], Math.hypot(q[0], q[2]));
  const AZ0 = azOf(ray(0, 20));
  const AZ1 = azOf(ray(W, 20));
  const EL_TOP = elOf(ray(W / 2, 0));
  const tex = (t: Uint8Array, tw: number, th: number, u: number, v: number) =>
    pal[
      t[
        Math.min(th - 1, Math.max(0, Math.floor(v * th))) * tw +
          Math.min(tw - 1, Math.max(0, Math.floor(u * tw)))
      ]
    ];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = ray(x + 0.5, y + 0.5);
      const bay = BAYER[(y & 3) * 4 + (x & 3)];
      let col: V;
      if (d[1] < -0.0005) {
        let t = -CAM[1] / d[1];
        // 마운드는 솟아 있음 (투수판 높이 0.254): 광선이 그 높이로 내려온 곳부터 땅에 닿을 때까지 따라가며
        // 언덕에 먼저 닿는지 찾음 (투수가 평평하게 칠한 마운드 위에 떠 보이지 않게)
        const t1 = (MOUND_TOP[1] - CAM[1]) / d[1];
        for (let i = 0; i <= 48; i++) {
          const s = t1 + ((t - t1) * i) / 48;
          const q = add(CAM, mul(d, s));
          if (q[1] <= moundH(q[0], q[2])) {
            t = s;
            break;
          }
        }
        const p = add(CAM, mul(d, t));
        const [gx, , gz] = p;
        const fromMound = Math.hypot(gx - MOUND[0], gz - MOUND[2]);
        const fromHome = Math.hypot(gx, gz);
        const foul = Math.abs(gx) > gz + 0.3;
        // 가까운 곳만 결 (한 칸이 화면 점 하나보다 클 때): 멀리서 반짝이지 않게
        const near = t < 45;
        const grain = (cell: number) =>
          near ? hash2(Math.floor(gx / cell), Math.floor(gz / cell)) : 0.5;
        if (fromHome > FENCE) {
          // 수평선 아래로 보이는 펜스 아랫부분: 위쪽과 같은 실제 구장 펜스 그림
          const az = Math.atan2(d[0], d[2]);
          const el = Math.atan2(d[1], Math.hypot(d[0], d[2]));
          const w0 = elevOf(0, FENCE);
          col = tex(
            wallTex,
            STADIUM_WALL.w,
            STADIUM_WALL.h,
            (az - AZ0) / (AZ1 - AZ0),
            1 - Math.max(0, (el - w0) / (elevOf(3.2, FENCE) - w0))
          );
        } else if (Math.abs(Math.abs(gx) - gz) < 0.06 + t * 0.0016 && gz > 0) {
          col = CHALK; // 파울 라인
        } else if (fromMound < 2.745) {
          // 마운드 (지름 5.49m) + 투수판 (61×15cm): 꼭대기는 밝은 흙, 비탈은 빛 방향대로, 가장자리는 짙게
          const rubber =
            Math.abs(gx) < 0.305 && gz > RUBBER_Z && gz < RUBBER_Z + 0.152;
          const base = fromMound < 1.5 ? MOUND_L : DIRT;
          col = tint(base, moundLight(gx, gz) * (0.96 + 0.08 * grain(0.07)));
          if (fromMound > 2.55) col = mixC(col, DIRT_D, 0.55);
          if (rubber) col = CHALK;
        } else {
          const base =
            Math.max(Math.abs(gx - 19.4), Math.abs(gz - 19.4)) < 0.25 ||
            Math.max(Math.abs(gx + 19.4), Math.abs(gz - 19.4)) < 0.25 ||
            Math.max(Math.abs(gx), Math.abs(gz - 38.8)) < 0.25;
          if (base) col = CHALK;
          else if (isDirt(gx, gz)) {
            // 알갱이 (5cm) + 부드러운 얼룩 (1.2m), 잔디와 닿는 곳 (0.2m 안에 잔디가 있으면)은 짙음
            const n = grain(0.05);
            const blot = vnoise(gx / 1.2, gz / 1.2);
            col = tint(
              DIRT,
              0.94 + 0.08 * blot + (n > 0.86 ? 0.06 : n < 0.1 ? -0.07 : 0)
            );
            const e = 0.2;
            if (
              !isDirt(gx + e, gz) ||
              !isDirt(gx - e, gz) ||
              !isDirt(gx, gz + e) ||
              !isDirt(gx, gz - e)
            )
              col = mixC(col, DIRT_D, 0.45);
          } else {
            // 잔디: 홈에서 중견수 쪽으로 깎은 줄무늬 (1.5m), 가까운 곳은 풀결, 멀수록 어둡게 (점무늬로 섞음)
            const stripe = Math.floor((gx + 100.75) / 1.5) % 2;
            col = stripe ? GRASS_L : GRASS_D;
            const n = grain(0.09);
            if (n > 0.82) col = tint(col, 1.07);
            else if (n < 0.14) col = tint(col, 0.93);
            const fog = Math.min(1, t / 130) * 0.6;
            col = mixC(col, FOG, fog + (bay - 0.5) * 0.08);
            if (foul) col = tint(col, 0.9);
          }
        }
        // 홈 플레이트: 앞 (z 0 ~ −0.216) 네모, 뒤 (~ −0.432) 뾰족
        const ax = Math.abs(gx);
        if (
          gz <= 0 &&
          gz >= -PLATE &&
          ax <= PLATE / 2 &&
          (gz >= -PLATE / 2 || ax <= gz + PLATE)
        )
          col = hex('#ffffff');
        // 타석: 1.22 × 1.83m, 플레이트에서 0.152 떨어짐 (흰 분필 테두리 5cm)
        const bx0 = PLATE / 2 + 0.152;
        const inBox =
          ax >= bx0 && ax <= bx0 + 1.22 && Math.abs(gz + PLATE / 2) <= 0.915;
        const edge =
          inBox &&
          (ax - bx0 < 0.05 ||
            bx0 + 1.22 - ax < 0.05 ||
            0.915 - Math.abs(gz + PLATE / 2) < 0.05);
        if (edge) col = CHALK;
      } else {
        // 위: 방위각 (0 = 중견수)·높이각으로 펜스 → 관중석 → 하늘
        const az = Math.atan2(d[0], d[2]);
        const el = Math.atan2(d[1], Math.hypot(d[0], d[2]));
        const wallTop = elevOf(3.2, FENCE);
        const wallK = (el - elevOf(0, FENCE)) / (wallTop - elevOf(0, FENCE));
        if (wallK < 1) {
          // 실제 구장 외야 펜스 (파란 쿠션 + 실제 광고판)
          col = tex(
            wallTex,
            STADIUM_WALL.w,
            STADIUM_WALL.h,
            (az - AZ0) / (AZ1 - AZ0),
            1 - Math.max(0, wallK)
          );
        } else if (el < EL_TOP + 0.01) {
          // 실제 구장 외야 관중석 (파빌리온 지붕·간판·관중)
          crowdAt.push(y * W + x);
          col = tex(
            standTex,
            STADIUM_STANDS.w,
            STADIUM_STANDS.h,
            (az - AZ0) / (AZ1 - AZ0),
            1 - (el - wallTop) / (EL_TOP - wallTop)
          );
        } else {
          col = hex('#8fc3ea'); // 화면 위 바깥 (하늘)
        }
      }
      // 바닥: 실제 구장 영상 그림 (게임 카메라로 옮김), 단 분필 (파울 선·타석·홈·베이스)은 게임 그대로
      const gi = groundTex[y * STADIUM_GROUND.w + x];
      fromVideo = col !== CHALK && gi !== 255;
      if (fromVideo) col = groundPal[gi];
      else if (y < 40 && d[1] >= -0.0005) fromVideo = true; // 펜스·관중석도 영상 그림
      // 원래 그림만 밤 조명: 가운데가 밝고 가장자리는 조금 어둡게 (점무늬로)
      const vx = (x - W / 2) / (W / 2);
      const vy = (y - H * 0.45) / H;
      const vig = fromVideo
        ? 1
        : 1 - 0.13 * (vx * vx + vy * vy * 0.8) + (bay - 0.5) * 0.03;
      put(x, y, tint(col, vig));
    }
  g.putImageData(img, 0, 0);
  // 관중 자리 (밝은 사람 칸만: 지붕·배터스 아이 같은 어두운 칸은 움직이지 않게)
  crowd = crowdAt
    .filter((i) => {
      const k = i * 4;
      return img.data[k] + img.data[k + 1] + img.data[k + 2] > 330;
    })
    .map((i) => [
      i % W,
      Math.floor(i / W),
      img.data[i * 4],
      img.data[i * 4 + 1],
      img.data[i * 4 + 2],
    ]);
  cache.set('stadium', { c, x: 0, y: 0 });
  return c;
}

/** 관중석 칸 [x, y, r, g, b] (stadium()이 채움) */
export let crowd: number[][] = [];

export const crowdAt: number[] = [];

/**
 * 관중이 조금씩 움직이는 느낌: 0.18초마다 관중 칸의 2%쯤을 조금 밝게·어둡게 (배경 위에 덧그림, 과하지 않게)
 */
export function drawCrowd(g: CanvasRenderingContext2D, now: number) {
  const tick = Math.floor(now / 180);
  for (let i = 0; i < crowd.length; i++) {
    const h = hash2(i, tick);
    if (h > 0.02) continue;
    const [x, y, r, gg, b] = crowd[i];
    const k = h < 0.01 ? 0.82 : 1.12;
    g.fillStyle = `rgb(${Math.min(255, r * k) | 0},${Math.min(255, gg * k) | 0},${Math.min(255, b * k) | 0})`;
    g.fillRect(x, y, 1, 1);
  }
}
