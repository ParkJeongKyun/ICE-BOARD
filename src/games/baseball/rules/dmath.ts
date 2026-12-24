/*
 * 어느 브라우저에서나 같은 값이 나오는 삼각함수: 판정 (수비·타구 비행)은 두 화면이 같은 수로 따로 계산해 같은 결과를 내야 함
 * Math.sin·cos는 브라우저 (V8·JavaScriptCore 등)마다 끝자리가 다를 수 있어 아슬아슬한 판정 (잡았나·넘었나)이 갈릴 수 있음
 * → 더하기·곱하기·나누기·반올림 (IEEE 754에서 늘 같은 결과)만 쓰는 다항식 (테일러 급수, 오차 1e-9 아래)
 */

const PI = Math.PI;

/** sin (라디안) */
export function dsin(x: number) {
  // [−π, π]로 접고 다시 [−π/2, π/2]로 (sin(π − x) = sin x)
  x -= 2 * PI * Math.round(x / (2 * PI));
  if (x > PI / 2) x = PI - x;
  else if (x < -PI / 2) x = -PI - x;
  const x2 = x * x;
  return (
    x *
    (1 -
      (x2 / 6) *
        (1 -
          (x2 / 20) *
            (1 -
              (x2 / 42) * (1 - (x2 / 72) * (1 - (x2 / 110) * (1 - x2 / 156))))))
  );
}

/** cos (라디안) */
export const dcos = (x: number) => dsin(x + PI / 2);
