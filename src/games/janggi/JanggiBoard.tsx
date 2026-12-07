/*
 * 도트 장기판 (캔버스): 오목판처럼 교차점에 두고, 체스판처럼 고른 알의 갈 곳을 보여 줌
 * - 기울여 보기는 3D 원근, 위에서 보기는 평면 (오목·체스와 같은 틀)
 * - 내 알을 누르면 갈 곳에 점 (잡는 곳은 네 귀 표시), 그곳을 누르면 둠, 끌어다 놓아도 둠 (손가락이면 알을 손가락 위로 띄움)
 * - 상차림: 판 위 창에서 넷 중 고름 (단추에 올리면 판에 미리 보임), 상대 차례면 기다림
 * - 한수쉼: 대전 화면 아래 단추 (games/registry.tsx의 extra, 장군이 아닐 때만)
 * - 연출: 잡히면 얼어 부서짐, 장군이면 서리 고리, 외통이면 궁이 얼어붙고 눈, 빅장도 글로
 * - flip: 한이 아래 (내가 한일 때)
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  COLS,
  ROWS,
  SETUP,
  SETUPS,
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
  SETUP_KINDS,
} from './rules';
import { useBanner } from '../../components/Banner';
import { drawFx, iced, type Fx } from '../../engine/iceFx';
import {
  drawJanggiAt,
  janggiBoardSprite,
  janggiLayout,
  janggiIcon,
  janggiLines,
  jPoint,
  whenFontReady,
} from './pixel';
import { josa, L } from '../../app/i18n';
import { PAL, drawCursorAt } from '../../engine/pixel';
import {
  BoardWrap,
  clipTop,
  eventFx,
  pickDrawn,
  useFitScale,
  usePieceDrag,
  type Drawn,
} from '../../engine/boardKit';
import { Button, C, pixelBox } from '../../app/theme';
import { line3d, makeView, renderBoard3d } from '../../engine/view3d';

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
  /** 방금 둔 수가 끌어 놓은 것인지 */
  const dropped = useRef(false);
  // 그리기 전에 (옮겨 간 기물이 한 번 먼저 보였다가 미끄러지지 않게)
  useLayoutEffect(() => {
    setSel(null);
    setPreview(null);
    const was = prev.current;
    prev.current = { b: game.b, n: game.moves.length };
    // 새 수가 놓였을 때만 (무르기·새 판·처음 그릴 때·상차림은 아님): 미끄러지기, 잡힘, 장군, 외통, 빅장
    const last = game.moves.at(-1);
    if (game.moves.length !== was.n + 1) {
      dropped.current = false;
      live.current.events = [];
      live.current.clearFx = true;
      hush();
      return;
    }
    if (last === undefined || last >= SETUP) return;
    // 끌어 놓은 수는 미끄러지지 않음 (이미 손으로 옮겨 놓음)
    live.current.slideAt = dropped.current ? 0 : performance.now();
    dropped.current = false;
    const cap = was.b[to(last)];
    if (cap)
      live.current.events.push({ t: 'capture', sq: to(last), piece: cap });
    const king = kingSq(game, game.turn);
    if (game.reason === '외통') {
      live.current.events.push({ t: 'mate', sq: king });
      say(L('외통!', 'Checkmate!'), true);
    } else if (game.reason === '빅장')
      say(L('빅장!', 'Facing generals!'), true);
    else if (!game.result && inCheck(game)) {
      live.current.events.push({ t: 'check', sq: king });
      say(L('장군!', 'Check!'));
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
      const dr = drag.current;
      if (hover !== null && hover !== sel && !dr)
        mark(hover, 'rgba(255, 255, 255, 0.25)', 0.38);
      if (dr?.over != null && targets.some((m) => to(m) === dr.over))
        mark(dr.over, 'rgba(255, 226, 122, 0.7)', 0.55);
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
        if (!x || dr?.sq === sq) continue;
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
      // 끄는 알: 맨 위에, 발밑 (교차점) 자리에 (놓일 곳은 이 자리에서 가장 가까운 교차점)
      const held = dr && game.b[dr.sq];
      if (dr && held) {
        const a = atSq(dr.sq);
        const k = a.k * 1.15;
        drawJanggiAt(g, held, dr.fx, dr.fy, k, a.q, 0, 'piece', false);
      }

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

  const pickAt = (x: number, y: number) => {
    const h = P.hit(x, y);
    return aim(pickDrawn(drawn.current, x, y), h ? square(h.row, h.col) : null);
  };
  const pick = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return pickAt(
      ((e.clientX - r.left) / r.width) * P.w,
      ((e.clientY - r.top) / r.height) * P.h
    );
  };
  const { drag, handlers } = usePieceDrag(canvas, P, {
    game,
    base: (sq) => {
      const v = view(sq);
      return P.at(v.row, v.col);
    },
    lift: (sq) => {
      const v = view(sq);
      return 22 * P.at(v.row, v.col).k * 1.15;
    },
    target: (x, y) => {
      const h = P.hit(x, y);
      return h ? square(h.row, h.col) : null;
    },
    pick: pickAt,
    sel,
    canGrab: (sq) => {
      const x = game.b[sq];
      return (
        playable &&
        !setup &&
        !!x &&
        sideOf(x) === me &&
        game.turn === me &&
        moves.some((m) => from(m) === sq)
      );
    },
    grab: setSel,
    press,
    drop: (sq) => {
      if (sq === null || !targets.some((m) => to(m) === sq)) return false;
      dropped.current = true;
      press(sq);
      return true;
    },
  });
  /**
   * 누른 곳: 그린 알 (top)과 판 위 가장 가까운 자리 (under)
   * 알은 크고 두꺼워 뒤 자리를 가리므로, 알을 고른 뒤에는 둘 중 갈 수 있는 곳을 먼저 (못 둔다고 느끼지 않게)
   */
  const aim = (top: number | null, under: number | null) => {
    if (sel !== null) {
      const ok = (s: number | null) =>
        s !== null && targets.some((m) => to(m) === s);
      if (ok(top)) return top;
      if (ok(under)) return under;
    }
    return top ?? under;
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
      // 커서가 아직 없으면 (눌러서 초점이 온 경우) 먼저 커서를 보여 줌
      if (cursor === null) return setCursor(square(8, 4));
      press(cursor);
    } else if (e.key === 'Escape') setSel(null);
  };

  const turnName = game.turn === 'c' ? L('초', 'Cho') : L('한', 'Han');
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
          // 둘 수 있을 때는 판 위에서 끌어도 화면이 밀리지 않게
          touchAction: playable ? 'none' : undefined,
        }}
        tabIndex={0}
        role="grid"
        aria-label={L(
          `장기판, ${game.result ? '게임이 끝남' : `${turnName} 차례`}. 화살표로 자리를 옮기고 Enter로 고르고 둬요`,
          `Janggi board, ${game.result ? 'game over' : `${turnName} to move`}. Arrow keys to move, Enter to select and place`
        )}
        onKeyDown={key}
        // 키보드로 왔을 때만 커서 (누르거나 만져서 생긴 초점이면 커서·흐린 돌이 가운데 박히지 않게)
        onFocus={(e) =>
          cursor === null &&
          e.currentTarget.matches(':focus-visible') &&
          setCursor(square(8, 4))
        }
        onBlur={() => setCursor(null)}
        {...handlers}
        onPointerMove={(e) => {
          handlers.onPointerMove(e);
          if (e.pointerType === 'mouse') setHover(pick(e));
        }}
        onPointerLeave={() => setHover(null)}
      />
      {banner}
      {setup && !game.result && (
        <Setup role="dialog" aria-label={L('상차림', 'Setup')}>
          {myTurn ? (
            <>
              <h3>
                {L('상차림', 'Setup')} ({turnName})
              </h3>
              <div className="list">
                {SETUPS.map((name, k) => (
                  <Button
                    key={name}
                    onMouseEnter={() => setPreview(k)}
                    onMouseLeave={() => setPreview(null)}
                    onFocus={() => setPreview(k)}
                    onBlur={() => setPreview(null)}
                    onClick={() => onMove(SETUP + k)}
                    aria-label={L(name, SETUP_EN[k])}
                  >
                    {/* 실제 말 그림으로 미리 보기: 바깥 마·상 넷 (가운데 틈은 사·궁 자리) */}
                    <span className="pieces" aria-hidden="true">
                      {SETUP_KINDS[k].map((kind, j) => (
                        <img
                          key={j}
                          data-gap={j === 2}
                          src={janggiIcon(
                            (game.turn === 'c'
                              ? kind.toUpperCase()
                              : kind) as Piece
                          )}
                          alt=""
                        />
                      ))}
                    </span>
                    <small>{L(name, SETUP_EN[k])}</small>
                  </Button>
                ))}
              </div>
              <p>
                {L('내 쪽에서 볼 때 왼쪽부터', 'Left to right from your side')}
              </p>
            </>
          ) : (
            <h3>
              {L(
                `${josa(turnName, '이가')} 상차림을 고르는 중…`,
                `${turnName} is choosing a setup…`
              )}
            </h3>
          )}
        </Setup>
      )}
    </BoardWrap>
  );
}

/** 상차림 이름 (영어): SETUPS 차례대로 */
const SETUP_EN = [
  'Ma-Sang-Ma-Sang',
  'Sang-Ma-Sang-Ma',
  'Ma-Sang-Sang-Ma',
  'Sang-Ma-Ma-Sang',
];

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
    > button {
      flex-direction: column;
      gap: 0.25em;
      min-height: auto;
      padding: 0.45em 0.6em;
    }
    small {
      font-size: 0.75em;
      color: ${C.sub};
    }
  }
  .pieces {
    display: flex;
    gap: 2px;
    img {
      width: 24px;
      height: auto;
      image-rendering: pixelated;
    }
    img[data-gap='true'] {
      margin-left: 8px;
    }
  }
  p {
    margin: 0;
    font-size: 0.75em;
    color: ${C.faint};
  }
`;
