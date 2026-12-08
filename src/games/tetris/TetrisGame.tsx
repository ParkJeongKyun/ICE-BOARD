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
import {
  COLS,
  HIDDEN,
  cellsOf,
  dropY,
  hardDrop,
  hold,
  move,
  newTetris,
  rotate,
  softDrop,
  tick,
  type Tetris,
} from './rules';
import { useBanner } from '../../components/Banner';
import { useConfirm } from '../../components/Confirm';
import { L } from '../../app/i18n';
import { useFitScale } from '../../engine/boardKit';
import { buzz } from '../../engine/pixel';
import Rules from '../../screens/Rules';
import Settings from '../../screens/Settings';
import { loadTetrisBest, saveTetrisBest } from '../../app/store';
import { Button, PHONE_Q } from '../../app/theme';
import { CELL, Fx, ICE, STACK, WIDE, draw, origin } from './draw';
import { track } from '../../net/telemetry';
import { Over, Stats, Top, Wrap } from './styles';

const DAS = 170;
const ARR = 45;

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
  // 애널리틱스: 처음 시작 (다시 하기는 restart에서), 개발 모드에서 효과가 두 번 돌아도 한 번만
  const startSent = useRef(false);
  useEffect(() => {
    if (startSent.current) return;
    startSent.current = true;
    track('game_start', { game: 'tetris', play: 'solo' });
  }, []);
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
          say(L(`${g.combo + 1} 콤보`, `Combo ${g.combo + 1}`));
      }
      if (g.level > before.level) say(L(`레벨 ${g.level}`, `Level ${g.level}`));
      if (
        g.score !== before.score ||
        g.hold !== before.hold ||
        g.next !== before.next ||
        g.over !== before.over
      )
        redraw((v) => v + 1);
      // 애널리틱스: 게임이 끝난 때 한 번 (점수)
      if (g.over && !before.over)
        track('game_end', {
          game: 'tetris',
          play: 'solo',
          result: 'done',
          score: g.score,
        });
      if (g.over && g.score > loadTetrisBest()) {
        saveTetrisBest(g.score);
        setBest(g.score);
      }
    },
    [say]
  );

  const restart = () => {
    track('game_start', { game: 'tetris', play: 'solo' });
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
                  '그만할까요? 지금 게임은 사라져요',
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
                  g.over ? L('게임 오버', 'Game over') : L('일시정지', 'Paused')
                }
              >
                <h2>
                  {g.over
                    ? L('게임 오버', 'Game over')
                    : L('일시정지', 'Paused')}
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
                      '끌기 이동 · 톡 회전 · 아래로 쓸기 떨어뜨리기 · 위로 쓸기 보관',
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
                '끌기 이동 · 톡 회전 · 아래로 쓸기 떨어뜨리기 · 위로 쓸기 보관',
                'Drag: move · tap: rotate · flick ↓: drop · flick ↑: hold'
              )
            : L(
                '←→ 이동 · ↓ 천천히 · Space 떨어뜨리기 · ↑·X 회전 · Z 반대 · C 보관 · P 일시정지',
                '←→ move · ↓ soft · Space drop · ↑/X rotate · Z back · C hold · P pause'
              )}
        </p>
      </div>
      {dialog}
    </Wrap>
  );
}
