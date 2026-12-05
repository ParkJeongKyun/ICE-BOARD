/*
 * 야구 단위: 속도 km/h 또는 mph, 거리 m 또는 ft (따로 고름)
 * 속도는 고르지 않았으면 말을 따름 (한국어 km/h · English mph), 거리는 고르지 않았으면 속도를 따름 (km/h면 m, mph면 ft: 미국 중계처럼)
 * 고르면 이 브라우저에 기억
 */
import { useSyncExternalStore } from 'react';
import { getLang, useLang } from './i18n';
import { loadDistUnit, loadUnits, saveDistUnit, saveUnits } from './store';

export type SpeedUnit = 'kmh' | 'mph';
export type DistUnit = 'm' | 'ft';

let chosen: SpeedUnit | null = loadUnits();
let chosenDist: DistUnit | null = loadDistUnit();
const subs = new Set<() => void>();

/** 지금 속도 단위 (고른 것, 없으면 말에 맞춰) */
export const speedUnit = (): SpeedUnit =>
  chosen ?? (getLang() === 'en' ? 'mph' : 'kmh');
/** 지금 거리 단위 (고른 것, 없으면 속도 단위에 맞춰) */
export const distUnit = (): DistUnit =>
  chosenDist ?? (speedUnit() === 'mph' ? 'ft' : 'm');

export function setSpeedUnit(u: SpeedUnit) {
  chosen = u;
  saveUnits(u);
  subs.forEach((f) => f());
}
export function setDistUnit(u: DistUnit) {
  chosenDist = u;
  saveDistUnit(u);
  subs.forEach((f) => f());
}

/** 두 단위를 한 글자열로 (바뀌었는지 비교용) */
const snapshot = () => `${speedUnit()} ${distUnit()}`;
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

/** 지금 속도 단위 (속도·거리 단위나 말이 바뀌면 다시 그림) */
export function useSpeedUnit() {
  useLang();
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return speedUnit();
}
/** 지금 거리 단위 (속도·거리 단위나 말이 바뀌면 다시 그림) */
export function useDistUnit() {
  useLang();
  useSyncExternalStore(subscribe, snapshot, snapshot);
  return distUnit();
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
  distUnit() === 'ft' ? `${Math.round(m * FT_PER_M)}ft` : `${Math.round(m)}m`;
