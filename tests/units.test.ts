import { describe, expect, it } from 'vitest';
import {
  distText,
  distUnit,
  setDistUnit,
  setSpeedUnit,
  speedText,
  speedUnit,
} from '../src/app/units';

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

  it('거리 단위는 따로 고름 (안 고르면 속도 단위를 따름)', () => {
    setSpeedUnit('kmh');
    expect(distUnit()).toBe('m');
    setDistUnit('ft');
    expect(distText(122)).toBe('400ft');
    expect(speedText(154)).toBe('154km/h');
    setSpeedUnit('mph');
    setDistUnit('m');
    expect(distText(122)).toBe('122m');
    expect(speedText(154)).toBe('96mph');
  });
});
