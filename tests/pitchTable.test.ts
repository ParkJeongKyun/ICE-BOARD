/*
 * 구종 궤적 기록 (tests/snapshots/pitches.txt): 투구 폼 4 × 구종 24마다 구속·날아오는 시간·휘는 양을 표로 남김
 * 궤적 (rules/breaks.ts 가속표, 구속, 놓는 곳)을 바꾸면 이 표가 달라져 테스트가 멈춤 → 바뀐 숫자를 보고 맞으면
 * `npx vitest run -u tests/pitchTable.test.ts`로 표를 새로 씀 (검토할 때 git diff로 무엇이 얼마나 바뀌었는지 바로 보임)
 * 왼손 투수는 오른손의 거울이라 (pitchPaths.test.ts에서 확인) 오른손만 적음
 */
import { expect, it } from 'vitest';
import {
  PITCH_NAMES,
  SLOT_NAMES,
  TYPES,
  kmhOf,
} from '../src/games/baseball/rules/baseball';
import { ACC } from '../src/games/baseball/rules/breaks';
import { flightTime, releasePoint } from '../src/games/baseball/scene';

const pad = (v: string | number, n: number) => String(v).padStart(n);
/** 한글은 두 칸으로 세어 오른쪽을 채움 (표 줄 맞춤) */
const name = (v: string, n = 14) =>
  v +
  ' '.repeat(
    Math.max(1, n - [...v].reduce((w, c) => w + (c > '\u1100' ? 2 : 1), 0))
  );

it('투구 폼 × 구종 궤적 표', async () => {
  const lines = [
    '# 오른손 투수, 가운데 구속 단계, 존 한가운데로',
    '# 옆: 직선보다 옆으로 휜 양 (cm, + 1루 쪽 = 글러브 쪽) · 아래: 중력까지 떨어진 양 · 회전: 중력을 뺀 세로 움직임 (+ 덜 떨어짐)',
    '# 직구 차: 같은 폼 포심과 비교해 옆·세로로 다르게 휜 양 (cm, 타자가 보는 차이)',
  ];
  for (let s = 0; s < 4; s++) {
    const r = releasePoint(0, s);
    lines.push(
      '',
      `## ${SLOT_NAMES[s]} (놓는 곳 옆 ${r[0].toFixed(2)}m · 높이 ${r[1].toFixed(2)}m · 홈까지 ${r[2].toFixed(2)}m)`,
      `${name('구종')}km/h    초   옆  아래  회전  직구차(옆/세로)`
    );
    const [fx, fy] = ACC[s][0];
    for (let t = 0; t < TYPES; t++) {
      const kmh = kmhOf(t, 2, s);
      const T = flightTime(kmh, s);
      const [ax, ay] = ACC[s][t];
      const cm = (a: number) => Math.round(50 * a * T * T);
      lines.push(
        `${name(PITCH_NAMES[t])}${pad(kmh, 4)} ${T.toFixed(3)} ${pad(cm(ax), 4)} ${pad(cm(ay), 5)} ${pad(cm(ay + 9.8), 5)}  ${pad(cm(ax - fx), 4)} / ${pad(cm(ay - fy), 4)}`
      );
    }
  }
  await expect(lines.join('\n') + '\n').toMatchFileSnapshot(
    'snapshots/pitches.txt'
  );
});
