/*
 * 판정용 삼각함수 (src/games/baseball/rules/dmath.ts): Math.sin·cos와 거의 같은 값 (브라우저마다 같은 값이 나오는 계산)
 */
import { expect, it } from 'vitest';
import { dcos, dsin } from '../src/games/baseball/rules/dmath';

it('dsin·dcos는 Math.sin·cos와 1e-9 안에서 같음 (−4π ~ 4π)', () => {
  for (let x = -4 * Math.PI; x <= 4 * Math.PI; x += 0.0137) {
    expect(Math.abs(dsin(x) - Math.sin(x))).toBeLessThan(1e-9);
    expect(Math.abs(dcos(x) - Math.cos(x))).toBeLessThan(1e-9);
  }
});
