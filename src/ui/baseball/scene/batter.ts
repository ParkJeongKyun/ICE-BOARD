/*
 * 타자: 영상 도트 그림 (art/batter-sheet.png · bunt-sheet.png), 기다림·스윙 장 고르기
 */
import batterSheet from '../art/batter-sheet.png';
import batterBodySheet from '../art/batter-body-sheet.png';
import { BATTER_SHEET } from '../art/batterSprite';
import buntSheet from '../art/bunt-sheet.png';
import { BUNT_SHEET } from '../art/buntSprite';
import { project } from './camera';
import { cache } from './render';

/*
 * 타자 그림 (기본 video, 주소에 ?batter=body 면 몸만 영상 + 게임 배트, ?batter=none 이면 원래 배트·장갑만)
 * - video: 타자 연습 영상의 몸 + 배트 (게임 배트는 안 그림: 노리는 칸은 존 표시로)
 * - body: 몸만 영상, 배트는 원래 게임 배트 (노리는 칸을 따라 움직임)
 * 장: 세트 (기다림) → 공이 오는 동안 내딛음 → 휘두름 (k 0~1, 맞히는 장이 k 0.48) → 마무리 (k 1~1.8)
 */
export const BATTER_MODE: 'none' | 'video' | 'body' = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get(
    'batter'
  );
  return q === 'none' || q === 'body' ? q : 'video';
})();

export const batterImg: HTMLImageElement | null =
  BATTER_MODE !== 'none' && typeof Image !== 'undefined'
    ? Object.assign(new Image(), {
        src: BATTER_MODE === 'video' ? batterSheet : batterBodySheet,
      })
    : null;

export type BatterSheet = typeof BATTER_SHEET | typeof BUNT_SHEET;

export const buntImg: HTMLImageElement | null =
  BATTER_MODE !== 'none' && typeof Image !== 'undefined'
    ? Object.assign(new Image(), { src: buntSheet })
    : null;

/** 스윙 k 가운데 맞히는 때 (배트 그림과 같음) */
export const SWING_CONTACT_K = 0.48;

/** 기다리는 동안 살짝 왔다 갔다 하는 구간 (내딛기 끝 무렵, 스윙 직전 준비 자세: 손만 조금 움직임) 과 그 속도 (영상 속도의 몇 배) */
export const IDLE_PART: readonly [number, number] = [0.5, 0.55];

export const IDLE_RATE = 0.08;

/** 번트 대고 기다리는 장 범위 (번트 시트) */
export const BUNT_HOLD: readonly [number, number] = [52, 58];

/**
 * 타자 기다리는 장 (투구와 무관하게 타자 쪽 시간으로만): 번트 자세면 배트를 댄 장을 고정,
 * 아니면 준비 자세 구간을 천천히 왔다 갔다 (가만히 서 있지 않으면서, 스윙 시작 장과 가깝게). 스윙은 이 장에서 바로 이어짐
 */
export function batterIdleFrame(now: number, bunt = false) {
  const B: BatterSheet = bunt ? BUNT_SHEET : BATTER_SHEET;
  if (bunt) {
    // 번트를 대고 기다리는 동안도 살짝 (시트 52~58: 배트를 댄 자세, 60부터는 뒷발이 갈라져 안 씀)
    const n = BUNT_HOLD[1] - BUNT_HOLD[0];
    const t = Math.floor((now / 1000) * B.fps * IDLE_RATE) % (2 * n);
    return BUNT_HOLD[0] + (t < n ? t : 2 * n - t);
  }
  const len = B.stride[1] - B.stride[0];
  const a = Math.round(B.stride[0] + len * IDLE_PART[0]);
  const n = Math.max(1, Math.round(len * (IDLE_PART[1] - IDLE_PART[0])));
  const t = Math.floor((now / 1000) * B.fps * IDLE_RATE) % (2 * n);
  return a + (t < n ? t : 2 * n - t);
}

/**
 * 휘두르는 장: 스윙이 시작된 순간의 장 start에서 이어서 맞히는 장까지 (k 0~0.48), 스윙 끝 (~1), 마무리 (1~1.8),
 * 그 뒤엔 마무리 마지막 장에 멈춤 — 일찍 휘둘러도 장이 건너뛰지 않음
 */
export function batterSwingFrame(k: number, start: number, bunt = false) {
  const B: BatterSheet = bunt ? BUNT_SHEET : BATTER_SHEET;
  let f: number;
  if (k <= SWING_CONTACT_K)
    f = Math.round(start + (B.contact - start) * (k / SWING_CONTACT_K));
  else if (k <= 1)
    // 맞힌 다음 장은 B.follow부터
    f = Math.round(
      B.follow +
        (B.swing[1] - B.follow) *
          ((k - SWING_CONTACT_K) / (1 - SWING_CONTACT_K))
    );
  else
    f = Math.round(
      B.finish[0] + (B.finish[1] - B.finish[0]) * Math.min(1, (k - 1) / 0.8)
    );
  // 팔·배트가 한 덩어리 블러인 장은 건너뜀: 바로 다음 쓸 수 있는 장으로
  const skip: readonly number[] = B.skip;
  while (skip.includes(f)) f++;
  return f;
}

/** 영상 타자의 발 자리 (m): 실제 타석 (원래 타자와 같은 자리, 실제 크기) */
export const VIDEO_BATTER_X = -1.0;

/** 영상 타자 투명도: 실제 크기라 존을 조금 가리므로 비쳐 보이게 */
export const VIDEO_BATTER_ALPHA = 0.7;

/** 오른손 타자 그림 (장): 세트 자세의 발 가운데를 타석의 발 자리에 (좌타는 그리는 쪽에서 뒤집음) */
export function batterAt(f: number, bunt = false) {
  const img = bunt ? buntImg : batterImg;
  const B: BatterSheet = bunt ? BUNT_SHEET : BATTER_SHEET;
  if (!img?.complete || !img.naturalWidth) return null;
  const key = `batter${bunt ? 'B' : ''}:${f}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [fw, fh] = B.frame;
  const c = document.createElement('canvas');
  c.width = fw;
  c.height = fh;
  c.getContext('2d')!.drawImage(
    img,
    (f % B.cols) * fw,
    Math.floor(f / B.cols) * fh,
    fw,
    fh,
    0,
    0,
    fw,
    fh
  );
  const feet = project([VIDEO_BATTER_X, 0, -0.3]);
  const out = {
    c,
    x: Math.round(feet.x - B.feet[0]),
    y: Math.round(feet.y - B.feet[1]),
  };
  cache.set(key, out);
  return out;
}
