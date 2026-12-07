/*
 * 판 세 개 (오목·체스·장기)가 같이 쓰는 것
 * - 화면에 맞는 정수 배, 3D 판 윗면으로 자르기, 그린 기물 그림으로 누른 곳 찾기, 얼음 연출 고르기, 판 둘레 틀
 * - 기물 끌어 옮기기 (체스·장기): 누르고-누르기와 끌어 놓기를 둘 다 받음
 * - 손가락 두 번 누르기 안내 (오목·오셀로·배틀십: 한 번 눌러 고르고 같은 곳을 한 번 더)
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import styled from 'styled-components';
import { L } from '../app/i18n';
import { crystals, ring, shatter, snow, type Fx } from './iceFx';
import { boardHeight, fitScale } from './pixel';
import { loadTaps, saveTaps } from '../app/store';
import { C } from '../app/theme';
import type { View } from './view3d';

/** 판 캔버스 (w×h)를 감싼 칸 너비·화면 높이에 맞는 배율 (기기 픽셀의 정수 배) */
export function useFitScale(
  w: number,
  h: number,
  wrap: RefObject<HTMLElement | null>,
  /** 높이도 wrap 크기로 (남은 자리를 꽉 채우는 화면), 아니면 화면 높이에서 위아래 몫을 뺀 만큼 */
  ownHeight = false,
  /** 정수 배로 끊지 않고 자리에 딱 맞춤 (fitScale의 exact) */
  exact = false
) {
  const [scale, setScale] = useState(2);
  // 그리기 전에 맞춤 (처음 한 장면이 다른 크기로 번쩍이지 않게)
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () =>
      setScale(
        fitScale(
          w,
          h,
          el.clientWidth,
          ownHeight ? el.clientHeight : boardHeight(),
          exact
        )
      );
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      removeEventListener('resize', fit);
    };
  }, [w, h, wrap, ownHeight, exact]);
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

/**
 * 끄는 중인 기물: 칸, 손 자리 (x, y), 손가락인지, 기물 발밑 자리 (fx, fy: 기물을 그리는 곳), 지금 놓일 칸 (발밑 아래 판 칸)
 */
export type Drag = {
  sq: number;
  x: number;
  y: number;
  touch: boolean;
  fx: number;
  fy: number;
  over: number | null;
};

/**
 * 기물 끌어 옮기기 (체스닷컴·리체스처럼 누르고-누르기와 끌어 놓기를 둘 다)
 * - 내 기물을 누르면 바로 고름 (갈 칸 표시), 그대로 끌면 기물이 따라오고 놓은 칸이 갈 수 있는 칸이면 둠, 아니면 제자리
 * - 끌지 않고 떼면 누르기: 이미 고른 기물을 다시 누르면 고르기 취소, 다른 칸은 press (두기·바꿔 고르기·취소)
 * - 기물은 쥔 자리 그대로 손을 따라옴 (머리를 쥐면 머리를 쥔 채로, 손가락이면 가리지 않게 조금 더 위로)
 * - 놓일 칸은 손 자리가 아니라 끌고 있는 기물의 발밑 아래 판 칸 (3D에서 앞줄의 키 큰 기물이 뒤 칸을 가려도 보이는 대로)
 * 판은 drag (ref)를 그리기 고리에서 읽어 기물을 발밑 자리에 그림
 */
export function usePieceDrag(
  canvas: RefObject<HTMLCanvasElement | null>,
  size: { w: number; h: number },
  o: {
    /** 누른 곳의 칸 (그린 기물·판 칸, 고른 뒤에는 갈 칸 먼저) */
    pick: (x: number, y: number) => number | null;
    /** 끌 수 있는 내 기물인지 */
    canGrab: (sq: number) => boolean;
    /** 고름 (갈 칸 표시) */
    grab: (sq: number) => void;
    /** 누르기 (끌지 않음) */
    press: (sq: number | null) => void;
    /** 끌어 놓음: 갈 수 있는 칸이면 두고 true */
    drop: (sq: number | null) => boolean;
    /** 그 칸 기물의 발밑 자리 (판 캔버스) */
    base: (sq: number) => { x: number; y: number };
    /** 손가락으로 끌 때 더 띄울 높이 (손가락에 가리지 않게) */
    lift: (sq: number) => number;
    /** 판 칸만 (그린 기물은 보지 않음): 발밑이 닿은 칸 */
    target: (x: number, y: number) => number | null;
    /** 고른 칸 */
    sel: number | null;
    /** 지금 판: 바뀌면 (무르기·새 판·상대 수) 끌던 것을 놓음 (옛 칸의 다른 기물을 들고 있지 않게) */
    game: unknown;
  }
) {
  const opts = useRef(o);
  opts.current = o;
  const drag = useRef<Drag | null>(null);
  const down = useRef<{
    id: number;
    sq: number;
    cx: number;
    cy: number;
    wasSel: boolean;
    /** 쥔 자리 → 발밑 (쥔 채로 따라오게) */
    dx: number;
    dy: number;
  } | null>(null);
  useLayoutEffect(() => {
    drag.current = null;
    down.current = null;
  }, [o.game]);
  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * size.w,
      y: ((e.clientY - r.top) / r.height) * size.h,
    };
  };
  const foot = (
    d: { sq: number; dx: number; dy: number },
    x: number,
    y: number,
    touch: boolean
  ) => ({
    x: x + d.dx,
    y: y + d.dy - (touch ? opts.current.lift(d.sq) : 0),
  });
  const onPointerDown = (e: React.PointerEvent) => {
    // 첫 손가락 (주 포인터)만: 두 번째 손가락이 끌던 기물을 허공에 남기지 않게
    if (e.button !== 0 || !e.isPrimary) return;
    const { x, y } = at(e);
    const sq = opts.current.pick(x, y);
    if (sq !== null && opts.current.canGrab(sq)) {
      const b = opts.current.base(sq);
      down.current = {
        id: e.pointerId,
        sq,
        cx: e.clientX,
        cy: e.clientY,
        wasSel: opts.current.sel === sq,
        dx: b.x - x,
        dy: b.y - y,
      };
      opts.current.grab(sq);
      // 판 밖으로 끌어도 계속 받게 (이미 끝난 포인터면 못 잡는데, 그래도 끌기는 됨)
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        /* 무시 */
      }
    } else {
      down.current = null;
      opts.current.press(sq);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = down.current;
    if (!d || d.id !== e.pointerId) return;
    // 조금 움직인 것은 누르기 (손가락 떨림)
    if (!drag.current && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 6)
      return;
    const { x, y } = at(e);
    const touch = e.pointerType !== 'mouse';
    const f = foot(d, x, y, touch);
    drag.current = {
      sq: d.sq,
      x,
      y,
      touch,
      fx: f.x,
      fy: f.y,
      over: opts.current.target(f.x, f.y),
    };
  };
  const end = (e: React.PointerEvent, cancel: boolean) => {
    const d = down.current;
    if (!d || d.id !== e.pointerId) return;
    down.current = null;
    const was = drag.current;
    drag.current = null;
    if (cancel) return;
    if (was) {
      const { x, y } = at(e);
      const f = foot(d, x, y, was.touch);
      opts.current.drop(opts.current.target(f.x, f.y));
    } else if (d.wasSel) opts.current.press(d.sq);
  };
  return {
    drag,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: React.PointerEvent) => end(e, false),
      onPointerCancel: (e: React.PointerEvent) => end(e, true),
    },
  };
}

/** 이만큼 손가락으로 두어 보면 안내를 그만 띄움 */
const TAPS_KNOWN = 3;
let taps = -1;
/** 손가락으로 고른 뒤 한 번 더 눌러 둠 (안내를 언제 그만 띄울지 셈) */
export function tapped() {
  if (taps < 0) taps = loadTaps();
  if (taps < TAPS_KNOWN) saveTaps(++taps);
}
/** 손가락으로 한 번 눌러 고른 동안 판 아래에 '한 번 더 누르면 둬요' (익숙해지면 안 띄움) */
export function TapHint({
  show,
  text = L('한 번 더 누르면 둬요', 'Tap again to place'),
}: {
  show: boolean;
  text?: string;
}) {
  if (taps < 0) taps = loadTaps();
  return show && taps < TAPS_KNOWN ? <Hint role="note">{text}</Hint> : null;
}
const Hint = styled.p`
  position: absolute;
  left: 50%;
  bottom: 0.4em;
  z-index: 8;
  margin: 0;
  padding: 0.3em 0.8em;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.85em;
  color: ${C.ink};
  background: ${C.ice};
  pointer-events: none;
`;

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
