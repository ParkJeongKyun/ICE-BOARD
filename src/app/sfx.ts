/*
 * 효과음 (타격음): 녹음 파일 없이 브라우저 소리 합성 (Web Audio)으로 그 자리에서 만듦 (파일·저작권 없음)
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

/** 짧은 음 하나 (판정 소리용) */
function tone(
  c: AudioContext,
  out: AudioNode,
  freq: number,
  at: number,
  len: number,
  vol: number,
  type: OscillatorType = 'square'
) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + len + 0.02);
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

/** 판정 소리: 스트라이크 · 볼 · 삼진 · 볼넷 (짧은 음, 목소리 없이) */
export function callSound(kind: 'strike' | 'ball' | 'strikeout' | 'walk') {
  if (!loadSfx()) return;
  const c = audio();
  if (!c || c.state !== 'running') return;
  const t = c.currentTime + 0.005;
  const out = c.createGain();
  out.gain.value = 0.12;
  out.connect(c.destination);
  if (kind === 'strike') {
    tone(c, out, 880, t, 0.09, 1);
    tone(c, out, 1175, t + 0.08, 0.12, 1);
  } else if (kind === 'ball') tone(c, out, 392, t, 0.14, 0.7, 'triangle');
  else if (kind === 'strikeout')
    [784, 988, 1319].forEach((f, i) => tone(c, out, f, t + i * 0.09, 0.14, 1));
  else
    [523, 659].forEach((f, i) =>
      tone(c, out, f, t + i * 0.1, 0.16, 0.8, 'triangle')
    );
}
