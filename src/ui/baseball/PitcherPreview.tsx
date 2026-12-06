/*
 * 야구 선수 고르기 창의 투수 미리 보기: 고른 폼으로 던지는 동작을 되풀이하고, 마지막으로 고른 구종을 존 가운데로 날림 (판과 같은 그리기)
 */
import { useEffect, useRef } from 'react';
import { SLOT_NAMES } from '../../games/baseball';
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
} from './scene';
import { windupPhase } from './common';
import { drawPlay, drawZone } from './draw';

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
