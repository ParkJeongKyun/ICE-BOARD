/** 프레임 선택만 담당한다. 이동·공격 판정과 타이머는 rules.ts가 소유한다. */
import { BOSS, SHOOTER, SLAM, WIND, type Foe } from './rules';

export const attackDuration = (f: Foe) =>
  f.kind === 'boss'
    ? [BOSS.cast, 0.8, BOSS.dropCast + 0.5][f.act % 3]
    : f.kind === 'slam'
      ? SLAM.cast
      : f.kind === 'shot'
        ? SHOOTER.aim
        : WIND;
export const recoveryDuration = (f: Foe) =>
  f.kind === 'boss'
    ? 0.6
    : f.kind === 'slam'
      ? SLAM.rest
      : f.kind === 'shot'
        ? 0.5
        : 0.7;

export const ENEMY_STRIDE = { club: 18, shot: 20, slam: 22, boss: 30 } as const;
export const IDLE_CUES = [220, 160, 280, 180] as const;
export const MOTION_FRAMES = 24;
export type SpriteMotion = { frame: number; moving: boolean };
type Track = {
  x: number;
  y: number;
  now: number;
  distance: number;
  idle: number;
  moving: boolean;
  st: Foe['st'];
  interrupted: boolean;
  frame: number;
};

function idleFrame(time: number) {
  let t = time % IDLE_CUES.reduce((a, b) => a + b, 0);
  for (let i = 0; i < IDLE_CUES.length; i++) {
    if (t < IDLE_CUES[i]) return i;
    t -= IDLE_CUES[i];
  }
  return 0;
}

export class EnemyMotionClock {
  private tracks = new WeakMap<Foe, Track>();

  sample(f: Foe, now: number, still: boolean): SpriteMotion {
    const prior = this.tracks.get(f);
    const elapsed = prior ? now - prior.now : 0;
    const advancing = elapsed > 0 && elapsed < 250;
    const dx = prior ? f.x - prior.x : 0;
    const distance = prior ? Math.hypot(dx, f.y - prior.y) : 0;
    const moving =
      f.st === 'walk' &&
      (advancing
        ? distance > 0.001 && distance <= 12
        : elapsed === 0 && !!prior?.moving);
    const track: Track = {
      x: f.x,
      y: f.y,
      now,
      // 뒤로 물러서는 술사는 같은 보행을 거꾸로 재생한다.
      distance:
        (prior?.distance ?? 0) +
        (moving && advancing ? distance * (dx * f.face < -0.001 ? -1 : 1) : 0),
      idle: (prior?.idle ?? f.id * 97) + (advancing ? elapsed : 0),
      moving,
      st: f.st,
      interrupted:
        f.st === 'rest' &&
        !!prior &&
        (prior.st === 'rest'
          ? prior.interrupted
          : prior.st !== 'wind' || distance > 8),
      frame: prior?.frame ?? 0,
    };
    this.tracks.set(f, track);
    // 결빙은 실제로 베인 자세를 유지한다. 다른 원화로 바뀌지 않는다.
    if (f.st === 'cracked') return { frame: track.frame, moving: false };
    if (still || f.st === 'spawn') {
      track.frame = 0;
      return { frame: 0, moving: false };
    }
    if (f.st === 'wind') {
      const p = Math.max(0, Math.min(1, 1 - f.t / attackDuration(f)));
      // 판정 전에는 준비 자세만. 공격 프레임은 rest 전환 뒤에 표시한다.
      track.frame =
        f.kind === 'boss' && f.act % 3 !== 0
          ? p < 0.3
            ? 6
            : 7
          : p < 0.2
            ? 16
            : p < 0.48
              ? 17
              : 18;
    } else if (f.st === 'rest') {
      const t = Math.max(0, recoveryDuration(f) - f.t);
      if (track.interrupted) track.frame = f.t > 0.2 ? 4 : 5;
      else if (f.kind === 'boss' && (f.act + 2) % 3 !== 0)
        track.frame = t < 0.15 ? 7 : t < 0.32 ? 6 : 0;
      else {
        // 한 장짜리 발동 뒤 긴 접촉·회수: 타격과 무게가 읽히는 차례표.
        track.frame =
          t < 0.045
            ? 19
            : t < 0.14
              ? 20
              : t < 0.23
                ? 21
                : t < 0.33
                  ? 22
                  : t < 0.43
                    ? 23
                    : 0;
      }
    } else if (moving) {
      const phase = (((track.distance / ENEMY_STRIDE[f.kind]) % 1) + 1) % 1;
      track.frame = 8 + Math.min(7, Math.floor(phase * 8));
    } else track.frame = idleFrame(track.idle);
    return { frame: track.frame, moving };
  }
}
