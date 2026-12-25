/*
 * 공: 구종·투구 폼마다 날아오는 길 (물리), 맞은 공이 날아가는 길, 공 그리기 (실밥 회전·그림자)
 */
import {
  KNUCKLE,
  MIDDLE,
  fieldAngle,
  kmhOf,
  pitchKmh,
  slotOf,
} from '../rules/baseball';
import { project, targetOf } from './camera';
import { V, add, mul, sub } from './math';
import { ACC } from '../rules/breaks';
import { AIR_DT, GRAVITY, flyPath } from '../rules/air';
import { OUTLINE } from '../art/palette';
import { RELEASE_PHASE, poseAt, spriteHand, videoSlot } from './pitcher';

/* ---------- 공의 날아옴 (물리) ---------- */
/** 구종별 움직임 표는 판정도 같이 써서 규칙 쪽 (rules/breaks.ts)에 있음 */

/** 공을 놓는 곳: 던지는 순간 투수 손 (투수판 앞 약 1.5m, 높이는 폼마다: 오버핸드 가장 높게 · 스리쿼터 약 1.85m · 사이드암 옆으로 넓게 · 언더핸드 낮게), 왼손 투수는 좌우 반대 */
export const released: (V | undefined)[] = [];

export const releasePoint = (hand = 0, slot = 0): V => {
  const r = (released[slot] ??= videoSlot(slot)
    ? spriteHand(slot)
    : poseAt(RELEASE_PHASE, slot).haR);
  return hand ? [-r[0], r[1], r[2]] : r;
};

/**
 * 공기 저항으로 홈에 닿을 때까지 줄어드는 빠르기 (몫): 실제 투구는 놓을 때보다 홈에서 7~8% 느림 (Statcast 구속은 놓을 때 빠르기)
 */
export const PITCH_SLOW = 0.08;

/**
 * 날아오는 시간 (초): 놓는 곳에서 홈 (존 한가운데)까지 거리 ÷ 평균 빠르기 (표시 구속은 놓을 때 빠르기, 고르게 느려져 평균은 4% 느림)
 * 휘는 정도 (가속)는 같아서, 빠르면 덜 휘고 느리면 더 휨
 */
export function flightTime(kmh: number, slot = 0) {
  const from = releasePoint(0, slot);
  const to = targetOf(MIDDLE);
  return Math.hypot(...sub(to, from)) / ((kmh / 3.6) * (1 - PITCH_SLOW / 2));
}

/** 투구 하나가 날아오는 시간 (초): 구종·구속·투구 폼 그대로 */
export const flightOf = (pitch: number) =>
  flightTime(pitchKmh(pitch), slotOf(pitch));

/** t초 뒤 공 자리 (목표에 정확히 닿게 처음 속도를 거꾸로 구함), T: 날아오는 시간 (없으면 그 구종·폼의 가운데 구속) */
export function pitchAt(
  type: number,
  zone: number,
  t: number,
  T?: number,
  hand = 0,
  slot = 0
): V {
  const T0 = flightTime(kmhOf(type, 2, slot), slot);
  T ??= T0;
  // 회전이 만드는 힘은 빠르기의 제곱에 비례: 표의 가속 (가운데 구속)에서 중력을 뺀 몫을 (빠르기 비)²만큼
  //  → 같은 구종이면 빠르든 느리든 휘는 양은 거의 같음 (실제처럼), 중력만큼 떨어지는 것은 느릴수록 더
  const k = (T0 / T) ** 2;
  const acc = ACC[slot][type];
  const spin: V = [acc[0] * k, (acc[1] + GRAVITY) * k - GRAVITY, acc[2] * k];
  const a: V = hand ? [-spin[0], spin[1], spin[2]] : spin;
  const to = targetOf(zone);
  const from = releasePoint(hand, slot);
  // 공기 저항: 날아가는 쪽 반대로 고르게 느려짐 (놓을 때 빠르기의 PITCH_SLOW만큼 홈에서 느림): 처음엔 빨리, 홈 앞에선 조금 느리게 다가옴
  // 옆·위아래 가속 (표)은 Statcast 측정값이라 공기 저항의 옆·위아래 몫이 이미 들어 있음: 여기서는 앞쪽 (z)으로만 더함 (두 번 세지 않게)
  const d = sub(to, from);
  const len = Math.hypot(...d);
  const vStart = len / T / (1 - PITCH_SLOW / 2);
  const a2 = add(a, [0, 0, (d[2] * -(PITCH_SLOW * vStart)) / T / len]);
  const v0 = mul(sub(d, mul(a2, 0.5 * T * T)), 1 / T);
  const p = add(add(from, mul(v0, t)), mul(a2, 0.5 * t * t));
  if (type !== KNUCKLE) return p;
  // 너클볼: 회전이 거의 없어 실밥 위치에 따라 힘이 바뀌며 한두 번 부드럽게 비틀거림 (실제 측정으로 몇 cm~10cm쯤)
  // 손에서는 곧게 나와 뒤로 갈수록 (공이 느려질수록) 크게, 날아오는 길의 2/3쯤에서 가장 크고 끝 (목표)에서는 다시 0
  // 흔들림의 쪽·결은 그 공의 코스로 정함 (두 화면이 같음)
  const u = Math.max(0, Math.min(1, t / T));
  const env = 6.75 * u * u * (1 - u);
  const ph = (zone * 0.618) % 1;
  return add(p, [
    0.08 * env * Math.sin(2 * Math.PI * (0.75 * u + ph)),
    0.06 * env * Math.sin(2 * Math.PI * (0.5 * u + ph * 0.7 + 0.25)),
    0,
  ]);
}

/* ---------- 타구 (맞은 공이 날아감) ---------- */
/** 타구 길 한 점의 간격 (초) */
export const PATH_DT = 1 / 60;

/**
 * 맞은 공이 날아가는 길 (PATH_DT마다 3D 자리, 맞은 자리에서 시작): 엔진이 정한 타구 속도·발사각·방향·비거리 그대로
 * - 뜬 공: 판정과 같은 실제 비행 (공기 저항·역회전, rules/air)으로 비거리에 떨어짐 (높이 올라갔다 가파르게), 그 뒤 튀고 굴러감
 * - 땅볼: 바로 땅에 닿아 낮게 튀며 굴러가다 멈춤 (세게 맞을수록 멀리)
 * - 방향: 오른손 타자의 당겨치기 (+)는 3루 쪽 (x−), 왼손은 거울
 * - 아웃이면 잡힌 곳에서 멈춤 (수비수는 안 그리지만 결과와 맞게, 규칙의 수비 자리 FIELDERS): 뜬 공 ('air')은 땅에 닿기 직전
 *   (내야수가 잡은 낮은 직선타는 그 내야수 자리), 땅볼 ('ground')은 잡은 내야수 자리 (b.at, 없으면 내야 끝 35m)
 * - 굴러가는 공은 펜스 (fence: 방향 → 거리)에서 멈춤
 */
export function battedPath(
  b: { ev: number; la: number; spray: number; dist: number; at?: number },
  hand: number,
  from: V,
  caught: 'air' | 'ground' | 'pitcher' | null = null,
  fence?: (spray: number) => number
): V[] {
  const sp = b.ev / 3.6;
  const la = (b.la * Math.PI) / 180;
  // 구장 각도 (+ 1루 쪽, 규칙과 같게): 우타가 당기면 3루 쪽
  const th = (fieldAngle(b.spray, hand) * Math.PI) / 180;
  const dx = Math.sin(th);
  const dz = Math.cos(th);
  const horiz = sp * Math.cos(la);
  let vx = horiz * dx;
  let vz = horiz * dz;
  // 땅볼 (판정과 같게 10° 아래): 바로 앞 땅에 꽂혀 튀며 굴러감 (공중으로 날아가 내야수 머리 높이에서 잡히지 않게)
  let vy = b.la < 10 ? Math.min(sp * Math.sin(la), 2) : sp * Math.sin(la);
  let [x, y, z] = from;
  let landed = false;
  const out: V[] = [];
  // 잡힌 공인지 (true면 여기서 멈춤)
  const stopped = () =>
    // 뜬 공은 땅에 닿기 직전
    (caught === 'air' && y <= 0.3 && vy < 0) ||
    // 내야수가 지나가는 직선타를 잡음 (떨어지는 곳보다 앞)
    (caught === 'air' &&
      b.at !== undefined &&
      b.at < b.dist - 1 &&
      Math.hypot(x, z) >= b.at) ||
    (caught === 'ground' && Math.hypot(x, z) >= (b.at ?? 35)) ||
    // 투수 앞 직선타: 마운드 (18.4m) 바로 앞에서 투수가 잡음
    (caught === 'pitcher' && Math.hypot(x, z) >= 17);
  // 뜬 공: 실제 비행을 그대로 따라감 (AIR_DT 두 칸이 PATH_DT 한 칸)
  // (판정과 같게 10° 아래는 땅볼: 바로 튀며 굴러감)
  if (b.la >= 10 && b.dist > 0) {
    const air = flyPath(b.ev, b.la, b.dist, from[1]);
    const step = Math.round(PATH_DT / AIR_DT);
    for (let i = 0; i + step < air.length; i += step) {
      x = from[0] + air[i][0] * dx;
      z = from[2] + air[i][0] * dz;
      y = air[i][1];
      vy = (air[i + step][1] - y) / PATH_DT;
      out.push([x, y, z]);
      if (stopped() || Math.hypot(x, z) > 170) return out;
    }
    // 땅에 닿을 때의 빠르기로 이어서 튀고 굴러감
    const n = air.length - 1;
    const h = (air[n][0] - air[n - 1][0]) / AIR_DT;
    vx = h * dx;
    vz = h * dz;
    vy = (air[n][1] - air[n - 1][1]) / AIR_DT;
  }
  for (let i = 0; i < 300; i++) {
    out.push([x, y, z]);
    x += vx * PATH_DT;
    z += vz * PATH_DT;
    vy -= GRAVITY * PATH_DT;
    y += vy * PATH_DT;
    if (stopped()) break;
    // 땅에 닿은 뒤 굴러가는 공은 펜스 앞에서 멈춤 (넘어가는 건 날아가는 공만)
    if (fence && landed && Math.hypot(x, z) >= fence(b.spray)) break;
    if (y <= 0) {
      // 땅에 닿음: 튀고 (반발 0.4), 마찰로 느려짐
      landed = true;
      y = 0;
      vy = Math.abs(vy) > 1.2 ? -vy * 0.4 : 0;
      const f =
        vy === 0
          ? Math.max(0, 1 - (6 * PATH_DT) / Math.max(0.5, Math.hypot(vx, vz)))
          : 0.72;
      vx *= f;
      vz *= f;
      if (Math.hypot(vx, vz) < 0.3 && vy === 0) break;
    }
    // 관중석 너머로 사라지면 그만
    if (Math.hypot(x, z) > 170) break;
  }
  return out;
}

/* ---------- 공 ---------- */
/**
 * 공 (화면 반지름 r): 빛 받은 명암 + 회전하는 실밥 (spin: 0 역회전 (직구·체인지업) · 1 앞회전 (커브) · 2 옆회전 (슬라이더·커터), a: 돈 각)
 */
export function drawBall(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin = -1,
  a = 0
) {
  const R = Math.max(0.8, r);
  const x0 = Math.floor(x - R - 1);
  const y0 = Math.floor(y - R - 1);
  const n = Math.ceil(R * 2 + 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = x0 + i + 0.5 - x;
      const dy = y0 + j + 0.5 - y;
      const d2 = dx * dx + dy * dy;
      if (d2 > (R + 0.9) * (R + 0.9)) continue;
      if (d2 > R * R) {
        g.fillStyle = OUTLINE;
        g.fillRect(x0 + i, y0 + j, 1, 1);
        continue;
      }
      const nz = Math.sqrt(Math.max(0, 1 - d2 / (R * R)));
      const nx = dx / R;
      const ny = dy / R;
      const lam = Math.max(0, -nx * 0.55 - ny * 0.6 + nz * 0.58);
      let col =
        lam > 0.75
          ? '#ffffff'
          : lam > 0.45
            ? '#e8f2fa'
            : lam > 0.2
              ? '#c4d6e8'
              : '#93aac4';
      if (R > 2.4 && spin >= 0) {
        // 실밥: 공 표면의 두 곡선 (회전 축에 따라 돌아감)
        let u: number;
        if (spin === 2) u = Math.atan2(ny, nz) + a;
        else
          u =
            Math.atan2(nx, nz) * 0 +
            Math.atan2(ny * (spin === 0 ? -1 : 1), nz) +
            a;
        const v = spin === 2 ? nx : nx;
        const seam = Math.abs(Math.sin(u * 2) * 0.55 - v);
        if (seam < 0.12 && nz > 0.2) col = (i + j) % 2 ? '#e04050' : '#b02a3c';
      }
      g.fillStyle = col;
      g.fillRect(x0 + i, y0 + j, 1, 1);
    }
}

/** 땅 그림자 (공 바로 아래 땅) */
export function shadowOf(p: V) {
  const s = project([p[0], 0, p[2]]);
  return { x: s.x, y: s.y, w: Math.max(2, 0.08 * s.s) };
}
