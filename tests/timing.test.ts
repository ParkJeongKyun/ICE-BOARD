import { describe, expect, it } from 'vitest';
import {
  DISPLAY_LAG_MS,
  TIMING_MAX,
  inputAt,
  pressedAt,
  setTimingOffset,
  timingOffset,
} from '../src/app/timing';

describe('누른 시각·타이밍 보정', () => {
  it('이벤트의 입력 시각에서 화면 지연을 빼고, 보정만큼 더 당김 (범위 안으로)', () => {
    const now = performance.now();
    const e = { timeStamp: now - 30 };
    expect(pressedAt(e)).toBe(now - 30 - DISPLAY_LAG_MS);
    setTimingOffset(40);
    expect(timingOffset()).toBe(40);
    expect(inputAt(e)).toBe(now - 30 - DISPLAY_LAG_MS - 40);
    setTimingOffset(999);
    expect(timingOffset()).toBe(TIMING_MAX);
    setTimingOffset(-999);
    expect(timingOffset()).toBe(-TIMING_MAX);
    setTimingOffset(0);
  });

  it('이상한 이벤트 시각 (옛 브라우저의 1970년 기준·미래)이면 지금으로', () => {
    for (const timeStamp of [Date.now(), 0, performance.now() + 1000]) {
      const before = performance.now();
      const t = pressedAt({ timeStamp }) + DISPLAY_LAG_MS;
      expect(t).toBeGreaterThanOrEqual(before);
      expect(t).toBeLessThanOrEqual(performance.now());
    }
  });
});
