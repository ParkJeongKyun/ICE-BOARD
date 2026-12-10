/*
 * 타이밍 보정 (설정): 기기마다 누른 뒤 판정에 닿기까지 늦는 만큼 (터치 패널·블루투스·화면 표시)이 달라서,
 * 늘 늦게 (또는 일찍) 판정되는 만큼을 판정 시각에서 빼 줌 (야구 투구 막대·스윙)
 * + 면 늦게 누르는 편 (판정을 그만큼 당김), − 면 일찍 누르는 편, 이 브라우저에 기억
 * 통신과는 상관없음 (각자 자기 화면에서 누른 시각에만 씀)
 */
import { useSyncExternalStore } from 'react';
import { loadTimingOffset, saveTimingOffset } from './store';

/** 보정 범위 (ms) */
export const TIMING_MAX = 150;

let offset = loadTimingOffset();
const subs = new Set<() => void>();

/** 지금 보정 (ms) */
export const timingOffset = () => offset;

/**
 * 화면 표시 지연 (ms): 그린 장면이 실제로 눈에 보이기까지 (그리기 → 다음 화면 갱신 → 패널) 보통 한 프레임 남짓
 * 사람은 눈에 보인 막대·공에 맞춰 누르므로, 판정에서는 누른 시각을 이만큼 당겨 "그때 보고 있던 장면"으로 맞춤
 * (보정이 없으면 막대 한가운데를 보고 정확히 눌러도 늘 조금 지나친 자리로 판정돼 초록을 놓침)
 */
export const DISPLAY_LAG_MS = 20;

/**
 * 누른 순간 (ms, performance.now와 같은 시계): 이벤트에 담긴 실제 입력 시각에서 화면 표시 지연을 뺀 때 (보정 전)
 * 처리 코드가 도는 때 (performance.now)는 화면 그리기에 밀려 한 프레임 넘게 늦을 수 있어서 이벤트의 시각을 씀
 * 이상한 값 (옛 브라우저의 1970년 기준 시각 등)이면 지금
 */
export const pressedAt = (e: { timeStamp: number }) => {
  const now = performance.now();
  const t = e.timeStamp;
  return (t > 0 && t <= now && now - t < 500 ? t : now) - DISPLAY_LAG_MS;
};
/** 판정에 쓰는 누른 순간: 타이밍 보정만큼 더 당김 */
export const inputAt = (e: { timeStamp: number }) => pressedAt(e) - offset;

export function setTimingOffset(ms: number) {
  offset = Math.max(-TIMING_MAX, Math.min(TIMING_MAX, Math.round(ms)));
  saveTimingOffset(offset);
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
/** 보정 값 (바뀌면 다시 그림) */
export const useTimingOffset = () =>
  useSyncExternalStore(subscribe, timingOffset, timingOffset);
