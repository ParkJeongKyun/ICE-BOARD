/*
 * 공: 구종·투구 폼마다 날아오는 길 (물리), 맞은 공이 날아가는 길, 공 그리기 (실밥 회전·그림자)
 */
import { KNUCKLE, MIDDLE, kmhOf, pitchKmh, slotOf } from '../rules/baseball';
import { project, targetOf } from './camera';
import { V, add, mul, sub } from './math';
import { OUTLINE } from '../art/palette';
import {
  PITCHER_MODE,
  RELEASE_PHASE,
  mocapPoseAt,
  poseAt,
  spriteHand,
  videoSlot,
} from './pitcher';

/* ---------- 공의 날아옴 (물리) ---------- */
/**
 * 구종마다 구속 (도착 시간은 거리 ÷ 구속, 스리쿼터 기준)과 회전으로 생기는 가속 (중력 포함, m/s²): 실제보다 휨을 키워 화면에서 확실히 구별되게
 * - 직구 (148km/h, 약 0.41초): 역회전이 띄우는 힘으로 중력이 덜 먹어 거의 일직선, 가장 빠름
 * - 커브 (118km/h, 약 0.51초): 앞으로 도는 회전이 누름 → 처음엔 높이 떠오르다 끝에서 뚝 떨어짐 (관중석까지 솟지 않게)
 * - 슬라이더 (134km/h, 약 0.45초): 옆으로 도는 회전 → 처음엔 몸쪽으로 오다가 끝에서 바깥쪽 (1루 쪽, x+)으로 크게 휨 + 조금 떨어짐
 * - 체인지업 (130km/h, 약 0.46초): 직구처럼 던지지만 느리고, 팔 쪽 (3루 쪽, x−)으로 흐르며 떨어짐 (타자 타이밍을 뺏음)
 * - 커터 (142km/h, 약 0.42초): 직구처럼 빠르다가 끝에서 살짝 글러브 쪽 (x+)으로 꺾임
 * - 스위퍼 (130km/h, 약 0.46초): 슬라이더보다 느리고 옆으로 훨씬 크게 쓸고 나감 (떨어짐은 적음)
 * - 이퓨스볼 (82km/h, 약 0.73초): 아주 느리게 높이 떠서 무지개처럼 떨어짐 (회전이 거의 없어 중력만)
 * - 포크볼 (132km/h, 약 0.45초): 직구처럼 오다가 회전이 적어 끝에서 뚝 떨어짐 (체인지업보다 세로로 크게)
 * - 투심 (145km/h, 약 0.41초): 직구만큼 빠르지만 팔 쪽 (x−)으로 흐르며 가라앉음
 * - 너클볼 (110km/h, 약 0.54초): 회전이 거의 없어 날아오는 동안 이리저리 흔들림 (흔들림은 그 공의 코스로 정해 두 화면이 같음)
 * - 스플리터 (140km/h, 약 0.43초): 포크볼보다 빠르고 덜 떨어짐 (직구와 구별이 어려움)
 * - 슬러브 (124km/h, 약 0.48초): 슬라이더와 커브 사이, 대각선으로 크게 휨
 * - 너클 커브 (124km/h, 약 0.48초): 커브보다 빠르고 세로로 더 날카롭게 뚝
 * - 파워 커브 (130km/h): 빠르고 짧게 꺾여 떨어짐 (떠오름이 작음)
 * - 슬로 커브 (104km/h): 아주 느리게 크게 떠올랐다 떨어짐 (타이밍을 뺏음)
 * - 12-6 커브 (120km/h): 옆으로 거의 안 휘고 위에서 아래로 곧게 뚝
 * - 요요 커브 (122km/h, 야마모토 요시노부): 높이 떠올랐다가 끝에서 가장 크게 떨어짐
 * - 서클 체인지업 (131km/h): 체인지업보다 팔 쪽으로 더 흐르며 가라앉음
 * - 싱커 (146km/h): 투심보다 더 가라앉음 · 슈트 (143km/h): 빠르게 팔 쪽으로 꺾임 (덜 가라앉음)
 * - 자이로 슬라이더 (136km/h): 옆으로는 덜, 아래로 날카롭게 · 스크류볼 (118km/h): 커브와 반대 (팔 쪽)로 크게 휘며 떨어짐
 * - 팜볼 (112km/h): 아주 느리고 회전이 적어 뚝 · 벌컨 체인지업 (128km/h): 떨어지며 팔 쪽으로 흐름
 * 투구 폼마다 같은 구종도 다르게 (팔 각도가 회전축을 바꿈):
 * - 오버핸드: 위에서 내리꽂음 → 세로 움직임이 큼 (직구는 덜 떨어지고, 커브·포크·체인지업은 더 떨어짐, 옆으로는 덜 휨)
 * - 스리쿼터: 비스듬히 위에서 → 세로·가로가 고루 (커브도 대각선으로)
 * - 사이드암: 옆에서 → 가로 움직임이 큼 (직구가 팔 쪽으로 흐르며 가라앉음, 슬라이더·스위퍼는 옆으로 크게 쓸고 나감)
 * - 언더핸드: 아래에서 떠오르듯 → 직구·커터·스위퍼가 떠오르고, 커브는 위로 휘어 오르는 듯, 옆으로 흐름
 * (오른손 투수 기준: 왼손 투수는 좌우가 반대 → x를 뒤집음)
 */
/** 폼 × 구종 가속 (직구 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 이퓨스볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브 · 파워 커브 · 슬로 커브 · 12-6 커브 · 요요 커브 · 서클 체인지업 · 싱커 · 슈트 · 자이로 슬라이더 · 스크류볼 · 팜볼 · 벌컨 체인지업) */
export const ACC: V[][] = [
  // 오버핸드
  [
    [0, -2.2, 0],
    [0.5, -17, 0],
    [10, -15, 0],
    [-4, -14, 0],
    [3, -8, 0],
    [19, -10, 0],
    [0, -10, 0],
    [0, -20, 0],
    [-5, -6, 0],
    [0, -9, 0],
    [-1, -15, 0],
    [6, -16, 0],
    [0, -22, 0],
    [1, -19, 0],
    [0.5, -13, 0],
    [0, -20, 0],
    [0.5, -24, 0],
    [-6, -15, 0],
    [-6, -11, 0],
    [-8, -5, 0],
    [3, -17, 0],
    [-9, -16, 0],
    [-1, -19, 0],
    [-4, -18, 0],
  ],
  // 스리쿼터
  [
    [-5, -3.8, 0],
    [6, -13, 0],
    [16, -11, 0],
    [-8, -11, 0],
    [8, -4, 0],
    [27, -6, 0],
    [2, -10, 0],
    [-3, -16, 0],
    [-10, -7, 0],
    [0, -9, 0],
    [-5, -12, 0],
    [11, -14, 0],
    [3, -19, 0],
    [6, -16, 0],
    [5, -11, 0],
    [1.5, -19, 0],
    [3, -21, 0],
    [-11, -12, 0],
    [-12, -11, 0],
    [-14, -5, 0],
    [6, -15, 0],
    [-15, -13, 0],
    [-3, -17, 0],
    [-7, -15, 0],
  ],
  // 사이드암
  [
    [-8, -6.5, 0],
    [13, -7, 0],
    [22, -5, 0],
    [-13, -8, 0],
    [12, -1.5, 0],
    [33, -2.5, 0],
    [2.5, -9, 0],
    [-6, -13, 0],
    [-14, -9, 0],
    [0, -9, 0],
    [-6, -11, 0],
    [17, -10, 0],
    [8, -15, 0],
    [13, -9, 0],
    [11, -5, 0],
    [5, -14, 0],
    [9, -16, 0],
    [-16, -10, 0],
    [-16, -12, 0],
    [-18, -6, 0],
    [11, -11, 0],
    [-19, -9, 0],
    [-5, -14, 0],
    [-10, -12, 0],
  ],
  // 언더핸드
  [
    [-6, 1.5, 0],
    [8, 2.5, 0],
    [17, -1, 0],
    [-11, -5, 0],
    [9, 2, 0],
    [27, 2.5, 0],
    [2, -8, 0],
    [-7, -10, 0],
    [-12, -3, 0],
    [0, -8, 0],
    [-6, -8, 0],
    [13, -2, 0],
    [6, -3, 0],
    [9, 0, 0],
    [7, 3, 0],
    [3, -4, 0],
    [5, -6, 0],
    [-14, -6, 0],
    [-14, -7, 0],
    [-15, -1, 0],
    [8, -4, 0],
    [-16, -3, 0],
    [-5, -10, 0],
    [-9, -8, 0],
  ],
];

/** 공을 놓는 곳: 던지는 순간 투수 손 (투수판 앞 약 1.5m, 높이는 폼마다: 오버핸드 가장 높게 · 스리쿼터 약 1.85m · 사이드암 옆으로 넓게 · 언더핸드 낮게), 왼손 투수는 좌우 반대 */
export const released: (V | undefined)[] = [];

export const releasePoint = (hand = 0, slot = 0): V => {
  const r = (released[slot] ??=
    PITCHER_MODE === 'mocap'
      ? mocapPoseAt(RELEASE_PHASE).haR
      : videoSlot(slot)
        ? spriteHand(slot)
        : poseAt(RELEASE_PHASE, slot).haR);
  return hand ? [-r[0], r[1], r[2]] : r;
};

/**
 * 날아오는 시간 (초): 놓는 곳에서 홈 (존 한가운데)까지 거리 ÷ 화면에 보이는 구속 (표시와 실제 빠르기가 같게)
 * 휘는 정도 (가속)는 같아서, 빠르면 덜 휘고 느리면 더 휨
 */
export function flightTime(kmh: number, slot = 0) {
  const from = releasePoint(0, slot);
  const to = targetOf(MIDDLE);
  return Math.hypot(...sub(to, from)) / (kmh / 3.6);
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
  T ??= flightTime(kmhOf(type, 2, slot), slot);
  const acc = ACC[slot][type];
  const a: V = hand ? [-acc[0], acc[1], acc[2]] : acc;
  const to = targetOf(zone);
  const from = releasePoint(hand, slot);
  const v0 = mul(sub(sub(to, from), mul(a, 0.5 * T * T)), 1 / T);
  const p = add(add(from, mul(v0, t)), mul(a, 0.5 * t * t));
  if (type !== KNUCKLE) return p;
  // 너클볼: 가운데쯤에서 가장 크게 흔들리고 처음·끝 (손·목표)은 그대로, 흔들림의 결은 코스로 정함
  // 손을 떠날 때·도착할 때는 흔들림이 부드럽게 0에서 시작·끝 (sin²): 손에서 곧게 나왔다가 날아오며 흔들림
  const u = Math.max(0, Math.min(1, t / T));
  const env = Math.sin(Math.PI * u) ** 2;
  const ph = (zone * 0.618) % 1;
  return add(p, [
    0.2 * env * Math.sin(2 * Math.PI * (1.7 * u + ph)),
    0.15 * env * Math.sin(2 * Math.PI * (2.3 * u + ph * 0.7 + 0.25)),
    0,
  ]);
}

/* ---------- 타구 (맞은 공이 날아감) ---------- */
/** 타구 길 한 점의 간격 (초) */
export const PATH_DT = 1 / 60;

/**
 * 맞은 공이 날아가는 길 (PATH_DT마다 3D 자리, 맞은 자리에서 시작): 엔진이 정한 타구 속도·발사각·방향·비거리 그대로
 * - 뜬 공: 비거리 (dist)에 떨어지도록 포물선 (공기 저항을 줄인 중력으로 맞춤), 그 뒤 튀고 굴러감
 * - 땅볼: 바로 땅에 닿아 낮게 튀며 굴러가다 멈춤 (세게 맞을수록 멀리)
 * - 방향: 오른손 타자의 당겨치기 (+)는 3루 쪽 (x−), 왼손은 거울
 * - 아웃이면 잡힌 곳에서 멈춤 (수비수는 안 그리지만 결과와 맞게): 뜬 공 ('air')은 땅에 닿기 직전, 땅볼 ('ground')은 내야 끝 (35m)
 * - 굴러가는 공은 펜스 (fence: 방향 → 거리)에서 멈춤
 */
export function battedPath(
  b: { ev: number; la: number; spray: number; dist: number },
  hand: number,
  from: V,
  caught: 'air' | 'ground' | 'pitcher' | null = null,
  fence?: (spray: number) => number
): V[] {
  const sp = b.ev / 3.6;
  const la = (b.la * Math.PI) / 180;
  const side = hand === 1 ? 1 : -1;
  const th = (b.spray * Math.PI) / 180;
  const horiz = sp * Math.cos(la);
  let vx = horiz * Math.sin(th) * side;
  let vz = horiz * Math.cos(th);
  let vy = sp * Math.sin(la);
  // 뜬 공은 비거리에 맞춘 중력 (v² sin2θ / 거리), 땅볼·낮은 공은 보통 중력
  const range = (horiz * 2 * vy) / 9.8;
  const g = b.la > 5 && b.dist > 0 && range > 0 ? (9.8 * range) / b.dist : 9.8;
  let [x, y, z] = from;
  let landed = false;
  const out: V[] = [];
  for (let i = 0; i < 300; i++) {
    out.push([x, y, z]);
    x += vx * PATH_DT;
    z += vz * PATH_DT;
    vy -= g * PATH_DT;
    y += vy * PATH_DT;
    // 잡힌 공: 뜬 공은 땅에 닿기 직전, 땅볼은 내야 끝에서
    if (caught === 'air' && y <= 0.3 && vy < 0) break;
    if (caught === 'ground' && Math.hypot(x, z) >= 35) break;
    // 투수 앞 직선타: 마운드 (18.4m) 바로 앞에서 투수가 잡음
    if (caught === 'pitcher' && Math.hypot(x, z) >= 17) break;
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
