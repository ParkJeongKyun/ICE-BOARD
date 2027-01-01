/** 전투 표시만 담당한다. 상태와 타이머는 읽기만 하며 규칙을 바꾸지 않는다. */
import { HP, type Slash } from './rules';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function combatReadout(s: Slash, aiming: boolean) {
  const h = s.hero;
  const targets = s.foes.filter(
    (f) => f.st === 'cracked' || f.marks > 0
  ).length;
  const free = h.free > 0 ? 'frenzy' : h.zen > 0 ? 'riposte' : null;
  const blocked = aiming || h.st === 'run' || h.st === 'dash' || !!s.going;
  const phase =
    s.over || !targets
      ? 'none'
      : blocked
        ? 'blocked'
        : h.st === 'sheathe'
          ? 'sheathe'
          : 'wait';
  return {
    hp: Math.max(0, Math.min(HP, h.hp)),
    charges: Math.max(0, Math.min(s.stat.ki, Math.floor(h.ki))),
    capacity: s.stat.ki,
    recharge: h.ki < s.stat.ki && !s.over ? clamp(h.kiT / s.stat.kiTime) : 0,
    free,
    dashReady: !s.over && !s.pick && (h.ki >= 1 || free !== null),
    targets,
    phase,
    prepare:
      phase === 'wait'
        ? clamp(h.t / s.stat.still)
        : phase === 'sheathe'
          ? 1
          : 0,
    sheathe: phase === 'sheathe' ? clamp(h.t / s.stat.sheathe) : 0,
  } as const;
}
export type CombatReadout = ReturnType<typeof combatReadout>;

export const HUD_DOT = 0.6;
export const HUD_INK = {
  outline: '#101923',
  panel: '#172733',
  edge: '#455b66',
  muted: '#728692',
  ivory: '#fff0d2',
  teal: '#91d3d6',
  tealDark: '#416f7b',
  brass: '#d8b27a',
  brassDark: '#836949',
  red: '#d76870',
  redLight: '#f4aaa0',
  redDark: '#823d51',
} as const;

const FONT: Record<string, readonly string[]> = {
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  P: ['##.', '#.#', '##.', '#..', '#..'],
  L: ['#..', '#..', '#..', '#..', '###'],
  V: ['...', '...', '#.#', '#.#', '.#.'],
  K: ['#.#', '##.', '#..', '##.', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  F: ['###', '#..', '##.', '#..', '#..'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  E: ['###', '#..', '##.', '#..', '###'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  S: ['###', '#..', '###', '..#', '###'],
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '..#', '..#', '..#'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  '-': ['...', '...', '###', '...', '...'],
  '+': ['...', '.#.', '###', '.#.', '...'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
};
const snap = (n: number) => Math.round(n / HUD_DOT) * HUD_DOT;
export function hudText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = HUD_DOT
) {
  [...text.toUpperCase()].forEach((ch, k) =>
    FONT[ch]?.forEach((row, j) =>
      [...row].forEach((pixel, i) => {
        if (pixel === '#') {
          g.fillStyle = color;
          g.fillRect(
            snap(x) + (k * 4 + i) * scale,
            snap(y) + j * scale,
            scale,
            scale
          );
        }
      })
    )
  );
}
