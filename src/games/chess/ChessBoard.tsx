/*
 * 도트 체스판 (캔버스): 기울여 보기는 3D 원근 (먼 줄일수록 작게, 얼음에 기물이 비침, 앞면 두께·고드름), 위에서 보기는 평면
 * - 내 기물을 누르면 갈 수 있는 칸에 점 (잡는 칸은 고리), 그 칸을 누르면 둠 (다른 내 기물을 누르면 바꿔 고름)
 * - 끌어 옮기기도 됨: 기물이 손을 따라오고, 갈 수 있는 칸에 놓으면 둠 (손가락이면 기물을 손가락 위로 띄움)
 * - 폰이 끝 줄에 닿으면 승진 기물 고르기 (퀸·룩·비숍·나이트)
 * - 키보드: 화살표로 칸 옮기고 Enter·Space로 고르기·두기, Esc로 취소
 * - 움직임: 둔 기물이 미끄러지듯 옮겨 감, 마지막 수 칸 표시, 체크면 킹 칸이 붉게
 * - flip: 흑이 아래 (내가 흑일 때)
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
} from './rules';
import {
  cellOf,
  chessBoardSprite,
  chessLayout,
  drawPieceAt,
  glyph,
  hitSquare,
  pieceIcon,
  squareAt,
} from './pixel';
import { L } from '../../app/i18n';
import { PAL } from '../../engine/pixel';
import {
  BoardWrap,
  clipTop,
  eventFx,
  pickDrawn,
  useFitScale,
  usePieceDrag,
  type Drawn,
} from '../../engine/boardKit';
import { useBanner } from '../../components/Banner';
import { drawFx, iced, type Fx } from '../../engine/iceFx';
import { line3d, makeView, renderBoard3d } from '../../engine/view3d';
import { Button, C, pixelBox } from '../../app/theme';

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
    clip: clipTop(view),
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
  const drawn = useRef<Drawn[]>([]);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(P.w, P.h, wrap);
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
  /** 방금 둔 수가 끌어 놓은 것인지 */
  const dropped = useRef(false);
  // 그리기 전에 (옮겨 간 기물이 한 번 먼저 보였다가 미끄러지지 않게)
  useLayoutEffect(() => {
    setSel(null);
    setPromo(null);
    // 새 수가 놓였을 때만 (무르기·새 판·처음 그릴 때는 아님): 미끄러지기, 잡힌 기물, 체크, 체크메이트
    // 그 밖에 판이 바뀌면 남아 있던 연출 (얼음 결정·눈·글)을 지움
    const was = prev.current;
    prev.current = { b: game.b, n: game.moves.length };
    if (game.moves.length !== was.n + 1) {
      dropped.current = false;
      live.current.events = [];
      live.current.clearFx = true;
      hush();
      return;
    }
    // 끌어 놓은 수는 미끄러지지 않음 (이미 손으로 옮겨 놓음)
    live.current.slideAt = dropped.current ? 0 : performance.now();
    dropped.current = false;
    const mover = game.turn === 'w' ? 'b' : 'w';
    for (let sq = 0; sq < 64; sq++) {
      const before = was.b[sq];
      if (before && colorOf(before) !== mover && game.b[sq] !== before)
        live.current.events.push({ t: 'capture', sq, piece: before });
    }
    const king = game.b.indexOf(game.turn === 'w' ? 'K' : 'k');
    if (game.reason === '체크메이트') {
      live.current.events.push({ t: 'mate', sq: king });
      say(L('체크메이트!', 'Checkmate!'), true);
    } else if (!game.result && inCheck(game)) {
      live.current.events.push({ t: 'check', sq: king });
      say(L('체크!', 'Check!'));
    }
  }, [game, say, hush]);
  useEffect(() => {
    if (!playable) {
      setSel(null);
      setPromo(null);
    }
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
      const dr = drag.current;
      if (hover !== null && hover !== sel && !dr)
        tint(hover, 'rgba(255, 255, 255, 0.18)');
      if (dr?.over != null && targets.some((m) => to(m) === dr.over))
        tint(dr.over, 'rgba(255, 226, 122, 0.6)');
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
          if (!x || dr?.sq === sq) continue;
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
      const boxes: Drawn[] = [];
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
      // 끄는 기물: 맨 위에, 발밑 자리에 (놓일 칸은 이 발밑 아래 칸)
      const held = dr && game.b[dr.sq];
      if (dr && held) {
        drawPieceAt(
          g,
          colorOf(held),
          kindOf(held),
          dr.fx,
          dr.fy,
          heldK(dr.sq),
          0,
          'piece'
        );
      }

      // 얼음 연출: 새 일 → 연출 (잡힘: 얼어 부서짐, 체크: 서리 고리, 체크메이트: 얼음 결정·눈)
      for (const e of live.current.events.splice(0)) {
        if (still) continue;
        const c = centerUV(e.sq);
        const p = P.at(c.u, c.v);
        const cell = boxOf(e.sq);
        const r = Math.abs(P.at(cell.u1, c.v).x - P.at(cell.u0, c.v).x);
        const sprite = e.piece
          ? drawPieceAt(
              g,
              colorOf(e.piece),
              kindOf(e.piece),
              -999,
              -999,
              p.k,
              0,
              'piece'
            ).sprite
          : undefined;
        fx.push(...eventFx(e.t, now, p, r, P, sprite));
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
    // 다른 칸을 누르면 열려 있던 승진 고르기는 닫음 (옛 칸의 승진을 고르면 아무 일도 안 일어남)
    setPromo(null);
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

  const pickAt = (x: number, y: number) =>
    aim(pickDrawn(drawn.current, x, y), P.square(x, y));
  const pick = (e: React.PointerEvent | React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return pickAt(
      ((e.clientX - r.left) / r.width) * P.w,
      ((e.clientY - r.top) / r.height) * P.h
    );
  };
  /** 끄는 기물 크기 (처음 칸의 원근 크기보다 조금 크게: 들어 올린 느낌) */
  const heldK = (sq: number) => {
    const { row, col } = cellOf(sq, flip);
    const b = P.box(row, col);
    return P.at((b.u0 + b.u1) / 2, b.v0 + (b.v1 - b.v0) * 0.62).k * 1.15;
  };
  const { drag, handlers } = usePieceDrag(canvas, P, {
    game,
    base: (sq) => {
      const { row, col } = cellOf(sq, flip);
      const b = P.box(row, col);
      return P.at((b.u0 + b.u1) / 2, b.v0 + (b.v1 - b.v0) * 0.62);
    },
    lift: (sq) => 10 * heldK(sq),
    target: (x, y) => P.square(x, y),
    pick: pickAt,
    sel,
    canGrab: (sq) => {
      const x = game.b[sq];
      return (
        playable &&
        !!x &&
        colorOf(x) === me &&
        game.turn === me &&
        moves.some((m) => from(m) === sq)
      );
    },
    grab: (sq) => {
      setPromo(null);
      setSel(sq);
    },
    press,
    drop: (sq) => {
      const ms = sq === null ? [] : targets.filter((m) => to(m) === sq);
      if (!ms.length) return false;
      // 바로 두는 수만 미끄러짐을 뺌 (승진은 고르는 창이 떠서, 취소하면 다음 수가 안 미끄러지는 일이 없게)
      dropped.current = ms.length === 1 && !promoOf(ms[0]);
      press(sq);
      return true;
    },
  });
  /**
   * 누른 곳: 그린 기물 (top)과 판 위 칸 (under)
   * 키 큰 기물이 뒤 칸을 가리므로, 기물을 고른 뒤에는 둘 중 갈 수 있는 칸을 먼저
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
    const start = flip ? 4 : 60;
    if (dir) {
      e.preventDefault();
      const c = cellOf(cursor ?? start, flip);
      const row = Math.min(7, Math.max(0, c.row + dir[0]));
      const col = Math.min(7, Math.max(0, c.col + dir[1]));
      setCursor(flip ? (7 - row) * 8 + (7 - col) : row * 8 + col);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      // 커서가 아직 없으면 (눌러서 초점이 온 경우) 먼저 커서를 보여 줌
      if (cursor === null) return setCursor(flip ? 12 : 52);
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

  const turnName = game.turn === 'w' ? L('백', 'White') : L('흑', 'Black');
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
          `체스판, ${game.result ? '게임이 끝남' : `${turnName} 차례`}. 화살표로 칸을 옮기고 Enter로 고르고 둬요`,
          `Chess board, ${game.result ? 'game over' : `${turnName} to move`}. Arrow keys to move, Enter to select and place`
        )}
        onKeyDown={key}
        // 키보드로 왔을 때만 커서 (누르거나 만져서 생긴 초점이면 커서·흐린 돌이 가운데 박히지 않게)
        onFocus={(e) =>
          cursor === null &&
          e.currentTarget.matches(':focus-visible') &&
          setCursor(flip ? 12 : 52)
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
      {promo && (
        <Promo role="dialog" aria-label={L('승진할 기물', 'Promote to')}>
          <span>{L('승진', 'Promote')}</span>
          {(['q', 'r', 'b', 'n'] as const).map((k) => (
            <Button
              key={k}
              onClick={() => choose(k)}
              aria-label={L(
                { q: '퀸', r: '룩', b: '비숍', n: '나이트' }[k],
                { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[k]
              )}
            >
              <img src={pieceIcon(me, k as Kind)} alt="" />
            </Button>
          ))}
          <Button onClick={() => setPromo(null)}>{L('취소', 'Cancel')}</Button>
        </Promo>
      )}
    </BoardWrap>
  );
}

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
