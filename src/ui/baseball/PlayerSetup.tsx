/*
 * 야구 선수 고르기 창 (게임을 시작할 때): 투수 미리 보기 (공 날리기 포함) · 투구 폼 · 손 · 구종
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  MIDDLE,
  PITCH_NAMES,
  BASE_PITCH,
  validPitches,
  pitchKmh,
  pitchMove,
  SLOT_NAMES,
  SPEEDS,
  kmhOf,
  derbyPitch,
} from '../../games/baseball';
import { speedLabel, speedOf, useSpeedUnit } from '../units';
import {
  flightOf,
  followMs,
  windupMs,
  H,
  RELEASE_PHASE,
  ZONE,
  cellY,
  pitcherAxisX,
  pitcherAt,
  pitcherSpritesReady,
  project,
  stadium,
  OUTER,
} from '../baseball3d';
import { L } from '../i18n';
import { Button, C, PHONE, backdrop, dialogCard, pixelBox } from '../theme';
import { BpPick, LANDSCAPE_PHONE, Player, windupPhase } from './common';
import { drawPlay, drawZone } from './draw';
import { PITCH_GROUPS, PITCH_NOTE, SLOT_EN, SLOT_NOTE, TYPE_EN } from './text';

/**
 * 판을 시작할 때 내 선수 고르기: 투구 손·투구 폼·타격 손, 구종 5가지 중 3가지
 * 홈런더비 (bp가 있으면)는 타격 손과 배팅볼 투수 (구종 포심·이퓨스볼, 투구 폼)
 */
export function PlayerSetup({
  first,
  bp: firstBp,
  onDone,
}: {
  first: Player;
  bp?: BpPick;
  onDone: (p: Player, bp?: BpPick) => void;
}) {
  const [p, setP] = useState(first);
  const batOnly = !!firstBp;
  const [bp, setBp] = useState<BpPick>(firstBp ?? { kind: 0, slot: 0 });
  /** 배팅볼 구속 범위 (km/h, 가장 느린·빠른 단계) */
  const bpKmh = [0, SPEEDS - 1].map((v) =>
    pitchKmh(derbyPitch(bp.kind, MIDDLE, v, bp.slot))
  );
  useSpeedUnit();
  /** 포심 말고 고른 구종 (2가지) */
  const others = p.pitches.filter((x) => x !== BASE_PITCH);
  const toggle = (t: number) => {
    // 포심은 늘 가짐: 고른 것을 누르면 빠짐, 2개일 때 새로 누르면 먼저 고른 것과 바꿈
    if (t === BASE_PITCH) return;
    const next = others.includes(t)
      ? others.filter((x) => x !== t)
      : [...(others.length >= 2 ? others.slice(1) : others), t];
    setP({ ...p, pitches: [BASE_PITCH, ...next] });
  };
  /** 둘 중 하나 (붙은 단추 한 쌍) */
  const pair = (
    label: string,
    value: number,
    names: [string, string],
    pick: (v: number) => void
  ) => (
    <div className="pair" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div>
        {names.map((name, v) => (
          <button
            key={v}
            role="radio"
            aria-checked={value === v}
            data-on={value === v}
            onClick={() => pick(v)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
  const ready = batOnly || validPitches(p.pitches);
  // 처음엔 시작 단추에 초점 (Enter로 바로), 창이 아래로 밀리지 않게 스크롤 없이
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  /** 구종 줄: PC 마우스 휠 (위아래)로도 좌우로 넘김, 아래 막대 (bar·thumb)는 늘 보이는 스크롤 막대 */
  const strip = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (el.scrollWidth <= el.clientWidth) return;
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };
    // 넘길 카드가 남은 쪽 끝을 흐리게 (끝에서 잘린 카드가 '더 있음'으로 보이게)
    const edges = () => {
      // 막대: 보이는 만큼의 길이와 자리 (넘길 게 없으면 막대 전체)
      const th = thumb.current;
      if (th) {
        const all = Math.max(1, el.scrollWidth);
        th.style.width = `${(el.clientWidth / all) * 100}%`;
        th.style.left = `${(el.scrollLeft / all) * 100}%`;
      }
      el.dataset.left = String(el.scrollLeft > 2);
      el.dataset.right = String(
        el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      );
    };
    edges();
    const ro = new ResizeObserver(edges);
    ro.observe(el);
    // 막대 끌기 (막대 위) · 누르기 (빈 곳: 그쪽으로 한 화면)
    const track = bar.current;
    let drag: { x: number; left: number } | null = null;
    const down = (e: PointerEvent) => {
      if (!track) return;
      e.preventDefault();
      if (e.target === thumb.current) {
        drag = { x: e.clientX, left: el.scrollLeft };
        track.setPointerCapture(e.pointerId);
        return;
      }
      const r = thumb.current!.getBoundingClientRect();
      el.scrollBy({
        left: (e.clientX < r.left ? -1 : 1) * el.clientWidth * 0.8,
        behavior: 'smooth',
      });
    };
    const move = (e: PointerEvent) => {
      if (!drag || !track) return;
      el.scrollLeft =
        drag.left + ((e.clientX - drag.x) * el.scrollWidth) / track.clientWidth;
    };
    const up = () => (drag = null);
    track?.addEventListener('pointerdown', down);
    track?.addEventListener('pointermove', move);
    track?.addEventListener('pointerup', up);
    track?.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('scroll', edges, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('scroll', edges);
      track?.removeEventListener('pointerdown', down);
      track?.removeEventListener('pointermove', move);
      track?.removeEventListener('pointerup', up);
      track?.removeEventListener('pointercancel', up);
    };
    // 카드가 내 구종 ↔ 고를 구종으로 옮겨 가면 넘길 끝도 다시 셈
  }, [batOnly, p.pitches]);
  return (
    <Setup>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={L('내 선수 고르기', 'Choose your player')}
      >
        <header>
          <small>PLAYER</small>
          <h2>{L('내 선수', 'Your player')}</h2>
          <p>
            {batOnly
              ? L(
                  '홈런더비에서 칠 타석과 배팅볼 투수를 골라요',
                  'Pick your side of the plate and your BP pitcher'
                )
              : L(
                  '이 게임에서 던지고 칠 선수를 골라요',
                  'Set up who pitches and bats for you this game'
                )}
          </p>
        </header>
        {/* 가운데만 스크롤 (시작 단추는 늘 아래에 보임)
            위: 투수 미리 보기 | 투구 폼 (공을 놓는 높이 차례로 위에서 아래로), 그 아래 (넓은 화면은 오른쪽) 손 고르기, 맨 아래 구종 줄 */}
        <div className="body">
          <div className="top">
            <PitcherPreview
              slot={batOnly ? bp.slot : p.slot}
              hand={batOnly ? 0 : p.throws}
              pitch={
                batOnly
                  ? derbyPitch(bp.kind, MIDDLE, 2, bp.slot)
                  : pitchMove(
                      others[others.length - 1] ?? BASE_PITCH,
                      MIDDLE,
                      2,
                      p.throws,
                      p.slot
                    )
              }
            />
            <div
              className="slots"
              role="radiogroup"
              aria-label={
                batOnly
                  ? L('배팅볼 투수 폼', 'BP arm slot')
                  : L('투구 폼', 'Arm slot')
              }
            >
              <h3>
                {batOnly
                  ? L('배팅볼 투수 폼', 'BP arm slot')
                  : L('투구 폼', 'Arm slot')}
              </h3>
              {SLOT_NAMES.map((name, k) => {
                const on = (batOnly ? bp.slot : p.slot) === k;
                return (
                  <button
                    key={k}
                    role="radio"
                    aria-checked={on}
                    data-on={on}
                    onClick={() =>
                      batOnly
                        ? setBp({ ...bp, slot: k })
                        : setP({ ...p, slot: k })
                    }
                  >
                    {L(name, SLOT_EN[k])}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="hands">
            {batOnly ? (
              <>
                {pair(
                  L('타격', 'Bats'),
                  p.bats,
                  [L('우타', 'Right'), L('좌타', 'Left')],
                  (v) => setP({ ...p, bats: v })
                )}
                {pair(
                  L('배팅볼', 'Pitch'),
                  bp.kind,
                  [L('포심', 'Four-seam'), L('이퓨스볼', 'Eephus')],
                  (v) => setBp({ ...bp, kind: v })
                )}
                <p className="top-speed">
                  {L('구속', 'Speed')}{' '}
                  <b>
                    {speedOf(bpKmh[0])}~{speedOf(bpKmh[1])}
                  </b>{' '}
                  {speedLabel()}
                  <span>
                    {bp.kind === 0
                      ? L('느리고 곧게', 'Slow and straight')
                      : L('아주 느리게 높이 떴다 떨어짐', 'Slow, high lob')}
                  </span>
                </p>
              </>
            ) : (
              <>
                {pair(
                  L('투구', 'Throws'),
                  p.throws,
                  [L('우투', 'Right'), L('좌투', 'Left')],
                  (v) => setP({ ...p, throws: v })
                )}
                {pair(
                  L('타격', 'Bats'),
                  p.bats,
                  [L('우타', 'Right'), L('좌타', 'Left')],
                  (v) => setP({ ...p, bats: v })
                )}
                <p className="top-speed">
                  {L('포심 최고', 'Four-seam up to')}{' '}
                  <b>{speedOf(kmhOf(0, SPEEDS - 1, p.slot))}</b> {speedLabel()}
                  <span>{L(...SLOT_NOTE[p.slot])}</span>
                </p>
              </>
            )}
          </div>
          {!batOnly && (
            <section className="pitch-sec">
              <h3>
                {L('구종', 'Pitches')}{' '}
                <b data-full={ready}>{others.length}/2</b>
                {/* 모자랄 때만 몇 가지 더인지 */}
                {!ready && (
                  <small>
                    {L(
                      `${2 - others.length}가지 더`,
                      `${2 - others.length} more`
                    )}
                  </small>
                )}
              </h3>
              {/* 내 구종 (고정): 포심 (기본, 뺄 수 없음) + 고른 2가지 (누르면 빠짐), 빈 자리는 점선
                  고를 구종: 아직 안 고른 것만 좌우로 넘기며 (누르면 내 구종으로, 2가지면 먼저 고른 것과 바꿈) */}
              <div className="pitch-row">
                <div
                  className="mine"
                  role="group"
                  aria-label={L('내 구종', 'My pitches')}
                >
                  <div
                    className="card-pitch base"
                    role="note"
                    aria-label={L(
                      `${PITCH_NAMES[BASE_PITCH]} (기본, 늘 포함)`,
                      `${TYPE_EN[BASE_PITCH]} (standard, always included)`
                    )}
                  >
                    <em>{L('기본', 'Standard')}</em>
                    <b>{L(PITCH_NAMES[BASE_PITCH], TYPE_EN[BASE_PITCH])}</b>
                    <i>
                      {speedOf(kmhOf(BASE_PITCH, 2, p.slot))} {speedLabel()}
                    </i>
                  </div>
                  {[0, 1].map((k) => {
                    const t = others[k];
                    return t === undefined ? (
                      <div key={`empty${k}`} className="card-pitch empty">
                        {L('고르기', 'Pick')}
                      </div>
                    ) : (
                      <button
                        key={t}
                        className="card-pitch picked"
                        data-on
                        aria-label={L(
                          `${PITCH_NAMES[t]} 빼기`,
                          `Remove ${TYPE_EN[t]}`
                        )}
                        onClick={() => toggle(t)}
                      >
                        <b>{L(PITCH_NAMES[t], TYPE_EN[t])}</b>
                        <i>
                          {speedOf(kmhOf(t, 2, p.slot))} {speedLabel()}
                        </i>
                      </button>
                    );
                  })}
                </div>
                <div className="strip">
                  <div
                    ref={strip}
                    className="pitches"
                    role="group"
                    aria-label={L('고를 구종', 'Pitches to pick')}
                  >
                    {/* 무리마다 이름표와 세로 줄로 나눔, 다 고른 무리는 빠짐 */}
                    {PITCH_GROUPS.map(([ko, en, types]) => {
                      const left = types.filter(
                        (t) => t !== BASE_PITCH && !p.pitches.includes(t)
                      );
                      if (!left.length) return null;
                      return (
                        <div
                          key={ko}
                          className="fam"
                          role="group"
                          aria-label={L(ko, en)}
                        >
                          <span>{L(ko, en)}</span>
                          <div>
                            {left.map((t) => (
                              <button
                                key={t}
                                className="card-pitch"
                                aria-label={L(
                                  `${PITCH_NAMES[t]} 고르기`,
                                  `Pick ${TYPE_EN[t]}`
                                )}
                                onClick={() => toggle(t)}
                              >
                                <b>{L(PITCH_NAMES[t], TYPE_EN[t])}</b>
                                <small>{L(...PITCH_NOTE[t])}</small>
                                <i>
                                  {speedOf(kmhOf(t, 2, p.slot))} {speedLabel()}
                                </i>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* 늘 보이는 스크롤 막대 (휠·밀기가 없어도 끌거나 눌러서 넘김) */}
                  <div className="sbar" ref={bar} aria-hidden>
                    <i ref={thumb} />
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
        <Button
          ref={go}
          className="go"
          $tone="ice"
          disabled={!ready}
          onClick={() =>
            onDone({ ...p, pitches: [BASE_PITCH, ...others] }, firstBp && bp)
          }
        >
          {ready
            ? L('이 선수로 시작', 'Play ball')
            : L(
                `구종을 ${2 - others.length}개 더 골라 주세요`,
                `Pick ${2 - others.length} more pitch${others.length === 1 ? '' : 'es'}`
              )}
        </Button>
      </div>
    </Setup>
  );
}

/** 미리 보기 틀 (판 좌표): 네 폼의 동작 전부가 들어가고 투수판 가운데를 축으로 좌우 같게 (왼손으로 뒤집어도 제자리) */
export let previewFrame: {
  x0: number;
  y0: number;
  w: number;
  h: number;
} | null = null;

export function previewBox() {
  if (previewFrame) return previewFrame;
  const ax = pitcherAxisX();
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  const ready = pitcherSpritesReady();
  for (let k = 0; k < SLOT_NAMES.length; k++)
    // 동작 전부 (영상 그림은 장마다 옆으로 옮겨 가니 모든 단계를 잼)
    for (let s = 0; s <= 32; s++) {
      const a = pitcherAt(s / 32, k);
      x1 = Math.min(x1, a.x);
      y1 = Math.min(y1, a.y);
      x2 = Math.max(x2, a.x + a.c.width);
      y2 = Math.max(y2, a.y + a.c.height);
    }
  // 아래로는 스트라이크 존까지 (고른 구종이 존 가운데로 날아오는 길이 다 보이게)
  const ch = cellY(0) - cellY(1);
  y2 = Math.max(y2, project([0, OUTER.y1 - 7 * ch, ZONE.z]).y + 6);
  // 옆으로 넉넉하게 (경기장이 더 보이고 투수가 너무 크지 않게, 팔을 뻗어도 잘리지 않게)
  const half = Math.ceil(Math.max(ax - x1, x2 - ax) * 1.45) + 6;
  const box = {
    x0: Math.floor(ax) - half,
    y0: Math.floor(y1) - 8,
    w: half * 2,
    h: Math.ceil(y2 - y1) + 12,
  };
  // 영상 그림을 다 불러오기 전에는 대신 그린 투수 크기라 기억하지 않음 (불러온 뒤 다시 잼)
  if (ready) previewFrame = box;
  return box;
}

/** 미리 보기 한 바퀴: 판과 똑같이 와인드업 (windupMs) → 마무리 (followMs, 공이 존에 닿고 잠깐까지), 그다음 끝 자세 0.5초, 처음 자세 0.4초 */
export const PREVIEW_MS = [500, 400];

/**
 * 고른 폼의 투구 동작을 되풀이해 보여 줌 (판과 같은 도트 그림, 왼손은 뒤집음)
 * pitch: 그 공 (마지막으로 고른 구종을 존 가운데로)을 판과 똑같이 날려 보여 줌 (잔상·회전 실밥)
 * 움직임 줄이기를 켠 기기에서는 공을 놓는 순간 한 장만
 */
export function PitcherPreview({
  slot,
  hand,
  pitch,
}: {
  slot: number;
  hand: number;
  pitch: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    /**
     * 보여 줄 틀: 투수 동작 전부가 들어가는 틀을 칸의 가로세로 비율에 맞춰 위아래 (또는 옆)로 늘림
     * (칸을 빈 띠 없이 경기장으로 꽉 채우고, 투수는 늘 다 보이게)
     */
    let box = previewBox();
    const fit = () => {
      const base = previewBox();
      const aspect = cv.clientWidth / Math.max(1, cv.clientHeight);
      if (!isFinite(aspect) || aspect <= 0) {
        box = base;
      } else if (base.w / aspect >= base.h) {
        const h = Math.round(base.w / aspect);
        // 위아래 고루 늘리되 경기장 그림 밖 (관중석 위 빈 하늘)으로는 안 나가게: 넘치면 아래 (잔디) 쪽으로
        const y0 = base.y0 - Math.round((h - base.h) / 2);
        box = { ...base, y0: Math.max(0, Math.min(y0, H - h)), h };
      } else {
        const w = Math.round(base.h * aspect);
        box = { ...base, x0: base.x0 - Math.round((w - base.w) / 2), w };
      }
      cv.width = box.w;
      cv.height = box.h;
    };
    fit();
    const g = cv.getContext('2d')!;
    /** 영상 그림을 불러왔으면 틀을 다시 잼 (그 전 틀은 대신 그린 투수 크기라 영상 투수가 잘림) */
    const remeasure = () => {
      if (previewFrame || !pitcherSpritesReady()) return;
      fit();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    // 배경: 판과 같은 경기장 도트 그림에서 투수 뒤 자리 그대로 (마운드·잔디·펜스·관중석), 판 밖은 밤하늘
    const field = stadium();
    const back = () => {
      g.fillStyle = '#1b2c4c';
      g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(field, -box.x0, -box.y0);
    };
    const draw = (phase: number) => {
      remeasure();
      const sp = pitcherAt(phase, slot);
      g.clearRect(0, 0, cv.width, cv.height);
      back();
      zone();
      g.save();
      if (hand) {
        g.translate(cv.width, 0);
        g.scale(-1, 1);
      }
      g.drawImage(sp.c, sp.x - box.x0, sp.y - box.y0);
      g.restore();
    };
    /** 존 (투수 뒤 배경 위, 투수보다 먼저) */
    const zone = () => {
      g.save();
      g.translate(-box.x0, -box.y0);
      drawZone(g, -1, -1);
      g.restore();
    };
    /** 날아오는 공: 판의 그리기 그대로 (release: 공을 놓는 때, performance.now) */
    const ball = (release: number, now: number) => {
      g.save();
      g.translate(-box.x0, -box.y0);
      drawPlay(g, { pitch, release, live: true }, now);
      g.restore();
    };
    const still =
      typeof matchMedia !== 'undefined' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      draw(RELEASE_PHASE);
      // 영상 그림을 불러올 때까지 가끔 다시 그림
      const t = setInterval(() => {
        draw(RELEASE_PHASE);
        if (previewFrame) clearInterval(t);
      }, 300);
      return () => {
        clearInterval(t);
        ro.disconnect();
      };
    }
    const [hold, rest] = PREVIEW_MS;
    // 판에서 던질 때와 같은 시간표 (와인드업 단계 · 마무리 길이), 끝 자세는 공이 존에 닿고 잠깐 뒤까지
    const wu = windupMs(slot);
    const fm = followMs(slot);
    const end = Math.max(fm + hold, flightOf(pitch) * 1000 + 450);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = performance.now();
      const cycle = wu + end + rest;
      const t = (now - t0) % cycle;
      draw(
        t < wu
          ? windupPhase(t / wu, slot)
          : t < wu + fm
            ? RELEASE_PHASE + ((t - wu) / fm) * (1 - RELEASE_PHASE)
            : t < wu + end
              ? 1
              : 0
      );
      // 공을 놓는 순간 (와인드업 끝)부터 판처럼 날아옴
      if (t >= wu && t < wu + end) ball(now - t + wu, now);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [slot, hand, pitch]);
  return (
    <div className="preview" aria-hidden>
      <canvas ref={ref} />
    </div>
  );
}

export const Setup = styled.div`
  ${backdrop}

  /* 제목 · 가운데 (넘치면 여기만 스크롤) · 시작 단추 (늘 보임) */
  .card {
    display: flex;
    flex-direction: column;
    gap: 0.85em;
    width: min(36rem, 100%);
    max-height: calc(100dvh - 2em);
    overflow: hidden;
    padding: 1.1em 1.1em 0.9em;
    ${dialogCard}
  }
  .body {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 0.85em;
    /* 단추의 바깥 테두리가 스크롤 칸 가장자리에서 잘리지 않게 안쪽 여유 (자리는 그대로) */
    margin: -4px;
    padding: 4px;
  }
  .go {
    flex: none;
  }
  /* 넓은 화면 (PC): 위에 선수 | 투구 폼 두 칸, 아래에 구종 줄 (스크롤 없이 시작 단추까지) */
  @media (min-width: 900px) {
    .card {
      width: min(56rem, 100%);
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      /* 오른쪽 손 고르기는 왼쪽 미리 보기·투구 폼 높이의 가운데에 (빈자리 없이) */
      align-items: stretch;
      gap: 1em 1.4em;
    }
    .pitch-sec {
      grid-column: 1 / -1;
    }
  }
  header {
    small {
      font-size: 0.7em;
      letter-spacing: 0.2em;
      color: ${C.iceDeep};
    }
    h2 {
      margin: 0.1em 0 0.15em;
      font-size: 1.3em;
      color: ${C.ice};
    }
    p {
      margin: 0;
      font-size: 0.8em;
      color: ${C.sub};
    }
  }
  h3 {
    margin: 0 0 0.45em;
    font-size: 0.85em;
    font-weight: normal;
    color: ${C.sub};
    b {
      margin-left: 0.3em;
      color: #ffd36b;
    }
    b[data-full='true'] {
      color: ${C.accent};
    }
    /* 포심은 기본이라는 안내 */
    small {
      margin-left: 0.6em;
      font-size: 0.9em;
      color: ${C.faint};
    }
  }
  /* 고르는 단추: 첫 화면 난이도·쪽 고르기와 같은 모양 (시작 단추는 공통 Button 그대로)
     테두리는 바깥 2px라 단추 사이는 6px 이상 띄움 (붙으면 옆 단추가 테두리를 덮음) */
  .body button {
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    -webkit-tap-highlight-color: transparent;
  }
  /* 고른 것: 테두리·글자만 밝게 */
  .body button[data-on='true'] {
    color: ${C.ice};
    ${pixelBox(C.accent)}
  }

  /* 투수 미리 보기 | 투구 폼 (위에서 아래로 공을 놓는 높이 차례), 미리 보기는 투구 폼 칸 높이를 꽉 채움 */
  .top {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 8.5em;
    gap: 0.9em;
  }
  .preview {
    position: relative;
    min-height: 5em;
    /* 배경은 캔버스에 경기장 도트 그림으로 (PitcherPreview) */
    background: #1b2c4c;
    ${pixelBox(C.line)}
    /* 그림은 칸 크기를 늘리지 않고 칸에 꽉 (PitcherPreview가 칸 비율대로 경기장을 더 그려 넣음) */
    canvas {
      position: absolute;
      inset: 3px;
      width: calc(100% - 6px);
      height: calc(100% - 6px);
      image-rendering: pixelated;
    }
  }
  .slots {
    display: flex;
    flex-direction: column;
    gap: 6px;
    h3 {
      margin: 0 0 1px;
    }
    button {
      flex: 1;
      min-height: 36px;
      padding: 0 0.4em;
      font-size: 0.85em;
    }
  }
  .hands {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.5em;
  }
  .pair {
    display: flex;
    align-items: center;
    gap: 0.6em;
    > span {
      /* 'Throws' 가 잘리지 않게 같은 너비로 (줄어들지 않음: 두 줄 단추가 나란히) */
      flex: none;
      width: 3.9em;
      white-space: nowrap;
      font-size: 0.8em;
      color: ${C.sub};
    }
    > div {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
    button {
      min-height: 42px;
      font-size: 0.92em;
    }
  }
  /* 구속과 폼 특징을 한 줄에 (늘 한 줄 높이: 폼을 바꿔도 아래가 움직이지 않게, 넘치면 …) */
  .top-speed {
    margin: 0;
    font-size: 0.75em;
    line-height: 1.6;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${C.faint};
    b {
      font-size: 1.25em;
      line-height: 1;
      color: #ffe27a;
    }
    span {
      color: ${C.text};
      &::before {
        content: '·';
        margin: 0 0.45em;
        color: ${C.faint};
      }
    }
  }

  /* 구종: 내 구종 (고정, 포심 + 고른 2가지) + 고를 구종 줄 (좌우로 넘김), 휴대폰 세로는 위아래 · 넓으면 나란히 */
  .pitch-row {
    display: flex;
    flex-direction: column;
    /* 카드의 바깥 테두리가 잘리지 않게 둘레 여유 (자리는 그대로) */
    margin: 0 -4px;
  }
  .mine {
    display: flex;
    gap: 6px;
    padding: 4px 4px 4px;
    .card-pitch {
      flex: 1 1 0;
      min-width: 0;
    }
  }
  .card-pitch {
    flex: 0 0 7.4em;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15em;
    padding: 0.45em 0.55em;
    text-align: left;
    b {
      font-size: 0.88em;
      font-weight: normal;
      white-space: nowrap;
    }
    small {
      font-size: 0.64em;
      line-height: 1.3;
      color: ${C.faint};
    }
    i {
      margin-top: auto;
      font-style: normal;
      font-size: 0.68em;
      white-space: nowrap;
      color: ${C.sub};
    }
  }
  .card-pitch[data-on='true'] i {
    color: #ffe27a;
  }
  /* 고른 구종: 누르면 빠짐 (오른쪽 위 작은 ×) */
  .card-pitch.picked {
    position: relative;
    &::after {
      content: '';
      position: absolute;
      top: 6px;
      right: 6px;
      width: 9px;
      height: 9px;
      opacity: 0.75;
      background:
        linear-gradient(
          45deg,
          transparent 40%,
          currentColor 40% 60%,
          transparent 60%
        ),
        linear-gradient(
          -45deg,
          transparent 40%,
          currentColor 40% 60%,
          transparent 60%
        );
    }
  }
  /* 빈 자리: 점선 (아래 줄에서 고르면 채워짐) */
  .card-pitch.empty {
    align-items: center;
    justify-content: center;
    font-size: 0.8em;
    color: ${C.faint};
    outline: 2px dashed ${C.line};
    outline-offset: 0;
  }
  /* 포심: 늘 가짐 (단추가 아님), 칠해진 카드 + '기본' 꼬리표 */
  .card-pitch.base {
    color: ${C.ice};
    background: #16305a;
    ${pixelBox(C.accent)}
    em {
      align-self: flex-start;
      padding: 0 0.35em;
      font-style: normal;
      font-size: 0.62em;
      line-height: 1.5;
      color: ${C.ink};
      background: ${C.accent};
    }
    i {
      color: #ffe27a;
    }
  }
  /* 넓은 화면: 내 구종 | 고를 구종 나란히 */
  @media (min-width: 900px) {
    .pitch-row {
      flex-direction: row;
    }
    .mine {
      flex: none;
      /* 고를 구종 카드 (이름표 아래, 스크롤 막대 위: 6 + 10 + 4px)와 아래 끝을 맞춤 */
      align-self: flex-end;
      padding: 4px 6px 20px 4px;
      .card-pitch {
        flex: 0 0 6.6em;
      }
    }
  }
  .pitches {
    flex: 1;
    min-width: 0;
    display: flex;
    /* 무리 사이 간격은 무리 안쪽 여백으로 (세로 줄 양옆이 같게) */
    gap: 0;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
    /* 첫 카드가 둘레 여유 (4px)만큼 들어간 자리에 맞물리게 (처음에 저절로 4px 밀리지 않게) */
    scroll-padding-inline: 4px;
    /* 카드의 바깥 테두리가 잘리지 않게 둘레 여유 */
    padding: 4px 4px 6px;
    /* 브라우저 스크롤 막대는 숨기고 아래 늘 보이는 막대 (.sbar)로 (휴대폰·일부 PC는 막대를 저절로 숨김) */
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
    &[data-right='true'] {
      mask-image: linear-gradient(
        to right,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    &[data-left='true'] {
      mask-image: linear-gradient(
        to left,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    &[data-left='true'][data-right='true'] {
      mask-image: linear-gradient(
        to right,
        transparent,
        #000 2.2em,
        #000 calc(100% - 2.2em),
        transparent
      );
    }
    .card-pitch {
      scroll-snap-align: start;
    }
  }
  /* 고를 구종 줄 + 그 아래 늘 보이는 스크롤 막대 */
  .strip {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .sbar {
    position: relative;
    flex: none;
    height: 10px;
    margin: 0 4px 4px;
    cursor: pointer;
    touch-action: none;
    background: ${C.panelDeep};
    box-shadow: inset 0 0 0 1px ${C.line};
    i {
      position: absolute;
      top: 0;
      bottom: 0;
      min-width: 24px;
      cursor: grab;
      background: ${C.lineStrong};
    }
    i:active {
      cursor: grabbing;
      background: ${C.accent};
    }
  }
  /* 고를 구종 무리: 위에 이름표, 무리 사이는 세로 줄로 확실히 나눔 */
  .fam {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 0 10px;
    border-left: 2px solid ${C.line};
    &:first-child {
      padding-left: 0;
      border-left: 0;
    }
    > span {
      font-size: 0.66em;
      letter-spacing: 0.05em;
      white-space: nowrap;
      color: ${C.iceDeep};
    }
    > div {
      display: flex;
      flex: 1;
      gap: 6px;
    }
  }
  /* 휴대폰 가로: 높이가 낮으니 제목을 줄이고, 위에 선수 | 투구 폼 두 칸, 아래 구종 줄 (설명은 빼고 짧게) */
  ${LANDSCAPE_PHONE} {
    padding: 0.4em;
    .card {
      width: min(52rem, 100%);
      max-height: calc(100dvh - 0.8em);
      gap: 0.45em;
      padding: 0.6em 0.75em 0.55em;
    }
    header {
      display: flex;
      align-items: baseline;
      gap: 0.6em;
      small,
      p {
        display: none;
      }
      h2 {
        margin: 0;
        font-size: 1.05em;
      }
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      /* 오른쪽 손 고르기는 왼쪽 미리 보기·투구 폼 높이의 가운데에 (빈자리 없이) */
      align-items: stretch;
      gap: 0.5em 0.9em;
    }
    .pitch-sec {
      grid-column: 1 / -1;
    }
    .pitch-row {
      flex-direction: row;
    }
    .mine {
      flex: none;
      /* 고를 구종 카드 (이름표 아래, 스크롤 막대 위: 6 + 10 + 4px)와 아래 끝을 맞춤 */
      align-self: flex-end;
      padding: 4px 6px 15px 4px;
      .card-pitch {
        flex: 0 0 5.4em;
      }
    }
    .top {
      grid-template-columns: minmax(0, 1fr) 7.5em;
      gap: 0.7em;
    }
    .pair button {
      min-height: 34px;
    }
    .slots button {
      min-height: 23px;
      font-size: 0.78em;
    }
    /* 스크롤 막대는 조금 얇게 (내 구종 칸 아래 여유도 같이: 6 + 7 + 2px) */
    .sbar {
      height: 7px;
      margin-bottom: 2px;
    }
    h3 {
      margin-bottom: 0.2em;
    }
    .card-pitch {
      flex-basis: 5.6em;
      padding: 0.3em 0.45em;
      small {
        display: none;
      }
      b {
        font-size: 0.78em;
      }
      i {
        font-size: 0.62em;
      }
    }
    .go {
      min-height: 2.4em;
      padding-top: 0.2em;
      padding-bottom: 0.2em;
    }
  }
  ${PHONE} {
    padding: 0.6em;
    .card {
      padding: 0.8em 0.75em 0.7em;
      gap: 0.6em;
    }
    header p {
      display: none;
    }
    .card-pitch {
      flex-basis: 6.4em;
      padding: 0.4em 0.5em;
      b {
        font-size: 0.8em;
      }
      small {
        font-size: 0.6em;
      }
      i {
        font-size: 0.62em;
      }
    }
  }
`;
