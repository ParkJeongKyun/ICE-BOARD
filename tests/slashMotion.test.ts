import { describe, expect, it } from 'vitest';
import {
  EnemyMotionClock,
  ENEMY_STRIDE,
  attackDuration,
  recoveryDuration,
} from '../src/games/slash/enemyMotion';
import type { Foe } from '../src/games/slash/rules';
import { MOTION_META } from '../src/games/slash/art/enemies/frameMap';
import { readFileSync } from 'node:fs';

const foe = (kind: Foe['kind'] = 'club'): Foe => ({
  id: 1,
  x: 50,
  y: 70,
  st: 'walk',
  t: 0,
  speed: 20,
  face: 1,
  cut: 0,
  kind,
  cool: 0,
  hp: 1,
  marks: 0,
  act: 0,
  hit: 0,
});

describe('enemy sprite timing follows combat and traveled distance', () => {
  it.each(['club', 'shot', 'slam', 'boss'] as const)(
    '%s completes both steps at the same distance at 30, 60 and 120 fps',
    (kind) => {
      const endpoints: number[] = [];
      for (const fps of [30, 60, 120]) {
        const f = foe(kind),
          clock = new EnemyMotionClock(),
          seen = new Set<number>();
        clock.sample(f, 0, false);
        for (let i = 1; i <= fps; i++) {
          f.x = 50 + (ENEMY_STRIDE[kind] * 0.99 * i) / fps;
          seen.add(clock.sample(f, (1000 * i) / fps, false).frame);
        }
        expect([...seen].sort((a, b) => a - b)).toEqual([
          8, 9, 10, 11, 12, 13, 14, 15,
        ]);
        endpoints.push(clock.sample(f, 1000, false).frame);
      }
      expect(new Set(endpoints).size).toBe(1);
    }
  );

  it('rewinds the gait when a shooter retreats while still facing the player', () => {
    const f = foe('shot'),
      clock = new EnemyMotionClock();
    clock.sample(f, 0, false);
    f.x -= ENEMY_STRIDE.shot / 16;
    expect(clock.sample(f, 16, false)).toEqual({ frame: 15, moving: true });
    f.x += ENEMY_STRIDE.shot / 8;
    expect(clock.sample(f, 32, false)).toEqual({ frame: 8, moving: true });
  });

  it('does not manufacture footsteps for stationary, paused or teleported enemies', () => {
    const f = foe(),
      clock = new EnemyMotionClock();
    clock.sample(f, 0, false);
    f.x += 200;
    expect(clock.sample(f, 16, false).moving).toBe(false);
    f.x += 100;
    expect(clock.sample(f, 5000, false).moving).toBe(false);
    const still = clock.sample(f, 5016, false);
    expect(still.frame).toBeLessThan(4);
    expect(clock.sample(f, 5016, false)).toEqual(still);
  });

  it('holds the exact cut pose during freezing, including reduced motion', () => {
    const f = foe(),
      clock = new EnemyMotionClock();
    clock.sample(f, 0, false);
    f.x += ENEMY_STRIDE.club * 0.3;
    const moving = clock.sample(f, 100, false);
    expect(moving.frame).toBeGreaterThanOrEqual(8);
    f.st = 'cracked';
    for (const [time, reduced] of [
      [116, false],
      [200, true],
      [2000, false],
    ] as const)
      expect(clock.sample(f, time, reduced)).toEqual({
        frame: moving.frame,
        moving: false,
      });
  });

  it('uses recoil when a push interrupts either a walker or an attack', () => {
    for (const state of ['walk', 'wind'] as const) {
      const f = foe(),
        clock = new EnemyMotionClock();
      f.st = state;
      f.t = 0.3;
      clock.sample(f, 0, false);
      f.x += 22;
      f.st = 'rest';
      f.t = 0.5;
      expect(clock.sample(f, 100, false).frame).toBe(4);
      f.t = 0.15;
      expect(clock.sample(f, 200, false).frame).toBe(5);
    }
  });

  it('uses one matching idle frame for reduced motion and spawning', () => {
    const f = foe(),
      clock = new EnemyMotionClock();
    f.st = 'wind';
    f.t = 0.1;
    expect(clock.sample(f, 0, true).frame).toBe(0);
    f.st = 'spawn';
    expect(clock.sample(f, 100, false).frame).toBe(0);
  });

  it.each(['club', 'shot', 'slam', 'boss'] as const)(
    '%s never shows release/contact before its unchanged damage boundary',
    (kind) => {
      const f = foe(kind),
        clock = new EnemyMotionClock();
      f.st = 'wind';
      const duration = attackDuration(f);
      for (const [p, frame] of [
        [0, 16],
        [0.4, 17],
        [0.8, 18],
        [0.999, 18],
      ]) {
        f.t = duration * (1 - p);
        const before = structuredClone(f);
        expect(clock.sample(f, p * 1000, false).frame).toBe(frame);
        expect(f).toEqual(before);
      }
      f.st = 'rest';
      if (kind === 'boss') f.act++;
      for (const [time, frame] of [
        [0, 19],
        [0.1, 20],
        [0.2, 21],
        [0.28, 22],
        [0.38, 23],
        [0.46, 0],
      ]) {
        f.t = recoveryDuration(f) - time;
        const before = structuredClone(f);
        expect(clock.sample(f, 1000 + time * 1000, false).frame).toBe(frame);
        expect(f).toEqual(before);
      }
    }
  );

  it('keeps the boss casting instead of cleaving during its two spell attacks', () => {
    for (const act of [1, 2]) {
      const f = foe('boss'),
        clock = new EnemyMotionClock();
      f.act = act;
      f.st = 'wind';
      f.t = attackDuration(f) * 0.1;
      expect(clock.sample(f, 0, false).frame).toBe(7);
      f.st = 'rest';
      f.act++;
      f.t = 0.6;
      expect(clock.sample(f, 16, false).frame).toBe(7);
      f.t = 0.4;
      expect(clock.sample(f, 216, false).frame).toBe(6);
    }
  });

  it('retains all three actual boss cast timers and recovery', () => {
    const f = foe('boss');
    for (const [act, duration] of [
      [0, 1.1],
      [1, 0.8],
      [2, 1.3],
    ]) {
      f.act = act;
      expect(attackDuration(f)).toBe(duration);
    }
    expect(recoveryDuration(f)).toBe(0.6);
  });

  it.each(['club', 'shot', 'slam', 'boss'] as const)(
    '%s has 24 nonempty frames inside the actual PNG, with valid body/ground anchors',
    (kind) => {
      const m = MOTION_META[kind];
      const png = readFileSync(
        new URL(
          '../src/games/slash/art/enemies/' + kind + '.png',
          import.meta.url
        )
      );
      expect(png.readUInt32BE(16)).toBe(m.width);
      expect(png.readUInt32BE(20)).toBe(m.height);
      expect(m.frames).toHaveLength(24);
      for (const f of m.frames) {
        expect(f.x).toBeGreaterThanOrEqual(0);
        expect(f.y).toBeGreaterThanOrEqual(0);
        expect(f.x + f.w).toBeLessThanOrEqual(m.width);
        expect(f.y + f.h).toBeLessThanOrEqual(m.height);
        expect(f.ax).toBeGreaterThan(0);
        expect(f.ax).toBeLessThan(f.w);
        // 발 기준점은 그림 맨 아래: 둘레의 빈 테 두 점 위 (줄이며 올림한 만큼 한 점 더 위일 수 있음)
        expect(f.h - f.ay).toBeGreaterThanOrEqual(2);
        expect(f.h - f.ay).toBeLessThanOrEqual(3);
        expect(f.w * f.h).toBeGreaterThan(1000);
      }
    }
  );
});
