/*
 * Esc로 닫기: 창이 여러 겹 열려 있으면 맨 위 (마지막에 연 것) 하나만 닫음
 * 창마다 window에 따로 들으면 한 번 누름에 아래 창까지 다 닫혀서, 한 곳에서 쌓아 둔 차례로 처리
 * 창이 닫히면 열기 전에 초점이 있던 곳 (누른 단추·판)으로 초점을 돌려줌 (키보드로 이어서 쓸 수 있게)
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

const stack: { current: () => void }[] = [];
let bound = false;

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !stack.length) return;
  e.preventDefault();
  stack[stack.length - 1].current();
}

/** 열려 있는 동안 (active) Esc를 누르면 fn (맨 위 창일 때만) */
export function useEscape(fn: () => void, active = true) {
  const ref = useRef(fn);
  ref.current = fn;
  // 연 곳 (창이 뜨기 전 초점): 창 안 단추로 초점을 옮기는 효과 (useEffect)보다 먼저 기록
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (active) opener.current = document.activeElement as HTMLElement | null;
  }, [active]);
  useEffect(() => {
    if (!active) return;
    if (!bound) {
      addEventListener('keydown', onKey);
      bound = true;
    }
    stack.push(ref);
    const before = opener.current;
    return () => {
      const i = stack.lastIndexOf(ref);
      if (i >= 0) stack.splice(i, 1);
      // 창이 사라져 초점이 갈 곳을 잃었을 때만 (그사이 다른 곳을 눌렀으면 그대로)
      const now = document.activeElement;
      if (
        before?.isConnected &&
        before !== document.body &&
        (!now || now === document.body)
      )
        before.focus({ preventScroll: true });
    };
  }, [active]);
}
