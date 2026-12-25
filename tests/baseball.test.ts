import { describe, expect, it } from 'vitest';
import {
  CLOCK,
  TAKE,
  TIMES,
  batted,
  carryOf,
  fenceAt,
  fielding,
  judgePitch,
  PULL,
  PUSH,
  BUNT,
  gridCol,
  gridRow,
  scatter,
  judge,
  newBaseball,
  pitchMove,
  play,
  replay,
  swingMove,
  toMove,
  type Baseball,
} from '../src/games/baseball/rules/baseball';

/** 투구 (구종, 코스) 다음 타격 */
const pa = (g: Baseball, type: number, zone: number, swing: number) => {
  const a = play(g, pitchMove(type, zone));
  expect(a, '투구').not.toBeNull();
  const b = play(a!, swing);
  expect(b, '타격').not.toBeNull();
  return b!;
};
/** 딱 맞은 당겨치기 (한가운데 칸, 정타 때 20ms 일찍 = 타이밍 칸 7) */
const perfectMid = swingMove(40, 9, PULL);
/** 여러 판 번호로 타구 평균 (같은 수라도 판 번호마다 조금씩 다름) */
const avg = (
  pitch: number,
  swing: number,
  key: 'ev' | 'la' | 'spray' | 'power'
) => {
  let sum = 0;
  let k = 0;
  for (let n = 1; n <= 400; n++) {
    const b = batted(pitch, swing, n);
    if (b) {
      sum += b[key];
      k++;
    }
  }
  return k ? sum / k : NaN;
};

describe('야구 규칙', () => {
  it('차례: 공을 기다리면 투수 (초는 홈 0), 공이 오면 타자 (초는 원정 1)', () => {
    const g = newBaseball();
    expect(toMove(g)).toBe(0);
    const a = play(g, pitchMove(0, 40))!;
    expect(toMove(a)).toBe(1);
    // 투수 차례에 타격 수는 못 둠, 타자 차례에 투구는 못 둠
    expect(play(g, TAKE)).toBeNull();
    expect(play(a, pitchMove(0, 40))).toBeNull();
  });

  it('안 치면 존 안은 스트라이크, 밖은 볼, 4볼 볼넷·3스트라이크 삼진', () => {
    let g = newBaseball();
    g = pa(g, 0, 40, TAKE);
    expect([g.balls, g.strikes]).toEqual([0, 1]);
    g = pa(g, 0, 13, TAKE);
    g = pa(g, 0, 67, TAKE);
    g = pa(g, 0, 37, TAKE);
    expect([g.balls, g.strikes]).toEqual([3, 1]);
    g = pa(g, 1, 43, TAKE);
    expect(g.last!.outcome).toBe('walk');
    expect(g.bases).toEqual([true, false, false]);
    expect([g.balls, g.strikes]).toEqual([0, 0]);
    for (let k = 0; k < 3; k++) g = pa(g, 2, 30, TAKE);
    expect(g.last!.outcome).toBe('strikeout');
    expect(g.outs).toBe(1);
    // 삼진은 던진 쪽 (초는 홈 투수)에 쌓임
    expect(g.ks).toEqual([1, 0]);
    for (let k = 0; k < 3; k++) g = pa(g, 2, 30, TAKE);
    expect(g.ks).toEqual([2, 0]);
  });

  it('맞힘: 타이밍·높이·좌우가 맞을수록 세고, 볼을 치면 약하고, 많이 빗나가면 헛스윙', () => {
    const mid = pitchMove(0, 40);
    expect(batted(mid, perfectMid, 1)!.power).toBe(1);
    // 정타 때에서 멀어질수록 약함 (당겨치기: 15ms 안 정타 · 35ms 잘 맞음 · 70ms 빗맞음 · 그 밖 헛스윙)
    expect(batted(mid, swingMove(40, 11, PULL), 1)!.power).toBeLessThan(1); // 20ms 늦음
    expect(batted(mid, swingMove(40, 17, PULL), 1)).toBeNull(); // 정타 때보다 80ms 늦음
    // 높이: 세 줄이면 헛스윙, 두 줄은 빗맞음 (약함)
    expect(batted(mid, swingMove(13, 9, PULL), 1)).toBeNull();
    expect(avg(mid, swingMove(22, 9, PULL), 'power')).toBeLessThan(0.7);
    // 좌우: 손잡이 쪽 (우타는 왼쪽 칸이 공)으로 세 칸이면 헛스윙
    expect(batted(mid, swingMove(43, 9, PULL), 1)).toBeNull();
    // 배트 끝 쪽은 한 칸 더 김 (가로 4칸): 우타가 공보다 두 칸 왼쪽을 노리면 (공이 배트 끝 쪽 두 칸) 잘 맞고,
    // 세 칸이면 빗맞음 (약함), 네 칸이면 헛스윙. 좌타는 거울처럼 반대 (두 칸이 손잡이 쪽이라 빗맞음)
    expect(avg(mid, swingMove(38, 9, PULL), 'power')).toBeGreaterThan(0.85);
    expect(avg(mid, swingMove(37, 9, PULL), 'power')).toBeLessThan(0.6);
    expect(batted(mid, swingMove(36, 9, PULL), 1)).toBeNull();
    expect(avg(mid, swingMove(38, 9, PULL, 1), 'power')).toBeLessThan(0.6);
    expect(avg(mid, swingMove(42, 9, PULL, 1), 'power')).toBeGreaterThan(0.85);
    expect(batted(mid, swingMove(37, 9, PULL, 1), 1)).toBeNull();
    // 볼 (존 밖)을 치면 약함
    const ball = pitchMove(0, 37); // 왼쪽 두 번째 칸 (존 밖)
    expect(avg(ball, swingMove(37, 9, PULL), 'power')).toBeLessThan(1);
    // 빠른 공일수록 맞으면 더 세게 (같은 포심, 구속 단계만 다름)
    expect(avg(pitchMove(0, 40, 4), perfectMid, 'ev')).toBeGreaterThan(
      avg(pitchMove(0, 40, 0), perfectMid, 'ev')
    );
    expect(judge(mid, swingMove(40, 20, PULL), 5)).toBe('whiff');
  });

  it('발사각: 배트가 공보다 아래면 뜬공, 위면 땅볼, 같은 줄이면 그 사이 (라인드라이브 위주)', () => {
    const mid = pitchMove(0, 40);
    const under = avg(mid, swingMove(49, 9, PULL), 'la'); // 배트가 한 줄 아래
    const square = avg(mid, swingMove(40, 9, PULL), 'la');
    const over = avg(mid, swingMove(31, 9, PULL), 'la'); // 한 줄 위
    expect(under).toBeGreaterThan(square);
    expect(square).toBeGreaterThan(over);
    expect(over).toBeLessThan(5);
    // 가라앉는 공 (투심)은 같은 스윙에도 땅볼 쪽
    expect(avg(pitchMove(8, 40), swingMove(40, 9, PULL), 'la')).toBeLessThan(
      square
    );
  });

  it('결과는 타구대로: 세게 뜬 공은 홈런, 높이 뜬 공은 아웃, 땅볼은 대개 아웃 (결과와 타구가 늘 같이 기록)', () => {
    // 여러 승부로 모음 (볼카운트·구속·타이밍을 조금씩 바꿔 72번: 타구 흔들림은 기록에서 만든 수라 같은 승부면 늘 같음)
    const count = (aim: number) => {
      const c: Record<string, number> = {};
      for (let balls = 0; balls < 4; balls++)
        for (let strikes = 0; strikes < 3; strikes++)
          for (const speed of [3, 4])
            for (const time of [8, 9, 10]) {
              let g = newBaseball();
              for (let b = 0; b < balls; b++) g = pa(g, 0, 0, TAKE);
              for (let b = 0; b < strikes; b++) g = pa(g, 0, 40, TAKE);
              g = play(
                play(g, pitchMove(0, 40, speed))!,
                swingMove(aim, time, PULL)
              )!;
              // 맞은 공은 타구가 기록에 남음
              if (g.last!.outcome !== 'whiff')
                expect(g.last!.ball).not.toBeNull();
              else expect(g.last!.ball).toBeNull();
              c[g.last!.outcome] = (c[g.last!.outcome] ?? 0) + 1;
            }
      return (o: string) => c[o] ?? 0;
    };
    // 정타 뜬공 (배트를 한 줄 아래로 당겨치기): 홈런이 꽤 나옴 (72번 중 8분의 1 넘게)
    expect(count(49)('homer')).toBeGreaterThan(9);
    // 두 줄 아래 (팝플라이): 안타 없음
    const pop = count(58);
    expect(pop('single') + pop('homer')).toBe(0);
    // 땅볼 (한 줄 위): 홈런 없음, 아웃도 많이 나옴 (3분의 1 넘게)
    const ground = count(31);
    expect(ground('homer')).toBe(0);
    expect(ground('out')).toBeGreaterThan(24);
  });

  it('아웃은 수비 자리로: 같은 타구라도 수비 정면은 아웃, 사이로 가면 안타 (좌타는 거울처럼 반대)', () => {
    const rr = () => 0.99;
    const ground = (spray: number, ev = 140) => ({
      ev,
      la: 0,
      spray,
      dist: 0,
      power: 1,
    });
    // 우타가 13° 당긴 땅볼 = 유격수 정면 → 아웃 (공은 유격수 자리에서 멈춤), 24° = 3루수·유격수 사이 → 안타
    expect(fielding(ground(13), 0, rr)).toEqual({ outcome: 'out', at: 44 });
    expect(fielding(ground(24), 0, rr).outcome).toBe('single');
    // 좌타는 거울: 24° 당기면 1루수·2루수 사이, 13° 밀면 유격수 정면
    expect(fielding(ground(24), 1, rr).outcome).toBe('single');
    expect(fielding(ground(-13), 1, rr).outcome).toBe('out');
    // 가운데로 높이 멀리 뜬 공은 중견수가 잡고, 중견수 앞에 짧게 떨어지는 직선타는 안타
    const fly = { ev: 150, la: 30, spray: 0, dist: carryOf(150, 30), power: 1 };
    expect(fielding(fly, 0, rr).outcome).toBe('out');
    const bloop = {
      ev: 110,
      la: 15,
      spray: 0,
      dist: carryOf(110, 15),
      power: 1,
    };
    expect(fielding(bloop, 0, rr).outcome).toBe('single');
    // 펜스를 넘으면 수비와 상관없이 홈런
    const deep = {
      ev: 175,
      la: 28,
      spray: 0,
      dist: carryOf(175, 28),
      power: 1,
    };
    expect(fielding(deep, 0, rr).outcome).toBe('homer');
  });

  it('파울 뜬공: 파울 지역 (관중석 벽 안)에 높이 뜨면 포수·1루수·3루수가 잡아 아웃, 관중석으로 가거나 낮은 파울은 파울', () => {
    const rr = () => 0.99;
    // 우타가 50° 당긴 (3루 쪽 파울 지역) 높은 뜬공, 40m쯤: 3루수가 잡음
    const pop = {
      ev: 110,
      la: 60,
      spray: 50,
      dist: carryOf(110, 60),
      power: 0.3,
    };
    expect(fielding(pop, 0, rr)).toMatchObject({ outcome: 'out' });
    // 파울 라인에서 멀리 (관중석) 가면 파울
    const stands = { ...pop, spray: 80, dist: 60 };
    expect(fielding(stands, 0, rr).outcome).toBe('foul');
    // 낮게 파울 라인 밖으로 간 타구는 파울
    const liner = {
      ev: 150,
      la: 10,
      spray: 50,
      dist: carryOf(150, 10),
      power: 1,
    };
    expect(fielding(liner, 0, rr).outcome).toBe('foul');
  });

  it('2스트라이크 뒤 파울은 그대로', () => {
    let g = newBaseball();
    g = pa(g, 0, 40, TAKE);
    g = pa(g, 0, 40, TAKE);
    // 빗맞음 (타이밍 ±60~90ms, 높이 한 줄 어긋남 → 1) 은 파울이 될 수 있음: 파울이 나올 때까지
    for (let t = 0; t < 19 && g.last!.outcome !== 'foul'; t++) {
      const n = play(play(g, pitchMove(0, 40))!, swingMove(31, t))!;
      if (n.last!.outcome === 'foul') g = n;
    }
    expect(g.last!.outcome).toBe('foul');
    expect(g.strikes).toBe(2);
  });

  it('주자 진루: 홈런은 모두 들어오고, 볼넷은 밀어내기만', () => {
    // 만루 만들기 (볼넷 셋)
    let g = newBaseball();
    for (let k = 0; k < 3; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.bases).toEqual([true, true, true]);
    expect(g.runs).toEqual([0, 0]);
    for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.runs).toEqual([0, 1]);
    // 홈런이 나올 때까지 딱 맞은 스윙 (결과는 기록에 따라 정해짐): 만루 홈런이면 4점
    let homers = 0;
    for (let k = 0; k < 60 && g.half === 0; k++) {
      const before = g;
      g = pa(g, 0, 40, perfectMid);
      const o: string = g.last!.outcome;
      if (o === 'homer') {
        homers++;
        const on = before.bases.filter(Boolean).length;
        expect(g.runs[1] - before.runs[1]).toBe(on + 1);
        expect(g.bases).toEqual([false, false, false]);
      }
    }
    expect(homers).toBeGreaterThan(0);
  });

  it('3아웃이면 공수 교대, 말에 홈이 앞서면 끝내기', () => {
    let g = newBaseball();
    for (let o = 0; o < 3; o++)
      for (let k = 0; k < 3; k++) g = pa(g, 0, 40, TAKE);
    expect(g.half).toBe(1);
    expect(g.outs).toBe(0);
    expect(toMove(g)).toBe(1); // 말: 원정이 투수
    // 말: 볼넷 넷으로 밀어내기 1점 → 홈 끝내기
    for (let k = 0; k < 4; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.result).toBe(0);
    expect(g.reason).toBe('끝내기');
  });

  it('0:0이면 연장, 3회까지 같으면 무승부', () => {
    let g = newBaseball();
    for (let half = 0; half < 6; half++)
      for (let o = 0; o < 3; o++)
        for (let k = 0; k < 3; k++) g = pa(g, 0, 40, TAKE);
    expect(g.result).toBe('draw');
    expect(g.inning).toBe(2);
  });

  it('한 공격 10점이면 그 공격 끝 (콜드)', () => {
    let g = newBaseball();
    // 볼넷 13개: 만루 뒤 10점째에서 공수 교대
    for (let k = 0; k < 13; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.runs[1]).toBe(10);
    expect(g.half).toBe(1);
  });

  it('기록 → 같은 판', () => {
    let g = newBaseball();
    g = pa(g, 0, 40, perfectMid);
    g = pa(g, 1, 48, swingMove(49, 14));
    g = pa(g, 2, 43, TAKE);
    expect(replay(g.moves)).toEqual(g);
  });
});

import { baseballMove } from '../src/games/baseball/rules/ai';
import { legal } from '../src/games/baseball/rules/baseball';

describe('야구 컴퓨터', () => {
  it('늘 둘 수 있는 수, 판은 끝남, 어려움 타자가 쉬움 타자보다 점수를 더 냄', () => {
    const score = (bat: 'easy' | 'hard') => {
      let total = 0;
      // 판마다 흔들림이 커서 (실책·스친 파울) 넉넉히 100번씩: 우연히 뒤집히지 않게
      for (let n = 0; n < 100; n++) {
        let g = newBaseball();
        while (g.result === null) {
          // 원정 (1)이 치는 초만 셈: 투수는 보통
          const lv = g.pending === null ? 'normal' : bat;
          const m = baseballMove(g, lv);
          expect(legal(g)).toContain(m);
          g = play(g, m)!;
          if (g.half === 1) break;
        }
        total += g.runs[1];
      }
      return total;
    };
    expect(score('hard')).toBeGreaterThan(score('easy'));
  }, 120_000);

  it('피치 클락 위반: 볼 하나 (투구 수는 그대로), 4번이면 볼넷, 투수 차례에만', () => {
    let g = newBaseball();
    expect(toMove(g)).toBe(0);
    g = play(g, CLOCK)!;
    expect(g.balls).toBe(1);
    expect(g.pitches).toEqual([0, 0]);
    expect(g.last?.outcome).toBe('ball');
    expect(toMove(g)).toBe(0); // 다시 투수
    for (let k = 0; k < 3; k++) g = play(g, CLOCK)!;
    expect(g.last?.outcome).toBe('walk');
    expect(g.bases[0]).toBe(true);
    expect(g.balls).toBe(0);
    // 공이 오는 중 (타자 차례)에는 위반 수를 받지 않음
    const p = play(g, pitchMove(0, 40))!;
    expect(p.pitches).toEqual([1, 0]);
    expect(play(p, CLOCK)).toBeNull();
    expect(replay(g.moves)).toEqual(g);
  });

  it('컴퓨터 타자는 공을 보고 침: 한가운데 직구엔 자주, 멀리 빠진 볼엔 거의 안 침', async () => {
    const { baseballMove } = await import('../src/games/baseball/rules/ai');
    const rate = (zone: number, type = 0) => {
      let swings = 0;
      for (let k = 0; k < 400; k++) {
        const g = play(newBaseball(), pitchMove(type, zone))!;
        if (baseballMove(g, 'hard') !== TAKE) swings++;
      }
      return swings / 400;
    };
    expect(rate(40)).toBeGreaterThan(0.75); // 한가운데
    expect(rate(0)).toBeLessThan(0.15); // 위 왼쪽 구석 (멀리 빠진 볼)
    expect(rate(76, 1)).toBeLessThan(rate(40, 1)); // 낮게 빠진 커브 < 한가운데 커브
  });
});

describe('야구 컴퓨터 타자의 타격 방식', () => {
  it('몸쪽은 당겨치기, 바깥쪽은 밀어치기가 많고, 주자가 있고 2아웃 전이면 가끔 번트 (주자 없으면 안 함)', async () => {
    const { baseballMove } = await import('../src/games/baseball/rules/ai');
    const { kindOf, isSwing } =
      await import('../src/games/baseball/rules/baseball');
    const rate = (g: Baseball, kind: number) => {
      let n = 0;
      let swings = 0;
      for (let k = 0; k < 600; k++) {
        const m = baseballMove(g, 'hard');
        if (!isSwing(m)) continue;
        swings++;
        if (kindOf(m) === kind) n++;
      }
      return n / Math.max(1, swings);
    };
    // 컴퓨터는 우타일 수도 좌타일 수도 있음: 지금 컴퓨터 선수 (새 판을 볼 때까지 그대로)의 타격 손 기준으로 몸쪽·바깥쪽
    const { cpuInfo } = await import('../src/games/baseball/rules/ai');
    const { infoBats } = await import('../src/games/baseball/rules/baseball');
    const base = play(newBaseball(), pitchMove(0, 40))!;
    const bats = infoBats(cpuInfo(base, 1));
    const inside = bats === 1 ? 42 : 38;
    const outside = bats === 1 ? 38 : 42;
    expect(
      rate(play(newBaseball(), pitchMove(0, inside))!, PULL)
    ).toBeGreaterThan(rate(play(newBaseball(), pitchMove(0, outside))!, PULL));
    // 주자 없음: 번트 없음
    expect(rate(base, BUNT)).toBe(0);
    // 1루 주자 (볼넷), 0아웃: 가끔 번트
    let g = newBaseball();
    for (let k = 0; k < 4; k++) g = pa(g, 0, 13, TAKE);
    expect(g.bases[0]).toBe(true);
    const r = rate(play(g, pitchMove(0, 40))!, BUNT);
    expect(r).toBeGreaterThan(0.03);
    expect(r).toBeLessThan(0.4);
  });
});

describe('야구: 늦은 밀어치기도 기록됨', () => {
  it('타이밍 칸은 ±110ms, +100ms 밀어치기는 빗맞아도 맞음 (당겨치기는 못 맞힘)', async () => {
    const { TIMES, ON_TIME, STEP_MS, LATEST_MS, isSwing, batted, PUSH } =
      await import('../src/games/baseball/rules/baseball');
    expect(TIMES).toBe(23);
    expect(ON_TIME).toBe(11);
    expect(LATEST_MS).toBe(110);
    const late = ON_TIME + 100 / STEP_MS;
    expect(isSwing(swingMove(40, late, PUSH))).toBe(true);
    expect(isSwing(swingMove(40, TIMES, PUSH))).toBe(false);
    const pitch = pitchMove(0, 40);
    expect(batted(pitch, swingMove(40, late, PUSH), 1)).not.toBeNull();
    expect(batted(pitch, swingMove(40, late, PULL), 1)).toBeNull();
  });
});

describe('야구: 투구 타이밍·타구 방향', () => {
  it('타이밍이 딱 맞으면 노린 칸 그대로, 어긋날수록 멀리 빗나감 (9×9 안)', () => {
    expect(scatter(40, 0, 0)).toBe(40);
    let far = 0;
    for (let k = 0; k < 300; k++) {
      const z = scatter(40, 1, 1);
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThan(81);
      far = Math.max(far, Math.abs(gridRow(z) - 4) + Math.abs(gridCol(z) - 4));
      // 조금 어긋남은 한두 칸
      const n = scatter(40, 0.3, 0);
      expect(
        Math.abs(gridRow(n) - 4) + Math.abs(gridCol(n) - 4)
      ).toBeLessThanOrEqual(2);
    }
    expect(far).toBeGreaterThanOrEqual(2);
  });

  it('방향: 당겨치기는 당기는 쪽 (+), 밀어치기는 미는 쪽 (−), 일찍 칠수록·몸쪽일수록 당겨짐, 너무 당기면 파울', () => {
    const mid = pitchMove(0, 40);
    expect(avg(mid, swingMove(40, 9, PULL), 'spray')).toBeGreaterThan(10);
    expect(avg(mid, swingMove(40, 13, PUSH), 'spray')).toBeLessThan(-10);
    // 같은 당겨치기라도 일찍 칠수록 더 당겨짐
    expect(avg(mid, swingMove(40, 7, PULL), 'spray')).toBeGreaterThan(
      avg(mid, swingMove(40, 10, PULL), 'spray')
    );
    // 몸쪽 공 (우타는 왼쪽 칸)일수록 당겨짐
    expect(
      avg(pitchMove(0, 38), swingMove(38, 9, PULL), 'spray')
    ).toBeGreaterThan(avg(pitchMove(0, 42), swingMove(42, 9, PULL), 'spray'));
    // 몸쪽 공을 아주 일찍 당기면 파울 라인 밖
    let fouls = 0;
    for (let n = 1; n <= 100; n++)
      if (judge(pitchMove(0, 38), swingMove(38, 4, PULL), n) === 'foul')
        fouls++;
    expect(fouls).toBeGreaterThan(50);
  });

  it('당겨치기 (힘) 대 밀어치기 (맞히기): 밀어치기는 타이밍·좌우가 넉넉하지만 약하고, 코스가 맞는 쪽이 셈', () => {
    const mid = pitchMove(0, 40);
    // 타이밍 여유: 당겨치기는 정타 때 (−20ms)에서 70ms까지, 밀어치기는 정타 때 (+20ms)에서 90ms까지 맞음
    expect(batted(mid, swingMove(40, 16, PULL), 1)).not.toBeNull(); // 70ms 늦음
    expect(batted(mid, swingMove(40, 17, PULL), 1)).toBeNull(); // 80ms 늦음
    expect(batted(mid, swingMove(40, 4, PUSH), 1)).not.toBeNull(); // 90ms 이름
    expect(batted(mid, swingMove(40, 3, PUSH), 1)).toBeNull(); // 100ms 이름
    // 좌우 두 칸: 밀어치기는 거의 정타, 당겨치기는 배트 끝
    expect(avg(mid, swingMove(42, 13, PUSH), 'power')).toBeGreaterThan(
      avg(mid, swingMove(42, 9, PULL), 'power')
    );
    // 정타끼리는 당겨치기가 셈 (장타)
    expect(avg(mid, swingMove(40, 9, PULL), 'ev')).toBeGreaterThan(
      avg(mid, swingMove(40, 13, PUSH), 'ev') + 10
    );
    // 코스: 바깥쪽 끝 (칸 6)은 밀어치기가, 몸쪽 끝 (칸 2)은 당겨치기가 잘 맞음 (반대면 빗맞음)
    const out = pitchMove(0, 42);
    const inn = pitchMove(0, 38);
    expect(avg(out, swingMove(42, 13, PUSH), 'power')).toBeGreaterThan(
      avg(out, swingMove(42, 9, PULL), 'power')
    );
    expect(avg(inn, swingMove(38, 9, PULL), 'power')).toBeGreaterThan(
      avg(inn, swingMove(38, 13, PUSH), 'power')
    );
    // 기록으로 같은 판 (방식이 수에 담김)
    let g = newBaseball();
    g = pa(g, 0, 40, swingMove(40, 9, PULL));
    g = pa(g, 0, 42, swingMove(42, 13, PUSH));
    expect(replay(g.moves)).toEqual(g);
  });

  it('번트 결과 비율 (실제처럼): 주자가 있으면 희생번트 75% 안팎 · 번트 안타 · 실패 · 실책이 고루', () => {
    const c: Record<string, number> = {};
    let fair = 0;
    for (let n = 0; n < 4000; n++) {
      const o = judgePitch(
        { bases: [true, false, false], outs: 0 },
        pitchMove(0, 40),
        swingMove(40, 11, BUNT),
        n
      ).outcome;
      if (o === 'foul') continue;
      fair++;
      c[o] = (c[o] ?? 0) + 1;
    }
    const rate = (o: string) => (c[o] ?? 0) / fair;
    expect(rate('sac')).toBeGreaterThan(0.65);
    expect(rate('sac')).toBeLessThan(0.85);
    expect(rate('single')).toBeGreaterThan(0.05);
    expect(rate('out')).toBeGreaterThan(0.05);
    expect(rate('error')).toBeGreaterThan(0.01);
  });

  it('번트: 높이가 맞으면 앞에 굴림, 주자가 있고 2아웃 전이면 희생번트 (주자만 한 베이스씩), 2스트라이크 번트 파울은 삼진', () => {
    // 볼넷으로 1·2루
    let g = newBaseball();
    for (let k = 0; k < 2; k++)
      for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
    expect(g.bases).toEqual([true, true, false]);
    // 잘 댄 번트 (존 안, 같은 줄): 희생번트가 나올 때까지 (가끔 번트 안타·실패·실책, 코스·타이밍을 바꿔 가며)
    let sac: Baseball | null = null;
    for (let n = 0; n < 40 && !sac; n++) {
      const z = [40, 39, 41, 31, 49][n % 5];
      const t = pa(g, 0, z, swingMove(z, 11 + (n % 3), BUNT));
      if (t.last!.outcome === 'sac') sac = t;
    }
    expect(sac).not.toBeNull();
    expect(sac!.outs).toBe(1);
    expect(sac!.bases).toEqual([false, true, true]);
    expect(sac!.last!.ball!.ev).toBeLessThan(70);
    // 번트는 배트가 두 줄 어긋나도 닿고 (뜬공·파울), 세 줄이면 못 댐
    expect(batted(pitchMove(0, 40), swingMove(22, 11, BUNT), 1)).not.toBeNull();
    expect(batted(pitchMove(0, 40), swingMove(13, 11, BUNT), 1)).toBeNull();
    // 한 줄 어긋나도 대개 앞으로 굴림 (발사각 0° 아래)
    let rolled = 0;
    for (let n = 0; n < 200; n++)
      if (batted(pitchMove(0, 40), swingMove(31, 11, BUNT), n)!.la < 0)
        rolled++;
    expect(rolled / 200).toBeGreaterThan(0.6);
    // 배트를 눕혀 대니 좌우는 세 칸까지 댐 (네 칸이면 못 댐, 휘두르면 두 칸까지)
    expect(batted(pitchMove(0, 40), swingMove(42, 11, BUNT), 1)).not.toBeNull();
    expect(batted(pitchMove(0, 40), swingMove(43, 11, BUNT), 1)).not.toBeNull();
    expect(batted(pitchMove(0, 40), swingMove(44, 11, BUNT), 1)).toBeNull();
    expect(batted(pitchMove(0, 40), swingMove(43, 11, PULL), 1)).toBeNull();
    // 두 칸이면 30%쯤·세 칸 (배트 끝)이면 65%쯤 파울 라인 밖, 한 칸까지는 늘 안쪽
    const wide = (aim: number) => {
      let out = 0;
      for (let n = 0; n < 200; n++)
        if (
          Math.abs(
            batted(pitchMove(0, 40), swingMove(aim, 11, BUNT), n)!.spray
          ) > 45
        )
          out++;
      return out / 200;
    };
    expect(wide(40)).toBe(0);
    expect(wide(41)).toBe(0);
    expect(wide(42)).toBeGreaterThan(0.15);
    expect(wide(42)).toBeLessThan(0.45);
    expect(wide(43)).toBeGreaterThan(0.5);
    expect(wide(43)).toBeLessThan(0.8);
    // 2스트라이크에서 번트 파울: 삼진
    let k2 = newBaseball();
    k2 = pa(k2, 0, 40, TAKE);
    k2 = pa(k2, 0, 40, TAKE);
    let out: Baseball | null = null;
    for (let n = 0; n < 60 && !out; n++) {
      const t = pa(k2, 0, 40, swingMove(22 + (n % 2) * 36, 11, BUNT)); // 두 줄 어긋난 번트: 파울이 잘 남
      if (t.last!.outcome === 'strikeout') out = t;
      expect(t.last!.outcome).not.toBe('foul');
    }
    expect(out!.outs).toBe(1);
    // 주자 없으면 번트 안타 아니면 아웃 (희생번트 없음)
    for (let n = 0; n < 30; n++) {
      const t = pa(newBaseball(), 0, 40, swingMove(40, 11, BUNT));
      expect(['single', 'out', 'foul']).toContain(t.last!.outcome);
    }
  });

  it('실책: 아웃이 될 타구를 가끔 놓침 (땅볼이 가장 잦음), 타자는 1루·주자는 한 베이스씩, 안타·아웃으로 세지 않음', async () => {
    const { judgePitch } = await import('../src/games/baseball/rules/baseball');
    const empty = {
      bases: [false, false, false] as [boolean, boolean, boolean],
      outs: 0,
    };
    // 아웃이 될 타구를 땅볼 (발사각 10° 아래)·뜬공으로 나눠 실책 비율 (여러 배트 높이로 모음)
    let gOut = 0,
      gErr = 0,
      aOut = 0,
      aErr = 0;
    for (const aim of [31, 40, 49])
      for (let n = 0; n < 4000; n++) {
        const { outcome, ball } = judgePitch(
          empty,
          pitchMove(0, 40),
          swingMove(aim, 9, PULL),
          n
        );
        if (outcome !== 'out' && outcome !== 'error') continue;
        const err = outcome === 'error' ? 1 : 0;
        if (ball!.la < 10) [gOut, gErr] = [gOut + 1 - err, gErr + err];
        else if (ball!.la < 50) [aOut, aErr] = [aOut + 1 - err, aErr + err];
      }
    const ground = gErr / (gOut + gErr);
    const air = aErr / (aOut + aErr);
    expect(ground).toBeGreaterThan(0.04);
    expect(ground).toBeLessThan(0.1);
    expect(air).toBeLessThan(ground);
    // 실책이면: 타자 1루, 1루 주자는 2루로, 아웃은 그대로
    let g = newBaseball();
    for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE); // 볼넷으로 1루
    // 한 판의 흔들림은 기록에서 정해지므로 코스·구종·타이밍을 바꿔 가며 (공 위를 쳐 땅볼)
    let e: Baseball | null = null;
    for (const zone of [38, 39, 40, 41, 42, 47, 48, 49, 50, 51])
      for (const type of [0, 1, 2])
        for (const time of [9, 10, 11]) {
          if (e) break;
          const t = pa(g, type, zone, swingMove(zone - 9, time, PULL));
          if (t.last!.outcome === 'error') e = t;
        }
    expect(e).not.toBeNull();
    expect(e!.outs).toBe(0);
    expect(e!.bases).toEqual([true, true, false]);
  });

  it('타이밍 칸 끝 (0·22: 기록 범위보다 더 일찍·늦게 휘두른 스윙)은 경기에서 늘 헛스윙 (스치지도 않음)', () => {
    for (let n = 0; n < 300; n++)
      for (const [time, kind] of [
        [0, PULL],
        [0, PUSH],
        [TIMES - 1, PULL],
        [TIMES - 1, PUSH],
      ])
        expect(judge(pitchMove(0, 40), swingMove(40, time, kind), n)).toBe(
          'whiff'
        );
  });

  it('투수 직선타: 가운데 (±8°)로 낮고 세게 (2~6°, 120km/h 이상) 간 공만 (보여 주는 것만 다르고 결과는 같은 아웃)', async () => {
    const { comebacker } = await import('../src/games/baseball/rules/baseball');
    // at: 판정에서 잡힌 곳 (투수 18.4m, 2루수·유격수 44m)
    const b = (la: number, spray: number, ev = 140, at = 18.4) => ({
      ev,
      la,
      spray,
      dist: 30,
      power: 0.8,
      at,
    });
    expect(comebacker(b(4, 0))).toBe(true);
    // 투수 옆을 지나 2루수·유격수가 잡은 땅볼은 아님
    expect(comebacker(b(4, 6, 140, 44))).toBe(false);
    expect(comebacker(b(4, -8))).toBe(true);
    expect(comebacker(b(4, 10))).toBe(false);
    expect(comebacker(b(15, 0))).toBe(false); // 투수 머리 위로 지나가는 라인드라이브
    expect(comebacker(b(30, 0))).toBe(false); // 뜬공
    expect(comebacker(b(-5, 0))).toBe(false); // 땅볼
    expect(comebacker(b(4, 0, 100))).toBe(false); // 약한 타구
  });

  it('2아웃 전 아웃: 1루 주자가 있으면 땅볼 병살 (셀수록 잘 됨), 3루 주자가 있으면 멀리 뜬 공은 늘 희생플라이', () => {
    const walks = (k: number) => {
      let g = newBaseball();
      for (let i = 0; i < k; i++)
        for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
      return g;
    };
    // 여러 공·스윙으로 결과 모으기: 배트가 공보다 한 줄 위면 땅볼, 한 줄 아래면 뜬공
    const all = (g: Baseball, rowShift: number) => {
      const out: Baseball[] = [];
      for (const zone of [30, 31, 32, 39, 40, 41, 48, 49, 50])
        for (let t = 4; t <= 14; t++)
          for (const kind of [PULL, PUSH])
            out.push(pa(g, 0, zone, swingMove(zone + rowShift * 9, t, kind)));
      return out;
    };

    // 1루 주자, 0아웃: 땅볼 아웃 중 일부가 병살 (아웃 둘, 1루가 빔)
    const first = walks(1);
    const grounders = all(first, -1);
    const dps = grounders.filter((t) => t.last!.outcome === 'dp');
    const groundOuts = grounders.filter((t) => t.last!.outcome === 'out');
    expect(dps.length).toBeGreaterThan(0);
    expect(groundOuts.length).toBeGreaterThan(0);
    for (const t of dps) {
      expect(t.last!.ball!.la).toBeLessThan(10);
      expect(t.outs).toBe(2);
      expect(t.bases).toEqual([false, false, false]);
      expect(t.last!.scored).toBe(0);
    }
    // 병살은 센 땅볼일수록 많음: 1루 주자·0아웃에서 공 위를 친 땅볼 아웃을 타구 속도 135km/h로 나눠 비교 (여러 판)
    const dpCount = { hard: [0, 0], soft: [0, 0] };
    for (let n = 0; n < 4000; n++) {
      // 타이밍·방식을 바꿔 가며 (약한 땅볼도 나오게)
      const { outcome, ball } = judgePitch(
        { bases: [true, false, false], outs: 0 },
        pitchMove(0, 40),
        swingMove(31, 3 + (n % 17), n % 2 ? PUSH : PULL),
        n
      );
      if ((outcome !== 'out' && outcome !== 'dp') || ball!.la >= 10) continue;
      const c = dpCount[ball!.ev >= 135 ? 'hard' : 'soft'];
      c[1]++;
      if (outcome === 'dp') c[0]++;
    }
    expect(dpCount.soft[1]).toBeGreaterThan(50);
    expect(dpCount.hard[0] / dpCount.hard[1]).toBeGreaterThan(
      dpCount.soft[0] / dpCount.soft[1]
    );

    // 만루 0아웃 병살: 3루 주자 득점, 2루 주자는 3루로
    const loaded = walks(3);
    const dpLoaded = all(loaded, -1).find((t) => t.last!.outcome === 'dp')!;
    expect(dpLoaded.outs).toBe(2);
    expect(dpLoaded.bases).toEqual([false, false, true]);
    expect(dpLoaded.last!.scored).toBe(1);
    // 만루 1아웃 병살: 세 번째 아웃이라 점수 없이 공수 교대
    let oneOut = loaded;
    for (let k = 0; k < 3; k++) oneOut = pa(oneOut, 0, 40, TAKE);
    expect([oneOut.outs, oneOut.bases]).toEqual([1, [true, true, true]]);
    const dpEnd = all(oneOut, -1).find((t) => t.last!.outcome === 'dp')!;
    expect(dpEnd.last!.scored).toBe(0);
    expect(dpEnd.runs).toEqual(oneOut.runs);
    expect([dpEnd.half, dpEnd.outs]).toEqual([1, 0]);

    // 만루 0아웃 뜬공: 70m 넘게 날아가 잡히면 늘 희생플라이, 짧으면 그냥 아웃
    const flies = all(loaded, 1).filter((t) =>
      ['out', 'sacfly'].includes(t.last!.outcome)
    );
    const sf = flies.filter((t) => t.last!.outcome === 'sacfly');
    expect(sf.length).toBeGreaterThan(0);
    for (const t of flies) {
      const b = t.last!.ball!;
      const deep = b.la >= 25 && b.la < 50 && b.dist >= 70;
      expect(t.last!.outcome).toBe(deep ? 'sacfly' : 'out');
    }
    for (const t of sf) {
      expect(t.outs).toBe(1);
      expect(t.bases).toEqual([true, true, false]);
      expect(t.last!.scored).toBe(1);
    }

    // 2아웃이면 병살·희생플라이 없음
    let two = loaded;
    for (let k = 0; k < 6; k++) two = pa(two, 0, 40, TAKE);
    expect(two.outs).toBe(2);
    for (const t of [...all(two, -1), ...all(two, 1)])
      expect(['dp', 'sacfly']).not.toContain(t.last!.outcome);

    // 기록으로 같은 판
    expect(replay(dpLoaded.moves)).toEqual(dpLoaded);
    expect(replay(sf[0].moves)).toEqual(sf[0]);
  });

  it('구속: 구종마다 범위가 다르고 (직구가 가장 빠름), 투구 타이밍이 잘 맞을수록 빠름, 수에 담겨 같은 판', async () => {
    const { pitchKmh, speedFor, speedOf, typeOf, scatterReach } =
      await import('../src/games/baseball/rules/baseball');
    expect(pitchKmh(pitchMove(0, 40, 4))).toBe(157);
    expect(pitchKmh(pitchMove(0, 40, 0))).toBe(149);
    // 전력투구 (5단계): 투수가 골랐을 때만, 속구는 +9 (오버핸드 포심 162, 스리쿼터 161 = 100마일), 변화구는 +8
    expect(pitchKmh(pitchMove(0, 40, 5))).toBe(162);
    expect(pitchKmh(pitchMove(1, 40, 5))).toBe(138);
    expect(speedFor(0.02, () => 0.99)).toBe(4);
    // 전력투구는 완벽한 타이밍 (어긋남 0.03 미만)일 때만 최고 구속, 그 밖은 보통처럼
    expect(speedFor(0.02, () => 0, true)).toBe(5);
    expect(speedFor(0.05, () => 0.99, true)).toBe(4);
    expect(speedFor(0.3, () => 0, true)).toBeLessThan(5);
    // 완벽하지 않은 전력투구도 보통보다 한 단계 빠름 (같은 어긋남·같은 운)
    expect(speedFor(0.3, () => 0.5, true)).toBe(speedFor(0.3, () => 0.5) + 1);
    // 이퓨스볼·너클볼은 전력으로 던져도 조금만 (+4)
    expect(pitchKmh(pitchMove(6, 40, 5))).toBe(84);
    // 전력투구는 제구가 나쁨: 보통이면 그대로 들어갈 때 (하늘색 바깥 절반)도 빗나가고, 빗나가는 거리도 1.5배
    expect(scatterReach(0.04, 0).reach).toBe(0);
    expect(scatterReach(0.04, 0, true).reach).toBeGreaterThan(0);
    expect(scatterReach(0.3, 2, true).reach).toBeGreaterThan(
      scatterReach(0.3, 2).reach
    );
    expect(speedFor(0.1, () => 0)).toBeLessThan(5);
    expect(pitchKmh(pitchMove(1, 40, 2))).toBe(130);
    expect(pitchKmh(pitchMove(2, 40, 2))).toBe(140);
    const m = pitchMove(2, 77, 3);
    expect([typeOf(m), speedOf(m)]).toEqual([2, 3]);
    let good = 0;
    let bad = 0;
    for (let k = 0; k < 200; k++) {
      good += speedFor(0.05);
      bad += speedFor(0.9);
    }
    expect(good / 200).toBeGreaterThan(bad / 200 + 1.5);
    let g = newBaseball();
    g = pa(g, 0, 40, TAKE);
    const p = play(g, pitchMove(1, 50, 4))!;
    expect(p.pending).toBe(pitchMove(1, 50, 4));
    expect(replay(play(p, TAKE)!.moves)).toEqual(play(p, TAKE));
  });

  it('좌·우 투타와 새 구종: 수에 손·구종이 담기고, 좌타는 몸쪽·당김이 거울처럼 반대', async () => {
    const {
      PITCH_NAMES,
      batHandOf,
      kindOf,
      aimOf,
      timeOf,
      isPitch,
      isSwing,
      pitchKmh,
      speedOf,
      throwHandOf,
      typeOf,
      zoneOf,
      legal,
    } = await import('../src/games/baseball/rules/baseball');
    const { MAX_MOVE } = await import('../src/net/protocol');
    expect(PITCH_NAMES).toHaveLength(24);
    expect(pitchKmh(pitchMove(3, 40, 2))).toBe(140); // 체인지업
    expect(pitchKmh(pitchMove(4, 40, 2))).toBe(146); // 커터
    expect(pitchKmh(pitchMove(5, 40, 2))).toBe(134); // 스위퍼
    expect(pitchKmh(pitchMove(6, 40, 2))).toBe(80); // 이퓨스볼
    expect(pitchKmh(pitchMove(7, 40, 2))).toBe(133); // 포크볼
    expect(pitchKmh(pitchMove(8, 40, 2))).toBe(151); // 투심
    expect(pitchKmh(pitchMove(9, 40, 2))).toBe(122); // 너클볼
    expect(pitchKmh(pitchMove(10, 40, 2))).toBe(145); // 스플리터 (오버핸드: 야마모토처럼 빠름)
    expect(pitchKmh(pitchMove(11, 40, 2))).toBe(132); // 슬러브
    expect(pitchKmh(pitchMove(12, 40, 2))).toBe(135); // 너클 커브
    // 손·구종·구속·코스 되읽기 (가장 큰 수까지)
    for (const [type, zone, speed, hand] of [
      [4, 80, 4, 1],
      [7, 80, 4, 1],
      [12, 80, 4, 1],
      [9, 13, 1, 0],
      [6, 0, 0, 1],
      [3, 0, 0, 1],
      [0, 40, 2, 0],
    ]) {
      const m = pitchMove(type, zone, speed, hand);
      expect(isPitch(m)).toBe(true);
      expect([typeOf(m), zoneOf(m), speedOf(m), throwHandOf(m)]).toEqual([
        type,
        zone,
        speed,
        hand,
      ]);
    }
    const s = swingMove(80, 20, 2, 1);
    expect(isSwing(s)).toBe(true);
    expect([aimOf(s), timeOf(s), kindOf(s), batHandOf(s)]).toEqual([
      80, 20, 2, 1,
    ]);
    // 투구 폼: 수에 담기고, 팔을 낮출수록 느림
    const { slotOf, SWING } =
      await import('../src/games/baseball/rules/baseball');
    const under = pitchMove(12, 80, 4, 1, 3);
    expect([
      slotOf(under),
      throwHandOf(under),
      typeOf(under),
      zoneOf(under),
    ]).toEqual([3, 1, 12, 80]);
    expect(isPitch(under)).toBe(true);
    expect(pitchKmh(pitchMove(0, 40, 2, 0, 1))).toBe(152); // 스리쿼터
    expect(pitchKmh(pitchMove(0, 40, 2, 0, 2))).toBe(149); // 사이드암
    expect(pitchKmh(pitchMove(0, 40, 2, 0, 3))).toBe(135); // 언더핸드
    expect(isPitch(SWING)).toBe(false);
    // 통신 한도 안 (가장 큰 수 < MAX_MOVE), 둘 수 있는 수엔 두 손·네 폼 모두
    expect(Math.max(...legal(newBaseball()))).toBeLessThan(MAX_MOVE);
    expect(legal(newBaseball())).toContain(under);
    expect(swingMove(80, 20, 2, 1)).toBeLessThan(MAX_MOVE);
    // 새 구종 (파워 커브부터): 따로 둔 번호, 구종·구속·손·폼·코스가 그대로 읽힘
    for (let t = 13; t < 24; t++) {
      const m = pitchMove(t, 41, 3, 1, 2);
      expect(isPitch(m)).toBe(true);
      expect([
        typeOf(m),
        speedOf(m),
        throwHandOf(m),
        slotOf(m),
        zoneOf(m),
      ]).toEqual([t, 3, 1, 2, 41]);
      expect(legal(newBaseball())).toContain(m);
    }
    // 모든 조합: 만든 수를 읽으면 그대로, 번호가 겹치지 않음, 통신 한도 안
    const seen = new Set<number>();
    for (let sl = 0; sl < 4; sl++)
      for (let hd = 0; hd < 2; hd++)
        for (let sp = 0; sp < 5; sp++)
          for (let t = 0; t < 24; t++)
            for (let z = 0; z < 81; z++) {
              const m = pitchMove(t, z, sp, hd, sl);
              expect(isPitch(m) && !isSwing(m) && m < MAX_MOVE).toBe(true);
              expect(seen.has(m)).toBe(false);
              seen.add(m);
              if (z === 40)
                expect([
                  typeOf(m),
                  speedOf(m),
                  throwHandOf(m),
                  slotOf(m),
                  zoneOf(m),
                ]).toEqual([t, sp, hd, sl, z]);
            }
    for (let hd = 0; hd < 2; hd++)
      for (let k = 0; k < 3; k++)
        for (let a = 0; a < 81; a++)
          for (let tm = 0; tm < TIMES; tm++) {
            const m = swingMove(a, tm, k, hd);
            expect(isSwing(m) && !isPitch(m) && !seen.has(m)).toBe(true);
          }
    // 비트 칸: 투구·타격·배팅볼·특수가 겹치지 않고, 종류 칸이 다름
    expect(pitchMove(0, 40) >>> 19).toBe(1);
    expect(swingMove(40, 11) >>> 19).toBe(2);
    expect(isPitch(swingMove(40, 11))).toBe(false);
    expect(isSwing(pitchMove(0, 40))).toBe(false);
    // 좌타: 오른쪽 칸 (42)이 몸쪽이라 당겨치기가 잘 맞고, 왼쪽 칸 (38)은 바깥쪽이라 당겨치면 빗맞음 (우타와 거울)
    expect(
      avg(pitchMove(0, 42), swingMove(42, 9, PULL, 1), 'power')
    ).toBeGreaterThan(
      avg(pitchMove(0, 38), swingMove(38, 9, PULL, 1), 'power')
    );
    expect(
      avg(pitchMove(0, 38), swingMove(38, 9, PULL, 0), 'power')
    ).toBeGreaterThan(
      avg(pitchMove(0, 38), swingMove(38, 9, PULL, 1), 'power')
    );
    // 좌타 몸쪽 공은 더 당겨짐
    expect(
      avg(pitchMove(0, 42), swingMove(42, 9, PULL, 1), 'spray')
    ).toBeGreaterThan(
      avg(pitchMove(0, 38), swingMove(38, 9, PULL, 1), 'spray')
    );
    // 기록 → 같은 판 (좌투 체인지업·좌타 커터)
    let g = newBaseball();
    g = play(g, pitchMove(3, 49, 1, 1))!;
    g = play(g, swingMove(49, 11, 0, 1))!;
    g = play(g, pitchMove(4, 31, 3, 1, 3))!;
    g = play(g, swingMove(31, 12, 2, 0))!;
    expect(replay(g.moves)).toEqual(g);
  });

  it('너클볼: 손에서 나와 목표에 닿고, 가운데서 흔들림 (같은 공이면 늘 같게: 두 화면이 같음)', async () => {
    const { pitchAt, releasePoint, targetOf, flightOf } =
      await import('../src/games/baseball/scene');
    const T = flightOf(pitchMove(9, 40));
    const near = (a: number[], b: number[]) =>
      a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
    expect(near(pitchAt(9, 40, 0, T), releasePoint())).toBe(true);
    expect(near(pitchAt(9, 40, T, T), targetOf(40))).toBe(true);
    // 같은 코스면 같은 길, 다른 코스면 다른 흔들림
    expect(pitchAt(9, 40, T / 2, T)).toEqual(pitchAt(9, 40, T / 2, T));
    const a = pitchAt(9, 40, T / 2, T);
    const b = pitchAt(9, 41, T / 2, T);
    const flat = pitchAt(0, 40, T / 2, T);
    expect(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])).toBeGreaterThan(0.05);
    expect(Math.abs(a[0] - flat[0]) + Math.abs(a[1] - flat[1])).toBeGreaterThan(
      0.05
    );
  });

  it('쪽마다 친 손을 따로 기억: 공수가 바뀐 뒤 상대 우타가 내 좌타로 보이지 않음 (버그 재발 막기)', async () => {
    const { battingHands, batter } =
      await import('../src/games/baseball/rules/baseball');
    // 초: 원정 (1)이 좌타로 세 번 헛스윙 삼진 × 3 → 말: 홈 (0)이 우타로 침
    let g = newBaseball();
    for (let k = 0; k < 9; k++) {
      g = play(g, pitchMove(0, 40))!;
      g = play(g, swingMove(40, 20, PULL, 1))!; // 아주 늦어서 헛스윙 (당겨치기 정타 때보다 110ms 늦게, 스치지도 않음)
    }
    expect(g.half).toBe(1);
    expect(batter(g)).toBe(0);
    expect(battingHands(g)).toEqual([null, 1]);
    g = play(g, pitchMove(0, 40))!;
    g = play(g, swingMove(40, 2, PUSH, 0))!;
    expect(battingHands(g)).toEqual([0, 1]);
  });

  it('스친 파울: 한 가지만 조금 어긋난 스윙은 60%쯤 배트에 스쳐 파울, 많이 어긋나거나 두 가지가 어긋나면 헛스윙', async () => {
    const { grazed, judgePitch } =
      await import('../src/games/baseball/rules/baseball');
    const p = pitchMove(0, 40);
    const rate = (sw: number) => {
      let n = 0;
      for (let i = 0; i < 400; i++) if (grazed(p, sw, i)) n++;
      return n / 400;
    };
    // 타이밍만 조금 늦음 (당겨치기 정타보다 90ms: 범위 70ms + 20ms)
    expect(batted(p, swingMove(40, 18, PULL), 1)).toBeNull();
    expect(rate(swingMove(40, 18, PULL))).toBeGreaterThan(0.45);
    expect(rate(swingMove(40, 18, PULL))).toBeLessThan(0.75);
    // 높이만 세 줄, 좌우만 세 칸 (타이밍은 정타)
    expect(rate(swingMove(67, 9, PULL))).toBeGreaterThan(0.45);
    expect(rate(swingMove(43, 9, PULL))).toBeGreaterThan(0.45);
    // 많이 어긋남 (110ms 늦음, 네 줄) · 두 가지가 어긋남 (늦음 + 세 줄): 늘 헛스윙
    expect(rate(swingMove(40, 20, PULL))).toBe(0);
    expect(rate(swingMove(76, 9, PULL))).toBe(0);
    expect(rate(swingMove(67, 18, PULL))).toBe(0);
    // 맞힌 공·번트는 따로
    expect(rate(swingMove(40, 9, PULL))).toBe(0);
    expect(rate(swingMove(43, 11, BUNT))).toBe(0);
    // 스친 공은 파울 라인 밖으로 힘없이, 2스트라이크 뒤에도 파울 (삼진 아님)
    for (let i = 0; i < 100; i++) {
      const j = judgePitch(
        { bases: [false, false, false], outs: 0 },
        p,
        swingMove(40, 18, PULL),
        i
      );
      expect(['foul', 'whiff']).toContain(j.outcome);
      if (j.outcome === 'foul') {
        expect(Math.abs(j.ball!.spray)).toBeGreaterThan(45);
        expect(j.ball!.ev).toBeLessThan(85);
      }
    }
  });

  it('실투: 투구 타이밍이 크게 어긋나면 가끔 존 한가운데 (조금 높게)로 몰림, 조금 어긋나면 없음', () => {
    const middle = (z: number) =>
      gridRow(z) >= 3 && gridRow(z) <= 4 && gridCol(z) >= 3 && gridCol(z) <= 5;
    const hang = (miss: number) => {
      let n = 0;
      // 구석 (0번 칸)을 노림: 가운데까지 빗나갈 수 없는 거리라 가운데면 실투
      for (let i = 0; i < 2000; i++) if (middle(scatter(0, miss, 0))) n++;
      return n / 2000;
    };
    expect(hang(0.3)).toBe(0);
    expect(hang(0.5)).toBe(0);
    expect(hang(1)).toBeGreaterThan(0.3);
    expect(hang(1)).toBeLessThan(0.5);
  });

  it('너클볼은 제구가 안 됨: 타이밍이 딱 맞아도 노린 칸에서 빗나감 (다른 공은 그대로)', () => {
    let off = 0;
    for (let i = 0; i < 400; i++) {
      if (scatter(40, 0, 9) !== 40) off++;
      expect(scatter(40, 0, 0)).toBe(40);
      expect(scatter(40, 0, 2)).toBe(40);
    }
    expect(off / 400).toBeGreaterThan(0.8);
    // 그래도 9×9 판 안
    for (let i = 0; i < 400; i++) {
      const z = scatter(0, 1, 9);
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z).toBeLessThan(81);
    }
  });

  it('미리 알리는 선수 (타격 손·투구 손·폼) 숫자 하나로 오가고, 쪽마다 마지막 투구를 따로 기억', async () => {
    const { playerInfo, infoBats, infoThrows, infoSlot, seenBySide } =
      await import('../src/games/baseball/rules/baseball');
    for (const [b, t, sl] of [
      [0, 0, 0],
      [1, 0, 3],
      [0, 1, 2],
      [1, 1, 1],
    ]) {
      const v = playerInfo(b, t, sl);
      expect(v).toBeLessThan(16);
      expect([infoBats(v), infoThrows(v), infoSlot(v)]).toEqual([b, t, sl]);
    }
    // 홈 (0)이 좌투 언더핸드로 던짐 → 원정이 치고, 쪽마다 따로
    let g = newBaseball();
    g = play(g, pitchMove(0, 40, 2, 1, 3))!;
    g = play(g, swingMove(40, 11, 0, 0))!;
    const seen = seenBySide(g);
    expect(seen.pitch[0]).toBe(pitchMove(0, 40, 2, 1, 3));
    expect(seen.pitch[1]).toBeNull();
    expect(seen.bats).toEqual([null, 0]);
  });

  it('컴퓨터 선수: 새로 고침한 판은 기록에서 되찾음 (판 중간에 손·폼이 바뀌지 않게)', async () => {
    const { vi } = await import('vitest');
    vi.resetModules();
    const { cpuInfo } = await import('../src/games/baseball/rules/ai');
    const { infoThrows, infoSlot, infoBats } =
      await import('../src/games/baseball/rules/baseball');
    // 컴퓨터는 홈 (0): 좌투 사이드암으로 던졌고, 판을 처음 보는 (새로 고침한) 상태
    let g = newBaseball();
    g = play(g, pitchMove(2, 40, 2, 1, 2))!;
    g = play(g, TAKE)!;
    const v = cpuInfo(g, 0);
    expect([infoThrows(v), infoSlot(v)]).toEqual([1, 2]);
    // 같은 판이면 그대로
    expect(cpuInfo(g, 0)).toBe(v);
    expect(infoBats(v)).toBeLessThan(2);
  });
});

describe('구종 고르기', () => {
  it('포심은 기본, 나머지 2가지는 자유', async () => {
    const { validPitches, PITCH_NAMES } =
      await import('../src/games/baseball/rules/baseball');
    expect(PITCH_NAMES[0]).toBe('포심');
    expect(validPitches([0, 1, 2])).toBe(true);
    expect(validPitches([0, 8, 9])).toBe(true);
    // 포심이 없음
    expect(validPitches([8, 1, 2])).toBe(false);
    // 3가지가 아님, 같은 구종 겹침
    expect(validPitches([0, 1])).toBe(false);
    expect(validPitches([0, 0, 1])).toBe(false);
  });
});

describe('펜스', () => {
  it('펜스를 넘는 타구는 발사각과 상관없이 늘 홈런 (라인드라이브도)', () => {
    let liners = 0;
    for (let z = 0; z < 81; z++)
      for (const type of [0, 3, 6])
        for (let a = 0; a < 81; a++)
          for (let t = 0; t < 19; t++) {
            const p = pitchMove(type, z, 4);
            const s = swingMove(a, t, PULL, 0);
            const n = (z * 7 + a * 3 + t) % 1200;
            const b = batted(p, s, n);
            if (!b || Math.abs(b.spray) > 45 || b.dist < fenceAt(b.spray))
              continue;
            expect(judge(p, s, n)).toBe('homer');
            if (b.la < 25) liners++;
          }
    // 라인드라이브 홈런도 실제로 나옴 (확인하는 경우가 있음)
    expect(liners).toBeGreaterThan(0);
  });
});

describe('포수가 공을 놓침 (폭투·포일·낫아웃)', () => {
  it('멀리 빠진 공·바닥 공·빨간불 (가장 느린 구속)·너클볼일수록 잦음', async () => {
    const { wildChance, KNUCKLE } =
      await import('../src/games/baseball/rules/baseball');
    const at = (row: number, col: number, speed = 2, type = 0, slot = 0) =>
      wildChance(pitchMove(type, row * 9 + col, speed, 0, slot));
    expect(at(4, 4)).toBeLessThan(at(4, 7));
    expect(at(4, 7)).toBeLessThan(at(4, 8));
    expect(at(4, 8)).toBeLessThan(at(8, 4));
    expect(at(4, 4, 0)).toBeGreaterThan(at(4, 4, 2));
    expect(at(4, 4, 2, KNUCKLE)).toBeGreaterThan(at(4, 4) * 5);
    expect(at(8, 8, 0, KNUCKLE)).toBeLessThanOrEqual(0.25);
  });

  it('변화구일수록, 휘는 쪽 끝일수록 잦음 (존 안은 조금만)', async () => {
    const { wildChance } = await import('../src/games/baseball/rules/baseball');
    const at = (type: number, row: number, col: number, slot = 0) =>
      wildChance(pitchMove(type, row * 9 + col, 2, 0, slot));
    const CURVE = 1;
    const SWEEPER = 5;
    // 같은 자리면 직구보다 변화구, 존 안에서는 그 차이가 작음
    expect(at(CURVE, 4, 4)).toBeGreaterThan(at(0, 4, 4));
    // 메이저리그처럼 존 안은 거의 안 놓치고, 바닥 변화구는 몇 %
    expect(at(0, 4, 4)).toBeLessThan(0.001);
    expect(at(CURVE, 4, 4)).toBeLessThan(0.005);
    expect(at(CURVE, 8, 4)).toBeGreaterThan(0.02);
    expect(at(CURVE, 8, 4)).toBeLessThan(0.08);
    // 존 밖 포크볼은 커브보다도 더, 존 안은 그대로
    expect(at(7, 8, 4)).toBeGreaterThan(at(CURVE, 8, 4) * 1.5);
    expect(at(7, 4, 4)).toBeLessThan(0.005);
    expect(at(CURVE, 7, 4) - at(0, 7, 4)).toBeGreaterThan(
      at(CURVE, 4, 4) - at(0, 4, 4)
    );
    // 오버핸드 커브 (떨어짐): 높은 바깥보다 낮은 바깥, 사이드암 스위퍼 (옆으로): 낮은 바깥보다 옆 바깥
    expect(at(CURVE, 7, 4)).toBeGreaterThan(at(CURVE, 1, 4));
    expect(at(SWEEPER, 4, 7, 2)).toBeGreaterThan(at(SWEEPER, 1, 4, 2));
  });

  /** 너클볼·빨간불로 바닥에 던져 놓칠 때까지 (기록 길이마다 정해진 수라 늘 같은 결과) */
  const LOW_KNUCKLE = () => pitchMove(9, 8 * 9 + 4, 0);
  const MISS = swingMove(0, 11, PULL);

  it('주자가 있으면 한 베이스씩 (3루 주자는 들어옴), 볼카운트는 그대로', () => {
    let found = false;
    for (let k = 0; k < 60 && !found; k++) {
      // 볼넷 셋으로 만루, 그 뒤 앞 수를 k개 더 (놓치는 때를 찾으려고 기록 길이를 바꿈)
      let g = newBaseball();
      for (let w = 0; w < 3; w++)
        for (let b = 0; b < 4; b++) g = pa(g, 0, 13, TAKE);
      if (g.last?.wild || !g.bases.every(Boolean)) continue;
      for (let i = 0; i < k && g.balls < 2; i++) g = pa(g, 0, 13, TAKE);
      if (g.last?.wild) continue;
      const before = g;
      const n = pa(g, 9, 8 * 9 + 4, TAKE);
      if (!n.last?.wild) continue;
      found = true;
      expect(n.last.wild).toBe('pb');
      expect(n.last.outcome).toBe('ball');
      expect(n.last.scored).toBe(1);
      expect(n.bases).toEqual([false, true, true]);
      expect(n.balls).toBe(before.balls + 1);
      expect(n.runs[1]).toBe(before.runs[1] + 1);
    }
    expect(found).toBe(true);
  });

  it('주자가 없을 때 3스트라이크를 놓치면 낫아웃: 타자가 1루로, 아웃은 아님', () => {
    let found = false;
    for (let k = 0; k < 200 && !found; k++) {
      let g = newBaseball();
      // 앞 수를 k개 (볼) 넣어 기록 길이를 바꿈
      for (let i = 0; i < k % 3; i++) g = pa(g, 0, 13, TAKE);
      for (let i = 0; i < Math.floor(k / 3) && g.outs === 0; i++)
        for (let s = 0; s < 3; s++) g = pa(g, 0, 40, MISS);
      const outs = g.outs;
      g = pa(g, 0, 40, MISS);
      g = pa(g, 0, 40, MISS);
      const a = play(g, LOW_KNUCKLE());
      const n = play(a!, MISS)!;
      if (!n.last?.dropped) continue;
      found = true;
      expect(n.last.outcome).toBe('strikeout');
      expect(n.last.wild).toBe('pb');
      expect(n.outs).toBe(outs);
      expect(n.bases[0]).toBe(true);
    }
    expect(found).toBe(true);
  });

  it('주자도 없고 3스트라이크도 아니면 놓쳐도 바뀌는 게 없음 (기록하지 않음)', () => {
    for (let k = 0; k < 40; k++) {
      let g = newBaseball();
      for (let i = 0; i < k % 3; i++) g = pa(g, 0, 13, TAKE);
      const n = pa(g, 9, 8 * 9 + 4, TAKE);
      expect(n.last?.wild).toBeUndefined();
      expect(n.bases).toEqual([false, false, false]);
    }
  });
});

describe('방금 공 타이밍 (화면 표시)', () => {
  it('안 휘두르면 없음, 정타 때면 0등급, 늦으면 +·빠르면 −, 판정과 같은 기준', async () => {
    const { swingTiming } =
      await import('../src/games/baseball/rules/baseball');
    const p = pitchMove(0, 40);
    expect(swingTiming(p, TAKE)).toBeNull();
    // 당겨치기 정타 때는 20ms 일찍 (타이밍 칸 7)
    expect(swingTiming(p, swingMove(40, 9, PULL))).toEqual({
      late: 0,
      grade: 0,
    });
    expect(swingTiming(p, swingMove(40, 14, PULL))!.late).toBe(50);
    expect(swingTiming(p, swingMove(40, 2, PULL))!.late).toBe(-70);
    // 등급이 판정과 같음: 못 맞히는 타이밍이면 배트 자리가 맞아도 헛스윙
    for (let t = 0; t < 19; t++) {
      const s = swingMove(40, t, PULL);
      const miss = swingTiming(p, s)!.grade === 3;
      if (miss) expect(batted(p, s, 1)).toBeNull();
    }
  });
});
