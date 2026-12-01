/*
 * 배경 음악 (오리지널, 저작권 걱정 없음): 녹음 파일 없이 브라우저 소리 합성 (Web Audio)으로 그 자리에서 연주
 * - 소리: 맑은 얼음 피아노 (기본음 + 배음 + 유리 같은 높은 울림, 빠르게 치고 천천히 사라짐) → 은은한 잔향
 * - 곡: 느린 3박자 (60 BPM), 8마디 화음 진행을 되풀이 (D장조: Dmaj7 · Bm9 · Gmaj7 · Aadd9 · F#m7 · Bm7 · Em9 · A7sus4)
 *   왼손은 1박 베이스 + 2·3박 화음, 오른손 선율은 화음 음에서 가까운 음으로 천천히 움직이고 (돌 때마다 조금씩 다름)
 *   가끔 한 옥타브 위 반짝이는 음
 * - [설정]에서 켜고 끔·크기 (이 브라우저에 기억), 켜 두었으면 첫 누름 뒤에 시작 (브라우저가 소리 자동 재생을 막음)
 * - 화면을 숨기면 (다른 앱) 멈추고 돌아오면 이어서
 */

const KEY_ON = 'ice-board/music';
const KEY_VOL = 'ice-board/musicVol';

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // 저장이 막힌 브라우저
  }
};

export const loadMusic = () => read(KEY_ON) === '1';
export const loadMusicVol = () => {
  const v = Number(read(KEY_VOL));
  return Number.isFinite(v) && v > 0 && v <= 1 ? v : 0.5;
};

const BPM = 60;
const BEAT = 60 / BPM;
/** 화음: [베이스, 화음 음들] (미디 번호) */
const CHORDS: [number, number[]][] = [
  [38, [62, 66, 69, 73]], // Dmaj7
  [35, [62, 66, 69, 73]], // Bm9 (B·D·F#·A·C#)
  [31, [59, 62, 66, 69]], // Gmaj7
  [33, [61, 64, 69, 71]], // Aadd9
  [30, [61, 64, 66, 69]], // F#m7
  [35, [62, 66, 69, 71]], // Bm7
  [28, [62, 66, 67, 71]], // Em9
  [33, [62, 64, 67, 69]], // A7sus4
];
/** 선율에 쓰는 음 (D장조, 오른손 음역) */
const SCALE = [69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86];

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

class Player {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private wet: ConvolverNode | null = null;
  /** 마른 소리가 가는 곳 (필터: 잔향과 섞여 나감) */
  private dry: AudioNode | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  /** 다음에 놓을 박 (오디오 시계) */
  private next = 0;
  private beat = 0;
  private melody = 76;
  private seed = 1;
  volume = loadMusicVol();
  on = false;

  private rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private setup() {
    if (this.ctx) return this.ctx;
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0;
    // 부드럽게: 너무 높은 소리는 깎음
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 5200;
    // 잔향: 짧게 사라지는 잡음으로 만든 방 울림 (2.8초)
    const wet = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++)
        d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    wet.buffer = ir;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.42;
    wet.connect(wetGain).connect(tone);
    tone.connect(master).connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.wet = wet;
    this.dry = tone;
    document.addEventListener('visibilitychange', this.onVisible);
    return ctx;
  }

  private onVisible = () => {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx;
    if (document.visibilityState === 'hidden') void ctx.suspend();
    else void ctx.resume();
  };

  /** 피아노 음 하나 (t: 시작, dur: 사라지는 데 걸리는 시간, v: 세기) */
  private note(midi: number, t: number, dur: number, v: number) {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(v, t + 0.008);
    out.gain.exponentialRampToValueAtTime(v * 0.35, t + 0.25);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(this.dry!);
    out.connect(this.wet!);
    // 기본음 + 2배음 + 3배음 (작게) + 유리 같은 높은 울림 (금방 사라짐)
    const parts: [number, number, OscillatorType, number][] = [
      [1, 1, 'sine', dur],
      [2, 0.28, 'sine', dur * 0.7],
      [3, 0.08, 'triangle', dur * 0.45],
      [6.02, 0.035, 'sine', 0.35],
    ];
    for (const [mul, gain, type, len] of parts) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = hz(midi) * mul;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }

  /** 한 박을 놓음 (3박자: 1박 베이스, 2·3박 화음, 오른손 선율) */
  private playBeat(t: number) {
    const bar = Math.floor(this.beat / 3) % CHORDS.length;
    const pos = this.beat % 3;
    const [bass, chord] = CHORDS[bar];
    if (pos === 0) {
      this.note(bass, t, 3.2, 0.32);
      this.note(bass + 12, t, 2.6, 0.12);
    } else {
      // 화음 음 둘 (2박은 아래쪽, 3박은 위쪽)
      const [a, b] = pos === 1 ? [chord[0], chord[1]] : [chord[2], chord[3]];
      this.note(a, t, 1.8, 0.1);
      this.note(b, t + 0.015, 1.8, 0.09);
    }
    // 선율: 마디 첫 박엔 거의 늘, 다른 박엔 가끔 (쉼이 있어야 잔잔함)
    const play = pos === 0 ? this.rnd() < 0.85 : this.rnd() < 0.35;
    if (play) {
      // 화음 음 (한 옥타브 위) 중 지금 음과 가까운 것, 가끔 음계에서 한 칸
      const targets = chord
        .map((n) => n + 12)
        .filter((n) => n >= 69 && n <= 86);
      let m: number;
      if (this.rnd() < 0.7 && targets.length) {
        targets.sort(
          (x, y) => Math.abs(x - this.melody) - Math.abs(y - this.melody)
        );
        m = targets[Math.floor(this.rnd() * Math.min(2, targets.length))];
      } else {
        const i = SCALE.indexOf(
          SCALE.reduce((p, c) =>
            Math.abs(c - this.melody) < Math.abs(p - this.melody) ? c : p
          )
        );
        const step = this.rnd() < 0.5 ? -1 : 1;
        m = SCALE[Math.min(SCALE.length - 1, Math.max(0, i + step))];
      }
      this.melody = m;
      this.note(m, t + 0.02, pos === 0 ? 3 : 2, 0.2);
      // 반짝임: 가끔 한 옥타브 위 (작게, 조금 늦게)
      if (this.rnd() < 0.12) this.note(m + 12, t + BEAT * 0.5, 1.6, 0.06);
    }
    this.beat++;
  }

  /** 앞으로 0.6초 안에 칠 박을 미리 놓음 (화면이 바빠도 박이 밀리지 않게) */
  private tick = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.next < ctx.currentTime + 0.6) {
      this.playBeat(this.next);
      this.next += BEAT;
    }
  };

  start() {
    this.on = true;
    const ctx = this.setup();
    void ctx.resume();
    this.seed = 1 + Math.floor(Math.random() * 100000);
    this.next = ctx.currentTime + 0.15;
    this.beat = 0;
    clearInterval(this.timer);
    this.timer = setInterval(this.tick, 120);
    this.tick();
    const g = this.master!.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(this.volume * 0.55, ctx.currentTime + 1.5);
  }

  stop() {
    this.on = false;
    const ctx = this.ctx;
    if (!ctx) return;
    const g = this.master!.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    clearInterval(this.timer);
    setTimeout(() => !this.on && void ctx.suspend(), 700);
  }

  setVolume(v: number) {
    this.volume = v;
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    // 켜는 중 (1.5초 커지기)이어도 새 크기로: 예약된 것을 지우고 지금 크기에서 이어 감
    const g = this.master!.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(v * 0.55, ctx.currentTime + 0.2);
  }

  /** 소리가 실제로 나는 중인지 (브라우저가 막으면 suspended) */
  get running() {
    return this.ctx?.state === 'running';
  }
  /** 사용자 동작 안에서 다시 깨움 (휴대폰은 손가락을 뗄 때·누름 때에만 소리를 허락함) */
  resume() {
    void this.ctx?.resume();
  }
}

const player = new Player();

/** 켜기·끄기 (저장) */
export function setMusic(on: boolean) {
  write(KEY_ON, on ? '1' : '0');
  if (on) player.start();
  else player.stop();
}

/** 크기 0~1 (저장) */
export function setMusicVol(v: number) {
  write(KEY_VOL, String(v));
  player.setVolume(v);
}

/** 앱 시작: 켜 두었으면 첫 누름·키에 시작 (브라우저가 그 전에는 소리를 막음) */
export function initMusic() {
  if (!loadMusic() || typeof window === 'undefined') return;
  // 휴대폰은 손가락을 댄 순간 (pointerdown)이 아니라 뗄 때·누름 (click)에만 소리를 허락함 → 여러 신호로 시도,
  // 소리가 실제로 나기 시작하면 그만 들음
  const events = ['pointerup', 'click', 'touchend', 'keydown'] as const;
  const stop = () => events.forEach((e) => removeEventListener(e, go));
  const go = () => {
    if (!loadMusic()) return stop();
    if (!player.on) player.start();
    else player.resume();
    setTimeout(() => player.running && stop(), 50);
  };
  events.forEach((e) => addEventListener(e, go));
}
