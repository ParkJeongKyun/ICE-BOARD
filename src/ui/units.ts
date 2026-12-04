/*
 * 야구 속도 단위: km/h (거리 m) 또는 mph (거리 ft, 미국 중계처럼)
 * 설정에서 고르지 않았으면 말을 따름 (한국어 km/h · English mph), 고르면 이 브라우저에 기억
 */
import { useSyncExternalStore } from 'react';
import { getLang, useLang } from './i18n';
import { loadUnits, saveUnits } from './store';

export type SpeedUnit = 'kmh' | 'mph';

let chosen: SpeedUnit | null = loadUnits();
const subs = new Set<() => void>();

/** 지금 단위 (고른 것, 없으면 말에 맞춰) */
export const speedUnit = (): SpeedUnit =>
  chosen ?? (getLang() === 'en' ? 'mph' : 'kmh');

export function setSpeedUnit(u: SpeedUnit) {
  chosen = u;
  saveUnits(u);
  subs.forEach((f) => f());
}

/** 지금 단위 (바뀌거나 말이 바뀌면 다시 그림) */
export function useSpeedUnit() {
  useLang();
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    speedUnit,
    speedUnit
  );
}

const KM_PER_MILE = 1.609344;
const FT_PER_M = 3.28084;

/** 속도 숫자 (지금 단위로, 반올림) */
export const speedOf = (kmh: number) =>
  Math.round(speedUnit() === 'mph' ? kmh / KM_PER_MILE : kmh);
/** 속도 단위 글자 */
export const speedLabel = () => (speedUnit() === 'mph' ? 'mph' : 'km/h');
/** 속도 글 ('148km/h' · '92mph') */
export const speedText = (kmh: number) => `${speedOf(kmh)}${speedLabel()}`;
/** 거리 글 ('122m' · '400ft') */
export const distText = (m: number) =>
  speedUnit() === 'mph' ? `${Math.round(m * FT_PER_M)}ft` : `${Math.round(m)}m`;
