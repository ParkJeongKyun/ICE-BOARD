/*
 * 도트 체스판 (캔버스): 기울여 보기는 3D 원근 (먼 줄일수록 작게, 얼음에 기물이 비침, 앞면 두께·고드름), 위에서 보기는 평면
 * - 내 기물을 누르면 갈 수 있는 칸에 점 (잡는 칸은 고리), 그 칸을 누르면 둠 (다른 내 기물을 누르면 바꿔 고름)
 * - 폰이 끝 줄에 닿으면 승진 기물 고르기 (퀸·룩·비숍·나이트)
 * - 키보드: 화살표로 칸 옮기고 Enter·Space로 고르기·두기, Esc로 취소
 * - 움직임: 둔 기물이 미끄러지듯 옮겨 감, 마지막 수 칸 표시, 체크면 킹 칸이 붉게
 * - flip: 흑이 아래 (내가 흑일 때)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  PROMO_ID,
  colorOf,
  from,
  inCheck,
  kindOf,
  legal,
  promoOf,
  to,
  type Chess,
  type Color,
  type Kind,
  type Piece,
} from '../games/chess';
import {
  cellOf,
  chessBoardSprite,
  chessLayout,
  drawPieceAt,
  glyph,
  hitSquare,
  pieceIcon,
  squareAt,
} from './chessPixel';
import { PAL, boardHeight, fitScale } from './pixel';
import { useBanner } from './Banner';
import { crystals, drawFx, iced, ring, shatter, snow, type Fx } from './iceFx';
import { line3d, makeView, renderBoard3d } from './view3d';
import { Button, C, pixelBox } from './theme';

const FPS = 30;
const SLIDE_MS = 220;

/**
 * 판 보는 법: 판 윗면 자리 (u, v: 0~1) → 화면 자리·크기, 화면 → 칸
 * 평면은 판 그림 그대로, 3D는 같은 판 그림을 원근으로
 */
type Proj = {
  w: number;
  h: number;
  image: HTMLCanvasElement;
  /** 판 위 자리 → 화면 자리, 크기 (k배), 세로 눌림 (그림자 타원) */
  at(u: number, v: number): { x: number; y: number; k: number; q: number };
  /** 칸 (화면 줄·열)의 판 위 사각형 */
  box(
    row: number,
    col: number
  ): { u0: number; v0: number; u1: number; v1: number };
  /** 화면 자리 → 칸 (판 위 자리로) */
  square(x: number, y: number): number | null;
  reflect: boolean;
  clip(g: CanvasRenderingContext2D): void;
};

function projector(flat: boolean, flip: boolean): Proj {
  const L = chessLayout(true);
  const sprite = chessBoardSprite(L, flip, flat);
  const { x: tx, y: ty, w: tw, h: th } = L.top;
  const box = (row: number, col: number) => ({
    u0: (L.x0 + col * L.cw - tx) / tw,
    v0: (L.y0 + row * L.ch - ty) / th,
    u1: (L.x0 + (col + 1) * L.cw - tx) / tw,
    v1: (L.y0 + (row + 1) * L.ch - ty) / th,
  });
  if (flat)
    return {
      w: L.w,
      h: L.h,
      image: sprite,
      // 위에서 보기: 기물이 칸보다 너무 크지 않게 0.9배
      at: (u, v) => ({ x: tx + u * tw, y: ty + v * th, k: 0.9, q: 0.45 }),
      box,
      square: (x, y) => hitSquare(L, x, y, flip),
      reflect: false,
      clip: () => {},
    };
  const view = makeView(tw, th, Math.round(tw * 1.36), 14, 26);
  // 칸 둘레 홈은 원근으로 따로 (1칸 굵기가 고르게)
  const image = renderBoard3d(
    view,
    sprite,
    L.top,
    [PAL.groove],
    PAL.face,
    [PAL.icicle, PAL.icicleDark],
    (g) => {
      const a = box(0, 0);
      const b = box(7, 7);
      line3d(g, view, a.u0, a.v0, b.u1, a.v0, PAL.groove);
      line3d(g, view, a.u0, b.v1, b.u1, b.v1, PAL.grooveLight);
      line3d(g, view, a.u0, a.v0, a.u0, b.v1, PAL.groove);
      line3d(g, view, b.u1, a.v0, b.u1, b.v1, PAL.groove);
      // 좌표: 원근 자리에 또렷한 도트 글자 (아래 a~h, 왼쪽 8~1, 뒤집으면 거꾸로)
      for (let k = 0; k < 8; k++) {
        const file = box(7, k);
        const p = view.project((file.u0 + file.u1) / 2, file.v1 + 3 / th);
        glyph(
          g,
          'abcdefgh'[flip ? 7 - k : k],
          Math.round(p.x) - 1,
          Math.round(p.y),
          PAL.groove
        );
        const rank = box(k, 0);
        const q = view.project(rank.u0 - 4.5 / tw, (rank.v0 + rank.v1) / 2);
        glyph(
          g,
          String(flip ? k + 1 : 8 - k),
          Math.round(q.x) - 2,
          Math.round(q.y) - 2,
          PAL.groove
        );
      }
    }
  );
  return {
    w: view.w,
    h: view.h,
    image,
    // 기물은 칸 폭의 4/5쯤 (뒷줄 기물을 너무 가리지 않게)
    at: (u, v) => ({
      ...view.project(u, v),
      k: view.scaleAt(u, v) * 0.9,
      q: view.squashAt(u, v),
    }),
    box,
    square(x, y) {
      const q = view.unproject(x, y);
      return q ? hitSquare(L, tx + q.u * tw, ty + q.v * th, flip) : null;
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

/** 판 위 사각형을 원근대로 칠함 (줄마다 왼쪽·오른쪽 끝을 이어서, 도트 그대로) */
function fillBox(
  g: CanvasRenderingContext2D,
  P: Proj,
  b: { u0: number; v0: number; u1: number; v1: number },
  color: string
) {
  const tl = P.at(b.u0, b.v0);
  const tr = P.at(b.u1, b.v0);
  const bl = P.at(b.u0, b.v1);
  const br = P.at(b.u1, b.v1);
  const y0 = Math.round(tl.y);
  const y1 = Math.round(bl.y);
  g.fillStyle = color;
  for (let y = y0; y < y1; y++) {
    const t = (y + 0.5 - tl.y) / Math.max(1, bl.y - tl.y);
    const l = Math.round(tl.x + (bl.x - tl.x) * t);
    const r = Math.round(tr.x + (br.x - tr.x) * t);
    g.fillRect(l, y, r - l, 1);
  }
}

export default function ChessBoard({
  game,
  playable,
  me,
  onMove,
  flat = false,
  flip = false,
}: {
  game: Chess;
  /** 지금 내가 둘 수 있는지 */
  playable: boolean;
  /** 내가 움직일 수 있는 쪽 (한 화면 2인이면 지금 차례) */
  me: Color;
  onMove: (m: number) => void;
  flat?: boolean;
  flip?: boolean;
}) {
  const P = useMemo(() => projector(flat, flip), [flat, flip]);
  /** 마지막으로 그린 기물 자리 (누를 때 키 큰 기물의 머리를 눌러도 그 기물로) */
  const drawn = useRef<
    {
      sq: number;
      left: number;
      top: number;
      w: number;
      h: number;
      sprite: HTMLCanvasElement;
    }[]
  >([]);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(2);
  const [sel, setSel] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  /** 승진 고르기 (이 출발·도착으로) */
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);

  const moves = useMemo(() => (game.result ? [] : legal(game)), [game]);
  const targets = useMemo(
    () => (sel === null ? [] : moves.filter((m) => from(m) === sel)),
    [moves, sel]
  );

  // 수가 바뀌면 고른 것 지움, 마지막 수 미끄러짐 시작
  const live = useRef({
    game,
    sel,
    targets,
    cursor,
    hover,
    flip,
    slideAt: 0,
    /** 남은 연출을 지움 (무르기·새 판) */
    clearFx: false,
    /** 그리기 고리가 얼음 연출로 바꿀 일들 (잡힘·체크·체크메이트) */
    events: [] as {
      t: 'capture' | 'check' | 'mate';
      sq: number;
      piece?: Piece;
    }[],
  });
  live.current = { ...live.current, game, sel, targets, cursor, hover, flip };
  /** 화면 위 글 (체크!·체크메이트!) */
  const [banner, say, hush] = useBanner();
  const prev = useRef({ b: game.b, n: game.moves.length });
  useEffect(() => {
    setSel(null);
    setPromo(null);
    // 새 수가 놓였을 때만 (무르기·새 판·처음 그릴 때는 아님): 미끄러지기, 잡힌 기물, 체크, 체크메이트
    // 그 밖에 판이 바뀌면 남아 있던 연출 (얼음 결정·눈·글)을 지움
    const was = prev.current;
    prev.current = { b: game.b, n: game.moves.length };
    if (game.moves.length !== was.n + 1) {
      live.current.events = [];
      live.current.clearFx = true;
      hush();
      return;
    }
    live.current.slideAt = performance.now();
    const mover = game.turn === 'w' ? 'b' : 'w';
    for (let sq = 0; sq < 64; sq++) {
      const before = was.b[sq];
      if (before && colorOf(before) !== mover && game.b[sq] !== before)
        live.current.events.push({ t: 'capture', sq, piece: before });
    }
    const king = game.b.indexOf(game.turn === 'w' ? 'K' : 'k');
    if (game.reason === '체크메이트') {
      live.current.events.push({ t: 'mate', sq: king });
      say('체크메이트!', true);
    } else if (!game.result && inCheck(game)) {
      live.current.events.push({ t: 'check', sq: king });
      say('체크!');
    }
  }, [game, say, hush]);
  useEffect(() => {
    if (!playable) {
      setSel(null);
      setPromo(null);
    }
  }, [playable]);

  // 화면에 맞는 정수 배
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

  // 그리기
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    const boxOf = (sq: number) => {
      const { row, col } = cellOf(sq, live.current.flip);
      return P.box(row, col);
    };
    /** 칸 가운데 (기물 밑동 자리) */
    const centerUV = (sq: number) => {
      const b = boxOf(sq);
      return { u: (b.u0 + b.u1) / 2, v: b.v0 + (b.v1 - b.v0) * 0.62 };
    };
    const tint = (sq: number, c: string) => fillBox(g, P, boxOf(sq), c);
    let fx: Fx[] = [];
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 1000 / FPS) return;
      last = now;
      const { game, sel, targets, cursor, hover, slideAt } = live.current;
      const t = now / 1000;
      g.clearRect(0, 0, P.w, P.h);
      g.drawImage(P.image, 0, 0);
      const lastMove = game.moves.at(-1);
      // 마지막 수 칸, 고른 칸, 체크
      if (lastMove !== undefined) {
        tint(from(lastMove), 'rgba(255, 226, 122, 0.28)');
        tint(to(lastMove), 'rgba(255, 226, 122, 0.4)');
      }
      if (sel !== null) tint(sel, 'rgba(110, 210, 255, 0.45)');
      if (!game.result && inCheck(game)) {
        const k = game.b.indexOf(game.turn === 'w' ? 'K' : 'k');
        if (k >= 0)
          tint(k, `rgba(255, 90, 110, ${0.35 + 0.15 * Math.sin(t * 6)})`);
      }
      if (hover !== null && hover !== sel)
        tint(hover, 'rgba(255, 255, 255, 0.18)');
      // 갈 수 있는 칸 (기물보다 먼저: 기물이 표시를 살짝 가림): 빈 칸은 점, 잡는 칸은 네 모서리
      const seen = new Set<number>();
      for (const m of targets) {
        const sq = to(m);
        if (seen.has(sq)) continue;
        seen.add(sq);
        const b = boxOf(sq);
        const capture =
          !!game.b[sq] ||
          (kindOf(game.b[from(m)]!) === 'p' && (sq & 7) !== (from(m) & 7));
        const mark = 'rgba(20, 70, 120, 0.6)';
        if (capture) {
          const du = (b.u1 - b.u0) * 0.2;
          const dv = (b.v1 - b.v0) * 0.2;
          for (const [u, v] of [
            [b.u0, b.v0],
            [b.u1 - du, b.v0],
            [b.u0, b.v1 - dv],
            [b.u1 - du, b.v1 - dv],
          ])
            fillBox(g, P, { u0: u, v0: v, u1: u + du, v1: v + dv }, mark);
        } else {
          const cu = (b.u0 + b.u1) / 2;
          const cv = (b.v0 + b.v1) / 2;
          const du = (b.u1 - b.u0) * 0.12;
          const dv = (b.v1 - b.v0) * 0.12;
          fillBox(
            g,
            P,
            { u0: cu - du, v0: cv - dv, u1: cu + du, v1: cv + dv },
            mark
          );
        }
      }
      if (cursor !== null) {
        const b = boxOf(cursor);
        const c = [
          P.at(b.u0, b.v0),
          P.at(b.u1, b.v0),
          P.at(b.u1, b.v1),
          P.at(b.u0, b.v1),
        ];
        g.fillStyle = '#ffe27a';
        for (let k = 0; k < 4; k++) {
          const a = c[k];
          const z = c[(k + 1) % 4];
          const n = Math.ceil(
            Math.max(Math.abs(z.x - a.x), Math.abs(z.y - a.y))
          );
          for (let j = 0; j <= n; j++)
            g.fillRect(
              Math.round(a.x + ((z.x - a.x) * j) / n),
              Math.round(a.y + ((z.y - a.y) * j) / n),
              1,
              1
            );
        }
      }
      // 기물: 먼 줄부터 (가까운 기물이 먼 기물을 가림)
      const since = now - slideAt;
      const slide =
        lastMove !== undefined && since < SLIDE_MS && !still ? lastMove : null;
      const list: {
        sq: number;
        x: number;
        y: number;
        k: number;
        q: number;
        lift: number;
        piece: NonNullable<Chess['b'][number]>;
      }[] = [];
      for (let row = 0; row < 8; row++)
        for (let col = 0; col < 8; col++) {
          const sq = squareAt(row, col, live.current.flip);
          const x = game.b[sq];
          if (!x) continue;
          let { u, v } = centerUV(sq);
          let lift = 0;
          if (slide !== null && sq === to(slide)) {
            // 출발 칸에서 호를 그리며 옮겨 옴
            const k = since / SLIDE_MS;
            const a = centerUV(from(slide));
            u = a.u + (u - a.u) * k;
            v = a.v + (v - a.v) * k;
            lift = Math.sin(k * Math.PI) * 6;
          } else if (sq === sel) lift = 2.5 + Math.sin(t * 7);
          const p = P.at(u, v);
          list.push({
            sq,
            x: p.x,
            y: p.y,
            k: p.k,
            q: p.q,
            lift: lift * p.k,
            piece: x,
          });
        }
      // 옮겨 가는 기물은 지금 자리 (v) 순서대로 다시 정렬
      list.sort((a, b) => a.y - b.y);
      // 비친 모습·밑동 그림자 (판 윗면 안에만) → 기물
      g.save();
      P.clip(g);
      for (const p of list)
        drawPieceAt(
          g,
          colorOf(p.piece),
          kindOf(p.piece),
          p.x,
          p.y,
          p.k,
          p.lift,
          'under',
          P.reflect,
          p.q
        );
      g.restore();
      const boxes: (typeof drawn.current)[number][] = [];
      for (const p of list) {
        const d = drawPieceAt(
          g,
          colorOf(p.piece),
          kindOf(p.piece),
          p.x,
          p.y,
          p.k,
          p.lift,
          'piece'
        );
        boxes.push({
          sq: p.sq,
          left: d.left,
          top: d.top,
          w: d.w,
          h: d.h,
          sprite: d.sprite,
        });
      }
      drawn.current = boxes;

      // 얼음 연출: 새 일 → 연출 (잡힘: 얼어 부서짐, 체크: 서리 고리, 체크메이트: 얼음 결정·눈)
      for (const e of live.current.events.splice(0)) {
        if (still) continue;
        const c = centerUV(e.sq);
        const p = P.at(c.u, c.v);
        const cell = boxOf(e.sq);
        const r = Math.abs(P.at(cell.u1, c.v).x - P.at(cell.u0, c.v).x);
        if (e.t === 'capture' && e.piece) {
          const sprite = drawPieceAt(
            g,
            colorOf(e.piece),
            kindOf(e.piece),
            -999,
            -999,
            p.k,
            0,
            'piece'
          ).sprite;
          fx.push(
            shatter(now, p.x, p.y, sprite),
            ring(now, p.x, p.y, r * 0.8, p.q)
          );
        } else if (e.t === 'check')
          fx.push(
            ring(now, p.x, p.y, r * 1.1, p.q),
            ring(now + 160, p.x, p.y, r * 0.8, p.q)
          );
        else {
          fx.push(
            ring(now, p.x, p.y, r * 1.6, p.q),
            crystals(now, p.x, p.y, p.k),
            snow(now, P.w, P.h)
          );
        }
      }
      // 체크메이트: 진 쪽 킹이 얼어붙음
      if (game.reason === '체크메이트') {
        const king = game.b.indexOf(game.turn === 'w' ? 'K' : 'k');
        const d = boxes.find((b) => b.sq === king);
        if (d) g.drawImage(iced(d.sprite), d.left, d.top);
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

  /** 칸을 누름: 고르기 / 두기 / 바꿔 고르기 / 취소 */
  const press = (sq: number | null) => {
    if (sq === null || !playable) return setSel(null);
    const x = game.b[sq];
    if (sel !== null) {
      const ms = targets.filter((m) => to(m) === sq);
      if (ms.length > 1 || (ms.length === 1 && promoOf(ms[0])))
        return setPromo({ from: sel, to: sq });
      if (ms.length === 1) {
        setSel(null);
        return onMove(ms[0]);
      }
    }
    if (
      x &&
      colorOf(x) === me &&
      game.turn === me &&
      moves.some((m) => from(m) === sq)
    )
      setSel(sq === sel ? null : sq);
    else setSel(null);
  };

  const pick = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * P.w;
    const y = ((e.clientY - r.top) / r.height) * P.h;
    // 기물 그림을 눌렀으면 그 기물 (가까운 것부터, 그림의 빈 곳은 빼고): 키 큰 기물은 뒤 칸까지 덮으므로
    for (let k = drawn.current.length - 1; k >= 0; k--) {
      const d = drawn.current[k];
      const ix = Math.floor(x - d.left);
      const iy = Math.floor(y - d.top);
      if (ix < 0 || iy < 0 || ix >= d.w || iy >= d.h) continue;
      if (d.sprite.getContext('2d')!.getImageData(ix, iy, 1, 1).data[3] > 0)
        return d.sq;
    }
    return P.square(x, y);
  };

  const key = (e: React.KeyboardEvent) => {
    const dir = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    }[e.key];
    const start = flip ? 4 : 60;
    if (dir) {
      e.preventDefault();
      const c = cellOf(cursor ?? start, flip);
      const row = Math.min(7, Math.max(0, c.row + dir[0]));
      const col = Math.min(7, Math.max(0, c.col + dir[1]));
      setCursor(flip ? (7 - row) * 8 + (7 - col) : row * 8 + col);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      press(cursor);
    } else if (e.key === 'Escape') {
      setSel(null);
      setPromo(null);
    }
  };

  const choose = (k: 'q' | 'r' | 'b' | 'n') => {
    if (!promo) return;
    const m = targets.find(
      (m) => to(m) === promo.to && promoOf(m) === PROMO_ID[k]
    );
    setPromo(null);
    setSel(null);
    if (m !== undefined) onMove(m);
  };

  const turnName = game.turn === 'w' ? '백' : '흑';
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
        aria-label={`체스판, ${game.result ? '판이 끝남' : `${turnName} 차례`}. 화살표로 칸을 옮기고 Enter로 고르고 둬요`}
        onKeyDown={key}
        onFocus={() => cursor === null && setCursor(flip ? 12 : 52)}
        onBlur={() => setCursor(null)}
        onPointerMove={(e) => e.pointerType === 'mouse' && setHover(pick(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => press(pick(e))}
      />
      {banner}
      {promo && (
        <Promo role="dialog" aria-label="승진할 기물">
          <span>승진</span>
          {(['q', 'r', 'b', 'n'] as const).map((k) => (
            <Button
              key={k}
              onClick={() => choose(k)}
              aria-label={{ q: '퀸', r: '룩', b: '비숍', n: '나이트' }[k]}
            >
              <img src={pieceIcon(me, k as Kind)} alt="" />
            </Button>
          ))}
          <Button onClick={() => setPromo(null)}>취소</Button>
        </Promo>
      )}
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
    outline: 2px dashed ${C.accent};
    outline-offset: 4px;
  }
`;

const Promo = styled.div`
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  background: ${C.panel};
  ${pixelBox(C.accent, '#040a16')}

  span {
    margin-right: 4px;
    color: ${C.ice};
  }
  img {
    width: auto;
    height: 36px;
    image-rendering: pixelated;
  }
  button {
    padding: 0 0.5em;
  }
`;
