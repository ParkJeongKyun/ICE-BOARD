/*
 * 투구 도감 (숨은 화면 #atlas): 투구 폼·손·구종·코스·구속을 골라 판과 똑같은 그리기·궤적으로 날려 봄 (문서·검토용)
 * - 왼쪽: 판 화면 그대로 (경기장·투수 동작·존·공, 와인드업·마무리도 판과 같은 시간표), 느린 재생, 지나온 길 점 (1/60초마다),
 *   모든 구종 겹쳐 보기, 공을 놓는 점 (빨간 원: 공이 투수 손에서 나오는지 확인)
 * - 놓는 순간 (#atlas?release=1): 폼 4 × 손 2의 던지는 장을 크게, 놓는 점과 그 뒤 1/30초마다 공
 * - 오른쪽: 옆에서 본 길 (높이)·위에서 본 길 (옆), 같은 폼 포심은 흐린 선으로 견줌
 * - 숫자: 구속·날아오는 시간·휜 양 (tests/snapshots/pitches.txt와 같은 계산)
 * 판과 같은 코드 (scene/flight·rules/breaks)를 쓰므로 궤적을 바꾸면 이 화면도 저절로 바뀜
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  gridRow,
  gridCol,
  GRID,
  MIDDLE,
  PITCH_NAMES,
  SLOT_NAMES,
  SPEEDS,
  TYPES,
  gridZone,
  pitchKmh,
  pitchMove,
  slotOf,
  throwHandOf,
  typeOf,
  zoneOf,
} from '../rules/baseball';
import { ACC } from '../rules/breaks';
import {
  H,
  OUTER,
  RELEASE_PHASE,
  W,
  ZONE,
  drawBall,
  flightOf,
  followMs,
  pitchAt,
  pitcherAt,
  pitcherAxisX,
  windupMs,
  pitcherSpritesReady,
  project,
  releasePoint,
  stadium,
  type V,
} from '../scene';
import { drawPlay, drawZone } from './draw';
import { windupPhase } from './common';
import { Button, C } from '../../../app/theme';

/** 재생 빠르기 (1 = 실제) */
const RATES = [1, 0.5, 0.25, 0.1];
/** 와인드업 전 쉼 · 공이 닿은 뒤 쉼 (ms, 실제 시간) */
const PRE = 300;
const TAIL = 700;
/** 겹쳐 보기 선 색 (구종 번호 순서대로 돌려 씀) */
const HUES = [0, 30, 55, 90, 140, 175, 200, 230, 265, 300, 330];

/** 투구 하나의 길: 놓는 때부터 존까지 n+1개 자리 (판과 같은 계산) */
const pathOf = (pitch: number, n = 60): V[] => {
  const T = flightOf(pitch);
  return Array.from({ length: n + 1 }, (_, k) =>
    pitchAt(
      typeOf(pitch),
      zoneOf(pitch),
      (T * k) / n,
      T,
      throwHandOf(pitch),
      slotOf(pitch)
    )
  );
};

/** 주소로 처음 고른 것 (#atlas?slot=1&hand=0&type=5&zone=40&speed=2&sheet=1): 그림을 자동으로 찍을 때 (nat-lab/atlas.mjs) */
const param = (k: string, d: number) => {
  const v = new URLSearchParams(location.hash.split('?')[1] ?? '').get(k);
  return v === null || !Number.isFinite(Number(v)) ? d : Number(v);
};

export default function PitchAtlas() {
  const [slot, setSlot] = useState(() => param('slot', 1));
  const [hand, setHand] = useState(() => param('hand', 0));
  const [type, setType] = useState(() => param('type', 0));
  const [zone, setZone] = useState(() => param('zone', MIDDLE));
  const [speed, setSpeed] = useState(() => param('speed', 2));
  const [rate, setRate] = useState(1);
  const [trail, setTrail] = useState(true);
  const [all, setAll] = useState(false);
  /** 한눈에: 24구종을 작은 그림으로 나란히 (지나온 길 점) */
  const [sheet, setSheet] = useState(() => param('sheet', 0) === 1);
  /** 놓는 순간: 폼 4 × 손 2의 던지는 장 (놓는 점 확인) */
  const [release, setRelease] = useState(() => param('release', 0) === 1);
  /** 공을 놓는 점 표시 (빨간 원) */
  const [mark, setMark] = useState(true);
  /** [처음부터]를 누를 때마다 늘어 시간표를 처음부터 (와인드업부터 다시) */
  const [run, setRun] = useState(0);
  // 도트 그림을 다 불러왔으면 표시 (자동으로 찍을 때 기다림)
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setInterval(() => {
      if (!pitcherSpritesReady()) return;
      setReady(true);
      clearInterval(t);
    }, 100);
    return () => clearInterval(t);
  }, []);
  const pitch = pitchMove(type, zone, speed, hand, slot);
  const view = useRef<HTMLCanvasElement>(null);

  // 판 화면: 경기장·투수 동작·존·공 (판의 drawLoop·drawPlay와 같은 시간표·그리기), 느리게도
  // 시간표: 쉼 PRE → 와인드업 (windupMs) → 놓음 → 마무리 (followMs) · 공 날아옴 → 닿은 뒤 TAIL
  const wu = windupMs(slot);
  useEffect(() => {
    const cv = view.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    const field = stadium();
    const flight = flightOf(pitch) * 1000;
    const fm = followMs(slot);
    const rel = PRE + wu;
    const cycle = rel + Math.max(fm, flight + TAIL);
    const from = project(releasePoint(hand, slot));
    const t0 = performance.now();
    const pts = (p: number) => pathOf(p).map((q) => project(q));
    const mine = pts(pitch);
    const others = all
      ? Array.from({ length: TYPES }, (_, t) =>
          pts(pitchMove(t, zone, speed, hand, slot))
        )
      : [];
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = ((performance.now() - t0) * rate) % cycle;
      g.drawImage(field, 0, 0);
      drawZone(g, zone, -1);
      const t = el - PRE;
      const phase =
        t < 0
          ? 0
          : t < wu
            ? windupPhase(t / wu, slot)
            : Math.min(
                1,
                RELEASE_PHASE + ((t - wu) / fm) * (1 - RELEASE_PHASE)
              );
      drawPitcher(g, phase, slot, hand);
      if (mark) ring(g, from.x, from.y);
      others.forEach((ps, t) => {
        g.strokeStyle = `hsla(${HUES[t % HUES.length]}, 90%, 65%, 0.75)`;
        g.lineWidth = 0.6;
        g.beginPath();
        ps.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
        g.stroke();
      });
      if (trail)
        mine.forEach((q) => {
          g.fillStyle = 'rgba(255, 226, 122, 0.8)';
          g.fillRect(Math.round(q.x), Math.round(q.y), 1, 1);
        });
      // 판의 시계로 바꿈 (놓는 때 = 시작 + PRE + 와인드업)
      drawPlay(g, { pitch, release: 1e6 + rel, live: true }, 1e6 + el);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [
    pitch,
    rate,
    trail,
    all,
    zone,
    speed,
    hand,
    slot,
    sheet,
    release,
    mark,
    ready,
    wu,
    run,
  ]);

  // 숫자 (pitches.txt와 같은 계산)
  const T = flightOf(pitch);
  const [ax, ay] = ACC[slot][type];
  const [fx, fy] = ACC[slot][0];
  const cm = (a: number) => Math.round(50 * a * T * T);
  const side = hand ? -1 : 1;

  // 옆·위에서 본 길 (m → 그림 좌표), 포심은 흐리게
  const path = pathOf(pitch);
  const base = pathOf(pitchMove(0, zone, speed, hand, slot));
  const svgPath = (ps: V[], f: (q: V) => [number, number]) =>
    ps
      .map((q, k) => {
        const [x, y] = f(q);
        return `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join('');
  const sideView = (q: V): [number, number] => [
    10 + (18 - q[2]) * 16,
    110 - q[1] * 40,
  ];
  const topView = (q: V): [number, number] => [
    10 + (18 - q[2]) * 16,
    60 - q[0] * 40,
  ];

  return (
    <Wrap data-ready={ready}>
      <h1>투구 도감</h1>
      <div className="controls">
        <Pick
          label="폼"
          items={SLOT_NAMES.map((n, i) => [i, n])}
          value={slot}
          on={setSlot}
        />
        <Pick
          label="손"
          items={[
            [0, '오른손'],
            [1, '왼손'],
          ]}
          value={hand}
          on={setHand}
        />
        <Pick
          label="구속"
          items={Array.from({ length: SPEEDS }, (_, i) => [i, `${i + 1}단계`])}
          value={speed}
          on={setSpeed}
        />
        <Pick
          label="재생"
          items={RATES.map((r, i) => [i, r === 1 ? '실제' : `${r}배`])}
          value={RATES.indexOf(rate)}
          on={(i) => setRate(RATES[i])}
        />
        <label>
          <input
            type="checkbox"
            checked={trail}
            onChange={(e) => setTrail(e.target.checked)}
          />
          지나온 길
        </label>
        <label>
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => setAll(e.target.checked)}
          />
          모든 구종 겹쳐 보기
        </label>
        <label>
          <input
            type="checkbox"
            checked={sheet}
            onChange={(e) => setSheet(e.target.checked)}
          />
          한눈에 (24구종)
        </label>
        <label>
          <input
            type="checkbox"
            checked={release}
            onChange={(e) => setRelease(e.target.checked)}
          />
          놓는 순간 (폼·손 8가지)
        </label>
        <label>
          <input
            type="checkbox"
            checked={mark}
            onChange={(e) => setMark(e.target.checked)}
          />
          놓는 점 표시
        </label>
        <Button onClick={() => setRun((n) => n + 1)}>처음부터</Button>
      </div>
      <div className="types" role="radiogroup" aria-label="구종">
        {PITCH_NAMES.map((n, t) => (
          <Button
            key={t}
            role="radio"
            aria-checked={t === type}
            $tone={t === type ? 'ice' : undefined}
            onClick={() => setType(t)}
          >
            {n}
          </Button>
        ))}
      </div>
      {release ? (
        // 던지는 장은 한 번만 그리므로 투수 도트 그림을 다 불러온 뒤에 (먼저 그리면 임시 모양이 남음)
        ready && <ReleaseSheet zone={zone} speed={speed} type={type} />
      ) : sheet ? (
        <Sheet slot={slot} hand={hand} zone={zone} speed={speed} />
      ) : (
        <div className="main">
          <div className="game">
            <canvas
              ref={view}
              width={W}
              height={H}
              data-release={PRE + wu}
              data-flight={Math.round(T * 1000)}
            />
            <p className="muted">
              판 화면 그대로 (노란 점: 1/60초마다 지나온 길). 칸은 오른쪽 표에서
              골라요.
            </p>
          </div>
          <div className="side">
            <div className="grid" role="radiogroup" aria-label="코스">
              {Array.from({ length: GRID * GRID }, (_, z) => {
                const r = gridRow(z);
                const c = gridCol(z);
                const inZone = r >= 2 && r <= 6 && c >= 2 && c <= 6;
                return (
                  <button
                    key={z}
                    role="radio"
                    aria-checked={z === zone}
                    aria-label={`${r + 1}줄 ${c + 1}칸`}
                    className={`${inZone ? 'in' : ''} ${z === zone ? 'on' : ''}`}
                    onClick={() => setZone(gridZone(r, c))}
                  />
                );
              })}
            </div>
            <dl>
              <dt>구속</dt>
              <dd>{pitchKmh(pitch)}km/h</dd>
              <dt>날아오는 시간</dt>
              <dd>{T.toFixed(3)}초</dd>
              <dt>옆으로 휨</dt>
              <dd>
                {cm(ax * side)}cm (포심과 {cm((ax - fx) * side)}cm 차이)
              </dd>
              <dt>떨어짐</dt>
              <dd>
                {cm(-ay)}cm (중력 빼면 {cm(ay + 9.8)}cm · 포심과 {cm(ay - fy)}cm
                차이)
              </dd>
            </dl>
            <svg viewBox="0 0 310 130" aria-label="옆에서 본 길">
              <text x="6" y="14">
                옆에서 (높이)
              </text>
              <line x1="10" y1="110" x2="300" y2="110" className="ground" />
              <path d={svgPath(base, sideView)} className="base" />
              <path d={svgPath(path, sideView)} className="mine" />
            </svg>
            <svg viewBox="0 0 310 120" aria-label="위에서 본 길">
              <text x="6" y="14">
                위에서 (옆, 위쪽이 1루 쪽)
              </text>
              <line x1="10" y1="60" x2="300" y2="60" className="ground" />
              <path d={svgPath(base, topView)} className="base" />
              <path d={svgPath(path, topView)} className="mine" />
            </svg>
          </div>
        </div>
      )}
    </Wrap>
  );
}

/** 투수 그림 (판의 drawLoop처럼 왼손은 투수판 가운데 축으로 뒤집음) */
function drawPitcher(
  g: CanvasRenderingContext2D,
  phase: number,
  slot: number,
  hand: number
) {
  const sp = pitcherAt(phase, slot);
  g.save();
  if (hand) {
    g.translate(Math.round(pitcherAxisX() * 2), 0);
    g.scale(-1, 1);
  }
  g.drawImage(sp.c, sp.x, sp.y);
  g.restore();
}

/** 공을 놓는 점 (빨간 원) */
function ring(g: CanvasRenderingContext2D, x: number, y: number) {
  g.strokeStyle = 'rgba(255, 70, 90, 0.95)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.arc(x, y, 2.2, 0, Math.PI * 2);
  g.stroke();
}

/** 놓는 순간: 폼 4 × 손 2의 던지는 장 (판과 같은 투수 그림)에 놓는 점 (빨간 원)과 그 뒤 1/30초마다 공 4개 */
function ReleaseSheet({
  zone,
  speed,
  type,
}: {
  zone: number;
  speed: number;
  type: number;
}) {
  return (
    <div className="release">
      {[0, 1, 2, 3].flatMap((s) =>
        [0, 1].map((h) => (
          <ReleaseShot
            key={`${s}-${h}`}
            slot={s}
            hand={h}
            pitch={pitchMove(type, zone, speed, h, s)}
          />
        ))
      )}
    </div>
  );
}

function ReleaseShot({
  slot,
  hand,
  pitch,
}: {
  slot: number;
  hand: number;
  pitch: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const r = releasePoint(hand, slot);
  useEffect(() => {
    const cv = ref.current!;
    // 틀: 던지는 장의 투수 그림과 놓는 점·그 뒤 공 4개가 다 들어가게 (왼손은 투수판 가운데 축으로 거울)
    const T = flightOf(pitch);
    const balls = [1, 2, 3].map((k) =>
      project(pitchAt(typeOf(pitch), zoneOf(pitch), k / 30, T, hand, slot))
    );
    const sp = pitcherAt(RELEASE_PHASE, slot);
    const ax2 = Math.round(pitcherAxisX() * 2);
    const sx0 = hand ? ax2 - sp.x - sp.c.width : sp.x;
    const xs = [sx0, sx0 + sp.c.width, ...balls.map((b) => b.x)];
    const ys = [sp.y, sp.y + sp.c.height, ...balls.map((b) => b.y)];
    const x0 = Math.floor(Math.min(...xs)) - 6;
    const y0 = Math.floor(Math.min(...ys)) - 6;
    const w = Math.ceil(Math.max(...xs)) + 6 - x0;
    const h = Math.ceil(Math.max(...ys)) + 6 - y0;
    // 폼마다 크기가 달라도 같은 배율로 보이게 정사각에 가깝게 (넓은 쪽에 맞춤)
    const side = Math.max(w, h);
    cv.width = side;
    cv.height = side;
    const g = cv.getContext('2d')!;
    g.translate(
      -x0 + Math.floor((side - w) / 2),
      -y0 + Math.floor((side - h) / 2)
    );
    g.drawImage(stadium(), 0, 0);
    drawPitcher(g, RELEASE_PHASE, slot, hand);
    for (let k = 2; k >= 0; k--) {
      const q = balls[k];
      drawBall(g, q.x, q.y, 0.037 * q.s, 0, k + 1);
    }
    const p = project(r);
    drawBall(g, p.x, p.y, 0.037 * p.s, 0, 0);
    ring(g, p.x, p.y);
  }, [slot, hand, pitch, r]);
  return (
    <figure>
      <canvas ref={ref} />
      <figcaption>
        <b>
          {SLOT_NAMES[slot]} {hand ? '좌투' : '우투'}
        </b>{' '}
        옆 {r[0].toFixed(2)} · 높이 {r[1].toFixed(2)} · 홈까지 {r[2].toFixed(2)}
        m
      </figcaption>
    </figure>
  );
}

/** 한눈에: 24구종을 같은 틀로 나란히 (경기장·존·1/30초마다 공), 투구 폼·손·코스·구속은 고른 그대로 */
function Sheet({
  slot,
  hand,
  zone,
  speed,
}: {
  slot: number;
  hand: number;
  zone: number;
  speed: number;
}) {
  return (
    <div className="sheet">
      {PITCH_NAMES.map((n, t) => (
        <Mini key={t} name={n} pitch={pitchMove(t, zone, speed, hand, slot)} />
      ))}
    </div>
  );
}

/** 작은 그림 틀 (판 좌표): 네 폼·두 손의 놓는 곳과 9×9 칸이 다 들어가게 (폼끼리 같은 틀이라 견주기 쉬움) */
const miniBox = () => {
  const ps = [0, 1, 2, 3].flatMap((s) =>
    [0, 1].map((h) => project(releasePoint(h, s)))
  );
  const lo = project([-OUTER.x, OUTER.y0, ZONE.z]);
  const hi = project([OUTER.x, OUTER.y1, ZONE.z]);
  const x0 = Math.min(lo.x, ...ps.map((p) => p.x)) - 6;
  const x1 = Math.max(hi.x, ...ps.map((p) => p.x)) + 6;
  const y0 = Math.min(hi.y, ...ps.map((p) => p.y)) - 6;
  const y1 = lo.y + 4;
  return { x0, y0, w: Math.ceil(x1 - x0), h: Math.ceil(y1 - y0) };
};

function Mini({ name, pitch }: { name: string; pitch: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const box = miniBox();
    cv.width = box.w;
    cv.height = box.h;
    const g = cv.getContext('2d')!;
    g.translate(-Math.floor(box.x0), -Math.floor(box.y0));
    g.drawImage(stadium(), 0, 0);
    drawZone(g, zoneOf(pitch), -1);
    const T = flightOf(pitch);
    const n = Math.max(2, Math.round(T * 30));
    pathOf(pitch, n).forEach((q, k) => {
      const p = project(q);
      drawBall(g, p.x, p.y, 0.037 * p.s, k === n ? -1 : 0, k);
    });
  }, [pitch]);
  const T = flightOf(pitch);
  return (
    <figure>
      <canvas ref={ref} />
      <figcaption>
        <b>{name}</b> {pitchKmh(pitch)}km/h · {T.toFixed(2)}초
      </figcaption>
    </figure>
  );
}

function Pick({
  label,
  items,
  value,
  on,
}: {
  label: string;
  items: [number, string][];
  value: number;
  on: (v: number) => void;
}) {
  return (
    <label>
      {label}{' '}
      <select value={value} onChange={(e) => on(Number(e.target.value))}>
        {items.map(([v, n]) => (
          <option key={v} value={v}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

const Wrap = styled.main`
  max-width: 64rem;
  margin: 0 auto;
  padding: 1rem;
  color: ${C.text};
  h1 {
    margin: 0 0 0.6rem;
    font-size: 1.3rem;
    color: ${C.ice};
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 1rem;
    align-items: center;
    margin-bottom: 0.6rem;
  }
  .types {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin-bottom: 0.8rem;
    font-size: 0.85rem;
  }
  .main {
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: 1rem;
  }
  @media (max-width: 44rem) {
    .main {
      grid-template-columns: 1fr;
    }
  }
  canvas {
    width: 100%;
    image-rendering: pixelated;
    display: block;
  }
  .muted {
    color: ${C.sub};
    font-size: 0.85rem;
  }
  .release {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 0.6rem;
    figure {
      margin: 0;
    }
    canvas {
      width: 100%;
      background: #1b2c4c;
    }
    figcaption {
      font-size: 0.8rem;
      color: ${C.sub};
      b {
        color: ${C.text};
      }
    }
  }
  .sheet {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
    gap: 0.5rem;
    figure {
      margin: 0;
    }
    figcaption {
      font-size: 0.8rem;
      color: ${C.sub};
      b {
        color: ${C.text};
      }
    }
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(${GRID}, 1fr);
    gap: 2px;
    width: 12rem;
    margin-bottom: 0.6rem;
    button {
      aspect-ratio: 1;
      padding: 0;
      border: 0;
      background: #1a3156;
      cursor: pointer;
    }
    .in {
      background: #2c4f86;
    }
    .on {
      background: #ffe27a;
    }
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.2rem 0.8rem;
    margin: 0 0 0.6rem;
    font-size: 0.9rem;
  }
  dt {
    color: ${C.sub};
  }
  dd {
    margin: 0;
  }
  svg {
    width: 100%;
    background: #0f2140;
    margin-bottom: 0.5rem;
    text {
      fill: ${C.sub};
      font-size: 10px;
    }
    .ground {
      stroke: #3b6b3b;
    }
    path {
      fill: none;
      stroke-width: 1.6;
    }
    .base {
      stroke: rgba(255, 255, 255, 0.35);
      stroke-dasharray: 4 3;
    }
    .mine {
      stroke: #ffe27a;
    }
  }
`;
