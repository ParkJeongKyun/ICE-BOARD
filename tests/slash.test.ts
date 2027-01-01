/* 슬래시 서바이벌: 베기·납도·녹기·기력·맞기·이동, 그리고 간단한 자동 조작으로 난이도 어림 */
import { describe, expect, it } from 'vitest';
import {
  BOSS,
  CAP,
  CHAIN,
  CROWD,
  FRENZY,
  HP,
  KI,
  LATE,
  RUN_SPEED,
  SHOOTER,
  SLAM,
  STAGE,
  THAW,
  UPGRADES,
  UP_MAX,
  ZEN,
  choose,
  dash,
  guarding,
  move,
  need,
  newSlash,
  step,
  type Foe,
  type Slash,
  type Upgrade,
} from '../src/games/slash/rules';

const DT = 1 / 60;
const run = (g: Slash, sec: number, aiming = false) => {
  for (let t = 0; t < sec; t += DT) step(g, DT, aiming);
};
const foe = (id: number, x: number, y: number): Foe => ({
  id,
  x,
  y,
  st: 'walk',
  t: 0,
  speed: 0,
  face: 1,
  cut: 0,
  kind: 'club',
  cool: 0,
  hp: 1,
  marks: 0,
  act: 0,
  hit: 0,
});
/** 저절로 나오는 적 없이, 정한 적만 있는 판 (주인공은 100, 100) */
function arena(foes: Foe[]) {
  const g = newSlash(320, 208, 1);
  g.hero.x = 100;
  g.hero.y = 100;
  g.foes = foes;
  g.spawnT = 1e9;
  return g;
}
/** 돌진을 n번 이어서 할 수 있게 (처음엔 한 번뿐이라, 이어서 하는 것을 볼 때) */
const charged = <T extends Slash>(g: T, n = 3) => {
  g.stat.ki = g.hero.ki = n;
  return g;
};

describe('슬래시 서바이벌', () => {
  it('돌진하면 길 위의 적만 금이 가고, 칼을 넣어야 깨짐 (점수는 수의 제곱)', () => {
    const g = arena([foe(1, 130, 100), foe(2, 160, 104), foe(3, 150, 160)]);
    expect(dash(g, 1, 0, 90)).toBe(true);
    run(g, 0.2, true);
    expect(g.foes.map((f) => f.st)).toEqual(['cracked', 'cracked', 'walk']);
    expect(g.score).toBe(0);
    run(g, 0.8);
    expect(g.foes.map((f) => f.id)).toEqual([3]);
    expect(g.score).toBe(40);
    expect(g.most).toBe(2);
    // 깨도 기력은 그대로 (되찾는 것은 강화)
    expect(g.hero.ki).toBe(KI - 1);
  });

  it('겨누고 있으면 칼을 넣지 않고, 오래 두면 녹아서 다시 움직임', () => {
    const g = arena([foe(1, 130, 100)]);
    dash(g, 1, 0, 90);
    run(g, THAW - 0.2, true);
    expect(g.foes[0].st).toBe('cracked');
    run(g, 0.5, true);
    expect(g.foes[0].st).toBe('walk');
    expect(g.score).toBe(0);
  });

  it('기력만큼만 이어서 돌진하고, 돌진 중에 넣은 다음 돌진은 이어서 나감', () => {
    const g = charged(arena([]));
    expect(dash(g, 1, 0, 40)).toBe(true);
    expect(dash(g, 0, 1, 40)).toBe(true);
    run(g, 0.3);
    expect(g.hero.x).toBeCloseTo(140);
    expect(g.hero.y).toBeCloseTo(140);
    expect(g.hero.ki).toBe(1);
    g.hero.ki = 0;
    expect(dash(g, 1, 0, 40)).toBe(false);
  });

  it('솟아오르는 적은 반쯤 나온 뒤부터 베임', () => {
    const early = { ...foe(1, 130, 100), st: 'spawn' as const, t: 0.9 };
    const late = { ...foe(2, 150, 100), st: 'spawn' as const, t: 0.3 };
    const g = arena([early, late]);
    dash(g, 1, 0, 90);
    run(g, 0.2, true);
    expect(g.foes.map((f) => f.st)).toEqual(['spawn', 'cracked']);
  });

  it('판 밖으로 나가지 않고, 벽에 붙어 벽으로 돌진하면 기력을 쓰지 않음', () => {
    const g = arena([]);
    for (let k = 0; k < 4; k++) {
      dash(g, -1, 0, 100);
      run(g, 0.3);
    }
    expect(g.hero.x).toBeGreaterThan(0);
    const ki = g.hero.ki;
    expect(dash(g, -1, 0, 100)).toBe(false);
    expect(g.hero.ki).toBe(ki);
  });

  it('맞으면 체력이 줄고 납도가 끊김, 다 닳으면 끝', () => {
    const g = arena([foe(1, 110, 100)]);
    run(g, 0.7);
    expect(g.hero.hp).toBe(HP - 1);
    const idle = newSlash(320, 208, 3);
    run(idle, 60);
    expect(idle.over).toBe(true);
  });

  it('이동: 달려가는 동안은 베지 않고 기력도 안 쓰며, 도착하면 멈춤 (판 밖은 가장자리까지)', () => {
    const g = arena([foe(1, 130, 100)]);
    g.foes[0].st = 'rest';
    g.foes[0].t = 9;
    expect(move(g, 160, 100)).toBe(true);
    run(g, 0.2);
    expect(g.hero.st).toBe('run');
    // 0.2초 남짓 (걸음 수는 60분의 1초 단위)
    expect(g.hero.x).toBeGreaterThan(100 + RUN_SPEED * 0.19);
    expect(g.hero.x).toBeLessThan(100 + RUN_SPEED * 0.24);
    run(g, 1);
    expect([g.hero.st, g.hero.x, g.hero.y]).toEqual(['idle', 160, 100]);
    expect(g.foes[0].st).toBe('rest');
    expect(g.hero.ki).toBe(KI);
    expect(move(g, 160, 100)).toBe(false);
    move(g, -50, 100);
    run(g, 3);
    expect(g.hero.x).toBeGreaterThan(0);
    expect(g.hero.st).toBe('idle');
  });

  it('이동: 달리는 동안은 칼을 넣지 않고, 겨누거나 돌진하면 그만 달림 (돌진 중에 받으면 끝난 뒤부터)', () => {
    const g = charged(arena([foe(1, 130, 100)]));
    dash(g, 1, 0, 60);
    run(g, 0.15, true);
    expect(g.foes[0].st).toBe('cracked');
    move(g, 300, 100);
    run(g, 1);
    expect(g.hero.st).toBe('run');
    expect(g.score).toBe(0);
    // 겨누면 멈춰 서고, 손을 떼면 그 자리에서 칼을 넣음
    run(g, 0.1, true);
    expect(g.going).toBe(null);
    const x = g.hero.x;
    run(g, 0.8);
    expect(g.hero.x).toBe(x);
    expect(g.score).toBe(10);
    // 돌진 중에 누른 이동은 돌진이 끝난 뒤에, 그 뒤의 돌진은 이동을 끊음
    dash(g, 0, 1, 40);
    move(g, x - 30, g.hero.y);
    run(g, 0.1);
    expect(g.hero.st).toBe('run');
    dash(g, 0, -1, 40);
    run(g, 0.3);
    expect([g.hero.st, g.going]).toEqual(['idle', null]);
  });

  it('경험치: 한꺼번에 많이 깰수록 더 차고, 가득 차면 강화 셋 가운데 하나를 고를 때까지 멈췄다가 레벨이 오름', () => {
    const g = arena([foe(1, 130, 100), foe(2, 150, 100), foe(3, 170, 100)]);
    for (const f of g.foes) [f.st, f.t] = ['rest', 99];
    dash(g, 1, 0, 100);
    run(g, 1.2);
    // 셋을 한꺼번에: 3 + 3·2/4 = 4.5
    expect([g.foes.length, g.xp, g.level, g.pick]).toEqual([0, 4.5, 1, null]);
    g.xp = need(1) - 1;
    g.foes.push(foe(4, 160, 100));
    dash(g, -1, 0, 100);
    run(g, 1.2);
    expect(g.pick?.length).toBe(3);
    expect(new Set(g.pick).size).toBe(3);
    // 체력이 가득이면 회복은 안 나옴
    expect(g.pick).not.toContain('heart');
    const { x } = g.hero;
    const time = g.time;
    expect(dash(g, 1, 0, 60)).toBe(false);
    expect(move(g, 10, 100)).toBe(false);
    run(g, 1);
    expect([g.hero.x, g.level, g.time]).toEqual([x, 1, time]);
    expect(choose(g, 5)).toBe(false);
    expect(choose(g, 0)).toBe(true);
    expect([g.pick, g.level, g.xp]).toEqual([null, 2, 0]);
    expect(Object.values(g.ups).reduce((a, b) => a + b)).toBe(1);
  });

  it('쉴 틈 없이: 시간이 지나면 단계가 오르고, 적이 계속 나오며, 때가 되면 보스가 나옴 (졸개도 그대로)', () => {
    const g = newSlash(320, 208, 3);
    g.hero.inv = 1e9;
    run(g, STAGE + 1);
    expect(g.stage).toBe(2);
    expect(g.foes.length).toBeGreaterThan(5);
    // 판을 비우고 보스가 나올 때로: 보스가 나온 뒤에도 졸개는 계속 나옴
    g.foes = [];
    g.time = BOSS.every - 0.1;
    g.spawnT = 0;
    run(g, 0.5);
    expect(g.foes.filter((f) => f.kind === 'boss').length).toBe(1);
    const others = g.foes.length;
    run(g, 6);
    expect(g.foes.length).toBeGreaterThan(others);
    expect(g.foes.filter((f) => f.kind === 'boss').length).toBe(1);
  });

  it('강화: 기력 칸·돌진 거리·칼 넓이·칼바람·얼음 파편이 규칙에 반영됨', () => {
    const pick = (
      g: ReturnType<typeof arena>,
      u: (typeof UPGRADES)[number]
    ) => {
      g.pick = [u];
      choose(g, 0);
    };
    const g = arena([foe(1, 150, 118), foe(2, 215, 100), foe(3, 232, 104)]);
    for (const f of g.foes) [f.st, f.t] = ['rest', 99];
    // 기본: 길에서 18점 떨어진 적은 안 베이고, 100점까지만 감
    dash(g, 1, 0, 999);
    run(g, 0.3, true);
    expect(g.hero.x).toBe(200);
    expect(g.foes.map((f) => f.st)).toEqual(['rest', 'rest', 'rest']);
    g.hero.x = 100;
    for (const u of ['ki', 'stride', 'edge', 'edge', 'gust'] as const)
      pick(g, u);
    expect([g.stat.ki, g.hero.ki, g.stat.dash]).toEqual([KI + 1, KI + 1, 118]);
    // 되찾는 기력: 적을 깰 때마다 한 칸
    const w = arena([foe(1, 130, 100)]);
    pick(w, 'surge');
    dash(w, 1, 0, 60);
    expect(w.hero.ki).toBe(KI - 1);
    run(w, 0.9);
    expect([w.foes.length, w.hero.ki]).toEqual([0, KI]);
    // 칼이 넓어져 18점 떨어진 적도 베이고, 멈춘 자리 (218) 둘레의 적은 칼바람에 베임
    dash(g, 1, 0, 999);
    run(g, 0.3, true);
    expect(g.hero.x).toBe(218);
    expect(g.foes.map((f) => f.st)).toEqual(['cracked', 'cracked', 'cracked']);
    // 얼음 파편: 깨진 적 곁의 적에 금이 가고, 가만히 있으면 이어서 깨짐
    const h = arena([foe(1, 130, 100), foe(2, 146, 100), foe(3, 250, 100)]);
    for (const f of h.foes) [f.st, f.t] = ['rest', 99];
    pick(h, 'shard');
    h.foes[1].y = 130;
    dash(h, 1, 0, 40);
    run(h, 0.1, true);
    h.foes[1].y = 100;
    run(h, 0.8);
    expect(h.foes.map((f) => [f.id, f.st])).toEqual([
      [2, 'cracked'],
      [3, 'rest'],
    ]);
    run(h, 0.8);
    expect(h.foes.map((f) => f.id)).toEqual([3]);
    expect(h.score).toBe(20);
  });

  it('쏘는 적: 멀리서 겨눴다가 불덩이를 쏘고, 불덩이는 맞으면 아프고 돌진으로 베면 사라짐', () => {
    const shooter = { ...foe(1, 200, 100), kind: 'shot' as const, cool: 0.1 };
    const g = arena([shooter]);
    run(g, 0.3);
    expect(g.foes[0].st).toBe('wind');
    run(g, SHOOTER.aim);
    expect(g.shots.length).toBe(1);
    expect(g.shots[0].vx).toBeCloseTo(-SHOOTER.speed);
    // 가만히 있으면 맞음
    run(g, 100 / SHOOTER.speed + 0.1);
    expect([g.hero.hp, g.shots.length]).toEqual([HP - 1, 0]);
    // 다음 불덩이는 마주 돌진해 베어 없앰 (맞지 않음)
    g.hero.inv = 0;
    while (!g.shots.length) step(g, DT, false);
    run(g, 0.3);
    dash(g, 1, 0, 100);
    run(g, 0.2, true);
    expect([g.hero.hp, g.shots.length]).toEqual([HP - 1, 0]);
    expect(g.ev.some((e) => e.t === 'pop')).toBe(true);
  });

  it('내려찍는 적: 가까이 오면 제 둘레에 터질 자리를 놓고, 그 안에 있으면 맞음 (밖으로 나가거나 그 적을 베면 괜찮음)', () => {
    const ogre = () => ({ ...foe(1, 122, 100), kind: 'slam' as const });
    const g = arena([ogre()]);
    run(g, 0.1);
    expect(g.foes[0].st).toBe('wind');
    expect(g.zones.map((z) => [z.x, z.y, z.r])).toEqual([[122, 100, SLAM.r]]);
    run(g, SLAM.cast);
    expect([g.hero.hp, g.zones.length]).toEqual([HP - 1, 0]);
    expect(g.ev.some((e) => e.t === 'boom')).toBe(true);
    // 달려서 밖으로 나가면 안 맞음
    const out = arena([ogre()]);
    run(out, 0.1);
    move(out, 60, 100);
    run(out, SLAM.cast);
    expect([out.hero.hp, out.zones.length]).toEqual([HP, 0]);
    // 예고하는 적을 베면 터질 자리도 사라짐
    const cut = arena([ogre()]);
    run(cut, 0.1);
    dash(cut, 1, 0, 60);
    run(cut, 0.2, true);
    expect([cut.foes[0].st, cut.zones.length]).toEqual(['cracked', 0]);
  });

  it('보스: 얼지 않고 한 돌진에 칼금 하나, 칼을 넣으면 칼금만큼 체력이 깎이고 다 닳으면 깨짐', () => {
    const boss = {
      ...foe(1, 150, 100),
      kind: 'boss' as const,
      hp: 3,
      cool: 99,
    };
    const g = charged(arena([boss]));
    g.foes[0].st = 'rest';
    g.foes[0].t = 99;
    // 몸집이 커서 길에서 조금 떨어져도 베이고, 한 번 지나가면 칼금 하나
    dash(g, 1, 0.2, 100);
    run(g, 0.3, true);
    expect([g.foes[0].marks, g.foes[0].st, g.foes[0].hp]).toEqual([
      1,
      'rest',
      3,
    ]);
    dash(g, -1, -0.2, 100);
    run(g, 0.3, true);
    expect(g.foes[0].marks).toBe(2);
    // 칼을 넣으면 그만큼 깎임 (깨진 적은 없으니 점수는 그대로)
    run(g, 0.8);
    expect([g.foes[0].hp, g.foes[0].marks, g.score]).toEqual([1, 0, 0]);
    expect(g.ev.some((e) => e.t === 'bossHit' && e.n === 2 && e.hp === 1)).toBe(
      true
    );
    // 남은 체력을 깎으면 깨지고 점수를 더 받음
    dash(g, 1, 0.2, 100);
    run(g, 1.2);
    expect(g.foes.length).toBe(0);
    expect(g.score).toBe(10 + BOSS.score);
  });

  it('보스: 때가 되면 나와서 기술을 차례로 씀 (둘레 내려찍기 → 사방 불덩이 → 잇달아 떨어뜨리기)', () => {
    const g = newSlash(320, 208, 7);
    g.time = BOSS.every;
    g.spawnT = 0;
    g.hero.inv = 1e9;
    step(g, DT, false);
    expect(g.foes.map((f) => f.kind)).toEqual(['boss']);
    expect(g.ev.some((e) => e.t === 'boss')).toBe(true);
    // 졸개 없이 보스만 두고, 기술을 시작할 때마다 무엇이 생기는지 봄
    g.spawnT = 1e9;
    const boss = g.foes[0];
    const seen: string[] = [];
    for (let t = 0; t < 12 && seen.length < 3; t += DT) {
      const [was, shots] = [boss.st, g.shots.length];
      step(g, DT, false);
      if (was !== 'wind' && boss.st === 'wind') {
        const rs = g.zones.map((z) => z.r);
        if (rs.includes(BOSS.r)) seen.push('slam');
        else if (rs.filter((r) => r === BOSS.drop).length === BOSS.drops)
          seen.push('drop');
      }
      if (g.shots.length >= shots + BOSS.ring) seen.push('ring');
    }
    expect(seen).toEqual(['slam', 'ring', 'drop']);
  });

  /** 강화를 하나 얻음 (레벨도 오름) */
  const take = (g: Slash, u: Upgrade) => {
    g.pick = [u];
    choose(g, 0);
    return g;
  };
  const evs = (g: Slash, t: string) => g.ev.filter((e) => e.t === t);

  it('가속: 쉬지 않고 이어서 돌진할수록 멀리 나가고, 쉬거나 칼을 넣으면 처음부터', () => {
    const g = take(charged(arena([]), 4), 'chain');
    g.hero.x = 40;
    const go = (dx: number) => {
      const x = g.hero.x;
      dash(g, dx, 0, 999);
      run(g, 0.3, true);
      return Math.abs(g.hero.x - x);
    };
    const [a, b, c] = [go(1), go(1), go(-1)];
    expect(a).toBeCloseTo(100, 0);
    expect(b).toBeCloseTo(100 * (1 + CHAIN.more), 0);
    expect(c).toBeCloseTo(100 * (1 + CHAIN.more * 2), 0);
    expect(evs(g, 'dash').map((e) => 'n' in e && e.n)).toEqual([1, 2, 3]);
    // 한참 쉬었다가 하면 다시 첫 단계
    run(g, 1, true);
    g.hero.ki = 1;
    expect(go(1)).toBeCloseTo(100, 0);
    // 가속이 없으면 늘 첫 단계
    const plain = charged(arena([]));
    dash(plain, 1, 0, 999);
    run(plain, 0.3, true);
    dash(plain, 1, 0, 999);
    expect(evs(plain, 'dash').map((e) => 'n' in e && e.n)).toEqual([1, 1]);
  });

  it('쇄빙: 금 간 적을 돌진으로 한 번 더 베면 칼을 넣지 않아도 깨짐 (같은 돌진에 금 간 적은 그대로)', () => {
    const g = take(
      charged(arena([foe(1, 130, 100), foe(2, 150, 100)])),
      'smash'
    );
    g.stat.regain = 1;
    dash(g, 1, 0, 80);
    run(g, 0.2, true);
    // 처음 베면 금만 감
    expect(g.foes.map((f) => f.st)).toEqual(['cracked', 'cracked']);
    expect(g.score).toBe(0);
    // 되돌아오며 한 번 더 베면 돌진이 끝날 때 한꺼번에 깨짐 (점수는 칼을 넣었을 때와 같이)
    const ki = g.hero.ki;
    dash(g, -1, 0, 80);
    run(g, 0.2, true);
    expect(g.foes).toHaveLength(0);
    expect(g.score).toBe(40);
    expect(g.most).toBe(2);
    expect(evs(g, 'break').map((e) => 'dash' in e && e.dash)).toEqual([true]);
    // 칼을 넣은 게 아니어서 기력은 돌진에 쓴 만큼만 줄어듦
    expect(g.hero.ki).toBe(ki - 1);
    // 얼음 검이 낸 금도 다음 돌진에 깨지고, 쇄빙이 없으면 그대로 금만 간 채
    const plain = charged(arena([foe(1, 130, 100)]));
    dash(plain, 1, 0, 80);
    run(plain, 0.2, true);
    dash(plain, -1, 0, 80);
    run(plain, 0.2, true);
    expect(plain.foes.map((f) => f.st)).toEqual(['cracked']);
  });

  it('무쌍: 한꺼번에 많이 깨면 잠깐 돌진에 기력이 안 듦', () => {
    const line = Array.from({ length: FRENZY.n }, (_, k) =>
      foe(k + 1, 120 + k * 12, 100)
    );
    const g = take(arena(line), 'frenzy');
    g.stat.dash = 120;
    dash(g, 1, 0, 120);
    run(g, 1);
    expect(g.foes).toHaveLength(0);
    expect(evs(g, 'frenzy')).toHaveLength(1);
    expect(g.hero.free).toBeGreaterThan(0);
    g.hero.ki = 0;
    expect(dash(g, -1, 0, 60)).toBe(true);
    expect(g.hero.ki).toBe(0);
    // 시간이 지나면 다시 기력이 듦
    run(g, FRENZY.time + 0.5, true);
    g.hero.ki = 0;
    expect(dash(g, 1, 0, 60)).toBe(false);
  });

  it('얼음 검: 가까운 적에게 날아가 금을 내고 (깨는 것은 납도), 먼 적은 그대로', () => {
    const g = take(arena([foe(1, 150, 100), foe(2, 290, 100)]), 'sword');
    expect(g.swords).toHaveLength(0);
    run(g, 1.2, true);
    expect(g.swords).toHaveLength(1);
    expect(g.foes.map((f) => f.st)).toEqual(['cracked', 'walk']);
    // 돌진이 아니어서 벤 방향이 함께 옴
    expect(evs(g, 'cut').some((e) => 'dx' in e && e.dx! > 0.9)).toBe(true);
    expect(g.score).toBe(0);
    // 가만히 서 있으면 칼을 넣어 깨짐
    run(g, 0.8);
    expect(g.foes.map((f) => f.id)).toEqual([2]);
    expect(g.score).toBe(10);
  });

  it('검무: 칼을 넣는 순간, 쉬고 있던 검이 모두 날아감', () => {
    const g = arena([foe(1, 130, 100), foe(2, 100, 150), foe(3, 60, 100)]);
    for (const u of ['sword', 'sword', 'rain'] as const) take(g, u);
    run(g, 0.01, true);
    // 검은 한참 뒤에나 날아갈 차례
    for (const w of g.swords) w.t = 99;
    dash(g, 1, 0, 60);
    run(g, 1);
    // 첫째 적이 깨지는 순간 두 검이 나머지 둘에게 날아가 금을 냄
    expect(g.foes.map((f) => f.id)).toEqual([2, 3]);
    run(g, 0.3, true);
    expect(g.foes.map((f) => f.st)).toEqual(['cracked', 'cracked']);
  });

  it('패링: 내려치기 직전의 적을 돌진으로 베면 기력을 돌려받음 (일찍 베면 그냥 벰)', () => {
    const windup = (t: number, parry: boolean) => {
      const g = arena([{ ...foe(1, 130, 100), st: 'wind', t }]);
      if (parry) take(g, 'parry');
      const ki = g.hero.ki;
      dash(g, 1, 0, 60);
      run(g, 0.05, true);
      return { got: evs(g, 'parry').length, back: g.hero.ki === ki, g };
    };
    expect(windup(0.1, true)).toMatchObject({ got: 1, back: true });
    expect(windup(0.4, true)).toMatchObject({ got: 0, back: false });
    expect(windup(0.1, false)).toMatchObject({ got: 0, back: false });
    // 코앞까지 온 불덩이도 패링
    const g = take(arena([]), 'parry');
    g.shots.push({ id: 9, x: 118, y: 100, vx: -SHOOTER.speed, vy: 0 });
    dash(g, 1, 0, 60);
    run(g, 0.05, true);
    expect(evs(g, 'parry')).toHaveLength(1);
    expect(g.shots).toHaveLength(0);
  });

  it('방어 자세: 가만히 서 있으면 다음 한 대를 막고 둘레를 벰, 막은 뒤에는 한동안 못 막음', () => {
    const g = take(arena([]), 'stance');
    expect(guarding(g)).toBe(false);
    run(g, 1.1, true);
    expect(guarding(g)).toBe(true);
    g.foes.push({ ...foe(1, 112, 100), st: 'wind', t: 0.05 });
    run(g, 0.1, true);
    expect(g.hero.hp).toBe(HP);
    expect(evs(g, 'guard')).toHaveLength(1);
    expect(g.foes[0].st).toBe('cracked');
    // 바로 또 맞으면 아픔
    run(g, 0.7, true);
    expect(guarding(g)).toBe(false);
    g.foes.push({ ...foe(2, 112, 100), st: 'wind', t: 0.05 });
    run(g, 0.1, true);
    expect(g.hero.hp).toBe(HP - 1);
    // 달리면 자세가 풀림
    const h = take(arena([]), 'stance');
    run(h, 1.1, true);
    move(h, 160, 100);
    run(h, 0.1);
    expect(guarding(h)).toBe(false);
  });

  it('탄 반사: 벤 불덩이가 적에게 날아가 금을 냄 (주인공은 안 맞음)', () => {
    const g = take(arena([foe(1, 240, 100)]), 'reflect');
    g.shots.push({ id: 9, x: 130, y: 100, vx: -SHOOTER.speed, vy: 0 });
    dash(g, 1, 0, 60);
    run(g, 0.1, true);
    expect(g.shots.map((b) => b.own)).toEqual([true]);
    run(g, 1, true);
    expect(g.shots).toHaveLength(0);
    expect(g.foes[0].st).toBe('cracked');
    expect(g.hero.hp).toBe(HP);
  });

  it('역습: 패링 뒤 다음 돌진은 기력이 안 들고 두 배 멀리 나감', () => {
    const g = arena([{ ...foe(1, 60, 100), st: 'wind', t: 0.1 }]);
    g.hero.x = 80;
    for (const u of ['parry', 'mirror'] as const) take(g, u);
    dash(g, -1, 0, 40);
    run(g, 0.1, true);
    expect(g.hero.zen).toBeGreaterThan(0);
    g.hero.ki = 0;
    const x = g.hero.x;
    expect(dash(g, 1, 0, 999)).toBe(true);
    run(g, 0.5, true);
    expect(g.hero.x - x).toBeCloseTo(100 * ZEN.mult, 0);
    expect(g.hero.ki).toBe(0);
    // 한 번 쓰면 끝
    expect(dash(g, -1, 0, 60)).toBe(false);
  });

  it('고르기: 궁극기는 그 갈래를 세 번 고른 뒤에, 검을 다루는 강화는 검이 있어야 나옴', () => {
    /** 적 하나를 깨서 레벨을 올렸을 때 나오는 강화 */
    const offer = (seed: number, had: Partial<Record<Upgrade, number>>) => {
      const g = newSlash(320, 208, seed);
      g.spawnT = 1e9;
      g.hero.x = g.hero.y = 100;
      Object.assign(g.ups, had);
      g.foes = [foe(1, 130, 100)];
      g.xp = need(g.level);
      dash(g, 1, 0, 60);
      run(g, 1);
      return g.pick ?? [];
    };
    const seeds = Array.from({ length: 60 }, (_, k) => k + 1);
    const caps = Object.values(CAP);
    const fresh = seeds.flatMap((k) => offer(k, {}));
    expect(fresh.length).toBe(seeds.length * 3);
    expect(fresh.some((u) => caps.includes(u))).toBe(false);
    expect(fresh.some((u) => u === 'volley' || u === 'range')).toBe(false);
    // 연속 돌진을 세 번 고르면 그 궁극기만 나오기 시작
    const rush = seeds.flatMap((k) => offer(k, { ki: 2, flow: 1 }));
    expect(rush).toContain(CAP.rush);
    expect(rush).not.toContain(CAP.blade);
    expect(rush).not.toContain(CAP.guard);
    // 검이 있으면 검 강화가 나옴
    const blade = seeds.flatMap((k) => offer(k, { sword: 1 }));
    expect(blade).toContain('volley');
    expect(blade).toContain('range');
  });

  it('뒤쪽 단계: 시간이 갈수록 졸개가 더 많이·빨리 나오고, 레벨은 갈수록 더디게 오름', () => {
    /** 그 단계에서 한참 두었을 때 한꺼번에 있는 졸개 수와 가장 빠른 졸개 */
    const crowd = (stage: number) => {
      const g = newSlash(320, 208, 3);
      g.hero.inv = 1e9;
      g.time = (stage - 1) * STAGE;
      g.bosses = 99;
      let most = 0;
      let fast = 0;
      for (let t = 0; t < 20; t += DT) {
        step(g, DT, true);
        most = Math.max(most, g.foes.length);
        fast = Math.max(fast, ...g.foes.map((f) => f.speed));
      }
      return { most, fast };
    };
    const [early, mid, far] = [
      crowd(2),
      crowd(LATE.from),
      crowd(LATE.from + 14),
    ];
    expect(early.most).toBeLessThanOrEqual(CROWD.base + 2 * CROWD.cap + 8);
    expect(mid.most).toBeGreaterThan(early.most + 10);
    expect(far.most).toBeGreaterThan(mid.most + 20);
    expect(far.fast).toBeGreaterThan(mid.fast + 10);
    // 레벨이 높을수록 다음 레벨까지가 훨씬 멂
    expect([1, 2, 3].map(need)).toEqual([10, 20, 34]);
    expect(need(30) - need(29)).toBeGreaterThan((need(5) - need(4)) * 4);
  });

  it('무쌍은 켜진 뒤 한동안 다시 안 켜지고, 칼을 빨리 넣게 되면 넣은 직후 안 맞는 시간도 짧아짐', () => {
    const row = (g: Slash) => {
      g.foes = Array.from({ length: FRENZY.n }, (_, k) =>
        foe(50 + k, g.hero.x + 20 + k * 12, g.hero.y)
      );
      dash(g, 1, 0, 120);
      run(g, 1);
    };
    const g = take(arena([]), 'frenzy');
    g.hero.x = 60;
    g.stat.dash = 120;
    row(g);
    g.hero.x = 60;
    g.hero.ki = 1;
    row(g);
    expect(evs(g, 'frenzy')).toHaveLength(1);
    // 칼을 넣은 순간 남은 무적 시간
    const after = (quick: boolean) => {
      const h = arena([foe(1, 130, 100)]);
      if (quick) for (let k = 0; k < UP_MAX.draw; k++) take(h, 'draw');
      // 강화를 고른 직후의 무적은 빼고 봄
      h.hero.inv = 0;
      dash(h, 1, 0, 60);
      while (h.foes.length) step(h, DT, false);
      return h.hero.inv;
    };
    expect(after(true)).toBeLessThan(after(false) * 0.6);
  });

  it('얼음 검은 다섯 자루까지', () => {
    const g = arena([]);
    for (let k = 0; k < UP_MAX.sword; k++) take(g, 'sword');
    run(g, 0.1, true);
    expect(g.swords).toHaveLength(5);
  });

  it('어림 조작: 가까운 적으로 돌진하다 칼을 넣으면 가만히 있을 때보다 훨씬 오래 버팀', () => {
    const levels: number[] = [];
    let finite = true;
    for (let seed = 1; seed <= 12; seed++) {
      const g = newSlash(320, 208, seed);
      let next = 0;
      for (let t = 0; t < 240 && !g.over; t += DT) {
        const h = g.hero;
        const live = g.foes.filter(
          (f) => f.st !== 'cracked' && f.st !== 'spawn'
        );
        const dist = (f: Foe) => Math.hypot(f.x - h.x, f.y - h.y);
        const near = live.sort((a, b) => dist(a) - dist(b))[0];
        const calm = !near || dist(near) > 45;
        const cracked = g.foes.length > live.length;
        // 사람처럼 0.25초에 한 번쯤, 급하지 않고 벤 적이 있으면 멈춰서 칼을 넣음
        if (t >= next && near && !(cracked && calm)) {
          if (dash(g, near.x - h.x, near.y - h.y, dist(near) + 30))
            next = t + 0.25;
        }
        // 레벨이 오르면 첫 강화를 고름
        if (g.pick) choose(g, 0);
        step(g, DT, false);
        // expect를 매 순간 부르면 느려서 모아 두었다 한 번에
        finite &&= Number.isFinite(h.x + h.y);
        g.ev.length = 0;
      }
      levels.push(g.level);
    }
    expect(finite).toBe(true);
    // 절반 넘는 판에서 레벨이 여러 번 오름 (가만히 있으면 한 번도 못 올림)
    levels.sort((a, b) => a - b);
    expect(levels[Math.floor(levels.length / 2)]).toBeGreaterThanOrEqual(3);
  });
});
