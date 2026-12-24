/*
 * ICE-DOCS 야구 문서 (투구·타격 메커니즘)의 그림과 표를 게임의 그리기 함수로 만듦
 *   npm run dev → http://localhost:3400/tools/doc-figures/
 * 그림을 누르면 내려받음 (이름 그대로 ICE-DOCS docs/ko/board/img/에), 표는 아래 글로 (문서에 붙여 넣음)
 * 영상 도트 그림 (투수·타자)을 다 받은 뒤에 그림: 먼저 그리면 원래 리그 그림이 캐시에 남음
 */
import {
  H,
  RELEASE_PHASE,
  W,
  batterAt,
  batterIdleFrame,
  batterSwingFrame,
  flightTime,
  pitchAt,
  pitcherAt,
  pitcherAxisX,
  project,
  releasePoint,
  stadium,
  targetOf,
  windupMs,
  followMs,
  battedPath,
} from '../../src/games/baseball/scene';
import {
  MIDDLE,
  PITCH_NAMES,
  PULL,
  PUSH,
  SPEEDS,
  STEP_MS,
  TIMES,
  TYPES,
  batted,
  carryOf,
  fenceAt,
  gridZone,
  judgePitch,
  kmhOf,
  pitchMove,
  swingMove,
  type Outcome,
} from '../../src/games/baseball/rules/baseball';

type V = [number, number, number];
const SLOTS = ['오버핸드', '스리쿼터', '사이드암', '언더핸드'];
const FONT = '"Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const out = document.getElementById('out')!;

/** 그림 하나를 쪽에 붙임 (누르면 내려받기) */
function show(name: string, c: HTMLCanvasElement) {
  const f = document.createElement('figure');
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `${name}.png`;
  a.title = `${name}.png 내려받기`;
  a.append(c);
  const cap = document.createElement('figcaption');
  cap.textContent = `${name}.png (${c.width}×${c.height})`;
  f.append(a, cap);
  f.dataset.name = name;
  out.append(f);
}
function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g] as const;
}
/** 반투명 바탕 위 글 (게임 화면의 칩처럼) */
function label(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color = '#ffffff',
  size = 13
) {
  g.font = `600 ${size}px ${FONT}`;
  const w = g.measureText(text).width;
  g.fillStyle = 'rgba(8, 19, 41, 0.78)';
  g.fillRect(x, y, w + 8, size + 6);
  g.fillStyle = color;
  g.textBaseline = 'top';
  g.fillText(text, x + 4, y + 3);
}
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** 구종·폼 하나 (가운데 구속, 한가운데로): 구속, 날아오는 시간, 가로 휨·낙차 (cm, 놓는 방향 그대로 갔을 때와의 차이) */
function pitchStats(type: number, slot: number) {
  const kmh = kmhOf(type, 2, slot);
  const T = flightTime(kmh, slot);
  const from = releasePoint(0, slot);
  const to = targetOf(MIDDLE);
  const e = 1e-4;
  const v0 = sub(pitchAt(type, MIDDLE, e, T, 0, slot), from).map(
    (v) => v / e
  ) as V;
  const straight: V = [
    from[0] + v0[0] * T,
    from[1] + v0[1] * T,
    from[2] + v0[2] * T,
  ];
  const d = sub(to, straight);
  return {
    kmh,
    lo: kmhOf(type, 0, slot),
    hi: kmhOf(type, SPEEDS - 1, slot),
    T,
    dx: Math.round(d[0] * 100),
    drop: Math.round(-d[1] * 100),
  };
}

/** 경기장 + 던지는 순간 투수 (오른손) */
function scene(slot: number, withPitcher = true) {
  const [c, g] = canvas(W, H);
  g.drawImage(stadium(), 0, 0);
  if (withPitcher) {
    const p = pitcherAt(RELEASE_PHASE, slot);
    g.drawImage(p.c, p.x, p.y);
  }
  return [c, g] as const;
}
/** 궤적 점 (놓는 곳 → 홈, 점 40개) */
function trail(
  g: CanvasRenderingContext2D,
  type: number,
  slot: number,
  color: string
) {
  const T = flightTime(kmhOf(type, 2, slot), slot);
  const pts = Array.from({ length: 41 }, (_, i) =>
    project(pitchAt(type, MIDDLE, (i / 40) * T, T, 0, slot))
  );
  // 밝은 경기장 위에서도 보이게 어두운 테두리를 먼저
  g.fillStyle = 'rgba(8, 19, 41, 0.8)';
  for (const s of pts)
    g.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3);
  g.fillStyle = color;
  for (const s of pts) g.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
  const end = project(targetOf(MIDDLE));
  g.fillStyle = '#ff5a6e';
  g.fillRect(Math.round(end.x), Math.round(end.y), 2, 2);
}
/** 작은 그림을 k배로 (도트 그대로) */
function scaled(src: HTMLCanvasElement, k: number) {
  const [c, g] = canvas(Math.round(src.width * k), Math.round(src.height * k));
  g.drawImage(src, 0, 0, c.width, c.height);
  return [c, g] as const;
}

/* ---------- 투구 ---------- */

/** 폼마다 공 놓는 순간 (투수 둘레를 2배로) + 높이·옆 */
function pitchSlots() {
  const PW = 240;
  const PH = 220;
  const [c, g] = canvas(PW * 4, PH + 34);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  SLOTS.forEach((name, slot) => {
    const [s, sg] = scene(slot);
    const r = releasePoint(0, slot);
    const hp = project(r);
    sg.fillStyle = '#ff5a6e';
    sg.fillRect(Math.round(hp.x) - 1, Math.round(hp.y) - 1, 3, 3);
    const cx = Math.round(pitcherAxisX());
    // 투수 둘레 120×110을 2배로
    g.drawImage(s, cx - 60, 0, 120, 110, slot * PW, 0, PW, PH);
    label(
      g,
      `${name} · 높이 ${r[1].toFixed(2)}m · 옆 ${Math.abs(r[0]).toFixed(2)}m`,
      slot * PW + 4,
      PH + 6,
      '#ffffff',
      13
    );
  });
  return c;
}

/** 구종 전부 (오른손 스리쿼터, 한가운데로): 6칸씩 줄, 아래에 설명 */
function pitchTypes() {
  const k = 1.6;
  const PW = W * k;
  const PH = H * k;
  const COLS = 6;
  const rows = Math.ceil(PITCH_NAMES.length / COLS);
  const [c, g] = canvas(PW * COLS, PH * rows + 70);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  PITCH_NAMES.forEach((name, type) => {
    const [s, sg] = scene(1);
    trail(sg, type, 1, '#ffffff');
    const [b, bg] = scaled(s, k);
    const st = pitchStats(type, 1);
    label(bg, `${name} ${st.kmh}km/h · ${st.T.toFixed(2)}초`, 4, 4);
    label(bg, `가로 ${st.dx}cm · 낙차 ${st.drop}cm`, 4, 25, '#ffe27a');
    g.drawImage(b, (type % COLS) * PW, Math.floor(type / COLS) * PH);
  });
  const y = PH * rows + 12;
  g.font = `600 15px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.textBaseline = 'top';
  g.fillText('오른손 스리쿼터 · 가운데 구속 · 모두 한가운데 칸으로', 16, y);
  g.font = `14px ${FONT}`;
  g.fillStyle = '#a8bcd9';
  g.fillText(
    '가로 휨 +는 1루 쪽 (오른손 투수의 글러브 쪽), 낙차는 중력 포함 · 휨 = 놓는 순간의 방향 그대로 갔을 때와 실제 도착점의 차이',
    16,
    y + 26
  );
  return c;
}

/** 폼마다 포심·커브·슬라이더·체인지업 */
const FOUR: [number, string][] = [
  [0, '#ffffff'],
  [1, '#ffe27a'],
  [2, '#7cd3ff'],
  [3, '#ff9ecb'],
];
function pitchSlotPaths() {
  const k = 1.6;
  const PW = W * k;
  const [c, g] = canvas(PW * 4, H * k);
  SLOTS.forEach((name, slot) => {
    const [s, sg] = scene(slot);
    for (const [type, color] of FOUR) trail(sg, type, slot, color);
    const [b, bg] = scaled(s, k);
    label(bg, name, 4, 4);
    FOUR.forEach(([type, color], i) =>
      label(
        bg,
        `${PITCH_NAMES[type]} ${kmhOf(type, 2, slot)}km/h`,
        4,
        25 + i * 20,
        color,
        12
      )
    );
    g.drawImage(b, slot * PW, 0);
  });
  return c;
}

/** 옆에서 본 높이 (스리쿼터, 한가운데로): 포심·커브·포크볼·이퓨스볼 */
function pitchSide() {
  const [c, g] = canvas(840, 400);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  const from = releasePoint(0, 1);
  const to = targetOf(MIDDLE);
  const X0 = 60;
  const X1 = 800;
  const zx = (z: number) =>
    X0 + ((from[2] - z) / (from[2] - to[2])) * (X1 - X0 - 40) + 40;
  const yy = (y: number) => 350 - y * 120;
  g.font = `12px ${FONT}`;
  g.textBaseline = 'middle';
  for (let m = 0; m <= 2.5; m += 0.5) {
    g.strokeStyle = m === 0 ? '#3d5578' : '#8aa6cc';
    g.globalAlpha = m === 0 ? 1 : 0.6;
    g.beginPath();
    g.moveTo(X0, yy(m) + 0.5);
    g.lineTo(X1, yy(m) + 0.5);
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = '#a8bcd9';
    g.fillText(`${m}m`, 20, yy(m));
  }
  // 존 (높이)
  g.fillStyle = 'rgba(168, 188, 217, 0.35)';
  g.fillRect(zx(to[2]) - 3, yy(1.07), 6, yy(0.46) - yy(1.07));
  const SIDE: [number, string][] = [
    [0, '#ffffff'],
    [1, '#ffe27a'],
    [7, '#ff6f7a'],
    [6, '#8de07a'],
  ];
  for (const [type, color] of SIDE) {
    const T = flightTime(kmhOf(type, 2, 1), 1);
    g.fillStyle = color;
    for (let i = 0; i <= 60; i++) {
      const p = pitchAt(type, MIDDLE, (i / 60) * T, T, 0, 1);
      g.fillRect(Math.round(zx(p[2])) - 1, Math.round(yy(p[1])) - 1, 3, 3);
    }
  }
  SIDE.forEach(([type, color], i) =>
    label(
      g,
      `${PITCH_NAMES[type]} ${kmhOf(type, 2, 1)}km/h`,
      590,
      24 + i * 22,
      color,
      13
    )
  );
  label(g, '← 투수 (18m)', 20, 372, '#a8bcd9', 12);
  label(g, '옆에서 본 높이 (스리쿼터, 한가운데로)', 300, 372, '#a8bcd9', 12);
  label(g, '홈 →', 760, 372, '#a8bcd9', 12);
  return c;
}

/* ---------- 타격 ---------- */

/** 타자 영상 그림의 장: 스윙 (당겨치기·밀어치기 같은 동작) · 번트, k = 스윙 진행 (0.48이 맞히는 때) */
function batSwings() {
  const KS: [string, number][] = [
    ['기다림', -1],
    ['k=0.25', 0.25],
    ['k=0.4', 0.4],
    ['맞힘 0.48', 0.48],
    ['k=0.6', 0.6],
    ['k=0.8', 0.8],
    ['k=1', 1],
    ['마무리', 1.6],
  ];
  const rows: [string, boolean][] = [
    ['스윙', false],
    ['번트', true],
  ];
  // 타자 둘레 (경기장의 왼쪽 아래)를 1.6배로
  const CX = 0;
  const CY = 30;
  const CW = 130;
  const CH = 150;
  const k = 1.6;
  const [c, g] = canvas(
    Math.round(CW * k) * KS.length,
    Math.round(CH * k) * rows.length
  );
  rows.forEach(([rname, bunt], r) =>
    KS.forEach(([kname, kk], i) => {
      const [s, sg] = canvas(W, H);
      sg.drawImage(stadium(), 0, 0);
      const start = batterIdleFrame(0, bunt);
      const f = kk < 0 ? start : batterSwingFrame(kk, start, bunt);
      const b = batterAt(f, bunt);
      if (b) sg.drawImage(b.c, b.x, b.y);
      const x = i * Math.round(CW * k);
      const y = r * Math.round(CH * k);
      g.drawImage(
        s,
        CX,
        CY,
        CW,
        CH,
        x,
        y,
        Math.round(CW * k),
        Math.round(CH * k)
      );
      label(g, `${rname} ${kname}`, x + 3, y + 3, '#ffffff', 12);
    })
  );
  return c;
}

/** 타구 하나 (엔진의 비거리 식 그대로) */
const ball = (ev: number, la: number, spray = 0) => ({
  ev,
  la,
  spray,
  dist: carryOf(ev, la),
  power: 1,
});

/** 옆에서 본 타구: 배트 높이 (공보다 몇 줄)마다 대표 타구, 가운데 펜스 */
function batLaunch() {
  const [c, g] = canvas(880, 380);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  const X0 = 40;
  const GY = 340;
  const sc = 6.4; // 화면 점 / m
  const px = (m: number) => X0 + m * sc;
  const py = (m: number) => GY - m * sc;
  g.strokeStyle = '#3d5578';
  g.beginPath();
  g.moveTo(X0, GY + 0.5);
  g.lineTo(c.width - 10, GY + 0.5);
  g.stroke();
  g.font = `12px ${FONT}`;
  g.fillStyle = '#a8bcd9';
  g.textBaseline = 'top';
  for (let m = 0; m <= 120; m += 20) g.fillText(`${m}m`, px(m) - 8, GY + 8);
  // 가운데 펜스
  const fence = fenceAt(0);
  g.fillStyle = '#c9d7ea';
  g.fillRect(Math.round(px(fence)), py(3), 2, Math.round(3 * sc));
  label(g, `펜스 ${fence}m`, px(fence) - 70, py(3) - 24, '#c9d7ea', 12);
  const from = targetOf(MIDDLE);
  const SHOTS: [string, number, number, string][] = [
    ['두 줄 위: 힘없는 땅볼', -28, 150, '#a8c8ff'],
    ['한 줄 위: 땅볼', -2, 150, '#8de07a'],
    ['같은 줄: 라인드라이브·뜬공', 14, 160, '#ffffff'],
    ['한 줄 아래: 높이 뜬 공', 44, 165, '#ffe27a'],
    ['두 줄 아래: 팝플라이', 60, 150, '#ff6f7a'],
  ];
  for (const [, la, ev, color] of SHOTS) {
    const path = battedPath(ball(ev, la), 0, from, null, fenceAt);
    g.fillStyle = color;
    path.forEach(([x, y, z], i) => {
      if (i % 2) return;
      const d = Math.hypot(x, z - from[2]);
      const X = px(d);
      const Y = py(Math.max(0, y));
      if (X < c.width - 4 && Y > 0)
        g.fillRect(Math.round(X), Math.round(Y), 2, 2);
    });
  }
  SHOTS.forEach(([name, la, ev, color], i) =>
    label(
      g,
      `${name} (${la}°, ${ev}km/h${la > 0 ? `, ${Math.round(carryOf(ev, la))}m` : ''})`,
      480,
      10 + i * 22,
      color,
      13
    )
  );
  return c;
}

/** 타구 결과 색 */
const RESULT: [Outcome | 'foul', string, string][] = [
  ['homer', '홈런', '#ff6f7a'],
  ['triple', '3루타', '#ffb06b'],
  ['double', '2루타', '#ffe27a'],
  ['single', '안타', '#8de07a'],
  ['out', '아웃', '#6d9ad6'],
  ['foul', '파울', '#7d8799'],
];

/**
 * 타구 속도 × 발사각 → 결과: 사람 비슷한 타자의 스윙 5000번 (공이 오는 칸 둘레로 배트를 두고,
 * 타이밍은 정타 때 ±40ms쯤 흔들림, 당겨치기 60%), 주자 없음
 */
function batEvla() {
  const [c, g] = canvas(720, 460);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  const ex = (ev: number) => 60 + ((ev - 60) / 130) * 630;
  const ly = (la: number) => 400 - ((la + 45) / 120) * 380;
  g.font = `12px ${FONT}`;
  g.textBaseline = 'middle';
  for (let a = -40; a <= 70; a += 10) {
    g.strokeStyle = '#3d5578';
    g.beginPath();
    g.moveTo(55, Math.round(ly(a)) + 0.5);
    g.lineTo(700, Math.round(ly(a)) + 0.5);
    g.stroke();
    g.fillStyle = '#a8bcd9';
    g.fillText(`${a}°`, 14, ly(a));
  }
  g.textBaseline = 'top';
  for (let v = 60; v <= 180; v += 20) g.fillText(`${v}`, ex(v) - 8, 440);
  // 같은 그림이 나오게 정해진 난수
  let seed = 7;
  const rnd = () =>
    (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const wob = () => {
    let s = 0;
    for (let i = 0; i < 6; i++) s += rnd();
    return (s - 3) / Math.sqrt(0.5);
  };
  const count: Record<string, number> = {};
  let n = 0;
  for (let i = 0; n < 5000 && i < 200000; i++) {
    const zone = gridZone(2 + Math.floor(rnd() * 5), 2 + Math.floor(rnd() * 5));
    const pitch = pitchMove(
      Math.floor(rnd() * TYPES),
      zone,
      Math.floor(rnd() * SPEEDS)
    );
    const off = () => (rnd() < 0.35 ? (rnd() < 0.5 ? -1 : 1) : 0);
    const aim = gridZone(
      Math.max(0, Math.min(8, Math.floor(zone / 9) + off())),
      Math.max(0, Math.min(8, (zone % 9) + off()))
    );
    const kind = rnd() < 0.6 ? PULL : PUSH;
    const ms = (kind === PULL ? -20 : 20) + wob() * 40;
    const time = Math.max(0, Math.min(TIMES - 1, Math.round(9 + ms / STEP_MS)));
    const swing = swingMove(aim, time, kind, 0);
    const b = batted(pitch, swing, i + 1);
    if (!b) continue;
    n++;
    let o: string = judgePitch(
      { bases: [false, false, false], outs: 0 },
      pitch,
      swing,
      i + 1
    ).outcome;
    if (o === 'error' || o === 'sacfly' || o === 'dp') o = 'out';
    count[o] = (count[o] ?? 0) + 1;
    const color = RESULT.find(([k]) => k === o)?.[2] ?? '#ffffff';
    g.fillStyle = color;
    g.fillRect(Math.round(ex(b.ev)), Math.round(ly(b.la)), 3, 3);
  }
  RESULT.forEach(([k, name, color], i) =>
    label(g, `${name} ${count[k] ?? 0}`, 520, 8 + i * 21, color, 13)
  );
  label(g, '가로: 타구 속도 (km/h) · 세로: 발사각', 240, 412, '#a8bcd9', 13);
  return c;
}

/** 위에서 본 타구 (예시, 오른손 타자): 펜스·내야·파울 라인과 타구 몇 가지 */
function batMap() {
  const [c, g] = canvas(520, 460);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  const cx = 260;
  const cy = 430;
  const sc = 2.55;
  const at = (x: number, z: number): [number, number] => [
    cx + x * sc,
    cy - z * sc,
  ];
  // 페어 지역과 펜스
  g.fillStyle = 'rgba(70, 120, 90, 0.55)';
  g.beginPath();
  g.moveTo(cx, cy);
  for (let a = -45; a <= 45; a += 3) {
    const r = fenceAt(a);
    const t = (a * Math.PI) / 180;
    g.lineTo(...at(Math.sin(t) * r, Math.cos(t) * r));
  }
  g.closePath();
  g.fill();
  g.fillStyle = '#e8eef7';
  for (let a = -45; a <= 45; a += 1.5) {
    const r = fenceAt(a);
    const t = (a * Math.PI) / 180;
    const [x, y] = at(Math.sin(t) * r, Math.cos(t) * r);
    g.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
  // 내야 (베이스 사이 27.4m)
  const d = 27.4 / Math.SQRT2;
  g.fillStyle = 'rgba(200, 170, 120, 0.8)';
  g.beginPath();
  g.moveTo(...at(0, 0));
  g.lineTo(...at(d, d));
  g.lineTo(...at(0, 2 * d));
  g.lineTo(...at(-d, d));
  g.closePath();
  g.fill();
  const from = targetOf(MIDDLE);
  // [이름, 타구 속도, 발사각, 방향 (+ 당기는 쪽), 잡힌 곳, 색]
  const SHOTS: [
    string,
    number,
    number,
    number,
    'air' | 'ground' | null,
    string,
  ][] = [
    ['당겨친 홈런', 169, 29, 22, null, '#ff6f7a'],
    ['밀어친 라인드라이브 안타', 150, 14, -24, null, '#ffe27a'],
    ['당겨친 땅볼 안타', 149, -6, 12, null, '#8de07a'],
    ['땅볼 아웃', 130, -4, -2, 'ground', '#6d9ad6'],
    ['뜬공 아웃', 140, 34, -8, 'air', '#a8c8ff'],
    ['번트', 45, -19, 6, null, '#ffffff'],
    ['3루 쪽 파울', 140, 20, 52, null, '#c79bff'],
  ];
  for (const [, ev, la, spray, caught, color] of SHOTS) {
    const path = battedPath(ball(ev, la, spray), 0, from, caught, fenceAt);
    g.fillStyle = color;
    path.forEach(([x, , z], i) => {
      if (i % 2) return;
      const [X, Y] = at(x, z);
      if (X > 2 && X < c.width - 2 && Y > 2)
        g.fillRect(Math.round(X), Math.round(Y), 2, 2);
    });
  }
  SHOTS.forEach(([name, ev, la, , , color], i) =>
    label(g, `${name} ${ev}km/h ${la}°`, 6, 6 + i * 21, color, 12)
  );
  label(
    g,
    `오른손 타자 · 펜스 가운데 ${fenceAt(0)}m, 파울 라인 쪽 ${fenceAt(45)}m`,
    210,
    436,
    '#a8bcd9',
    12
  );
  return c;
}

/* ---------- 표 ---------- */

function tables() {
  const lines: string[] = [];
  lines.push('## 공 놓는 곳 (오른손)');
  lines.push(
    '| 폼 | 높이 | 옆 (팔 쪽) | 투수판 앞 | 구속 차이 | 와인드업 | 마무리 |'
  );
  SLOTS.forEach((name, slot) => {
    const r = releasePoint(0, slot);
    lines.push(
      `| ${name} | ${r[1].toFixed(2)}m | ${Math.abs(r[0]).toFixed(2)}m | ${(18.44 - 0.432 - r[2]).toFixed(2)}m | ${kmhOf(0, 2, slot) - kmhOf(0, 2, 0)}km/h | ${(windupMs(slot) / 1000).toFixed(2)}초 | ${(followMs(slot) / 1000).toFixed(2)}초 |`
    );
  });
  lines.push('');
  lines.push('## 구종 × 폼');
  PITCH_NAMES.forEach((name, type) => {
    const cells = SLOTS.map((_, slot) => {
      const s = pitchStats(type, slot);
      return `${s.kmh} (${s.lo}~${s.hi}) · ${s.T.toFixed(2)}초 · 가로 ${s.dx} · 낙차 ${s.drop}`;
    });
    lines.push(`| ${name} | ${cells.join(' | ')} |`);
  });
  const pre = document.createElement('pre');
  pre.id = 'tables';
  pre.textContent = lines.join('\n');
  out.append(pre);
}

/** 영상 도트 그림을 다 받을 때까지 기다린 뒤 그림 */
async function ready() {
  const t0 = performance.now();
  // 투수 영상 그림이 다 들어왔는지: 같은 장을 두 번 그려 캐시가 아닌 영상 그림이 나오는지 대신, 모든 img 요청이 끝날 때까지
  while (performance.now() - t0 < 4000) {
    const pending = performance
      .getEntriesByType('resource')
      .filter(
        (e) =>
          /sheet/.test(e.name) &&
          (e as PerformanceResourceTiming).responseEnd === 0
      );
    if (performance.now() - t0 > 1500 && !pending.length) break;
    await new Promise((r) => setTimeout(r, 100));
  }
}

await ready();
show('pitch-slots', pitchSlots());
show('pitch-types', pitchTypes());
show('pitch-slot-paths', pitchSlotPaths());
show('pitch-side', pitchSide());
show('bat-swings', batSwings());
show('bat-launch', batLaunch());
show('bat-evla', batEvla());
show('bat-map', batMap());
tables();
document.body.dataset.done = 'true';
