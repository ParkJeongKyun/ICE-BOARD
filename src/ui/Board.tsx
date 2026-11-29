/*
 * 도트 오목판 (캔버스): 얼음 덩어리 위에 얼음 결정 (흑)·눈뭉치 (백)
 * - 기울여 보기: 3D 원근 (먼 줄일수록 작게, 얼음에 돌이 비침, 앞면 두께·고드름), 위에서 보기: 평면
 * - 캔버스는 작은 도트 크기로 그리고 화면에는 기기 픽셀의 정수 배로 키움 (도트가 뭉개지지 않게)
 * - 마우스: 올리면 놓일 자리에 흐린 돌, 누르면 둠
 * - 손가락: 한 번 누르면 흐린 돌로 미리 보고, 같은 자리를 한 번 더 누르면 둠 (잘못 두기 방지)
 * - 키보드: 화살표로 자리 옮기고 Enter·Space로 둠
 * - 움직임: 둔 돌이 떨어져 앉으며 눈가루, 이긴 줄은 반짝이며 통통, 마지막 수 위에 작은 화살표
 * - 오목 완성: 다섯 돌을 잇는 얼음 선이 빛나며 지나가고 눈이 내림, "오목!"
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { SIZE, type Omok } from '../games/omok';
import {
  PAL,
  boardSprite,
  drawCursorAt,
  drawGlint,
  drawDiscAt,
  boardHeight,
  fitScale,
  hit,
  layout,
  pointOf,
} from './pixel';
import { line3d, makeView, renderBoard3d } from './view3d';
import { C } from './theme';
import { useBanner } from './Banner';
import { drawFx, line, ring, snow, type Fx } from './iceFx';

const CENTER = Math.floor((SIZE * SIZE) / 2);
const FPS = 24;

/**
 * 판 보는 법: 캔버스 크기·판 그림, 교차점 → 화면 자리·크기, 화면 → 교차점
 * 평면은 판 그림 그대로, 3D는 같은 판 그림을 원근으로 (누른 자리는 거꾸로 계산해 같은 판 그림 위 자리로)
 */
type Proj = {
  w: number;
  h: number;
  image: HTMLCanvasElement;
  /** 교차점 → 화면 자리, 크기 (k배), 세로 눌림 (q: 비스듬한 정도, 위에서 보면 1) */
  at(i: number): { x: number; y: number; k: number; q: number };
  hit(x: number, y: number): number | null;
  /** 얼음에 비친 모습 (3D만) */
  reflect: boolean;
  /** 판 윗면 (비친 모습이 판 밖으로 나가지 않게) */
  clip(g: CanvasRenderingContext2D): void;
};

function projector(flat: boolean): Proj {
  const L = layout(true);
  const sprite = boardSprite(L, flat);
  if (flat)
    return {
      w: L.w,
      h: L.h,
      image: sprite,
      at: (i) => ({ ...pointOf(L, i), k: 1, q: 1 }),
      hit: (x, y) => hit(L, x, y),
      reflect: false,
      clip: () => {},
    };
  const { x: tx, y: ty, w: tw, h: th } = L.top;
  const view = makeView(tw, th, Math.round(tw * 1.32), 10, 26);
  const uv = (i: number) => {
    const p = pointOf(L, i);
    return { u: (p.x + 0.5 - tx) / tw, v: (p.y + 0.5 - ty) / th };
  };
  // 줄·화점은 원근으로 따로 (1칸 굵기가 고르게): 어두운 줄 + 가로줄 아래 밝은 줄 (새긴 느낌)
  const image = renderBoard3d(
    view,
    sprite,
    L.top,
    [],
    PAL.face,
    [PAL.icicle, PAL.icicleDark],
    (g) => {
      const a = uv(0);
      const b = uv(SIZE * SIZE - 1);
      for (let k = 0; k < SIZE; k++) {
        const v = uv(k * SIZE).v;
        const u = uv(k).u;
        const left = view.project(a.u, v);
        const right = view.project(b.u, v);
        g.fillStyle = PAL.grooveLight;
        g.fillRect(
          Math.round(left.x),
          Math.round(left.y) + 1,
          Math.round(right.x - left.x) + 1,
          1
        );
        line3d(g, view, a.u, v, b.u, v, PAL.groove);
        line3d(g, view, u, a.v, u, b.v, PAL.groove);
      }
      for (const sy of [3, 7, 11])
        for (const sx of [3, 7, 11]) {
          const q = uv(sy * SIZE + sx);
          const p = view.project(q.u, q.v);
          const d = Math.max(2, Math.round(3 * view.scaleAt(q.u, q.v)));
          g.fillStyle = PAL.groove;
          g.fillRect(Math.round(p.x - d / 2), Math.round(p.y - d / 2), d, d);
        }
    }
  );
  return {
    w: view.w,
    h: view.h,
    image,
    at(i) {
      const { u, v } = uv(i);
      return {
        ...view.project(u, v),
        k: view.scaleAt(u, v),
        q: view.squashAt(u, v),
      };
    },
    hit(x, y) {
      const q = view.unproject(x, y);
      return q ? hit(L, tx + q.u * tw - 0.5, ty + q.v * th - 0.5) : null;
    },
    reflect: true,
    clip(g) {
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
    },
  };
}

export default function Board({
  game,
  playable,
  onPlace,
  flat = false,
}: {
  game: Omok;
  /** 지금 내가 둘 수 있는지 (아니면 눌러도 아무 일 없음) */
  playable: boolean;
  onPlace: (i: number) => void;
  /** 위에서 내려다보기 (기울이지 않음) */
  flat?: boolean;
}) {
  const P = useMemo(() => projector(flat), [flat]);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(2);

  const [hover, setHover] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);

  // 그리는 데 쓰는 최신 값 (그리기 고리는 한 번만 붙임)
  const live = useRef({
    game,
    ghost: null as number | null,
    pending: null as number | null,
    cursor: null as number | null,
    dropAt: 0,
    /** 그리기 고리가 얼음 연출로 바꿀 일 (오목 완성) */
    won: false,
    clearFx: false,
  });
  const ghost = playable ? (pending ?? cursor ?? hover) : null;
  live.current.game = game;
  live.current.ghost = ghost !== null && !game.board[ghost] ? ghost : null;
  live.current.pending = pending;
  live.current.cursor = cursor;

  // 새 수가 놓이면 떨어지는 움직임 시작, 미리 보기 지움
  const moves = game.moves.length;
  const [banner, say, hush] = useBanner();
  const prevMoves = useRef(moves);
  useEffect(() => {
    live.current.dropAt = performance.now();
    setPending(null);
    // 새 수로 다섯 줄이 됐을 때만 (무르기·처음 그릴 때는 아님)
    const was = prevMoves.current;
    prevMoves.current = moves;
    if (moves === was + 1) {
      if (live.current.game.line) {
        live.current.won = true;
        say('오목!', true);
      }
    } else {
      // 무르기·새 판: 남아 있던 연출을 지움
      live.current.won = false;
      live.current.clearFx = true;
      hush();
    }
  }, [moves, say, hush]);
  useEffect(() => setPending(null), [playable]);

  // 화면에 맞는 정수 배 (기기 픽셀 기준)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => {
      setScale(fitScale(P.w, P.h, el.clientWidth, boardHeight()));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    addEventListener('resize', fit);
    return () => {
      ro.disconnect();
      removeEventListener('resize', fit);
    };
  }, [P]);

  // 그리기 고리 (초당 FPS번, 움직임이 도트답게 끊겨 보이도록)
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    let raf = 0;
    let lastDraw = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let fx: Fx[] = [];
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < 1000 / FPS) return;
      lastDraw = now;
      const { game, ghost, pending, cursor, dropAt } = live.current;
      const t = now / 1000;
      g.clearRect(0, 0, P.w, P.h);
      g.drawImage(P.image, 0, 0);
      const last = game.moves.at(-1);
      const win = new Set(game.line ?? []);
      const since = now - dropAt;
      /** 돌마다 화면 위쪽 끝 (화살표·반짝이 자리) */
      const tops = new Map<number, number>();
      // 먼 줄부터 (가까운 돌이 먼 돌을 가림)
      for (let r = 0; r < SIZE; r++)
        for (let c = 0; c < SIZE; c++) {
          const i = r * SIZE + c;
          const s = game.board[i];
          const p = P.at(i);
          if (s) {
            let lift = 0;
            if (i === last && since < 260 && !still) {
              // 떨어져 앉기: 위에서 내려와 한 번 튕김
              const k = since / 260;
              lift =
                k < 0.7
                  ? 18 * p.k * (1 - k / 0.7) ** 2
                  : 2 * p.k * Math.sin(((k - 0.7) / 0.3) * Math.PI);
            }
            if (win.has(i) && !still)
              lift = (1.5 + 1.5 * Math.sin(t * 6 + c * 0.9 + r * 0.9)) * p.k;
            // 비친 모습은 판 윗면 안에만
            // 비친 모습·그림자는 판 윗면 안에만, 돌은 자르지 않고 (판 앞 끝 돌이 앞면 위로 솟아도 보이게)
            g.save();
            P.clip(g);
            drawDiscAt(g, s, p.x, p.y, p.k, p.q, lift, 1, 'under', P.reflect);
            g.restore();
            const d = drawDiscAt(g, s, p.x, p.y, p.k, p.q, lift, 1, 'stone');
            tops.set(i, d.top);
          } else if (i === ghost) {
            const blink = i === pending ? 0.55 + 0.25 * Math.sin(t * 8) : 0.45;
            drawDiscAt(g, game.turn, p.x, p.y, p.k, p.q, 0, blink, 'stone');
          }
        }
      // 떨어진 자리 눈가루
      if (last !== undefined && since < 420 && since > 160 && !still) {
        const p = P.at(last);
        const k = (since - 160) / 260;
        g.fillStyle = PAL.snow;
        for (const dx of [-1, 1]) {
          g.fillRect(
            Math.round(p.x + dx * (6 + k * 5) * p.k),
            Math.round(p.y + (2 - k * 3) * p.k),
            1,
            1
          );
          g.fillRect(
            Math.round(p.x + dx * (4 + k * 7) * p.k),
            Math.round(p.y + (4 - k * 2) * p.k),
            1,
            1
          );
        }
      }
      // 마지막 수 표시: 돌 위 작은 빨간 화살표 (통통)
      if (last !== undefined && !game.result) {
        const p = P.at(last);
        const bob = still ? 0 : Math.round(Math.sin(t * 5));
        const ty = (tops.get(last) ?? p.y - 10) - 3 + bob;
        g.fillStyle = PAL.mark;
        g.fillRect(Math.round(p.x) - 2, ty - 2, 5, 1);
        g.fillRect(Math.round(p.x) - 1, ty - 1, 3, 1);
        g.fillRect(Math.round(p.x), ty, 1, 1);
      }
      // 이긴 줄 반짝이
      if (game.line && !still) {
        for (const i of game.line) {
          const p = P.at(i);
          const phase = (t * 3 + i * 0.37) % 2;
          const top = tops.get(i) ?? p.y - 9;
          if (phase < 0.5)
            drawGlint(g, Math.round(p.x + 5 * p.k), top + 1, phase < 0.25);
          if (phase > 1 && phase < 1.4)
            drawGlint(
              g,
              Math.round(p.x - 6 * p.k),
              top + Math.round(6 * p.k),
              phase < 1.2
            );
        }
      }
      // 오목 완성: 돌이 다 내려앉은 뒤 한쪽 끝부터 서리 고리가 차례로 번지고, 양 끝을 잇는 얼음 선 + 눈
      if (live.current.won && since > 260) {
        live.current.won = false;
        if (game.line && !still) {
          const ends = [...game.line]
            .sort((a, b) => a - b)
            .map((i) => {
              const p = P.at(i);
              return { x: p.x, y: p.y, k: p.k, q: p.q };
            });
          ends.forEach((e, j) =>
            fx.push(ring(now + j * 90, e.x, e.y, 12 * e.k, e.q))
          );
          const a = ends[0];
          const b = ends[ends.length - 1];
          fx.push(
            line(
              now + 200,
              { x: a.x, y: a.y - 3 * a.k },
              { x: b.x, y: b.y - 3 * b.k }
            ),
            snow(now, P.w, P.h)
          );
        }
      }
      if (live.current.clearFx) {
        live.current.clearFx = false;
        fx = [];
      }
      fx = drawFx(g, fx, now);
      if (cursor !== null) {
        const p = P.at(cursor);
        drawCursorAt(g, p.x, p.y, p.k);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [P]);

  /** 화면 자리 → 교차점 */
  const pick = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return P.hit(
      ((e.clientX - r.left) / r.width) * P.w,
      ((e.clientY - r.top) / r.height) * P.h
    );
  };

  const press = (i: number | null, touch: boolean) => {
    if (i === null || !playable || game.board[i]) return;
    if (touch && pending !== i) return setPending(i);
    setPending(null);
    onPlace(i);
  };

  const key = (e: React.KeyboardEvent) => {
    const move = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[e.key];
    const c = cursor ?? CENTER;
    if (move) {
      e.preventDefault();
      const x = Math.min(SIZE - 1, Math.max(0, (c % SIZE) + move[0]));
      const y = Math.min(SIZE - 1, Math.max(0, Math.floor(c / SIZE) + move[1]));
      setCursor(y * SIZE + x);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (cursor !== null && playable && !game.board[cursor]) onPlace(cursor);
    }
  };

  /** 이번 누름이 손가락인지 (pointerdown에서 기억해 click에서 씀) */
  const touchPress = useRef(false);

  return (
    <Wrap ref={wrap}>
      <canvas
        ref={canvas}
        width={P.w}
        height={P.h}
        style={{
          width: P.w * scale,
          height: P.h * scale,
          cursor: playable ? 'pointer' : 'default',
        }}
        tabIndex={0}
        role="grid"
        aria-label={`오목판, ${game.result ? '판이 끝남' : `${game.turn === 'black' ? '흑' : '백'} 차례`}. 화살표로 자리를 옮기고 Enter로 둬요`}
        onKeyDown={key}
        onFocus={() => cursor === null && setCursor(CENTER)}
        onBlur={() => setCursor(null)}
        onPointerDown={(e) => (touchPress.current = e.pointerType !== 'mouse')}
        onPointerMove={(e) => e.pointerType === 'mouse' && setHover(pick(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => press(pick(e), touchPress.current)}
      />
      {banner}
    </Wrap>
  );
}

const Wrap = styled.div`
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
    outline: 2px solid ${C.accent};
    outline-offset: 4px;
  }
`;
