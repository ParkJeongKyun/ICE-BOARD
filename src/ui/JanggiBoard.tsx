/*
 * 도트 장기판 (캔버스): 오목판처럼 교차점에 두고, 체스판처럼 고른 알의 갈 곳을 보여 줌
 * - 기울여 보기는 3D 원근, 위에서 보기는 평면 (오목·체스와 같은 틀)
 * - 내 알을 누르면 갈 곳에 점 (잡는 곳은 네 귀 표시), 그곳을 누르면 둠
 * - 상차림: 판 위 창에서 넷 중 고름 (단추에 올리면 판에 미리 보임), 상대 차례면 기다림
 * - 한수쉼: 판 아래 단추 (장군이 아닐 때만)
 * - 연출: 잡히면 얼어 부서짐, 장군이면 서리 고리, 외통이면 궁이 얼어붙고 눈, 빅장도 글로
 * - flip: 한이 아래 (내가 한일 때)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  COLS,
  PASS,
  ROWS,
  SETUP,
  SETUPS,
  canPass,
  colOf,
  from,
  inCheck,
  kingSq,
  placeSetup,
  legal,
  rowOf,
  settingUp,
  sideOf,
  to,
  type Janggi,
  type Piece,
  type Side,
} from '../games/janggi';
import { useBanner } from './Banner';
import { drawFx, iced, type Fx } from './iceFx';
import {
  drawJanggiAt,
  janggiBoardSprite,
  janggiLayout,
  janggiLines,
  jPoint,
  whenFontReady,
} from './janggiPixel';
import { PAL, drawCursorAt } from './pixel';
import {
  BoardWrap,
  clipTop,
  eventFx,
  pickDrawn,
  useFitScale,
  type Drawn,
} from './boardKit';
import { Button, C, pixelBox } from './theme';
import { line3d, makeView, renderBoard3d } from './view3d';

const FPS = 30;
const SLIDE_MS = 240;

/** 판 보는 법: 교차점 (화면 줄·열) → 화면 자리·크기, 화면 → 교차점 */
type Proj = {
  w: number;
  h: number;
  image: HTMLCanvasElement;
  at(row: number, col: number): { x: number; y: number; k: number; q: number };
  hit(x: number, y: number): { row: number; col: number } | null;
  reflect: boolean;
  clip(g: CanvasRenderingContext2D): void;
};

function projector(flat: boolean): Proj {
  const L = janggiLayout();
  const sprite = janggiBoardSprite(L, flat);
  const { x: tx, y: ty, w: tw, h: th } = L.top;
  /** 캔버스 자리 → 가장 가까운 교차점 */
  const nearest = (x: number, y: number) => {
    const col = Math.round((x - L.x0) / L.cw);
    const row = Math.round((y - L.y0) / L.ch);
    return col < 0 || row < 0 || col >= COLS || row >= ROWS
      ? null
      : { row, col };
  };
  if (flat)
    return {
      w: L.w,
      h: L.h,
      image: sprite,
      at: (row, col) => ({ ...jPoint(L, row, col), k: 1, q: 0.92 }),
      hit: nearest,
      reflect: false,
      clip: () => {},
    };
  const uv = (x: number, y: number) => ({
    u: (x + 0.5 - tx) / tw,
    v: (y + 0.5 - ty) / th,
  });
  const view = makeView(tw, th, Math.round(tw * 1.34), 16, 26);
  // 줄은 원근으로 따로 (1칸 굵기가 고르게)
  const image = renderBoard3d(
    view,
    sprite,
    L.top,
    [],
    PAL.face,
    [PAL.icicle, PAL.icicleDark],
    (g) =>
      janggiLines(
        (x0, y0, x1, y1) => {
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
        },
        (x, y, dx, dy) => {
          for (const [ox, oy] of [
            [3, 3],
            [3, 4],
            [4, 3],
          ]) {
            const q = uv(x + dx * ox, y + dy * oy);
            const p = view.project(q.u, q.v);
            g.fillStyle = PAL.groove;
            g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
          }
        },
        L
      )
  );
  return {
    w: view.w,
    h: view.h,
    image,
    at(row, col) {
      const p = jPoint(L, row, col);
      const { u, v } = uv(p.x, p.y);
      return {
        ...view.project(u, v),
        k: view.scaleAt(u, v),
        q: view.squashAt(u, v),
      };
    },
    hit(x, y) {
      const q = view.unproject(x, y);
      return q ? nearest(tx + q.u * tw - 0.5, ty + q.v * th - 0.5) : null;
    },
    reflect: true,
    clip: clipTop(view),
  };
}

/** 판 위 납작한 타원 (교차점 표시: 마지막 수·고른 알·장군) */
function spot(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string
) {
  g.fillStyle = color;
  for (let j = Math.floor(-ry); j <= Math.ceil(ry); j++) {
    const t = (j + 0.5) / ry;
    if (Math.abs(t) > 1) continue;
    const half = Math.round(rx * Math.sqrt(1 - t * t));
    if (half > 0)
      g.fillRect(Math.round(x) - half, Math.round(y) + j, half * 2, 1);
  }
}

/** 상차림을 미리 놓은 판 (단추에 올렸을 때 보여 줌) */
function previewBoard(game: Janggi, k: number) {
  const b = game.b.slice();
  placeSetup(b, game.turn, k);
  return b;
}

export default function JanggiBoard({
  game,
  playable,
  me,
  onMove,
  flat = false,
  flip = false,
}: {
  game: Janggi;
  /** 지금 내가 둘 수 있는지 */
  playable: boolean;
  /** 내가 움직일 수 있는 쪽 (한 화면 2인이면 지금 차례) */
  me: Side;
  onMove: (m: number) => void;
  flat?: boolean;
  flip?: boolean;
}) {
  const P = useMemo(() => projector(flat), [flat]);
  /** 판 번호 ↔ 화면 줄·열 (뒤집으면 한이 아래) */
  const view = (sq: number) =>
    flip
      ? { row: ROWS - 1 - rowOf(sq), col: COLS - 1 - colOf(sq) }
      : { row: rowOf(sq), col: colOf(sq) };
  const square = (row: number, col: number) =>
    flip ? (ROWS - 1 - row) * COLS + (COLS - 1 - col) : row * COLS + col;
  const drawn = useRef<Drawn[]>([]);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(P.w, P.h, wrap);
  const [sel, setSel] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  /** 상차림 미리 보기 (단추에 올린 것) */
  const [preview, setPreview] = useState<number | null>(null);
  /** 글꼴을 다 불러오면 알 그림을 다시 (글자가 또렷하게) */
  const [, setFontTick] = useState(0);
  useEffect(() => whenFontReady(() => setFontTick((n) => n + 1)), []);

  const setup = settingUp(game);
  const moves = useMemo(
    () => (game.result || settingUp(game) ? [] : legal(game)),
    [game]
  );
  const targets = useMemo(
    () => (sel === null ? [] : moves.filter((m) => from(m) === sel)),
    [moves, sel]
  );

  const live = useRef({
    game,
    sel,
    targets,
    cursor,
    hover,
    flip,
    board: game.b,
    ghost: false,
    slideAt: 0,
    clearFx: false,
    events: [] as {
      t: 'capture' | 'check' | 'mate';
      sq: number;
      piece?: Piece;
    }[],
  });
  const board =
    setup && preview !== null && playable
      ? previewBoard(game, preview)
      : game.b;
  live.current = {
    ...live.current,
    game,
    sel,
    targets,
    cursor,
    hover,
    flip,
    board,
    ghost: board !== game.b,
  };

  const [banner, say, hush] = useBanner();
  const prev = useRef({ b: game.b, n: game.moves.length });
  useEffect(() => {
    setSel(null);
    setPreview(null);
    const was = prev.current;
    prev.current = { b: game.b, n: game.moves.length };
    // 새 수가 놓였을 때만 (무르기·새 판·처음 그릴 때·상차림은 아님): 미끄러지기, 잡힘, 장군, 외통, 빅장
    const last = game.moves.at(-1);
    if (game.moves.length !== was.n + 1) {
      live.current.events = [];
      live.current.clearFx = true;
      hush();
      return;
    }
    if (last === undefined || last >= SETUP) return;
    live.current.slideAt = performance.now();
    const cap = was.b[to(last)];
    if (cap)
      live.current.events.push({ t: 'capture', sq: to(last), piece: cap });
    const king = kingSq(game, game.turn);
    if (game.reason === '외통') {
      live.current.events.push({ t: 'mate', sq: king });
      say('외통!', true);
    } else if (game.reason === '빅장') say('빅장!', true);
    else if (!game.result && inCheck(game)) {
      live.current.events.push({ t: 'check', sq: king });
      say('장군!');
    }
  }, [game, say, hush]);
  useEffect(() => {
    if (!playable) setSel(null);
  }, [playable]);

  // 그리기
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let fx: Fx[] = [];
    const atSq = (sq: number) => {
      const flipNow = live.current.flip;
      const row = flipNow ? ROWS - 1 - rowOf(sq) : rowOf(sq);
      const col = flipNow ? COLS - 1 - colOf(sq) : colOf(sq);
      return P.at(row, col);
    };
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 1000 / FPS) return;
      last = now;
      const { game, sel, targets, cursor, hover, slideAt, board, ghost } =
        live.current;
      const t = now / 1000;
      g.clearRect(0, 0, P.w, P.h);
      g.drawImage(P.image, 0, 0);
      const lastMove = game.moves.at(-1);
      const moved =
        lastMove !== undefined && lastMove < SETUP ? lastMove : null;
      /** 교차점 둘레 표시 (알 아래) */
      const mark = (sq: number, color: string, size = 0.42) => {
        const p = atSq(sq);
        const r = 25 * p.k * size;
        spot(g, p.x, p.y, r, r * p.q, color);
      };
      if (moved !== null) {
        mark(from(moved), 'rgba(255, 226, 122, 0.45)', 0.3);
        mark(to(moved), 'rgba(255, 226, 122, 0.55)');
      }
      if (sel !== null) mark(sel, 'rgba(110, 210, 255, 0.6)', 0.5);
      if (!game.result && !settingUp(game) && inCheck(game)) {
        const k = kingSq(game, game.turn);
        if (k >= 0)
          mark(k, `rgba(255, 90, 110, ${0.45 + 0.2 * Math.sin(t * 6)})`, 0.55);
      }
      if (hover !== null && hover !== sel)
        mark(hover, 'rgba(255, 255, 255, 0.25)', 0.38);
      // 갈 곳: 빈 곳은 점, 잡는 곳은 네 귀
      for (const m of targets) {
        const sq = to(m);
        const p = atSq(sq);
        g.fillStyle = 'rgba(20, 70, 120, 0.75)';
        if (game.b[sq]) {
          const r = Math.round(11 * p.k);
          const ry = Math.round(r * p.q);
          for (const sx of [-1, 1])
            for (const sy of [-1, 1]) {
              const cx = Math.round(p.x + sx * r);
              const cy = Math.round(p.y + sy * ry);
              g.fillRect(sx < 0 ? cx : cx - 2, cy, 3, 1);
              g.fillRect(cx, sy < 0 ? cy : cy - 1, 1, 2);
            }
        } else
          spot(
            g,
            p.x,
            p.y,
            2.5 * p.k,
            2.5 * p.k * p.q,
            'rgba(20, 70, 120, 0.7)'
          );
      }
      if (cursor !== null) {
        const p = atSq(cursor);
        drawCursorAt(g, p.x, p.y, p.k * 1.5);
      }

      // 알: 먼 줄부터
      const since = now - slideAt;
      const slide = moved !== null && since < SLIDE_MS && !still ? moved : null;
      const list: {
        sq: number;
        x: number;
        y: number;
        k: number;
        q: number;
        lift: number;
        piece: Piece;
      }[] = [];
      for (let sq = 0; sq < board.length; sq++) {
        const x = board[sq];
        if (!x) continue;
        let p = atSq(sq);
        let lift = 0;
        if (slide !== null && sq === to(slide)) {
          const k = since / SLIDE_MS;
          const a = atSq(from(slide));
          p = {
            x: a.x + (p.x - a.x) * k,
            y: a.y + (p.y - a.y) * k,
            k: a.k + (p.k - a.k) * k,
            q: a.q + (p.q - a.q) * k,
          };
          lift = Math.sin(k * Math.PI) * 7;
        } else if (sq === sel) lift = 2.5 + Math.sin(t * 7);
        list.push({ sq, ...p, lift: lift * p.k, piece: x });
      }
      list.sort((a, b) => a.y - b.y);
      g.save();
      P.clip(g);
      for (const p of list)
        if (!ghost || game.b[p.sq] === p.piece)
          drawJanggiAt(
            g,
            p.piece,
            p.x,
            p.y,
            p.k,
            p.q,
            p.lift,
            'under',
            P.reflect
          );
      g.restore();
      const boxes: Drawn[] = [];
      for (const p of list) {
        // 상차림 미리 보기는 흐리게
        const faint = ghost && game.b[p.sq] !== p.piece;
        const d = drawJanggiAt(
          g,
          p.piece,
          p.x,
          p.y,
          p.k,
          p.q,
          p.lift,
          'piece',
          false,
          faint ? 0.55 + 0.15 * Math.sin(t * 5) : 1
        );
        if (!faint) boxes.push({ sq: p.sq, ...d });
      }
      drawn.current = boxes;

      // 얼음 연출
      for (const e of live.current.events.splice(0)) {
        if (still || e.sq < 0) continue;
        const p = atSq(e.sq);
        const r = 25 * p.k;
        const sprite = e.piece
          ? drawJanggiAt(g, e.piece, -999, -999, p.k, p.q, 0, 'piece').sprite
          : undefined;
        fx.push(...eventFx(e.t, now, p, r, P, sprite));
      }
      // 외통: 진 쪽 궁이 얼어붙음
      if (game.reason === '외통') {
        const king = kingSq(game, game.turn);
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

  /** 교차점을 누름: 고르기 / 두기 / 바꿔 고르기 / 취소 */
  const press = (sq: number | null) => {
    if (sq === null || !playable || setup) return setSel(null);
    if (sel !== null) {
      const m = targets.find((m) => to(m) === sq);
      if (m !== undefined) {
        setSel(null);
        return onMove(m);
      }
    }
    const x = game.b[sq];
    if (
      x &&
      sideOf(x) === me &&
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
    const d = pickDrawn(drawn.current, x, y);
    if (d !== null) return d;
    const h = P.hit(x, y);
    return h ? square(h.row, h.col) : null;
  };

  const key = (e: React.KeyboardEvent) => {
    const dir = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    }[e.key];
    if (dir) {
      e.preventDefault();
      const c = view(cursor ?? square(8, 4));
      const row = Math.min(ROWS - 1, Math.max(0, c.row + dir[0]));
      const col = Math.min(COLS - 1, Math.max(0, c.col + dir[1]));
      setCursor(square(row, col));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      press(cursor);
    } else if (e.key === 'Escape') setSel(null);
  };

  const turnName = game.turn === 'c' ? '초' : '한';
  const myTurn = playable && game.turn === me;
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
        aria-label={`장기판, ${game.result ? '판이 끝남' : `${turnName} 차례`}. 화살표로 자리를 옮기고 Enter로 고르고 둬요`}
        onKeyDown={key}
        onFocus={() => cursor === null && setCursor(square(8, 4))}
        onBlur={() => setCursor(null)}
        onPointerMove={(e) => e.pointerType === 'mouse' && setHover(pick(e))}
        onPointerLeave={() => setHover(null)}
        onClick={(e) => press(pick(e))}
      />
      {banner}
      {setup && !game.result && (
        <Setup role="dialog" aria-label="상차림">
          {myTurn ? (
            <>
              <h3>상차림 ({turnName})</h3>
              <div className="list">
                {SETUPS.map((name, k) => (
                  <Button
                    key={name}
                    onMouseEnter={() => setPreview(k)}
                    onMouseLeave={() => setPreview(null)}
                    onFocus={() => setPreview(k)}
                    onBlur={() => setPreview(null)}
                    onClick={() => onMove(SETUP + k)}
                  >
                    {name}
                  </Button>
                ))}
              </div>
              <p>내 쪽에서 보아 왼쪽부터</p>
            </>
          ) : (
            <h3>{turnName}이 상차림을 고르는 중…</h3>
          )}
        </Setup>
      )}
      {myTurn && !setup && canPass(game) && (
        // 판 오른쪽 아래 귀 (판 앞면·고드름 자리에 걸침)
        <Pass style={{ right: `calc(50% - ${(P.w * scale) / 2}px)` }}>
          <Button onClick={() => onMove(PASS)}>한수쉼</Button>
        </Pass>
      )}
    </BoardWrap>
  );
}

const Setup = styled.div`
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  padding: 0.9em 1em;
  background: ${C.panel};
  ${pixelBox(C.accent, '#040a16')}

  h3 {
    margin: 0;
    font-size: 1em;
    color: ${C.ice};
  }
  .list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4em;
  }
  p {
    margin: 0;
    font-size: 0.75em;
    color: ${C.faint};
  }
`;

const Pass = styled.div`
  position: absolute;
  right: 0;
  bottom: 0;
  z-index: 5;
  font-size: 0.85em;
`;
