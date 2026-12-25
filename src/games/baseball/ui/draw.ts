/*
 * 야구 판 캔버스 그리기: 존·날아오는 공·타구, 오른쪽 아래 작은 구장 지도
 */
import {
  gridRow,
  gridCol,
  scatterReach,
  GRID,
  fenceAt,
  slotOf,
  throwHandOf,
  typeOf,
  zoneOf,
  speedOf,
  MAX_EFFORT,
} from '../rules/baseball';
import {
  flightOf,
  H,
  W,
  ZONE,
  PATH_DT,
  cellX,
  cellY,
  drawBall,
  pitchAt,
  project,
  shadowOf,
  targetOf,
  OUTER,
} from '../scene';
import type { V } from '../scene';
import { loadTracer } from '../../../app/store';
import { Anim, MAP, Mark, SPIN, SPIN_MS, batReach } from './common';

/** 9×9 칸 경계 (화면 점): x는 칸 0 왼쪽 ~ 칸 8 오른쪽 끝, y는 줄 0 위 ~ 줄 8 아래 끝 */
function gridLines() {
  const cw = cellX(1) - cellX(0);
  const ch = cellY(0) - cellY(1);
  const xs = Array.from({ length: GRID + 1 }, (_, i) =>
    Math.round(project([-OUTER.x + i * cw, ZONE.y0, ZONE.z]).x)
  );
  const ys = Array.from({ length: GRID + 1 }, (_, i) =>
    Math.round(project([0, OUTER.y1 - i * ch, ZONE.z]).y)
  );
  const rect = (c0: number, r0: number, c1: number, r1: number) => ({
    x: xs[c0],
    y: ys[r0],
    w: xs[c1] - xs[c0],
    h: ys[r1] - ys[r0],
  });
  return { xs, ys, rect };
}

/** 칸 하나의 화면 자리 (캔버스 점) */
export function cellRect(zone: number) {
  const c = gridCol(zone);
  const r = gridRow(zone);
  return gridLines().rect(c, r, c + 1, r + 1);
}

/**
 * 빗나갈 범위 (조준 모서리가 움직이는 동안): 크게 어긋나기 전 (빨강 전)까지, 지금 멈추면 공이 갈 수 있는
 * 노린 칸의 이웃 칸을 옅게 (판정 scatterReach와 같은 거리: 구종마다 다르고, 너클볼은 초록에서도 1~2칸)
 */
export function drawReach(
  g: CanvasRenderingContext2D,
  pick: number,
  miss: number,
  type: number,
  effort = false
) {
  // 크게 어긋나면 (빨강) 이웃 칸 표시는 그만 (어디든 갈 수 있음), 구종마다 빗나가는 거리는 판정 (scatterReach)과 같게 (전력투구면 더 넓게)
  const { reach } = scatterReach(miss, type, effort);
  if (pick < 0 || reach === 0 || miss >= 0.35) return;
  const { rect } = gridLines();
  const c = gridCol(pick);
  const r = gridRow(pick);
  const n = Math.ceil(reach);
  g.fillStyle = 'rgba(255, 211, 107, 0.16)';
  for (let dr = -n; dr <= n; dr++)
    for (let dc = -n; dc <= n; dc++) {
      if ((dr === 0 && dc === 0) || Math.hypot(dr, dc) > reach + 0.3) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= GRID || cc >= GRID) continue;
      const box = rect(cc, rr, cc + 1, rr + 1);
      g.fillRect(box.x + 1, box.y + 1, box.w - 1, box.h - 1);
    }
}

export function drawZone(
  g: CanvasRenderingContext2D,
  pick: number,
  aim: number,
  /** 번트 자세: 닿는 곳이 위아래 두 줄·좌우 세 칸 (배트를 눕혀 댐), 한 줄·두 칸 안이면 대개 굴림 */
  bunt = false,
  /** 타자 손 (0 우타 · 1 좌타): 배트 끝 쪽 (우타는 오른쪽)으로 한 칸 더 김 */
  hand = 0
) {
  const { xs, ys, rect } = gridLines();
  const all = rect(0, 0, GRID, GRID);
  const zone = rect(2, 2, 7, 7);
  // 바깥 볼 칸까지 옅은 칸 줄 (던지거나 칠 때만)
  if (pick >= 0 || aim >= 0) {
    g.fillStyle = 'rgba(200, 240, 255, 0.06)';
    g.fillRect(all.x, all.y, all.w, all.h);
    g.fillStyle = 'rgba(235, 248, 255, 0.13)';
    for (const x of xs) g.fillRect(x, all.y, 1, all.h);
    for (const y of ys) g.fillRect(all.x, y, all.w, 1);
  }
  g.fillStyle = 'rgba(200, 240, 255, 0.10)';
  g.fillRect(zone.x, zone.y, zone.w, zone.h);
  // 배트가 맞힐 수 있는 곳 (batReach: batted와 같게), 옅음 → 진함
  if (aim >= 0)
    for (const b of batReach(aim, hand, bunt)) {
      const box = rect(b.c0, b.r0, b.c1, b.r1);
      g.fillStyle = `rgba(255, 226, 122, ${(bunt ? [0.06, 0.14, 0.32] : [0.06, 0.12, 0.32])[b.level]})`;
      g.fillRect(box.x, box.y, box.w, box.h);
    }
  // 존 테두리 (진하게) + 존 안 칸 줄
  g.fillStyle = 'rgba(235, 248, 255, 0.75)';
  g.fillRect(zone.x, zone.y, zone.w, 1);
  g.fillRect(zone.x, zone.y + zone.h - 1, zone.w, 1);
  g.fillRect(zone.x, zone.y, 1, zone.h);
  g.fillRect(zone.x + zone.w - 1, zone.y, 1, zone.h);
  g.fillStyle = 'rgba(235, 248, 255, 0.2)';
  for (let k = 3; k < 7; k++) {
    g.fillRect(xs[k], zone.y, 1, zone.h);
    g.fillRect(zone.x, ys[k], zone.w, 1);
  }
  // 배트 막대 (배트가 지나는 줄) 테두리: 흙·잔디 위에서도 막대가 또렷하게 (존 줄보다 위에)
  if (aim >= 0) {
    const b = batReach(aim, hand, bunt)[2];
    const box = rect(b.c0, b.r0, b.c1, b.r1);
    g.fillStyle = 'rgba(255, 226, 122, 0.85)';
    g.fillRect(box.x, box.y, box.w, 1);
    g.fillRect(box.x, box.y + box.h - 1, box.w, 1);
    g.fillRect(box.x, box.y, 1, box.h);
    g.fillRect(box.x + box.w - 1, box.y, 1, box.h);
  }
  // 노린 칸 표시 (조준점·모서리)는 화면 위에 따로 (parts.tsx AimMark)
}

/** 투구 궤적이 존에 닿은 뒤 남는 시간 (ms) */
const TRACER_MS = 800;

/** 투구 궤적: 공 길의 점들을 1점 굵기 선으로 이음 (도트 그림처럼, 홈 가까이 빨라져도 끊기지 않게), 멀리서도 보이게 하늘색 */
function drawTracer(
  g: CanvasRenderingContext2D,
  at: (k: number) => V,
  upTo: number,
  fade: number,
  fire = false
) {
  // 전력투구는 빨간 궤적
  g.fillStyle = fire
    ? `rgba(255, 90, 60, ${(0.85 * fade).toFixed(3)})`
    : `rgba(111, 233, 255, ${(0.75 * fade).toFixed(3)})`;
  const n = Math.max(1, Math.ceil(upTo * 40));
  const seen = new Set<number>();
  let prev = project(at(0));
  for (let k = 1; k <= n; k++) {
    const q = project(at((upTo * k) / n));
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(q.x - prev.x), Math.abs(q.y - prev.y)))
    );
    for (let i = 0; i < steps; i++) {
      const x = Math.round(prev.x + ((q.x - prev.x) * i) / steps);
      const y = Math.round(prev.y + ((q.y - prev.y) * i) / steps);
      // 같은 점은 한 번만 (겹쳐 칠하면 그 점만 진해짐)
      if (seen.has(y * 1000 + x)) continue;
      seen.add(y * 1000 + x);
      g.fillRect(x, y, 1, 1);
    }
    prev = q;
  }
}

/** 지금 승부 그리기: 날아오는 공 (그림자·잔상·회전하는 실밥) · 결과 (날아가는 공·미트) */
export function drawPlay(g: CanvasRenderingContext2D, a: Anim, now: number) {
  const type = typeOf(a.pitch);
  const zone = zoneOf(a.pitch);
  const T = flightOf(a.pitch);
  const flight = T * 1000;
  const t = (now - a.release) / flight;
  const hitAt = a.release + flight;
  if (t < 0) return;
  const hand = throwHandOf(a.pitch);
  const slot = slotOf(a.pitch);
  const at = (k: number) =>
    pitchAt(type, zone, Math.min(1, k) * T, T, hand, slot);
  // 투구 궤적 (설정에서 켜면): 놓은 곳부터 지금 공까지 지나온 길을 선으로, 존에 닿은 뒤 0.8초 동안 옅어지며 남음
  // (같은 칸으로 들어와도 커브는 위로 솟았다 떨어지고 슬라이더는 옆으로 꺾이는 모양이 보이게)
  const fade = t <= 1 ? 1 : 1 - (now - hitAt) / TRACER_MS;
  // 전력투구 빨간 궤적은 내가 던진 공만 (상대 공은 닿은 뒤 구속 표시로만)
  const fire = !!a.mine && speedOf(a.pitch) === MAX_EFFORT;
  if (fade > 0 && loadTracer()) drawTracer(g, at, Math.min(1, t), fade, fire);
  if (t <= 1 || !a.outcome) {
    if (t > 1.35) return;
    const p3 = at(t);
    const p = project(p3);
    const sh = shadowOf(p3);
    g.fillStyle = 'rgba(30, 60, 100, 0.35)';
    g.fillRect(
      Math.round(sh.x - sh.w / 2),
      Math.round(sh.y),
      Math.round(sh.w),
      1
    );
    // 잔상: 지나온 길 (구종마다 다른 궤적이 보이게, 멀리 있을 때도 눈에 띄게)
    for (let k = 1; k <= 7; k++) {
      const q = project(at(Math.max(0, t - k * 0.035)));
      g.fillStyle = `rgba(255, 255, 255, ${0.42 - k * 0.05})`;
      const r = Math.max(0.8, 0.037 * q.s * 0.75);
      g.fillRect(
        Math.round(q.x - r),
        Math.round(q.y - r),
        Math.round(r * 2),
        Math.round(r * 2)
      );
    }
    // 실밥 회전: 직구는 빠른 역회전, 커브는 앞회전, 슬라이더는 옆회전
    // 멀리 (투수 쪽)서도 보이게 최소 크기·조금 크게
    drawBall(
      g,
      p.x,
      p.y,
      Math.max(1.6, 0.037 * p.s * 1.15),
      SPIN[type],
      (now - a.release) / SPIN_MS[type]
    );
    return;
  }
  const from = targetOf(zone);
  const path = a.path;
  const dt = (now - hitAt) / 1000;
  if (path) {
    // 맞는 순간 번쩍
    if (dt < 0.12) {
      const c = project(from);
      g.fillStyle = 'rgba(255, 246, 208, 0.9)';
      for (let i = 0; i < 10; i++) {
        const an = (i / 10) * Math.PI * 2;
        g.fillRect(
          Math.round(c.x + Math.cos(an) * 9),
          Math.round(c.y + Math.sin(an) * 9),
          2,
          2
        );
      }
    }
    // 계산된 길을 따라 (멈추거나 멀리 사라진 뒤엔 잠깐 두었다가 지움)
    const i = Math.floor(dt / PATH_DT);
    if (i < path.length + 60) {
      const p3 = path[Math.min(i, path.length - 1)];
      const p = project(p3);
      const sh = shadowOf(p3);
      g.fillStyle = 'rgba(30, 60, 100, 0.3)';
      g.fillRect(
        Math.round(sh.x - sh.w / 2),
        Math.round(sh.y),
        Math.round(sh.w),
        1
      );
      if (p.z > 0.5) drawBall(g, p.x, p.y, 0.037 * p.s, 0, dt * 40);
    }
  } else if (a.wild && dt < 1.1) {
    // 포수가 놓침: 빈 미트, 공은 미트에 맞고 옆·아래로 튀어 뒤로 빠짐 (바닥에 한 번 튐)
    const c = project(from);
    const R = 0.13 * c.s;
    g.fillStyle = '#3a2210';
    g.beginPath();
    g.arc(c.x, c.y + 1, R + 1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8a5a32';
    g.beginPath();
    g.arc(c.x, c.y + 1, R, 0, Math.PI * 2);
    g.fill();
    const side = gridCol(zone) < GRID / 2 ? -1 : 1;
    const bounce = Math.abs(Math.sin(Math.min(1, dt / 0.55) * Math.PI)) * 14;
    drawBall(
      g,
      c.x + side * dt * 110,
      c.y + dt * 70 - bounce,
      0.037 * c.s * (1 + dt * 0.6),
      0,
      dt * 30
    );
  } else if (dt < 0.65) {
    // 포수 미트에 꽂힘: 미트 + 양옆 번쩍
    const c = project(from);
    const R = 0.13 * c.s;
    g.fillStyle = '#3a2210';
    g.beginPath();
    g.arc(c.x, c.y + 1, R + 1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8a5a32';
    g.beginPath();
    g.arc(c.x, c.y + 1, R, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#a46a3a';
    g.beginPath();
    g.arc(c.x - R * 0.3, c.y - R * 0.2, R * 0.5, 0, Math.PI * 2);
    g.fill();
    drawBall(g, c.x, c.y, 0.037 * c.s, -1);
    const r = R + 3 + Math.min(5, dt * 60);
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.fillRect(Math.round(c.x - r - 3), Math.round(c.y), 3, 1);
    g.fillRect(Math.round(c.x + r), Math.round(c.y), 3, 1);
  }
}

export function drawPlayMap(
  g: CanvasRenderingContext2D,
  a: Anim | null,
  now: number,
  marks: Mark[] | null,
  left = false
) {
  // 지금 날아가는 공 (공이 맞은 뒤부터 멈추고 잠깐 뒤까지), 없으면 -1
  const path = a?.path;
  let i = -1;
  if (a && path && a.outcome) {
    const dt = (now - a.release - flightOf(a.pitch) * 1000) / 1000;
    if (dt > 0) i = Math.floor(dt / PATH_DT);
    if (i >= path.length + 60) i = -1;
  }
  if (i < 0 && !marks) return;
  drawHitMap(g, i >= 0 ? path! : null, i, marks, now, left);
}

export function drawHitMap(
  g: CanvasRenderingContext2D,
  path: [number, number, number][] | null,
  i: number,
  marks: Mark[] | null = null,
  now = 0,
  /** 왼쪽 아래에 (좌타자일 때: 타자가 오른쪽에 서서) */
  left = false
) {
  const x0 = left ? 3 : W - MAP.w - 3;
  const y0 = H - MAP.h - 3;
  const cx = x0 + MAP.w / 2;
  const cy = y0 + MAP.h - 4;
  const at = (x: number, z: number): [number, number] => [
    cx + x * MAP.sc,
    cy - z * MAP.sc,
  ];
  g.fillStyle = 'rgba(8, 19, 41, 0.82)';
  g.fillRect(x0, y0, MAP.w, MAP.h);
  g.fillStyle = 'rgba(93, 143, 191, 0.9)';
  g.fillRect(x0, y0, MAP.w, 1);
  g.fillRect(x0, y0 + MAP.h - 1, MAP.w, 1);
  g.fillRect(x0, y0, 1, MAP.h);
  g.fillRect(x0 + MAP.w - 1, y0, 1, MAP.h);
  // 페어 지역 (홈에서 펜스까지 부채꼴)
  g.fillStyle = 'rgba(70, 120, 90, 0.55)';
  g.beginPath();
  g.moveTo(cx, cy);
  for (let a = -45; a <= 45; a += 5) {
    const r = fenceAt(a);
    const t = (a * Math.PI) / 180;
    g.lineTo(...at(Math.sin(t) * r, Math.cos(t) * r));
  }
  g.closePath();
  g.fill();
  // 펜스 (노란 홈런 라인)
  g.fillStyle = '#f2c230';
  for (let a = -45; a <= 45; a += 2) {
    const r = fenceAt(a);
    const t = (a * Math.PI) / 180;
    const [px, py] = at(Math.sin(t) * r, Math.cos(t) * r);
    g.fillRect(Math.round(px), Math.round(py), 1, 1);
  }
  // 내야 (베이스 사이 27.4m)
  g.fillStyle = 'rgba(200, 170, 120, 0.8)';
  const d = 27.4 / Math.SQRT2;
  g.beginPath();
  g.moveTo(...at(0, 0));
  g.lineTo(...at(d, d));
  g.lineTo(...at(0, 2 * d));
  g.lineTo(...at(-d, d));
  g.closePath();
  g.fill();
  // 홈런더비: 이 라운드에 친 공이 날아간 길과 떨어진 자리 (홈런은 노랗게, 아닌 공은 옅게)
  for (const m of marks ?? []) {
    if (m.at > now) continue;
    // 지나온 길 (옅게, 홈런은 노랗게)
    g.fillStyle = m.homer
      ? 'rgba(255, 211, 107, 0.4)'
      : 'rgba(255, 255, 255, 0.22)';
    for (const [x, z] of m.path) {
      const [px, py] = at(x, z);
      if (px > x0 && px < x0 + MAP.w - 1 && py > y0 && py < y0 + MAP.h - 1)
        g.fillRect(Math.round(px), Math.round(py), 1, 1);
    }
    // 떨어진 자리: 지도보다 멀리 간 홈런은 지도 가장자리에 (방향은 그대로)
    const [ex, ez] = m.path[m.path.length - 1];
    const [mx, my] = at(ex, ez);
    const px = Math.max(x0 + 1, Math.min(x0 + MAP.w - 3, Math.round(mx)));
    const py = Math.max(y0 + 1, Math.min(y0 + MAP.h - 3, Math.round(my)));
    g.fillStyle = m.homer ? '#ffd36b' : 'rgba(255, 255, 255, 0.6)';
    g.fillRect(px, py, m.homer ? 2 : 1, m.homer ? 2 : 1);
  }
  if (!path) return;
  // 지나온 길 (옅은 점)과 지금 공 (높을수록 크게, 그 아래 그림자)
  const n = Math.min(i, path.length - 1);
  g.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let k = 0; k < n; k += 4) {
    const [px, py] = at(path[k][0], path[k][2]);
    if (px > x0 && px < x0 + MAP.w && py > y0 && py < y0 + MAP.h)
      g.fillRect(Math.round(px), Math.round(py), 1, 1);
  }
  const [bx, by, bz] = path[n];
  const [px, py] = at(bx, bz);
  if (px > x0 && px < x0 + MAP.w && py > y0 && py < y0 + MAP.h) {
    if (i >= path.length) {
      // 멈춘 자리
      g.fillStyle = '#ffe27a';
      for (let k = -2; k <= 2; k++) {
        g.fillRect(Math.round(px + k), Math.round(py + k), 1, 1);
        g.fillRect(Math.round(px + k), Math.round(py - k), 1, 1);
      }
    } else {
      const r = 1 + Math.min(2, by / 12);
      g.fillStyle = 'rgba(0, 0, 0, 0.5)';
      g.fillRect(Math.round(px), Math.round(py + 1), 2, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(
        Math.round(px - r / 2),
        Math.round(py - r / 2 - by * 0.08),
        Math.ceil(r),
        Math.ceil(r)
      );
    }
  }
}
