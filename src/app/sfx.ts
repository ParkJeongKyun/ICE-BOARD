/*
 * 효과음 (타격음·포구음): 녹음 파일 없이 브라우저 소리 합성 (Web Audio)으로 그 자리에서 만듦 (파일·저작권 없음)
 * - 나무 배트 소리: 짧은 잡음 (때리는 순간) + 높은 울림 (배트가 떨림), 세게 맞을수록 맑고 크게, 약하면 둔하게 '툭'
 * - 번트는 작게 '톡'
 * - [설정]에서 켜고 끔 (이 브라우저에 기억, 처음엔 켜짐), 배경 음악과 따로
 * - 브라우저는 사람이 누르기 전엔 소리를 막으므로 첫 누름·키에 소리 장치를 깨움 (휴대폰은 뗄 때·누름에만 허락)
 */

const KEY = 'ice-board/sfx';

export const loadSfx = () => {
  try {
    return localStorage.getItem(KEY) !== '0';
  } catch {
    return true;
  }
};
export const saveSfx = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // 저장이 막힌 브라우저: 이번에만
  }
};

let ctx: AudioContext | null = null;
/** 잡음 한 토막 (때리는 순간의 '딱'): 한 번 만들어 되씀 */
let noise: AudioBuffer | null = null;

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const A =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!A) return null;
    ctx = new A();
    noise = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.08),
      ctx.sampleRate
    );
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++)
      d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** 앱 시작: 첫 누름·키에 소리 장치를 깨움 (그 뒤엔 바로 소리가 남) */
export function initSfx() {
  if (typeof window === 'undefined') return;
  const events = ['pointerup', 'click', 'touchend', 'keydown'] as const;
  const go = () => {
    if (!loadSfx()) return;
    const c = audio();
    if (c?.state === 'running')
      events.forEach((e) => removeEventListener(e, go));
  };
  events.forEach((e) => addEventListener(e, go));
}

/**
 * 타격음: 세기 power (0 빗맞음 ~ 1 정타), 번트면 작게
 * 세게 맞을수록 잡음이 밝고 (높은 주파수) 울림이 맑고 길며 크게
 */
export function hitSound(power: number, bunt = false) {
  if (!loadSfx()) return;
  const c = audio();
  if (!c || !noise || c.state !== 'running') return;
  const p = Math.max(0, Math.min(1, power));
  const t = c.currentTime + 0.005;
  const out = c.createGain();
  out.gain.value = bunt ? 0.25 : 0.35 + 0.45 * p;
  out.connect(c.destination);

  // 때리는 순간: 잡음을 띠 필터로 (정타는 밝게, 빗맞음은 둔하게)
  const src = c.createBufferSource();
  src.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = bunt ? 1200 : 900 + 2200 * p;
  band.Q.value = 1.2;
  const hit = c.createGain();
  hit.gain.setValueAtTime(1, t);
  hit.gain.exponentialRampToValueAtTime(0.001, t + (bunt ? 0.04 : 0.07));
  src.connect(band).connect(hit).connect(out);
  src.start(t);

  // 배트 울림: 정타일수록 맑고 길게 (빗맞음·번트는 거의 없음)
  const ring = c.createOscillator();
  ring.type = 'triangle';
  ring.frequency.setValueAtTime(bunt ? 520 : 700 + 500 * p, t);
  ring.frequency.exponentialRampToValueAtTime(
    bunt ? 400 : 500 + 300 * p,
    t + 0.2
  );
  const rg = c.createGain();
  const len = bunt ? 0.05 : 0.06 + 0.18 * p;
  rg.gain.setValueAtTime((bunt ? 0.2 : 0.15 + 0.5 * p) * 0.6, t);
  rg.gain.exponentialRampToValueAtTime(0.001, t + len);
  ring.connect(rg).connect(out);
  ring.start(t);
  ring.stop(t + len + 0.02);
}

/**
 * 포구음: 공이 포수 미트에 꽂히는 '팡' (낮은 쿵 + 가죽 소리), 빠른 공일수록 크게
 * 놓쳤으면 (폭투·포일) 둔하게 '툭'
 */
export function catchSound(power: number, missed = false) {
  if (!loadSfx()) return;
  const c = audio();
  if (!c || !noise || c.state !== 'running') return;
  const p = Math.max(0, Math.min(1, power));
  const t = c.currentTime + 0.005;
  const out = c.createGain();
  out.gain.value = missed ? 0.25 : 0.4 + 0.5 * p;
  out.connect(c.destination);
  // 가죽: 잡음을 낮게 걸러 짧게
  const src = c.createBufferSource();
  src.buffer = noise;
  const low = c.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = missed ? 700 : 1600 + 1400 * p;
  const snap = c.createGain();
  snap.gain.setValueAtTime(1, t);
  snap.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  src.connect(low).connect(snap).connect(out);
  src.start(t);
  // 쿵: 낮은 음이 빠르게 내려감
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(missed ? 110 : 170, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
  const g = c.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.16);
}

/* ---------- 칼 소리 (슬래시 서바이벌) ---------- */

/** 소리 장치가 깨어 있고 켜져 있을 때만, 소리 크기 나갈 곳과 함께 */
function ready(volume: number) {
  if (!loadSfx()) return null;
  const c = audio();
  if (!c || !noise || c.state !== 'running') return null;
  const out = c.createGain();
  out.gain.value = volume;
  out.connect(c.destination);
  return { c, out, noise, t: c.currentTime + 0.005 };
}

/** 맑게 울리다 사라지는 음 하나 */
function ting(
  c: AudioContext,
  out: AudioNode,
  at: number,
  hz: number,
  len: number,
  gain: number
) {
  const o = c.createOscillator();
  o.type = 'triangle';
  o.frequency.value = hz;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.02);
}

/** 돌진하며 베는 소리 '슥': 잡음의 높이가 빠르게 올라갔다 내려감 */
export function slashSound() {
  const s = ready(0.5);
  if (!s) return;
  const src = s.c.createBufferSource();
  src.buffer = s.noise;
  src.playbackRate.value = 0.55;
  const band = s.c.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 1.5;
  band.frequency.setValueAtTime(1500, s.t);
  band.frequency.exponentialRampToValueAtTime(6500, s.t + 0.05);
  band.frequency.exponentialRampToValueAtTime(2200, s.t + 0.14);
  src.connect(band).connect(s.out);
  src.start(s.t);
}

/** 납도 '착' 다음 얼음 깨지는 소리 (n: 깬 수, 하나씩 이어서 음이 올라감, click: '착' 소리도 낼지) */
export function sheatheSound(n: number, gap: number, click = true) {
  const s = ready(0.5);
  if (!s) return;
  if (click) {
    const src = s.c.createBufferSource();
    src.buffer = s.noise;
    const high = s.c.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 2500;
    src.connect(high).connect(s.out);
    src.start(s.t);
    ting(s.c, s.out, s.t, 2350, 0.35, 0.35);
  }
  for (let k = 0; k < Math.min(n, 14); k++) {
    const at = s.t + 0.1 + k * gap;
    const crack = s.c.createBufferSource();
    crack.buffer = s.noise;
    crack.playbackRate.value = 0.9 + (k % 3) * 0.25;
    const g = s.c.createGain();
    g.gain.value = 0.5;
    crack.connect(g).connect(s.out);
    crack.start(at);
    ting(s.c, s.out, at, 900 * 2 ** (k / 12), 0.16, 0.22);
  }
}

/** 맞은 소리 '퍽' */
export function hurtSound() {
  const s = ready(0.7);
  if (!s) return;
  const o = s.c.createOscillator();
  o.type = 'square';
  o.frequency.setValueAtTime(190, s.t);
  o.frequency.exponentialRampToValueAtTime(50, s.t + 0.18);
  const g = s.c.createGain();
  g.gain.setValueAtTime(0.5, s.t);
  g.gain.exponentialRampToValueAtTime(0.001, s.t + 0.2);
  o.connect(g).connect(s.out);
  o.start(s.t);
  o.stop(s.t + 0.22);
}

/** 불덩이를 쏘는 소리 '화륵': 낮은 잡음이 잠깐 부풀었다 꺼짐 */
export function fireSound() {
  const s = ready(0.35);
  if (!s) return;
  const src = s.c.createBufferSource();
  src.buffer = s.noise;
  src.playbackRate.value = 0.4;
  const low = s.c.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.setValueAtTime(500, s.t);
  low.frequency.exponentialRampToValueAtTime(2200, s.t + 0.06);
  low.frequency.exponentialRampToValueAtTime(400, s.t + 0.22);
  const g = s.c.createGain();
  g.gain.setValueAtTime(0.001, s.t);
  g.gain.exponentialRampToValueAtTime(0.9, s.t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.001, s.t + 0.24);
  src.connect(low).connect(g).connect(s.out);
  src.start(s.t);
  src.stop(s.t + 0.26);
}

/** 터지는 소리 '쿵' (big: 보스 것은 더 낮고 길게): 낮은 음이 뚝 떨어지고 잡음이 한 번 */
export function boomSound(big = false) {
  const s = ready(big ? 0.8 : 0.6);
  if (!s) return;
  const len = big ? 0.45 : 0.28;
  const o = s.c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(big ? 110 : 150, s.t);
  o.frequency.exponentialRampToValueAtTime(big ? 32 : 45, s.t + len);
  const g = s.c.createGain();
  g.gain.setValueAtTime(0.9, s.t);
  g.gain.exponentialRampToValueAtTime(0.001, s.t + len);
  o.connect(g).connect(s.out);
  o.start(s.t);
  o.stop(s.t + len + 0.02);
  const src = s.c.createBufferSource();
  src.buffer = s.noise;
  src.playbackRate.value = 0.3;
  const low = s.c.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 900;
  const n = s.c.createGain();
  n.gain.setValueAtTime(0.5, s.t);
  n.gain.exponentialRampToValueAtTime(0.001, s.t + len * 0.7);
  src.connect(low).connect(n).connect(s.out);
  src.start(s.t);
  src.stop(s.t + len);
}

/** 보스가 나타나는 소리: 낮게 으르렁거리며 커졌다 잦아듦 */
export function bossSound() {
  const s = ready(0.5);
  if (!s) return;
  const o = s.c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(58, s.t);
  o.frequency.linearRampToValueAtTime(74, s.t + 0.5);
  o.frequency.linearRampToValueAtTime(48, s.t + 1.1);
  const low = s.c.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 420;
  // 떨림: 으르렁
  const wob = s.c.createOscillator();
  wob.frequency.value = 17;
  const depth = s.c.createGain();
  depth.gain.value = 0.35;
  const g = s.c.createGain();
  g.gain.setValueAtTime(0.001, s.t);
  g.gain.exponentialRampToValueAtTime(0.7, s.t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, s.t + 1.15);
  wob.connect(depth).connect(g.gain);
  o.connect(low).connect(g).connect(s.out);
  for (const node of [o, wob]) {
    node.start(s.t);
    node.stop(s.t + 1.2);
  }
}

/** 불덩이를 베어 없애는 소리: 짧고 맑은 음 */
export function popSound() {
  const s = ready(0.4);
  if (s) ting(s.c, s.out, s.t, 1650, 0.09, 0.4);
}

/** 패링하는 소리: 높고 맑은 쇳소리 둘이 겹쳐 길게 울림 */
export function parrySound() {
  const s = ready(0.5);
  if (!s) return;
  ting(s.c, s.out, s.t, 2350, 0.5, 0.4);
  ting(s.c, s.out, s.t + 0.02, 3130, 0.38, 0.25);
}

/** 강화를 고르는 소리: 맑은 음 둘이 올라감 */
export function upSound() {
  const s = ready(0.4);
  if (!s) return;
  ting(s.c, s.out, s.t, 1180, 0.18, 0.35);
  ting(s.c, s.out, s.t + 0.09, 1770, 0.3, 0.35);
}
