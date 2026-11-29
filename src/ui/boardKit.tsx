/*
 * 판 세 개 (오목·체스·장기)가 같이 쓰는 것
 * - 화면에 맞는 정수 배, 3D 판 윗면으로 자르기, 그린 기물 그림으로 누른 곳 찾기, 얼음 연출 고르기, 판 둘레 틀
 */
import { useEffect, useState, type RefObject } from 'react';
import styled from 'styled-components';
import { crystals, ring, shatter, snow, type Fx } from './iceFx';
import { boardHeight, fitScale } from './pixel';
import { C } from './theme';
import type { View } from './view3d';

/** 판 캔버스 (w×h)를 감싼 칸 너비·화면 높이에 맞는 배율 (기기 픽셀의 정수 배) */
export function useFitScale(
  w: number,
  h: number,
  wrap: RefObject<HTMLElement | null>
) {
  const [scale, setScale] = useState(2);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setScale(fitScale(w, h, el.clientWidth, boardHeight()));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      removeEventListener('resize', fit);
    };
  }, [w, h, wrap]);
  return scale;
}

/** 3D 판 윗면 네모로 자름 (비친 모습·그림자가 판 밖으로 나가지 않게) */
export const clipTop = (view: View) => (g: CanvasRenderingContext2D) => {
  const c = [
    view.project(0, 0),
    view.project(1, 0),
    view.project(1, 1),
    view.project(0, 1),
  ];
  g.beginPath();
  g.moveTo(c[0].x, c[0].y);
  for (const p of c.slice(1)) g.lineTo(p.x, p.y);
  g.closePath();
  g.clip();
};

/** 마지막으로 그린 기물 자리 (키 큰 기물의 머리를 눌러도 그 기물로) */
export type Drawn = {
  sq: number;
  left: number;
  top: number;
  w: number;
  h: number;
  sprite: HTMLCanvasElement;
};
/** 누른 자리에 그려진 기물 (가까운 것부터, 그림의 빈 곳은 빼고), 없으면 null */
export function pickDrawn(list: Drawn[], x: number, y: number) {
  for (let k = list.length - 1; k >= 0; k--) {
    const d = list[k];
    const ix = Math.floor(x - d.left);
    const iy = Math.floor(y - d.top);
    if (ix < 0 || iy < 0 || ix >= d.w || iy >= d.h) continue;
    if (d.sprite.getContext('2d')!.getImageData(ix, iy, 1, 1).data[3] > 0)
      return d.sq;
  }
  return null;
}

/**
 * 판 위 일 → 얼음 연출: 잡힘 (얼어 부서짐 + 서리 고리), 장군·체크 (서리 고리 둘), 외통·체크메이트 (큰 고리·얼음 결정·눈)
 * p: 그 자리 (화면), r: 칸 너비쯤, size: 판 캔버스 (눈 내릴 곳)
 */
export function eventFx(
  t: 'capture' | 'check' | 'mate',
  now: number,
  p: { x: number; y: number; k: number; q: number },
  r: number,
  size: { w: number; h: number },
  sprite?: HTMLCanvasElement
): Fx[] {
  if (t === 'capture')
    return sprite
      ? [shatter(now, p.x, p.y, sprite), ring(now, p.x, p.y, r * 0.8, p.q)]
      : [];
  if (t === 'check')
    return [
      ring(now, p.x, p.y, r * 1.1, p.q),
      ring(now + 160, p.x, p.y, r * 0.8, p.q),
    ];
  return [
    ring(now, p.x, p.y, r * 1.6, p.q),
    crystals(now, p.x, p.y, p.k),
    snow(now, size.w, size.h),
  ];
}

/** 판 둘레 (가운데 정렬, 판 위 글·창을 겹쳐 놓을 수 있게) */
export const BoardWrap = styled.div`
  position: relative;
  display: flex;
  justify-content: center;
  width: min(100%, 60rem);

  canvas {
    display: block;
    image-rendering: pixelated;
    touch-action: manipulation;
    outline: none;
  }
  canvas:focus-visible {
    outline: 2px dashed ${C.accent};
    outline-offset: 4px;
  }
`;
