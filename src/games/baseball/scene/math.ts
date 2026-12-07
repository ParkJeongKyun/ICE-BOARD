/*
 * 3D 벡터 계산 (m 단위 [x, y, z])
 */

export type V = [number, number, number];

export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];

export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const len = (a: V) => Math.sqrt(dot(a, a));

export const norm = (a: V): V => mul(a, 1 / len(a));

export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export const lerp = (a: V, b: V, k: number): V => add(a, mul(sub(b, a), k));
