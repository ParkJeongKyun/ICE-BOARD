import { describe, expect, it } from 'vitest';
import { distText, setSpeedUnit, speedText, speedUnit } from '../src/ui/units';

describe('야구 속도 단위', () => {
  it('km/h·m와 mph·ft로 바꿔 보여 줌 (154km/h = 96mph, 122m = 400ft)', () => {
    setSpeedUnit('kmh');
    expect(speedText(154)).toBe('154km/h');
    expect(distText(122)).toBe('122m');
    setSpeedUnit('mph');
    expect(speedUnit()).toBe('mph');
    expect(speedText(154)).toBe('96mph');
    expect(distText(122)).toBe('400ft');
    setSpeedUnit('kmh');
    expect(speedUnit()).toBe('kmh');
  });
});
