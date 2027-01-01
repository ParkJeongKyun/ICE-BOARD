import { describe, expect, it } from 'vitest';
import { frostResourceAnchor } from '../src/games/slash/frostHud';
import { combatReadout } from '../src/games/slash/hud';
import { dash, newSlash, step, type Foe } from '../src/games/slash/rules';

const cracked = (): Foe => ({
  id: 1,
  kind: 'club',
  x: 40,
  y: 70,
  st: 'cracked',
  t: 5,
  speed: 20,
  face: 1,
  cut: 1,
  cool: 0,
  hp: 1,
  marks: 0,
  act: 0,
  hit: 0,
});

describe('combat HUD reads the real resource and sheathe rules', () => {
  it('shows exactly the next energy recharge and never suggests a recharge at capacity', () => {
    const s = newSlash(200, 150, 1);
    s.stat.ki = 4;
    s.hero.ki = 1;
    s.hero.kiT = s.stat.kiTime * 0.65;
    expect(combatReadout(s, false)).toMatchObject({
      charges: 1,
      capacity: 4,
      recharge: 0.65,
      dashReady: true,
    });
    s.hero.ki = 0;
    expect(combatReadout(s, false).dashReady).toBe(false);
    s.hero.ki = 4;
    expect(combatReadout(s, false).recharge).toBe(0);
  });

  it.each(['free', 'zen'] as const)(
    'shows a usable dash at zero energy during %s, matching dash()',
    (resource) => {
      const s = newSlash(200, 150, 1);
      s.hero.ki = 0;
      s.hero[resource] = 1;
      const read = combatReadout(s, true);
      expect(read.charges).toBe(0);
      expect(read.dashReady).toBe(true);
      expect(read.free).toBe(resource === 'free' ? 'frenzy' : 'riposte');
      expect(dash(s, 1, 0, 50)).toBe(true);
      expect(s.hero.ki).toBe(0);
    }
  );

  it('follows waiting, sheathing and actual completion without predicting an early break', () => {
    const s = newSlash(200, 150, 1);
    s.foes = [cracked()];
    expect(combatReadout(s, false)).toMatchObject({
      targets: 1,
      phase: 'wait',
      prepare: 0,
      sheathe: 0,
    });
    step(s, s.stat.still / 2, false);
    expect(combatReadout(s, false).prepare).toBeCloseTo(0.5);
    step(s, s.stat.still / 2, false);
    expect(combatReadout(s, false)).toMatchObject({
      phase: 'sheathe',
      prepare: 1,
      sheathe: 0,
    });
    step(s, s.stat.sheathe / 2, false);
    expect(combatReadout(s, false).sheathe).toBeCloseTo(0.5);
    expect(s.foes.some((f) => f.st === 'cracked')).toBe(true);
    step(s, s.stat.sheathe / 2, false);
    expect(combatReadout(s, false)).toMatchObject({
      targets: 0,
      phase: 'none',
      sheathe: 0,
    });
  });

  it('shows a paused cue when aiming or moving rather than a falsely advancing sheathe bar', () => {
    const s = newSlash(200, 150, 1);
    s.foes = [cracked()];
    s.hero.st = 'sheathe';
    s.hero.t = s.stat.sheathe * 0.7;
    expect(combatReadout(s, true)).toMatchObject({
      phase: 'blocked',
      sheathe: 0,
      prepare: 0,
    });
    for (const state of ['run', 'dash'] as const) {
      s.hero.st = state;
      expect(combatReadout(s, false)).toMatchObject({
        phase: 'blocked',
        sheathe: 0,
      });
    }
    s.hero.st = 'idle';
    s.going = { x: 10, y: 50 };
    expect(combatReadout(s, false).phase).toBe('blocked');
  });

  it('counts each marked boss once alongside frozen foes and hides the cue when nothing can break', () => {
    const s = newSlash(200, 150, 1);
    s.foes = [
      cracked(),
      { ...cracked(), id: 2, kind: 'boss', st: 'walk', marks: 3, hp: 4 },
    ];
    expect(combatReadout(s, false).targets).toBe(2);
    s.foes[1].marks = 0;
    s.foes[0].st = 'walk';
    expect(combatReadout(s, false).phase).toBe('none');
  });

  it('does not mutate simulation state and never advertises a dash or sheathe after game over', () => {
    const s = newSlash(200, 150, 1);
    s.foes = [cracked()];
    s.hero.ki = 0;
    s.hero.free = 1;
    const before = JSON.stringify(s);
    for (const aiming of [true, false, true, false]) combatReadout(s, aiming);
    expect(JSON.stringify(s)).toBe(before);
    s.over = true;
    expect(combatReadout(s, false)).toMatchObject({
      dashReady: false,
      phase: 'none',
      recharge: 0,
    });
  });
});

describe('frost HUD remains visible at board edges', () => {
  it.each([
    [200, 150],
    [320, 208],
    [184, 340],
  ])('keeps the flower inside the board on %sx%s', (w, h) => {
    const s = newSlash(w, h, 1);
    for (const x of [8, w / 2, w - 8]) {
      const before = JSON.stringify(s);
      const at = frostResourceAnchor(s, x, h - 8);
      expect(at.x - 27).toBeGreaterThanOrEqual(0);
      expect(at.x + 27).toBeLessThanOrEqual(w);
      // 납도 꽃과 숫자가 판 아래로 잘리지 않는 만큼만 올림 (주인공 발밑에서 멀어지지 않게)
      expect(at.y + 29.4).toBeLessThanOrEqual(h);
      expect(h - 8 - at.y).toBeLessThanOrEqual(22);
      expect(JSON.stringify(s)).toBe(before);
    }
  });
  it('keeps resources attached to the hero away from the footer', () => {
    const s = newSlash(320, 208, 1);
    expect(frostResourceAnchor(s, 150, 100)).toEqual({ x: 150, y: 100 });
  });
});

describe('dash and sheathe HUD position continuity', () => {
  it.each([
    [200, 150],
    [320, 208],
    [184, 340],
  ])(
    'follows movement continuously across the old bottom and center boundaries on %sx%s',
    (w, h) => {
      const s = newSlash(w, h, 1);
      for (const y of [h - 61.3, h - 61.2, h - 61.1, h - 30, h - 8]) {
        const a = frostResourceAnchor(s, w / 2 - 0.1, y);
        const b = frostResourceAnchor(s, w / 2 + 0.1, y);
        expect(b.x - a.x).toBeCloseTo(0.2);
        expect(b.y).toBe(a.y);
      }
      for (let y = h - 80; y < h - 8; y += 0.5) {
        const a = frostResourceAnchor(s, w / 2, y);
        const b = frostResourceAnchor(s, w / 2, y + 0.5);
        expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(0.5 + 1e-9);
      }
    }
  );
  it('tracks the actual hero through chained dashes without teleporting the resource anchor', () => {
    const s = newSlash(320, 208, 17);
    s.hero.x = 120;
    s.hero.y = 160;
    s.hero.inv = 1e6;
    s.hero.free = 100;
    let previous = frostResourceAnchor(s, s.hero.x, s.hero.y);
    let hero = { x: s.hero.x, y: s.hero.y };
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [1, 1],
      [-1, -1],
      [0, 1],
      [0, -1],
    ]) {
      expect(dash(s, dx, dy, 90)).toBe(true);
      for (let frame = 0; frame < 120 && s.hero.st === 'dash'; frame++) {
        step(s, 1 / 120, false);
        const at = frostResourceAnchor(s, s.hero.x, s.hero.y);
        expect(Math.abs(at.x - previous.x)).toBeLessThanOrEqual(
          Math.abs(s.hero.x - hero.x) + 1e-8
        );
        expect(Math.abs(at.y - previous.y)).toBeLessThanOrEqual(
          Math.abs(s.hero.y - hero.y) + 1e-8
        );
        previous = at;
        hero = { x: s.hero.x, y: s.hero.y };
      }
      expect(s.hero.st).not.toBe('dash');
    }
    s.hero.st = 'sheathe';
    expect(frostResourceAnchor(s, s.hero.x, s.hero.y)).toEqual(previous);
  });
});
