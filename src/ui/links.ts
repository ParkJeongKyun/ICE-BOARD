/*
 * 주소 # 뒤의 링크 (초대·응답·방)와 대전 중 화면 켜 두기: 첫 화면에서도 쓰는 작은 것만 (연결 화면은 열 때 불러옴)
 */
import { useEffect } from 'react';
import { roomOf } from '../net/room';

/** 지금 주소 + #key=값 (초대·응답·방 링크) */
export const hashLink = (key: string, code: string) =>
  `${location.href.split('#')[0]}#${key}=${code}`;
/** 주소에 들어 있는 초대 코드 */
export const joinFromHash = () =>
  location.hash.startsWith('#join=') ? location.hash.slice(6) : null;
/** 주소에 들어 있는 응답 코드 (QR로 찍어 연 창) */
export const answerFromHash = () =>
  location.hash.startsWith('#answer=') ? location.hash.slice(8) : null;
/** 주소에 들어 있는 방 번호 */
export const roomFromHash = () => roomOf(location.hash);

/** 연결 화면에서는 휴대폰 화면이 저절로 꺼지지 않게 (꺼지면 브라우저가 멈춰 연결이 끊김) */
export function useWakeLock() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    let alive = true;
    const get = async () => {
      try {
        const l = await (
          navigator as Navigator & {
            wakeLock?: { request(t: 'screen'): Promise<typeof lock> };
          }
        ).wakeLock?.request('screen');
        if (alive) lock = l ?? null;
        else void l?.release();
      } catch {
        // 지원하지 않거나 막힌 브라우저
      }
    };
    // 다른 앱에 다녀오면 풀려 있으므로 돌아올 때 다시
    const back = () => document.visibilityState === 'visible' && void get();
    void get();
    document.addEventListener('visibilitychange', back);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', back);
      void lock?.release();
    };
  }, []);
}
