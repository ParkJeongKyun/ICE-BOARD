/*
 * 판 그림이 컴퓨터를 잠깐 멈춰 둠 (야구: 판을 시작할 때 내 선수를 고르는 동안 컴퓨터가 먼저 던지지 않게)
 * 한 번에 판 하나만 보이니 값 하나면 됨
 */
import { useSyncExternalStore } from 'react';

let held = false;
const subs = new Set<() => void>();

export function setHold(v: boolean) {
  if (held === v) return;
  held = v;
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export const useHold = () => useSyncExternalStore(subscribe, () => held);
