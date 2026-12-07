/*
 * 도트 오셀로판 (캔버스): 얼음판 8×8 칸, 칸 가운데에 얼음 원반 돌 (흑 얼음 결정 · 백 눈뭉치, 오목 돌과 같은 그림)
 * - 기울여 보기는 3D 원근, 위에서 보기는 평면 (다른 판과 같은 틀)
 * - 둘 수 있는 칸에 작은 점, 마우스를 올리면 흐린 돌, 손가락은 한 번 눌러 미리 보고 같은 칸을 한 번 더 눌러 둠
 * - 연출: 둔 돌이 떨어져 앉고, 뒤집히는 돌은 둔 자리에서 가까운 것부터 차례로 튀어 올라 뒤집힘
 * - 둘 곳이 없으면 대전 화면이 잠깐 뒤 저절로 넘김 (RULES.auto), 판은 '둘 곳이 없어 넘겼어요'만
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { N, PASS, legal, other, type Othello, type Stone } from './rules';
import { useBanner } from '../../components/Banner';
import { L } from '../../app/i18n';
import {
  BoardWrap,
  TapHint,
  clipTop,
  tapped,
  useFitScale,
} from '../../engine/boardKit';
import { drawFx, ring, snow, type Fx } from '../../engine/iceFx';
import {
  PAL,
  boardSprite,
  drawCursorAt,
  drawDiscAt,
  type Layout,
} from '../../engine/pixel';
import { line3d, makeView, renderBoard3d } from '../../engine/view3d';

const FPS = 30;
const DROP_MS = 260;
const FLIP_MS = 300;
const FLIP_GAP = 70;

function othelloLayout(): Layout {
  const cw = 22;
  const pad = 8;
  const depth = 4;
  const w0 = N * cw + pad * 2;
  const marginX = 6;
  const marginTop = 10;
  const top = { x: marginX, y: marginTop, w: w0, h: w0 };
  return {
    cw,
    ch: cw,
    // 첫 칸 가운데
    x0: top.x + pad + cw / 2,
    y0: top.y + pad + cw / 2,
    top,
    depth,
    w: w0 + marginX * 2,
    h: marginTop + w0 + depth + 14,
  };
}

type Proj = {
  w: number;
  h: number;
  image: HTMLCanvasElement;
  at(i: number): { x: number; y: number; k: number; q: number };
  hit(x: number, y: number): number | null;
  reflect: boolean;
  clip(g: CanvasRenderingContext2D): void;
};

function projector(flat: boolean): Proj {
  const L = othelloLayout();
  const sprite = boardSprite(L, false);
  const { x: tx, y: ty, w: tw, h: th } = L.top;
  const left = tx + 8;
  const topY = ty + 8;
  /** 칸 경계 줄 (가로·세로 9줄씩) */
  const lines = (
    line: (x0: number, y0: number, x1: number, y1: number) => void
  ) => {
    for (let k = 0; k <= N; k++) {
      line(left, topY + k * L.cw, left + N * L.cw, topY + k * L.cw);
      line(left + k * L.cw, topY, left + k * L.cw, topY + N * L.cw);
    }
  };
  const cellAt = (x: number, y: number) => {
    const c = Math.floor((x - left) / L.cw);
    const r = Math.floor((y - topY) / L.cw);
    return c < 0 || r < 0 || c >= N || r >= N ? null : r * N + c;
  };
  const center = (i: number) => ({
    x: L.x0 + (i % N) * L.cw,
    y: L.y0 + Math.floor(i / N) * L.cw,
  });
  if (flat) {
    const g = sprite.getContext('2d')!;
    lines((x0, y0, x1, y1) => {
      g.fillStyle = PAL.groove;
      g.fillRect(
        Math.round(x0),
        Math.round(y0),
        Math.round(x1 - x0) + 1,
        Math.round(y1 - y0) + 1
      );
      g.fillStyle = PAL.grooveLight;
      if (y0 === y1)
        g.fillRect(
          Math.round(x0),
          Math.round(y0) + 1,
          Math.round(x1 - x0) + 1,
          1
        );
    });
    for (const [r, c] of [
      [2, 2],
      [2, 6],
      [6, 2],
      [6, 6],
    ]) {
      g.fillStyle = PAL.groove;
      g.fillRect(left + c * L.cw - 1, topY + r * L.cw - 1, 3, 3);
    }
    return {
      w: L.w,
      h: L.h,
      image: sprite,
      at: (i) => ({ ...center(i), k: 1.35, q: 0.92 }),
      hit: cellAt,
      reflect: false,
      clip: () => {},
    };
  }
  const uv = (x: number, y: number) => ({ u: (x - tx) / tw, v: (y - ty) / th });
  const view = makeView(tw, th, Math.round(tw * 1.36), 12, 26);
  const image = renderBoard3d(
    view,
    sprite,
    L.top,
    [],
    PAL.face,
    [PAL.icicle, PAL.icicleDark],
    (g) => {
      lines((x0, y0, x1, y1) => {
        const a = uv(x0, y0);
        const b = uv(x1, y1);
        if (y0 === y1) {
          const l = view.project(a.u, a.v);
          const r = view.project(b.u, b.v);
          g.fillStyle = PAL.grooveLight;
          g.fillRect(
            Math.round(l.x),
            Math.round(l.y) + 1,
            Math.round(r.x - l.x) + 1,
            1
          );
        }
        line3d(g, view, a.u, a.v, b.u, b.v, PAL.groove);
      });
      for (const [r, c] of [
        [2, 2],
        [2, 6],
        [6, 2],
        [6, 6],
      ]) {
        const q = uv(left + c * L.cw, topY + r * L.cw);
        const p = view.project(q.u, q.v);
        g.fillStyle = PAL.groove;
        g.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 2);
      }
    }
  );
  return {
    w: view.w,
    h: view.h,
    image,
    at(i) {
      const c = center(i);
      const { u, v } = uv(c.x, c.y);
      return {
        ...view.project(u, v),
        k: view.scaleAt(u, v) * 1.35,
        q: view.squashAt(u, v),
      };
    },
    hit(x, y) {
      const q = view.unproject(x, y);
      return q ? cellAt(tx + q.u * tw, ty + q.v * th) : null;
    },
    reflect: true,
    clip: clipTop(view),
  };
}

export default function OthelloBoard({
  game,
  playable,
  onMove,
  flat = false,
}: {
  game: Othello;
  playable: boolean;
  onMove: (m: number) => void;
  flat?: boolean;
}) {
  const P = useMemo(() => projector(flat), [flat]);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(P.w, P.h, wrap);
  const [hover, setHover] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const moves = useMemo(() => legal(game).filter((m) => m !== PASS), [game]);
  const [banner, say, hush] = useBanner();

  const live = useRef({
    game,
    hints: moves,
    ghost: null as number | null,
    cursor,
    placedAt: 0,
    clearFx: false,
    fresh: false,
  });
  const ghost = playable ? (pending ?? hover ?? cursor) : null;
  live.current = {
    ...live.current,
    game,
    hints: playable ? moves : [],
    ghost: ghost !== null && moves.includes(ghost) ? ghost : null,
    cursor,
  };

  // 새 수: 떨어지기·뒤집기 연출 시작 (그리기 전에), 무르기·새 판이면 연출 지움
  const prev = useRef(game.moves.length);
  useLayoutEffect(() => {
    setPending(null);
    const was = prev.current;
    prev.current = game.moves.length;
    if (game.moves.length !== was + 1) {
      live.current.clearFx = true;
      hush();
      return;
    }
    const last = game.moves.at(-1)!;
    if (last === PASS)
      return say(L('둘 곳이 없어 차례를 넘겼어요', 'No moves — passed'));
    live.current.placedAt = performance.now();
    live.current.fresh = true;
    if (game.flipped.length >= 5)
      say(
        L(
          `${game.flipped.length}개 뒤집기!`,
          `${game.flipped.length} flipped!`
        ),
        game.flipped.length >= 8
      );
  }, [game, say, hush]);

  useEffect(() => setPending(null), [playable]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let lastDraw = 0;
    let fx: Fx[] = [];
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < 1000 / FPS) return;
      lastDraw = now;
      const { game, hints, ghost, cursor, placedAt } = live.current;
      const t = now / 1000;
      g.clearRect(0, 0, P.w, P.h);
      g.drawImage(P.image, 0, 0);
      const last = game.moves.at(-1);
      const placed = last !== undefined && last !== PASS ? last : null;
      const since = still ? 1e9 : now - placedAt;
      // 둘 수 있는 칸: 도트 점 (4×4, 모서리를 깎아 둥글게, 가운데 밝게)
      for (const i of hints) {
        const p = P.at(i);
        const x = Math.round(p.x) - 2;
        const y = Math.round(p.y) - 2;
        g.fillStyle = 'rgba(20, 70, 120, 0.6)';
        g.fillRect(x + 1, y, 2, 4);
        g.fillRect(x, y + 1, 4, 2);
        g.fillStyle = 'rgba(160, 220, 255, 0.55)';
        g.fillRect(x + 1, y + 1, 1, 1);
      }
      // 뒤집히는 순서: 둔 자리에서 가까운 것부터
      const order = new Map<number, number>();
      if (placed !== null) {
        const pr = Math.floor(placed / N);
        const pc = placed % N;
        for (const i of game.flipped)
          order.set(
            i,
            Math.max(Math.abs(Math.floor(i / N) - pr), Math.abs((i % N) - pc))
          );
      }
      for (let i = 0; i < N * N; i++) {
        const s = game.board[i];
        const p = P.at(i);
        if (!s) {
          if (i === ghost)
            drawDiscAt(
              g,
              game.turn,
              p.x,
              p.y,
              p.k,
              p.q,
              0,
              0.45 + 0.1 * Math.sin(t * 8),
              'stone'
            );
          continue;
        }
        let stone: Stone = s;
        let lift = 0;
        if (i === placed && since < DROP_MS) {
          const k = since / DROP_MS;
          lift = 16 * p.k * (1 - k) ** 2;
        }
        const d = order.get(i);
        if (d !== undefined) {
          const k = (since - DROP_MS * 0.6 - (d - 1) * FLIP_GAP) / FLIP_MS;
          if (k < 0) stone = other(s);
          else if (k < 1) {
            // 튀어 올라 반쯤에서 색이 바뀜
            lift = Math.sin(k * Math.PI) * 7 * p.k;
            if (k < 0.5) stone = other(s);
          }
        }
        g.save();
        P.clip(g);
        drawDiscAt(g, stone, p.x, p.y, p.k, p.q, lift, 1, 'under', P.reflect);
        g.restore();
        drawDiscAt(g, stone, p.x, p.y, p.k, p.q, lift, 1, 'stone');
      }
      // 마지막 수 표시: 작은 빨간 점
      if (placed !== null && since > DROP_MS) {
        const p = P.at(placed);
        g.fillStyle = PAL.mark;
        g.fillRect(Math.round(p.x) - 1, Math.round(p.y - 4 * p.q * p.k), 2, 2);
      }
      if (cursor !== null) {
        const p = P.at(cursor);
        drawCursorAt(g, p.x, p.y, p.k * 1.1);
      }
      // 얼음 연출: 둔 자리 서리 고리, 많이 뒤집으면 눈
      if (live.current.fresh && placed !== null && !still) {
        live.current.fresh = false;
        const p = P.at(placed);
        fx.push(ring(now, p.x, p.y, 16 * p.k, p.q));
        if (game.flipped.length >= 6) fx.push(snow(now, P.w, P.h));
      }
      if (live.current.clearFx) {
        live.current.clearFx = false;
        fx = [];
      }
      fx = drawFx(g, fx, now);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [P]);

  const pick = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return P.hit(
      ((e.clientX - r.left) / r.width) * P.w,
      ((e.clientY - r.top) / r.height) * P.h
    );
  };
  const press = (i: number | null, touch: boolean) => {
    if (i === null || !playable || !moves.includes(i)) return setPending(null);
    if (touch && pending !== i) return setPending(i);
    if (touch) tapped();
    setPending(null);
    onMove(i);
  };
  const touchPress = useRef(false);
  const key = (e: React.KeyboardEvent) => {
    const dir = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    }[e.key];
    const start = 3 * N + 3;
    if (dir) {
      e.preventDefault();
      const c = cursor ?? start;
      const r = Math.min(N - 1, Math.max(0, Math.floor(c / N) + dir[0]));
      const col = Math.min(N - 1, Math.max(0, (c % N) + dir[1]));
      setCursor(r * N + col);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (cursor === null) return setCursor(start);
      if (playable && moves.includes(cursor)) onMove(cursor);
    }
  };

  return (
    <BoardWrap ref={wrap}>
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
        aria-label={L(
          `오셀로판, ${game.result ? '게임이 끝남' : `${game.turn === 'black' ? '흑' : '백'} 차례`}. 화살표로 칸을 옮기고 Enter로 둬요`,
          `Othello board, ${game.result ? 'game over' : `${game.turn === 'black' ? 'Black' : 'White'} to move`}. Arrow keys to move, Enter to place`
        )}
        onKeyDown={key}
        onFocus={(e) =>
          cursor === null &&
          e.currentTarget.matches(':focus-visible') &&
          setCursor(3 * N + 3)
        }
        onBlur={() => setCursor(null)}
        onPointerDown={(e) => (touchPress.current = e.pointerType !== 'mouse')}
        onPointerMove={(e) => e.pointerType === 'mouse' && setHover(pick(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => press(pick(e), touchPress.current)}
      />
      <TapHint show={pending !== null} />
      {banner}
    </BoardWrap>
  );
}
