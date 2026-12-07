/*
 * 배틀십 판 (캔버스, 도트 3D): 얼어붙은 바다 두 장 (상대 바다 크게·내 바다 작게), 상자를 이어 붙인 군함 (pixel.ts)
 * - 배치: [다시 섞기]로 마음에 드는 배치를 고른 뒤 [이대로 확정] (씨앗만 수로 보냄)
 * - 쏘기: 상대 바다의 칸을 누름 (마우스는 바로, 손가락은 한 번 눌러 조준 → 같은 칸을 한 번 더), 키보드는 화살표 + Enter
 * - 맞음: 불꽃·연기, 빗나감: 물보라, 격침: 배가 얼어붙어 반쯤 잠김 (상대 배는 격침되면 모습이 드러남)
 * - 글: 명중!, 격침! (배 이름)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  PLACE,
  SEEDS,
  SHIPS,
  SHIP_NAMES,
  SIZE,
  fleetOf,
  placing,
  shotAt,
  sunkShips,
  type Battle,
  type Side,
} from './rules';
import { useBanner } from '../../components/Banner';
import {
  drawCellFrame,
  drawFire,
  drawShip,
  drawSplash,
  seaProjector,
} from './pixel';
import { BoardWrap, TapHint, tapped, useFitScale } from '../../engine/boardKit';
import { L } from '../../app/i18n';
import { drawFx, ring, snow, type Fx } from '../../engine/iceFx';
import { Button, C } from '../../app/theme';

const sideLabel = (x: Side) => (x === 0 ? L('선공', '1st') : L('후공', '2nd'));
/** 배 이름 (영어): SHIP_NAMES 차례대로 */
const SHIP_EN = ['Carrier', 'Battleship', 'Cruiser', 'Submarine', 'Destroyer'];
const FPS = 24;
const newSeed = () => Math.floor(Math.random() * SEEDS);

type SeaState = {
  /** 그릴 배들 (칸 번호들, 가라앉았는지) */
  ships: { cells: number[]; sunk: boolean }[];
  hits: number[];
  misses: number[];
  /** 방금 쏜 칸 (연출) */
  fresh: number | null;
  /** 쏠 수 있는 칸인지 (상대 바다·내 차례일 때) */
  canShoot: (i: number) => boolean;
};

/** 바다 한 장 (캔버스) */
function Sea({
  state,
  label,
  onShoot,
  small = false,
}: {
  state: SeaState;
  label: string;
  onShoot?: (i: number) => void;
  small?: boolean;
}) {
  const P = useMemo(() => seaProjector(), []);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(P.w, P.h, wrap);
  const [aim, setAim] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const live = useRef({
    state,
    aim,
    cursor,
    fresh: null as number | null,
    clear: false,
  });
  live.current = { ...live.current, state, aim, cursor };
  // 새로 쏜 칸 → 연출 한 번
  useEffect(() => {
    if (state.fresh !== null) live.current.fresh = state.fresh;
  }, [state.fresh]);
  useEffect(() => {
    if (!onShoot) {
      setAim(null);
      setCursor(null);
    }
  }, [onShoot]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let fx: Fx[] = [];
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 1000 / FPS) return;
      last = now;
      const { state, aim, cursor } = live.current;
      const t = still ? 0 : now / 1000;
      g.clearRect(0, 0, P.w, P.h);
      g.drawImage(P.image, 0, 0);
      // 빗나감 (물 위)
      for (const i of state.misses) drawSplash(P, g, i, t);
      // 배: 먼 것부터
      const ships = state.ships
        .slice()
        .sort((a, b) => Math.min(...a.cells) - Math.min(...b.cells));
      for (const s of ships) drawShip(P, g, s.cells, s.sunk);
      // 맞음: 배가 보이면 갑판 높이에서, 아니면 물 위에서 불꽃
      const onShip = new Map<number, boolean>();
      for (const s of state.ships)
        for (const c of s.cells) onShip.set(c, s.sunk);
      for (const i of state.hits) {
        const sunk = onShip.get(i);
        drawFire(
          P,
          g,
          i,
          sunk === undefined ? 0.004 : sunk ? 0.004 : 0.016,
          t,
          !!sunk
        );
      }
      if (aim !== null) drawCellFrame(P, g, aim, '#ffe27a');
      if (cursor !== null && cursor !== aim)
        drawCellFrame(P, g, cursor, '#bfe8ff');
      const fresh = live.current.fresh;
      if (fresh !== null && !still) {
        live.current.fresh = null;
        const x = (fresh % SIZE) + 0.5;
        const y = Math.floor(fresh / SIZE) + 0.5;
        const p = P.at(x, y);
        const k = P.scaleAt(x, y);
        fx.push(ring(now, p.x, p.y, k * 1.2, 0.55));
        if (state.hits.includes(fresh))
          fx.push(ring(now + 120, p.x, p.y, k * 0.7, 0.55));
        if (state.ships.some((s) => s.sunk && s.cells.includes(fresh)))
          fx.push(snow(now, P.w, P.h));
      }
      fx = drawFx(g, fx, now);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [P]);

  const pick = (e: React.MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return P.hit(
      ((e.clientX - r.left) / r.width) * P.w,
      ((e.clientY - r.top) / r.height) * P.h
    );
  };
  const touch = useRef(false);
  const fire = (i: number | null, viaTouch: boolean) => {
    if (i === null || !onShoot || !state.canShoot(i)) return setAim(null);
    if (viaTouch && aim !== i) return setAim(i);
    if (viaTouch) tapped();
    setAim(null);
    onShoot(i);
  };
  const key = (e: React.KeyboardEvent) => {
    const dir = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    }[e.key];
    const start = 4 * SIZE + 4;
    if (dir) {
      e.preventDefault();
      const c = cursor ?? start;
      const r = Math.min(SIZE - 1, Math.max(0, Math.floor(c / SIZE) + dir[0]));
      const col = Math.min(SIZE - 1, Math.max(0, (c % SIZE) + dir[1]));
      setCursor(r * SIZE + col);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (cursor === null) return setCursor(start);
      fire(cursor, false);
    }
  };

  return (
    <SeaWrap data-small={small}>
      <small>{label}</small>
      <BoardWrap ref={wrap}>
        <canvas
          ref={canvas}
          width={P.w}
          height={P.h}
          style={{
            width: P.w * scale,
            height: P.h * scale,
            cursor: onShoot ? 'crosshair' : 'default',
          }}
          tabIndex={onShoot ? 0 : -1}
          role="grid"
          aria-label={`${label}. ${onShoot ? L('화살표로 칸을 옮기고 Enter로 쏴요', 'Arrow keys to move, Enter to fire') : ''}`}
          onKeyDown={onShoot ? key : undefined}
          onBlur={() => setCursor(null)}
          onPointerDown={(e) => (touch.current = e.pointerType !== 'mouse')}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse' || !onShoot) return;
            const i = pick(e);
            setAim(i !== null && state.canShoot(i) ? i : null);
          }}
          onPointerLeave={() => !touch.current && setAim(null)}
          onClick={(e) => fire(pick(e), touch.current)}
        />
        <TapHint
          show={!!onShoot && aim !== null && touch.current}
          text={L('한 번 더 누르면 쏴요', 'Tap again to fire')}
        />
      </BoardWrap>
    </SeaWrap>
  );
}

export default function BattleBoard({
  game,
  playable,
  me,
  onMove,
}: {
  game: Battle;
  playable: boolean;
  me: Side;
  onMove: (m: number) => void;
}) {
  const them: Side = me === 0 ? 1 : 0;
  const myTurn = playable && game.turn === me && game.result === null;
  const [seed, setSeed] = useState(newSeed);
  const [banner, say, hush] = useBanner();
  /**
   * 방금 쏜 자리 표시는 새 수일 때만 (무르기로 돌아간 마지막 수에는 안 띄움)
   * 그리는 중에 바로 정함 (효과에서 정하면 한 번 늦어, 무르기 직후 한 번은 옛 표시가 뜸)
   */
  const [seen, setSeen] = useState({ game, ring: false });
  const ring =
    seen.game === game
      ? seen.ring
      : game.moves.length === seen.game.moves.length + 1;
  if (seen.game !== game) setSeen({ game, ring });

  // 새 수마다 글 (무르기·새 판은 지움)
  const prev = useRef(game.moves.length);
  useEffect(() => {
    const was = prev.current;
    prev.current = game.moves.length;
    if (game.moves.length !== was + 1) return hush();
    const m = game.moves.at(-1)!;
    if (m >= PLACE) return;
    const shooter: Side = game.turn === 0 ? 1 : 0;
    const target: Side = shooter === 0 ? 1 : 0;
    const sunk = sunkShips(game, target).find((i) =>
      game.fleets[target]![i].includes(m)
    );
    if (sunk !== undefined)
      say(L(`격침! (${SHIP_NAMES[sunk]})`, `Sunk! (${SHIP_EN[sunk]})`), true);
    else if (shotAt(game, shooter, m) === 'hit') say(L('명중!', 'Hit!'));
  }, [game, say, hush]);

  const last = game.moves.at(-1);
  const lastBy: Side = game.turn === 0 ? 1 : 0;
  const seaOf = (owner: Side, showAll: boolean): SeaState => {
    const fleet = game.fleets[owner] ?? [];
    const sunk = new Set(sunkShips(game, owner));
    const shooter: Side = owner === 0 ? 1 : 0;
    const shots = game.shots[shooter];
    return {
      ships: fleet.flatMap((cells, i) =>
        showAll || sunk.has(i) ? [{ cells, sunk: sunk.has(i) }] : []
      ),
      hits: shots.filter((i) => shotAt(game, shooter, i) === 'hit'),
      misses: shots.filter((i) => shotAt(game, shooter, i) === 'miss'),
      fresh:
        ring && last !== undefined && last < PLACE && lastBy === shooter
          ? last
          : null,
      canShoot: (i) => myTurn && owner === them && !shots.includes(i),
    };
  };
  const enemy = useMemo(() => seaOf(them, false), [game, me, myTurn, ring]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = useMemo(() => seaOf(me, true), [game, me, ring]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = (side: Side) => SHIPS.length - sunkShips(game, side).length;
  const preview = useMemo<SeaState>(
    () => ({
      ships: fleetOf(seed).map((cells) => ({ cells, sunk: false })),
      hits: [],
      misses: [],
      fresh: null,
      canShoot: () => false,
    }),
    [seed]
  );

  if (placing(game)) {
    if (!myTurn)
      return (
        <Wrap>
          <p className="note">
            {L(
              `${sideLabel(game.turn)}이 배를 놓는 중…`,
              `${sideLabel(game.turn)} is placing ships…`
            )}
          </p>
        </Wrap>
      );
    return (
      <Wrap>
        <Sea state={preview} label={L('내 배 놓기', 'Place your ships')} />
        <div className="row">
          <Button onClick={() => setSeed(newSeed())}>
            {L('다시 섞기', 'Shuffle')}
          </Button>
          <Button $tone="ice" onClick={() => onMove(PLACE + seed)}>
            {L('이대로 확정', 'Confirm')}
          </Button>
        </div>
        <p className="note">
          {L(
            '배 다섯 척 (5·4·3·3·2칸)은 서로 닿지 않게 놓여요',
            'Five ships (5·4·3·3·2) are placed without touching'
          )}
        </p>
      </Wrap>
    );
  }
  return (
    <Wrap>
      <div className="seas">
        <Sea
          state={enemy}
          label={L(
            `상대 바다 · 남은 배 ${left(them)}척`,
            `Enemy sea · ${left(them)} ships left`
          )}
          onShoot={myTurn ? (i) => onMove(i) : undefined}
        />
        <Sea
          state={mine}
          label={L(
            `내 바다 · 남은 배 ${left(me)}척`,
            `My sea · ${left(me)} ships left`
          )}
          small
        />
      </div>
      {banner}
    </Wrap>
  );
}

const SeaWrap = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2em;
  flex: 3 1 20rem;
  min-width: 0;
  > small {
    font-size: 0.8em;
    color: ${C.sub};
  }
  &[data-small='true'] {
    flex: 2 1 12rem;
    max-width: 22rem;
  }
`;

const Wrap = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8em;
  width: min(100%, 60rem);
  padding-bottom: 0.6em;

  /* 배치 화면의 바다 하나: 세로 줄 안에서는 너비를 꽉 (휴대폰에서 잘리지 않게) */
  > ${SeaWrap} {
    flex: none;
    width: 100%;
  }
  .seas {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: 0.8em;
    width: 100%;
  }
  .row {
    display: flex;
    gap: 0.6em;
  }
  .note {
    margin: 0;
    font-size: 0.85em;
    color: ${C.sub};
  }
`;
