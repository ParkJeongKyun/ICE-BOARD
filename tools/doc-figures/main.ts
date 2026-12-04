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
} from '../../src/ui/baseball3d';
import { MIDDLE, PITCH_NAMES, SPEEDS, kmhOf } from '../../src/games/baseball';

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

/** 구종 13가지 (오른손 스리쿼터, 한가운데로) */
function pitchTypes() {
  const k = 1.6;
  const PW = W * k;
  const PH = H * k;
  const [c, g] = canvas(PW * 4, PH * 4);
  g.fillStyle = '#0b1326';
  g.fillRect(0, 0, c.width, c.height);
  PITCH_NAMES.forEach((name, type) => {
    const [s, sg] = scene(1);
    trail(sg, type, 1, '#ffffff');
    const [b, bg] = scaled(s, k);
    const st = pitchStats(type, 1);
    label(bg, `${name} ${st.kmh}km/h · ${st.T.toFixed(2)}초`, 4, 4);
    label(bg, `가로 ${st.dx}cm · 낙차 ${st.drop}cm`, 4, 25, '#ffe27a');
    g.drawImage(b, (type % 4) * PW, Math.floor(type / 4) * PH);
  });
  // 남은 칸: 설명
  const x = PW + 16;
  const y = PH * 3 + 24;
  g.font = `600 15px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.textBaseline = 'top';
  g.fillText('오른손 스리쿼터 · 가운데 구속 · 모두 한가운데 칸으로', x, y);
  g.font = `14px ${FONT}`;
  g.fillStyle = '#a8bcd9';
  g.fillText(
    '가로 휨 +는 1루 쪽 (오른손 투수의 글러브 쪽), 낙차는 중력 포함',
    x,
    y + 28
  );
  g.fillText(
    '휨 = 놓는 순간의 방향 그대로 갔을 때와 실제 도착점의 차이',
    x,
    y + 52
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
tables();
document.body.dataset.done = 'true';
