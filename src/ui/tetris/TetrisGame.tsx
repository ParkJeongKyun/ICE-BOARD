/*
 * 테트리스 (혼자 하기) 화면: 위 점수·레벨·줄·최고 점수, 가운데 캔버스 하나 (휴대폰은 단추 없이 손가락으로)
 * - 넓은 화면: 왼쪽 보관 · 판 · 오른쪽 다음 3개 / 휴대폰: 보관·다음을 판 위 한 줄로 올려 판이 폭·높이를 최대로 씀
 * - 블록은 얼음 조각 (3단 입체 테두리·서리 무늬·반짝임), 떨어질 자리는 점선 (고스트),
 *   줄이 지워지면 하얗게 번쩍이고 얼음 조각이 튀어 흩어짐, 바로 떨어뜨리면 빛줄기, 위까지 차면 테두리가 빨갛게
 * - 키보드: ←→ 이동 (누르고 있으면 잠깐 뒤 빠르게), ↓ 천천히 내리기, Space 바로 떨어뜨리기, ↑·X 회전, Z 반대 회전,
 *   C·Shift 보관, P·Esc 일시정지
 * - 손가락 (판과 둘레 빈 곳 어디든, 공식 앱처럼): 좌우로 끌면 이동, 아래로 끌면 천천히, 아래로 빠르게 쓸면
 *   바로 떨어뜨리기, 위로 빠르게 쓸면 보관, 톡 치면 회전 (화면 맨 아래 단추는 엄지가 닿기 불편해서 없앰)
 * - 화면을 떠나면 (다른 앱) 저절로 일시정지, 최고 점수는 이 브라우저에 기억
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  COLS,
  HIDDEN,
  ROWS,
  cellsOf,
  dropY,
  hardDrop,
  hold,
  move,
  newTetris,
  rotate,
  softDrop,
  tick,
  type Kind,
  type Tetris,
} from '../../games/tetris';
import { useBanner } from '../boards/Banner';
import { useConfirm } from '../Confirm';
import { L } from '../i18n';
import { useFitScale } from '../boards/boardKit';
import { buzz } from '../boards/pixel';
import Rules from '../screens/Rules';
import Settings from '../screens/Settings';
import { loadTetrisBest, saveTetrisBest } from '../store';
import { Button, C, PHONE, PHONE_Q, pixelBox } from '../theme';

const CELL = 10;
/** 얼음 큐브 깊이 (윗면·옆면이 오른쪽 위로 보이는 도트 수) */
const DEPTH = 3;
/** 판 얼음 테두리 · 위 눈 덮임 · 아래 고드름 (도트) */
const FRAME = 3;
const SNOW = 3;
const ICICLE = 6;
const PW = COLS * CELL;
const PH = ROWS * CELL;
/** 판 바깥 크기: 안쪽 (앞면 + 깊이) + 테두리 */
const BW = PW + DEPTH + FRAME * 2;
const BH = PH + DEPTH + FRAME * 2;
const DAS = 170;
const ARR = 45;

/** 캔버스 배치: 넓은 화면 (보관 · 판 · 다음) / 휴대폰 (보관·다음 한 줄 위 + 판) */
type Box = { x: number; y: number; w: number; h: number };
type Layout = {
  w: number;
  h: number;
  /** 판 테두리 왼쪽 위 */
  bx: number;
  by: number;
  hold: Box;
  next: Box;
  /** 보관 블록 가운데 · 한 칸 크기 · 깊이 */
  holdAt: [number, number, number, number];
  /** 다음 블록 3개 가운데 · 한 칸 크기 · 깊이 */
  nextAt: [number, number, number, number][];
};
/** 판 안 앞면 (0, 0) 칸의 캔버스 자리 */
const origin = (lay: Layout) =>
  [lay.bx + FRAME, lay.by + FRAME + DEPTH] as const;

const SIDE = 52;
const GAP = 7;
const WIDE: Layout = {
  w: SIDE + GAP + BW + GAP + SIDE,
  h: SNOW + BH + ICICLE,
  bx: SIDE + GAP,
  by: SNOW,
  hold: { x: 0, y: SNOW, w: SIDE, h: 46 },
  next: { x: SIDE + GAP + BW + GAP, y: SNOW, w: SIDE, h: 118 },
  holdAt: [SIDE / 2, SNOW + 28, 8, 2],
  nextAt: [0, 1, 2].map((i) => [
    SIDE + GAP + BW + GAP + SIDE / 2,
    SNOW + 28 + i * 32,
    i === 0 ? 8 : 7,
    2,
  ]),
};
const STRIP = 28;
const STACK: Layout = {
  w: BW,
  h: SNOW + STRIP + ICICLE + SNOW + BH + ICICLE,
  bx: 0,
  by: SNOW + STRIP + ICICLE + SNOW,
  hold: { x: 0, y: SNOW, w: 33, h: STRIP },
  next: { x: 38, y: SNOW, w: BW - 38, h: STRIP },
  holdAt: [16, SNOW + 18, 5, 1],
  nextAt: [
    [53, SNOW + 18, 5, 1],
    [76, SNOW + 18, 4, 1],
    [96, SNOW + 18, 4, 1],
  ],
};

/** 두 색 섞기 (#rrggbb) */
function mix(a: string, b: string, t: number) {
  const p = (s: string, i: number) =>
    parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) =>
    Math.round(p(a, i) * (1 - t) + p(b, i) * t)
      .toString(16)
      .padStart(2, '0')
  );
  return `#${c.join('')}`;
}

/** 블록 색: 색마다 얼음빛 (하늘색을 조금 섞은 투명한 색) */
const HUE: Record<Kind, string> = {
  I: '#4cc8f0',
  O: '#f0d25a',
  T: '#a77cf0',
  S: '#4cd89c',
  Z: '#f07088',
  J: '#5a86f0',
  L: '#f0965a',
};
/** [테두리 빛, 윗면, 앞 밝음, 앞 기본, 앞 깊음, 옆면, 모서리 그늘] */
const ICE: Record<Kind, string[]> = Object.fromEntries(
  (Object.keys(HUE) as Kind[]).map((k) => {
    const base = mix(HUE[k], '#bfe8ff', 0.22);
    return [
      k,
      [
        mix(base, '#ffffff', 0.75),
        mix(base, '#ffffff', 0.45),
        mix(base, '#ffffff', 0.25),
        base,
        mix(base, '#0b2a5a', 0.3),
        mix(base, '#0b2a5a', 0.48),
        mix(base, '#06142c', 0.65),
      ],
    ];
  })
) as Record<Kind, string[]>;

/** 얼음 큐브 그림 (색·크기·깊이·무늬마다 한 번 그려 두고 찍음) */
const sprites = new Map<string, HTMLCanvasElement>();
function cubeSprite(k: Kind, n: number, d: number, v: number) {
  const key = `${k}${n}.${d}.${v}`;
  let cv = sprites.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = n + d;
  cv.height = n + d;
  const g = cv.getContext('2d')!;
  const [rim, top, light, base, deep, side, edge] = ICE[k];
  const px = (x: number, y: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, 1, 1);
  };
  // 윗면 (뒤로 갈수록 밝게, 맨 뒤 모서리는 빛)
  for (let s = 1; s <= d; s++)
    for (let i = 0; i < n; i++)
      px(i + s, d - s, s === d ? rim : i === 0 ? light : top);
  // 옆면 (오른쪽, 뒤로 갈수록 어둡게 + 세로 결)
  for (let s = 1; s <= d; s++)
    for (let j = 0; j < n; j++)
      px(n - 1 + s, d + j - s + 1, s === d ? edge : j % 4 === 1 ? deep : side);
  // 앞면: 왼쪽 위 밝고 오른쪽 아래로 깊어지는 얼음 + 빛 테두리
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const t = (i + j) / (2 * n - 2);
      let c = t < 0.3 ? light : t < 0.7 ? base : deep;
      if (i === 0 || j === 0) c = rim;
      else if (i === n - 1 || j === n - 1) c = edge;
      px(i, d + j, c);
    }
  if (n >= 7) {
    // 빛줄기 (왼쪽 위 대각선 둘: 진한 것 · 옅은 것) · 오른쪽 아래 안쪽 반사 · 기포 / 금
    for (let i = 1; i <= 4; i++) px(i, d + 5 - i, 'rgba(255, 255, 255, 0.9)');
    for (let i = 1; i <= 6; i++) px(i, d + 7 - i, 'rgba(255, 255, 255, 0.28)');
    px(n - 3, d + n - 3, top);
    px(n - 4, d + n - 2, light);
    const bubble = 'rgba(235, 250, 255, 0.75)';
    if (v === 1) {
      px(n - 4, d + 3, bubble);
      px(n - 3, d + 5, bubble);
    } else if (v === 2) px(4, d + n - 4, bubble);
    else if (v === 3) {
      g.fillStyle = edge;
      g.globalAlpha = 0.5;
      g.fillRect(n - 5, d + 3, 1, 1);
      g.fillRect(n - 4, d + 4, 1, 1);
      g.fillRect(n - 4, d + 5, 1, 1);
      g.globalAlpha = 1;
    }
  } else {
    px(1, d + 1, '#ffffff');
  }
  sprites.set(key, cv);
  return cv;
}

/** 얼음 큐브 하나 (x, y: 앞면 왼쪽 위), 윗면·옆면이 오른쪽 위로 */
function cube(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  k: Kind,
  n = CELL,
  d = DEPTH,
  v = 0,
  alpha = 1
) {
  g.globalAlpha = alpha;
  g.drawImage(cubeSprite(k, n, d, v), x, y - d);
  g.globalAlpha = 1;
}

/** 작은 칸에 블록 하나 (보관·다음): 가운데 맞춤, 아래·왼쪽 칸부터 그려 위·오른쪽 칸 앞면이 옆면을 덮게 */
function mini(
  g: CanvasRenderingContext2D,
  k: Kind,
  [cx, cy, n, d]: [number, number, number, number],
  alpha = 1
) {
  const cells = cellsOf(k, 0);
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = (Math.max(...xs) - x0 + 1) * n + d;
  const h = (Math.max(...ys) - y0 + 1) * n + d;
  const sorted = [...cells].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  for (const [x, y] of sorted)
    cube(
      g,
      Math.round(cx - w / 2 + (x - x0) * n),
      Math.round(cy - h / 2 + d + (y - y0) * n),
      k,
      n,
      d,
      (x * 3 + y) % 4,
      alpha
    );
}

/** 3×5 도트 글자 (보관·다음 이름표) */
const GLYPH: Record<string, string> = {
  H: '101101111101101',
  O: '111101101101111',
  L: '100100100100111',
  D: '110101101101110',
  N: '110101101101101',
  E: '111100110100111',
  X: '101101010101101',
  T: '111010010010010',
};
function label(g: CanvasRenderingContext2D, s: string, x: number, y: number) {
  g.fillStyle = '#c4ebff';
  [...s].forEach((ch, i) => {
    const bits = GLYPH[ch];
    for (let k = 0; k < 15; k++)
      if (bits[k] === '1')
        g.fillRect(x + i * 4 + (k % 3), y + Math.floor(k / 3), 1, 1);
  });
}

/** 판 바탕의 얼어붙은 점 (고정 무늬) */
const SPECKS = Array.from({ length: 70 }, (_, i) => [
  (i * 37 + 11) % (COLS * CELL),
  (i * 53 + 7) % (ROWS * CELL),
  i % 3,
]);

type Shard = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: string;
  s: number;
};
type Fx = {
  flash: null | { rows: number[]; t0: number };
  shake: number;
  /** 바로 떨어뜨린 빛줄기: 칸 (열) · 위아래 (판 줄) */
  trail: null | { cols: number[]; y0: number; y1: number; k: Kind; t0: number };
  /** 지운 줄에서 튄 얼음 조각 */
  shards: Shard[];
  last: number;
};

/** 휴대폰 폭인지 (바뀌면 다시 그림) */
function usePhone() {
  const [phone, setPhone] = useState(
    () => typeof matchMedia !== 'undefined' && matchMedia(PHONE_Q).matches
  );
  useEffect(() => {
    const m = matchMedia(PHONE_Q);
    const on = () => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}

export default function TetrisGame({ onExit }: { onExit: () => void }) {
  const phone = usePhone();
  const lay = phone ? STACK : WIDE;
  const layRef = useRef(lay);
  layRef.current = lay;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(lay.w, lay.h, wrap, true);
  const game = useRef<Tetris>(newTetris());
  /** 화면 글 (점수 등)을 다시 그리게 */
  const [, redraw] = useState(0);
  const [paused, setPaused] = useState(false);
  const [best, setBest] = useState(loadTetrisBest);
  /** 이번 판을 시작할 때의 최고 점수 (같은 점수는 새 기록이 아님) */
  const bestAtStart = useRef(best);
  const [rules, setRules] = useState(false);
  const [settings, setSettings] = useState(false);
  const [banner, say, hush] = useBanner();
  const [dialog, ask] = useConfirm();
  /** 누르고 있는 이동·내리기 (키보드): 다음 되풀이 때 */
  const held = useRef<Record<string, { next: number }>>({});
  const fx = useRef<Fx>({
    flash: null,
    shake: 0,
    trail: null,
    shards: [],
    last: 0,
  });
  const pausedRef = useRef(false);
  pausedRef.current = paused || rules || settings;

  /** 판 바꾸기 + 점수 등 화면 글이 바뀌었으면 다시 그림 */
  const apply = useCallback(
    (f: (g: Tetris) => Tetris) => {
      const before = game.current;
      if (before.over) return;
      const g = f(before);
      if (g === before) return;
      game.current = g;
      if (g.cleared && g.cleared !== before.cleared) {
        const now = performance.now();
        fx.current.flash = { rows: g.cleared.rows, t0: now };
        // 지운 줄의 칸마다 얼음 조각 (놓기 전 판 + 방금 놓은 블록 색)
        const [ox, oy] = origin(layRef.current);
        for (const r of g.cleared.rows)
          for (let x = 0; x < COLS; x++) {
            const k =
              before.board[(r + HIDDEN) * COLS + x] ?? before.piece.kind;
            for (let j = 0; j < 2; j++)
              fx.current.shards.push({
                x: ox + x * CELL + 2 + j * 5,
                y: oy + r * CELL + 3 + j * 3,
                vx: (x - COLS / 2 + Math.random() - 0.5) * 9,
                vy: -40 - Math.random() * 70,
                c: ICE[k][j ? 1 : 3],
                s: j ? 2 : 3,
              });
          }
        const n = g.cleared.rows.length;
        buzz(n === 4 ? 40 : 15);
        if (n === 4) say(L('테트리스!', 'Tetris!'), true);
        else if (g.combo > 0)
          say(L(`연속 ${g.combo + 1}`, `Combo ${g.combo + 1}`));
      }
      if (g.level > before.level) say(L(`레벨 ${g.level}`, `Level ${g.level}`));
      if (
        g.score !== before.score ||
        g.hold !== before.hold ||
        g.next !== before.next ||
        g.over !== before.over
      )
        redraw((v) => v + 1);
      if (g.over && g.score > loadTetrisBest()) {
        saveTetrisBest(g.score);
        setBest(g.score);
      }
    },
    [say]
  );

  const restart = () => {
    game.current = newTetris();
    bestAtStart.current = loadTetrisBest();
    held.current = {};
    fx.current.flash = null;
    fx.current.trail = null;
    fx.current.shards = [];
    hush();
    setPaused(false);
    redraw((v) => v + 1);
  };

  // 화면을 떠나면 일시정지 + 누르고 있던 키는 놓은 것으로 (떠난 사이 keyup을 못 받아 계속 움직이지 않게)
  useEffect(() => {
    const on = () => {
      if (document.visibilityState !== 'hidden') return;
      held.current = {};
      setPaused(true);
    };
    const blur = () => (held.current = {});
    addEventListener('blur', blur);
    document.addEventListener('visibilitychange', on);
    return () => {
      removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', on);
    };
  }, []);

  // 시간 흐름 + 그리기
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(50, now - last);
      last = now;
      if (!pausedRef.current && !game.current.over) {
        // 누르고 있는 좌우: 처음 한 번 → 잠깐 뒤 (DAS) 빠르게 되풀이 (ARR)
        for (const [key, dx] of [
          ['left', -1],
          ['right', 1],
        ] as const) {
          const h = held.current[key];
          if (h && now >= h.next) {
            apply((s) => move(s, dx));
            h.next = now + ARR;
          }
        }
        apply((s) => tick(s, dt, !!held.current.down));
      }
      draw(g, layRef.current, game.current, now, fx.current);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [apply, lay]);

  /** 누름 시작·끝 (키보드·단추 같이) */
  const press = useCallback(
    (act: string) => {
      if (pausedRef.current || game.current.over) return;
      const now = performance.now();
      if (act === 'left' || act === 'right') {
        if (held.current[act]) return;
        apply((s) => move(s, act === 'left' ? -1 : 1));
        held.current[act] = { next: now + DAS };
      } else if (act === 'down') {
        if (held.current.down) return;
        apply(softDrop);
        held.current.down = { next: now };
      } else if (act === 'drop') {
        const s = game.current;
        const cells = cellsOf(s.piece.kind, s.piece.rot);
        fx.current.trail = {
          cols: [...new Set(cells.map(([x]) => s.piece.x + x))],
          y0: s.piece.y + Math.min(...cells.map(([, y]) => y)) - HIDDEN,
          y1: dropY(s) + Math.max(...cells.map(([, y]) => y)) - HIDDEN,
          k: s.piece.kind,
          t0: now,
        };
        apply(hardDrop);
        fx.current.shake = now;
      } else if (act === 'cw') apply((s) => rotate(s, 1));
      else if (act === 'ccw') apply((s) => rotate(s, -1));
      else if (act === 'hold') apply(hold);
    },
    [apply]
  );
  const release = (act: string) => {
    delete held.current[act];
  };

  // 키보드
  useEffect(() => {
    const keyOf = (e: KeyboardEvent) =>
      ({
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowDown: 'down',
        ArrowUp: 'cw',
        x: 'cw',
        X: 'cw',
        z: 'ccw',
        Z: 'ccw',
        ' ': 'drop',
        c: 'hold',
        C: 'hold',
        Shift: 'hold',
      })[e.key];
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable]')) return;
      // 브라우저 단축키 (Cmd/Ctrl+C 등)는 그대로
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // 다른 창 (규칙·설정·확인)이 떠 있으면 무시, 일시정지 화면 (data-pause)에서는 P·Esc로 계속
      if (
        document.querySelector(
          '[role="dialog"]:not([data-pause]), [role="alertdialog"]'
        )
      )
        return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (!game.current.over) {
          held.current = {};
          setPaused((v) => !v);
        }
        e.preventDefault();
        return;
      }
      const act = keyOf(e);
      if (!act || pausedRef.current || game.current.over) return;
      e.preventDefault();
      if (e.repeat && act !== 'down') return;
      press(act);
    };
    const up = (e: KeyboardEvent) => {
      const act = keyOf(e);
      if (act) release(act);
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
    };
  }, [press]);

  // 손가락 (판과 그 둘레 빈 곳 어디든): 좌우로 끌면 블록이 손가락을 따라 한 칸씩, 아래로 끌면 천천히,
  // 아래로 빠르게 쓸기 바로 떨어뜨리기, 위로 빠르게 쓸기 보관, 톡 회전 (보관 칸을 톡: 보관)
  // 한 번 끌기는 처음 움직인 쪽 (가로·세로)으로만: 옆으로 옮기다 살짝 내려가도 떨어지지 않게
  const touch = useRef<{
    x: number;
    y: number;
    t: number;
    mx: number;
    my: number;
    axis: '' | 'x' | 'y';
    /** 이 끌기를 시작한 손가락 (다른 손가락이 떼어도 끝나지 않게) */
    id: number;
    /** 최근 위치 (빠르게 쓸었는지는 마지막 0.1초 속도로) */
    trail: { y: number; t: number }[];
  } | null>(null);
  const cellPx = () =>
    canvas.current
      ? (canvas.current.getBoundingClientRect().width / layRef.current.w) * CELL
      : 24;
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || touch.current) return;
    // 일시정지·끝 화면의 단추는 그대로 눌리게 (붙잡지 않음)
    if (pausedRef.current || game.current.over) return;
    const now = performance.now();
    touch.current = {
      x: e.clientX,
      y: e.clientY,
      t: now,
      mx: 0,
      my: 0,
      axis: '',
      id: e.pointerId,
      trail: [{ y: e.clientY, t: now }],
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 무시 */
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId || pausedRef.current) return;
    const now = performance.now();
    t.trail.push({ y: e.clientY, t: now });
    while (t.trail.length > 2 && now - t.trail[0].t > 100) t.trail.shift();
    const step = cellPx();
    const ax = e.clientX - t.x;
    const ay = e.clientY - t.y;
    if (!t.axis) {
      if (Math.max(Math.abs(ax), Math.abs(ay)) < step * 0.6) return;
      t.axis = Math.abs(ax) >= Math.abs(ay) ? 'x' : 'y';
    }
    if (t.axis === 'x') {
      const n = Math.trunc((ax - t.mx * step) / step);
      for (let k = 0; k < Math.abs(n); k++) apply((s) => move(s, Math.sign(n)));
      t.mx += n;
    } else {
      const n = Math.trunc((ay - t.my * step) / step);
      if (n > 0) {
        for (let k = 0; k < n; k++) apply(softDrop);
        t.my += n;
      }
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null;
    if (pausedRef.current) return;
    const now = performance.now();
    const first = t.trail[0];
    const v = (e.clientY - first.y) / Math.max(16, now - first.t); // px/ms
    const dy = e.clientY - t.y;
    const dx = e.clientX - t.x;
    if (t.axis === 'y' && v > 0.7 && dy > 30) {
      press('drop');
      buzz(10);
    } else if (t.axis === 'y' && v < -0.6 && dy < -30) press('hold');
    else if (!t.axis && now - t.t < 350 && Math.hypot(dx, dy) < 14) {
      // 보관 칸을 톡 → 보관, 그 밖 → 회전
      const cv = canvas.current;
      const r = cv?.getBoundingClientRect();
      const { hold: hb, w } = layRef.current;
      const k = r ? r.width / w : 1;
      const cx = r ? (e.clientX - r.left) / k : -1;
      const cy = r ? (e.clientY - r.top) / k : -1;
      if (cx >= hb.x && cx < hb.x + hb.w && cy >= hb.y && cy < hb.y + hb.h)
        press('hold');
      else press('cw');
    }
  };

  const g = game.current;
  // 끝나자마자 [다시 하기]가 눌리지 않게 잠깐 막음 (떨어뜨리려고 Space를 연타하던 손이 결과를 못 보고 새 판으로 넘어가지 않게)
  // (끝난 판마다 따로: 끝나는 바로 그 장면부터 막힘)
  const [readyFor, setReadyFor] = useState<Tetris | null>(null);
  const overReady = readyFor === g;
  const againRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!g.over) return;
    const t = setTimeout(() => {
      setReadyFor(g);
      requestAnimationFrame(() => againRef.current?.focus());
    }, 900);
    return () => clearTimeout(t);
  }, [g]);
  const stats = (
    <Stats>
      <span>
        <small>{L('점수', 'Score')}</small>
        <b>{g.score.toLocaleString()}</b>
      </span>
      <span>
        <small>{L('레벨', 'Level')}</small>
        <b>{g.level}</b>
      </span>
      <span>
        <small>{L('줄', 'Lines')}</small>
        <b>{g.lines}</b>
      </span>
      <span className="best">
        <small>{L('최고', 'Best')}</small>
        <b>{Math.max(best, g.over ? g.score : 0).toLocaleString()}</b>
      </span>
      <Button
        className="pause"
        onClick={() => !g.over && setPaused(true)}
        aria-label={L('일시정지', 'Pause')}
      >
        ❚❚
      </Button>
    </Stats>
  );
  return (
    <Wrap>
      <Top>
        <Button
          onClick={async () => {
            if (g.over || g.placed === 0) return onExit();
            setPaused(true);
            if (
              await ask(
                L(
                  '그만할까요? 이번 게임은 사라져요',
                  'Quit? This game will be lost'
                ),
                L('나가기', 'Quit'),
                true
              )
            )
              onExit();
          }}
          aria-label={L('나가기', 'Leave')}
        >
          ←
        </Button>
        {phone ? (
          stats
        ) : (
          <>
            <div className="title">
              <b>{L('테트리스', 'Tetris')}</b>
              <small>{L('혼자 하기', 'Solo')}</small>
            </div>
            <Button className="rules" onClick={() => setRules(true)}>
              {L('규칙', 'Rules')}
            </Button>
            <Button className="small" onClick={() => setSettings(true)}>
              {L('설정', 'Settings')}
            </Button>
          </>
        )}
      </Top>
      {rules && <Rules kind="tetris" onClose={() => setRules(false)} />}
      {settings && <Settings onClose={() => setSettings(false)} />}

      {!phone && stats}

      <div
        className="touch"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={(e) => {
          if (touch.current?.id === e.pointerId) touch.current = null;
        }}
      >
        <div className="stage" ref={wrap}>
          <div
            className="frame"
            style={{ width: lay.w * scale, height: lay.h * scale }}
          >
            <canvas
              ref={canvas}
              width={lay.w}
              height={lay.h}
              style={{
                width: lay.w * scale,
                height: lay.h * scale,
                touchAction: 'none',
              }}
              role="img"
              aria-label={L(
                `테트리스 판, 점수 ${g.score}`,
                `Tetris board, score ${g.score}`
              )}
            />
            {banner}
            {(paused || g.over) && (
              <Over
                role="dialog"
                data-pause
                aria-label={
                  g.over ? L('끝', 'Game over') : L('일시정지', 'Paused')
                }
              >
                <h2>
                  {g.over ? L('끝!', 'Game over') : L('일시정지', 'Paused')}
                </h2>
                {g.over && (
                  <p>
                    {L('점수', 'Score')} <b>{g.score.toLocaleString()}</b>
                    {g.score > 0 && g.score > bestAtStart.current && (
                      <em>{L(' · 최고 기록!', ' · New best!')}</em>
                    )}
                  </p>
                )}
                <div className="row">
                  {!g.over && (
                    <Button
                      $tone="ice"
                      onClick={() => setPaused(false)}
                      autoFocus
                    >
                      {L('계속', 'Resume')}
                    </Button>
                  )}
                  <Button
                    ref={againRef}
                    $tone={g.over ? 'ice' : undefined}
                    disabled={g.over && !overReady}
                    onClick={restart}
                  >
                    {g.over
                      ? L('다시 하기', 'Play again')
                      : L('처음부터', 'Restart')}
                  </Button>
                </div>
                {phone && (
                  <div className="row">
                    <Button className="small" onClick={() => setRules(true)}>
                      {L('규칙', 'Rules')}
                    </Button>
                    <Button className="small" onClick={() => setSettings(true)}>
                      {L('설정', 'Settings')}
                    </Button>
                  </div>
                )}
                {/* 휴대폰은 위에 최고 점수 칸이 없어 여기서 (방금 새 기록이면 위 줄에 이미 나옴) */}
                {phone && !(g.over && g.score > bestAtStart.current) && (
                  <p>
                    {L('최고 점수', 'Best')}{' '}
                    <b>
                      {Math.max(best, g.over ? g.score : 0).toLocaleString()}
                    </b>
                  </p>
                )}
                {phone && !g.over && (
                  <p className="tip">
                    {L(
                      '판 둘레 어디든 끌면 이동 · 톡 회전 · 아래로 쓸기 떨어뜨리기 · 위로 쓸기 보관',
                      'Drag anywhere: move · tap: rotate · flick down: drop · flick up: hold'
                    )}
                  </p>
                )}
              </Over>
            )}
          </div>
        </div>

        <p className="keys">
          {phone
            ? L(
                '끌기: 이동 · 톡: 회전 · ↓ 쓸기: 떨어뜨리기 · ↑ 쓸기: 보관',
                'Drag: move · tap: rotate · flick ↓: drop · flick ↑: hold'
              )
            : L(
                '←→ 이동 · ↓ 천천히 · Space 떨어뜨리기 · ↑·X 회전 · Z 반대 · C 보관 · P 멈춤',
                '←→ move · ↓ soft · Space drop · ↑/X rotate · Z back · C hold · P pause'
              )}
        </p>
      </div>
      {dialog}
    </Wrap>
  );
}

/** 얼음 테두리 (바깥 짙은 선 · 빛 받는 얼음 · 안쪽 그늘) + 위 눈 덮임 + 아래 고드름 */
function iceFrame(
  g: CanvasRenderingContext2D,
  { x, y, w, h }: Box,
  rim = '#7cbfe8',
  icicles = true
) {
  g.fillStyle = '#0b2440';
  g.fillRect(x, y, w, h);
  g.fillStyle = rim;
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillStyle = '#e4f8ff';
  g.fillRect(x + 1, y + 1, w - 2, 1);
  g.fillRect(x + 1, y + 1, 1, h - 2);
  g.fillStyle = '#3e6a9a';
  g.fillRect(x + 2, y + h - 2, w - 3, 1);
  g.fillRect(x + w - 2, y + 2, 1, h - 3);
  g.fillStyle = '#132a4a';
  g.fillRect(x + 2, y + 2, w - 4, h - 4);
  // 눈 덮임: 가장자리는 얇게, 가운데는 들쭉날쭉 두껍게
  const bump = [1, 2, 2, 3, 2, 2, 1, 2, 3, 3, 2, 1, 2];
  for (let i = 1; i < w - 1; i++) {
    const end = Math.min(i, w - 1 - i);
    const hs = Math.min(end, bump[(i * 7 + x) % bump.length]);
    if (hs <= 0) continue;
    g.fillStyle = '#f4fbff';
    g.fillRect(x + i, y + 1 - hs, 1, hs + 1);
    g.fillStyle = '#c4ebff';
    g.fillRect(x + i, y + 2, 1, 1);
  }
  if (!icicles) return;
  // 고드름: 띄엄띄엄, 길이 제각각, 위는 3도트 굵고 끝으로 갈수록 가늘게 (왼쪽 빛)
  const len = [5, 3, 6, 4, 5, 3, 6, 4];
  for (let i = 4, n = 0; i < w - 6; i += 7 + ((i + x) % 4), n++) {
    const L = Math.min(ICICLE, len[(n + x) % len.length]);
    for (let t = 0; t < L; t++) {
      const wide = Math.max(1, 3 - Math.floor((t * 3) / L));
      const left = x + i + Math.floor((3 - wide) / 2);
      g.fillStyle = '#7cbfe8';
      g.fillRect(left, y + h + t, wide, 1);
      g.fillStyle = t === L - 1 ? '#ffffff' : '#d8f4ff';
      g.fillRect(left, y + h + t, 1, 1);
    }
  }
}

/** 한 장면 그리기: 보관 · 판 (얼음 그릇·굳은 큐브·고스트·지금 블록) · 다음 3개 · 줄 지움 연출 */
function draw(
  g: CanvasRenderingContext2D,
  lay: Layout,
  s: Tetris,
  now: number,
  fx: Fx
) {
  const dt = Math.min(50, now - (fx.last || now)) / 1000;
  fx.last = now;
  // 바탕은 비움 (화면 바탕색 그대로)
  g.clearRect(0, 0, lay.w, lay.h);
  // 바로 떨어뜨리면 판이 살짝 흔들림
  const sh = now - fx.shake < 90 ? 1 : 0;

  // 보관·다음: 얼음 상자 + 이름표
  for (const [b, name] of [
    [lay.hold, 'HOLD'],
    [lay.next, 'NEXT'],
  ] as const) {
    iceFrame(g, b, '#7cbfe8', lay === WIDE);
    g.fillStyle = '#0a1a34';
    g.fillRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6);
    g.fillStyle = '#16305a';
    g.fillRect(b.x + 3, b.y + 3, b.w - 6, 1);
    label(g, name, b.x + 5, b.y + 5);
  }
  if (s.hold) mini(g, s.hold, lay.holdAt, s.held ? 0.35 : 1);
  s.next.slice(0, 3).forEach((k, i) => mini(g, k, lay.nextAt[i]));

  // 판: 얼음 테두리 (위까지 차면 빨갛게 깜빡임)
  let top = ROWS;
  for (let y = 0; y < ROWS && top === ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (s.board[(y + HIDDEN) * COLS + x]) {
        top = y;
        break;
      }
  const danger = !s.over && top < 5;
  const pulse = 0.5 + 0.5 * Math.sin(now / 140);
  const bx = lay.bx;
  const by = lay.by + sh;
  iceFrame(
    g,
    { x: bx, y: by, w: BW, h: BH },
    danger ? mix('#7cbfe8', '#ff5a6a', pulse) : '#7cbfe8'
  );
  // 테두리를 따라 도는 반짝임
  const per = (BW + BH) * 2;
  const run = (now / 25) % per;
  const spark = (d: number) => {
    const t = ((d % per) + per) % per;
    if (t < BW) return [bx + t, by];
    if (t < BW + BH) return [bx + BW - 1, by + t - BW];
    if (t < BW * 2 + BH) return [bx + BW - 1 - (t - BW - BH), by + BH - 1];
    return [bx, by + BH - 1 - (t - BW * 2 - BH)];
  };
  g.fillStyle = '#ffffff';
  for (const d of [run, run + per / 2]) {
    const [x, y] = spark(d);
    g.fillRect(x - 1, y, 3, 1);
    g.fillRect(x, y - 1, 1, 3);
  }

  // 얼음 그릇 안: 뒷벽 (깊이만큼 오른쪽 위로) · 왼쪽 벽 · 바닥 윗면
  const [ox, oy0] = origin(lay);
  const oy = oy0 + sh;
  g.fillStyle = '#0a1a32';
  g.fillRect(ox, oy - DEPTH, PW + DEPTH, PH + DEPTH);
  for (let y = 0; y < ROWS; y++) {
    g.fillStyle = mix('#071226', '#0f2648', y / (ROWS - 1));
    g.fillRect(ox + DEPTH, oy - DEPTH + y * CELL, PW, CELL);
  }
  if (danger) {
    g.fillStyle = `rgba(255, 80, 100, ${0.1 + 0.08 * pulse})`;
    g.fillRect(ox + DEPTH, oy - DEPTH, PW, 5 * CELL);
  }
  for (let k = 0; k < DEPTH; k++) {
    g.fillStyle = ['#050d1c', '#07122a', '#0a1934'][k];
    g.fillRect(ox + k, oy - k, 1, PH);
  }
  for (let k = 1; k <= DEPTH; k++) {
    g.fillStyle = ['#2a5486', '#21466f', '#1a385c'][k - 1];
    g.fillRect(ox + k, oy + PH - k, PW, 1);
  }
  // 뒷벽: 칸 모서리 점 · 서리 · 천천히 내리는 눈송이
  g.fillStyle = 'rgba(140, 190, 240, 0.22)';
  for (let y = 1; y < ROWS; y++)
    for (let x = 1; x < COLS; x++)
      g.fillRect(ox + DEPTH + x * CELL, oy - DEPTH + y * CELL, 1, 1);
  for (const [x, y, k] of SPECKS) {
    g.fillStyle = k ? 'rgba(160, 210, 255, 0.08)' : 'rgba(200, 235, 255, 0.14)';
    g.fillRect(ox + DEPTH + x, oy - DEPTH + y, 1, 1);
  }
  // 뒷벽 위 모서리 서리꽃
  g.fillStyle = 'rgba(220, 245, 255, 0.22)';
  for (const [fx0, dir] of [
    [ox + DEPTH, 1],
    [ox + DEPTH + PW - 1, -1],
  ])
    for (let i = 0; i < 9; i++) {
      g.fillRect(fx0 + dir * i, oy - DEPTH, 1, 1 + Math.max(0, 6 - i));
      if (i % 3 === 1) g.fillRect(fx0 + dir * i, oy - DEPTH + 7 - i, 1, 1);
    }
  for (let i = 0; i < 16; i++) {
    const sp = 0.004 + (i % 3) * 0.003;
    const fy = (i * 47 + now * sp) % (PH - 2);
    const fx1 = (i * 29 + 4 * Math.sin(now / 900 + i)) % PW;
    const x = Math.round(ox + DEPTH + ((fx1 + PW) % PW));
    const y = Math.round(oy - DEPTH + fy);
    g.fillStyle = `rgba(230, 248, 255, ${i % 4 === 0 ? 0.4 : 0.22})`;
    g.fillRect(x, y, 1, 1);
    if (i % 4 === 0) {
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
    }
  }

  const cells = cellsOf(s.piece.kind, s.piece.rot);
  if (!s.over) {
    // 바로 떨어뜨린 빛줄기 (0.15초)
    const tr = fx.trail;
    if (tr && now - tr.t0 < 150) {
      const a = 1 - (now - tr.t0) / 150;
      g.fillStyle = ICE[tr.k][1];
      for (const c of tr.cols)
        for (let y = Math.max(0, tr.y0); y <= tr.y1; y++) {
          g.globalAlpha = a * 0.4 * ((y - tr.y0 + 1) / (tr.y1 - tr.y0 + 1));
          g.fillRect(ox + c * CELL + 3, oy + y * CELL, CELL - 6, CELL);
        }
      g.globalAlpha = 1;
    }
    // 고스트 (떨어질 자리): 옅은 얼음 그림자 + 점선 테두리
    const gy = dropY(s);
    if (gy !== s.piece.y)
      for (const [cx, cy] of cells) {
        const y = gy + cy - HIDDEN;
        if (y < 0) continue;
        const x = ox + (s.piece.x + cx) * CELL;
        const yy = oy + y * CELL;
        g.fillStyle = ICE[s.piece.kind][3];
        g.globalAlpha = 0.14;
        g.fillRect(x, yy, CELL, CELL);
        g.globalAlpha = 0.75;
        g.fillStyle = ICE[s.piece.kind][1];
        for (let k = 0; k < CELL; k += 2) {
          g.fillRect(x + k, yy, 1, 1);
          g.fillRect(x + k + 1, yy + CELL - 1, 1, 1);
          g.fillRect(x, yy + k + 1, 1, 1);
          g.fillRect(x + CELL - 1, yy + k, 1, 1);
        }
        g.globalAlpha = 1;
      }
  }

  // 큐브: 굳은 것 + 지금 블록을 아래·왼쪽부터 (위·오른쪽 큐브의 앞면이 아래 큐브의 윗면·옆면을 덮게)
  const cubes: [number, number, Kind, number][] = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const k = s.board[(y + HIDDEN) * COLS + x];
      if (k) cubes.push([x, y, k, (x * 7 + y * 3) % 4]);
    }
  if (!s.over)
    cells.forEach(([cx, cy], i) => {
      const y = s.piece.y + cy - HIDDEN;
      if (y >= 0) cubes.push([s.piece.x + cx, y, s.piece.kind, i % 4]);
    });
  cubes.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  for (const [x, y, k, v] of cubes)
    cube(g, ox + x * CELL, oy + y * CELL, k, CELL, DEPTH, v);

  // 줄 지움: 하얗게 번쩍 (0.25초, 가운데부터 바깥으로 사라짐)
  const fl = fx.flash;
  if (fl && now - fl.t0 < 250) {
    const t = (now - fl.t0) / 250;
    const half = ((PW + DEPTH) / 2) * (1 - t);
    g.fillStyle = `rgba(255, 255, 255, ${0.9 * (1 - t * 0.6)})`;
    for (const r of fl.rows)
      if (r >= 0) {
        g.fillRect(
          ox + (PW + DEPTH) / 2 - half,
          oy + r * CELL - DEPTH,
          half * 2,
          CELL + DEPTH
        );
        g.fillRect(ox, oy + r * CELL + CELL / 2 - 1, PW + DEPTH, 2);
      }
  }
  if (s.over) {
    // 끝: 판이 얼어붙음
    g.fillStyle = 'rgba(180, 220, 255, 0.28)';
    g.fillRect(ox, oy - DEPTH, PW + DEPTH, PH + DEPTH);
  }

  // 튄 얼음 조각 (중력 받아 떨어지며 사라짐)
  if (fx.shards.length) {
    for (const p of fx.shards) {
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      g.fillStyle = p.c;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    fx.shards = fx.shards.filter((p) => p.y < lay.h + 4);
  }
}

const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5em;
  height: 100dvh;
  overflow: hidden;
  padding: max(0.8em, env(safe-area-inset-top)) 0.8em
    max(0.8em, env(safe-area-inset-bottom));
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  /* 손가락 조작 자리: 판 + 둘레 빈 곳 전부 */
  .touch {
    flex: 1 1 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
    width: 100%;
    min-height: 0;
    touch-action: none;
  }
  .stage {
    flex: 1 1 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
    overflow: hidden;
  }
  .frame {
    position: relative;
    canvas {
      display: block;
      image-rendering: pixelated;
    }
  }
  .keys {
    margin: 0;
    font-size: 0.78em;
    color: ${C.sub};
    text-align: center;
  }
  ${PHONE} {
    gap: 0.4em;
    padding: max(0.5em, env(safe-area-inset-top)) 0.6em
      max(0.6em, env(safe-area-inset-bottom));
    .keys {
      padding: 0.4em 0 0.2em;
      font-size: 0.74em;
      color: ${C.faint};
    }
  }
`;

const Top = styled.header`
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: min(40rem, 100%);
  .title {
    display: flex;
    flex-direction: column;
    b {
      font-size: 1.15em;
    }
    small {
      font-size: 0.75em;
      color: ${C.sub};
    }
  }
  .rules {
    margin-left: auto;
    font-size: 0.85em;
  }
  .small {
    font-size: 0.85em;
  }
  ${PHONE} {
    gap: 0.5em;
    .title small {
      display: none;
    }
  }
`;

const Stats = styled.div`
  display: flex;
  align-items: center;
  gap: 0.4em;
  width: min(40rem, 100%);
  span {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.3em 0.2em;
    background: ${C.panel};
    ${pixelBox(C.line)}
    small {
      font-size: 0.7em;
      color: ${C.sub};
    }
    b {
      font-weight: 400;
      color: ${C.ice};
    }
  }
  .pause {
    margin: 0;
    min-width: 2.6em;
  }
  ${PHONE} {
    flex: 1;
    min-width: 0;
    .best {
      display: none;
    }
    gap: 0.35em;
    span {
      padding: 0.1em 0.1em;
      font-size: 0.92em;
      line-height: 1.15;
    }
    .pause {
      min-width: 2.4em;
      padding-top: 0.25em;
      padding-bottom: 0.25em;
    }
  }
`;

const Over = styled.div`
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6em;
  padding: 0.8em;
  text-align: center;
  background: rgba(6, 12, 26, 0.76);
  h2 {
    margin: 0;
    font-weight: 400;
    font-size: 1.6em;
    color: ${C.ice};
  }
  p {
    margin: 0;
    color: ${C.sub};
    b {
      color: ${C.text};
    }
    em {
      font-style: normal;
      color: #ffd36b;
    }
  }
  .small {
    font-size: 0.85em;
  }
  .tip {
    font-size: 0.78em;
    line-height: 1.6;
  }
  .row {
    display: flex;
    gap: 0.5em;
  }
`;
