/*
 * 배트 (앞쪽 타자의 손과 배트): 칸마다 휘두르는 길, 배트 그림
 */
import { gridRow, gridCol } from '../rules/moves';
import { ZONE, cellX, cellY, project } from './camera';
import { V, add, lerp, mul, norm } from './math';
import { Prim, render } from './render';

/* ---------- 배트 (앞쪽 타자의 손과 배트) ---------- */
/** 배트가 존을 가로지를 때 가장 잘 맞는 자리 (배럴, 손에서 0.62m)가 오는 x (손이 x = −0.49쯤일 때) */
export const SWEET_X = 0.13;

/**
 * 타격 방식마다 스윙 궤도 (오른손 타자, 포수 뒤에서 본 모습: 투수 쪽이 z+), 순서는 엔진의 방식 번호 (0 당겨치기 · 1 밀어치기)
 * - 당겨치기: 공을 앞 (투수 쪽)에서 맞힘. 배트 끝이 손보다 먼저 돌아 나와 3루 쪽을 향하고, 크게 감아 돎
 * - 밀어치기: 공을 끝까지 붙여 깊은 곳에서 맞힘. 손이 앞서고 배트 끝은 뒤처져 (인사이드아웃) 1루 쪽을 향하고, 높게 뻗어 마무리
 * (번트는 휘두르지 않고 배트를 눕혀 댐: batAt에서 따로)
 */
export const SWING_PATH: {
  /** 맞히는 자리의 손 (기다리는 자리 → 이곳) */
  hand: V;
  /** 맞히는 순간의 배트 방향 */
  hit: V;
  /** 맞히는 때 (휘두름 0~1 중) */
  at: number;
  /** 마무리 배트 방향 */
  finish: V;
}[] = [
  {
    hand: [-0.44, 0.04, 0.26],
    hit: [1, 0.02, 0.75],
    at: 0.48,
    finish: [-0.35, 0.32, -0.88],
  },
  {
    hand: [-0.28, -0.01, -0.06],
    hit: [1, 0.05, -0.6],
    at: 0.64,
    finish: [0.62, 0.7, -0.35],
  },
];

/**
 * 배트: 자리 (9×9 칸: 높이·좌우), 휘두름 k (−1 기다림, 0~1 휘두름), 타격 방식 (0 당겨치기 · 1 밀어치기 · 2 번트), 20단계
 * 번트는 기다릴 때부터 배트를 눕혀 존 앞에 대고, 공에 댈 때 앞으로 살짝 밀어 줌 (윗손은 배트 가운데 쪽으로)
 */
export function batAt(aim: number, k: number, intent = 0) {
  const step = k < 0 ? -1 : Math.round(Math.min(1, k) * 20);
  const kk = step < 0 ? -1 : step / 20;
  // 휘두르는 스윙의 기다리는 자세는 방식과 상관없이 같음 (그림도 하나만), 번트 자세는 따로
  const it = step < 0 && intent !== 2 ? 0 : intent;
  const bunt = it === 2;
  const path = SWING_PATH[it] ?? SWING_PATH[0];
  const y = cellY(gridRow(aim));
  // 좌우: 배럴이 그 칸을 지나게 손·배트를 통째로 옮김
  const dx = cellX(gridCol(aim)) - SWEET_X;
  // 손: 타석 (왼쪽)에서 앞으로 나오며 휘두름
  const e = kk < 0 ? 0 : kk < 0.5 ? 2 * kk * kk : 1 - (-2 * kk + 2) ** 2 / 2;
  const hand: V = bunt
    ? [-0.49 + dx, y + 0.03, 0.1 + (kk < 0 ? 0 : 0.07 * Math.sin(Math.PI * kk))]
    : lerp(
        [-0.62 + dx, y + 0.34, 0.22],
        [path.hand[0] + dx, y + path.hand[1], path.hand[2]],
        e
      );
  // 배트 방향: 기다림 (어깨 위로 비스듬히 세움) → 존을 가로지름 (노림마다 각도) → 마무리 (노림마다)
  const idle: V = norm([0.1, 0.82, 0.52]);
  const hitDir: V = norm(path.hit);
  const finish: V = norm(path.finish);
  const dir = bunt
    ? norm([1, 0.1, 0.12])
    : kk < 0
      ? idle
      : kk < path.at
        ? norm(lerp(idle, hitDir, kk / path.at))
        : norm(lerp(hitDir, finish, (kk - path.at) / (1 - path.at)));
  const knob = add(hand, mul(dir, -0.06));
  const barrel = add(hand, mul(dir, 0.78));
  const mid = add(hand, mul(dir, 0.36));
  const prims: Prim[] = [
    // 실제 배트: 길이 84cm, 손잡이 지름 약 2.5cm → 배럴 최대 6.6cm (끝에서 조금 안쪽이 가장 굵음)
    {
      k: 'c',
      a: knob,
      b: add(hand, mul(dir, 0.16)),
      ra: 0.013,
      rb: 0.013,
      m: 'grip',
    },
    {
      k: 'c',
      a: add(hand, mul(dir, 0.16)),
      b: mid,
      ra: 0.013,
      rb: 0.024,
      m: 'wood',
    },
    {
      k: 'c',
      a: mid,
      b: add(hand, mul(dir, 0.72)),
      ra: 0.024,
      rb: 0.033,
      m: 'wood',
    },
    {
      k: 'c',
      a: add(hand, mul(dir, 0.72)),
      b: barrel,
      ra: 0.033,
      rb: 0.03,
      m: 'wood',
    },
    { k: 's', c: knob, r: 0.021, m: 'grip' },
    // 장갑 낀 두 손
    { k: 's', c: hand, r: 0.05, m: 'batGlove' },
    {
      k: 's',
      c: add(hand, mul(dir, bunt ? 0.34 : 0.08)),
      r: 0.05,
      m: 'batGlove',
    },
  ];
  return render(prims, `bat${aim}:${step}:${it}`);
}

/** 배트를 칸 가운데에서 (fx, fy)칸만큼 옮긴 화면 거리: 칸마다 만든 그림을 이만큼 밀어 칸 사이도 부드럽게 그림 */
export function batShift(aim: number, fx: number, fy: number) {
  const c = gridCol(aim);
  const r = gridRow(aim);
  const a = project([cellX(c), cellY(r), ZONE.z]);
  const b = project([cellX(c + fx), cellY(r + fy), ZONE.z]);
  return { x: b.x - a.x, y: b.y - a.y };
}
