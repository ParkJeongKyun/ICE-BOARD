/*
 * 야구 판 캔버스 그리기: 존·날아오는 공·타구, 오른쪽 아래 작은 구장 지도
 */
import {
  GREEN,
  GRID,
  fenceAt,
  slotOf,
  throwHandOf,
  typeOf,
  zoneOf,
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
import { Anim, MAP, Mark, SPIN, SPIN_MS } from './common';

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
  const c = zone % GRID;
  const r = Math.floor(zone / GRID);
  return gridLines().rect(c, r, c + 1, r + 1);
}

/**
 * 빗나갈 범위 (조준 모서리가 움직이는 동안): 초록 근처 (노란 단계)에서만, 지금 멈추면 공이 갈 수 있는
 * 노린 칸의 이웃 칸을 옅게 (scatter와 같은 거리, 최대 한 칸 반)
 */
export function drawReach(
  g: CanvasRenderingContext2D,
  pick: number,
  miss: number
) {
  if (pick < 0 || miss < GREEN || miss >= 0.35) return;
  const { rect } = gridLines();
  const c = pick % GRID;
  const r = Math.floor(pick / GRID);
  const reach = Math.min(1.5, 0.6 + (miss - GREEN) * 3.2);
  g.fillStyle = 'rgba(255, 211, 107, 0.16)';
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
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
  /** 번트 자세: 닿는 곳이 위아래 두 줄 (한 줄까지 잘 굴림)·좌우 세 칸 (배트를 눕혀 댐) */
  bunt = false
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
  // 배트가 맞힐 수 있는 곳 (contact와 같게): 가장 옅은 노랑은 빗맞는 끝 (위아래 두 줄·좌우 두 칸),
  // 옅은 노랑은 잘 맞는 곳 (위아래·좌우 한 칸), 진한 노랑은 배트가 지나는 줄 (가장 잘 맞음)
  if (aim >= 0) {
    const c = aim % GRID;
    const r = Math.floor(aim / GRID);
    const box = (dr: number, dc: number) =>
      rect(
        Math.max(0, c - dc),
        Math.max(0, r - dr),
        Math.min(GRID, c + dc + 1),
        Math.min(GRID, r + dr + 1)
      );
    for (const [dr, dc, a] of bunt
      ? [
          [2, 3, 0.06],
          [1, 3, 0.14],
          [0, 1, 0.32],
        ]
      : [
          [2, 2, 0.06],
          [1, 1, 0.12],
          [0, 1, 0.32],
        ]) {
      const b = box(dr, dc);
      g.fillStyle = `rgba(255, 226, 122, ${a})`;
      g.fillRect(b.x, b.y, b.w, b.h);
    }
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
  // 노린 칸 표시 (조준점·모서리)는 화면 위에 따로 (parts.tsx AimMark)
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
    const side = zone % GRID < GRID / 2 ? -1 : 1;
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
