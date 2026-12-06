/* 3D 원근: 판 위 자리 → 화면 → 판 위 자리가 제자리로, 먼 줄이 더 작게, 모든 칸을 누르면 그 칸 */
import { describe, expect, it } from 'vitest';
import { SIZE } from '../src/games/omok';
import { chessLayout, hitSquare, cellOf } from '../src/ui/boards/chessPixel';
import { hit, layout, pointOf } from '../src/ui/boards/pixel';
import { makeView } from '../src/ui/boards/view3d';

describe('3D 원근', () => {
  const view = makeView(214, 214, 282, 10, 26);

  it('화면 → 판 위 자리가 제자리로 (판 전체 고루)', () => {
    for (let a = 0; a <= 10; a++)
      for (let b = 0; b <= 10; b++) {
        const u = 0.02 + a * 0.096;
        const v = 0.02 + b * 0.096;
        const p = view.project(u, v);
        const q = view.unproject(p.x, p.y)!;
        expect(q.u).toBeCloseTo(u, 6);
        expect(q.v).toBeCloseTo(v, 6);
      }
  });

  it('먼 쪽일수록 작고 좁음, 판 밖·하늘은 null', () => {
    expect(view.scaleAt(0.5, 0)).toBeLessThan(view.scaleAt(0.5, 1));
    expect(view.project(1, 0).x - view.project(0, 0).x).toBeLessThan(
      view.project(1, 1).x - view.project(0, 1).x
    );
    expect(view.project(0.5, 0).y).toBeLessThan(view.project(0.5, 1).y);
    expect(view.unproject(0, 0)).toBeNull();
    expect(view.unproject(view.w / 2, view.h - 1)).toBeNull();
    // 캔버스 안에 판이 다 들어옴
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const p = view.project(u, v, -view.thick);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(view.w);
      expect(p.y).toBeLessThanOrEqual(view.h);
    }
  });

  it('오목판 3D: 모든 교차점을 누르면 그 교차점', () => {
    const L = layout(true);
    const { x: tx, y: ty, w: tw, h: th } = L.top;
    const v3 = makeView(tw, th, Math.round(tw * 1.32), 10, 26);
    for (let i = 0; i < SIZE * SIZE; i++) {
      const p = pointOf(L, i);
      const s = v3.project((p.x + 0.5 - tx) / tw, (p.y + 0.5 - ty) / th);
      const q = v3.unproject(s.x, s.y)!;
      expect(hit(L, tx + q.u * tw - 0.5, ty + q.v * th - 0.5)).toBe(i);
    }
  });

  it('체스판 3D: 모든 칸 가운데를 누르면 그 칸 (뒤집어도)', () => {
    const L = chessLayout(true);
    const { x: tx, y: ty, w: tw, h: th } = L.top;
    const v3 = makeView(tw, th, Math.round(tw * 1.36), 14, 26);
    for (const flip of [false, true])
      for (let sq = 0; sq < 64; sq++) {
        const { row, col } = cellOf(sq, flip);
        const u = (L.x0 + col * L.cw + L.cw / 2 - tx) / tw;
        const v = (L.y0 + row * L.ch + L.ch / 2 - ty) / th;
        const s = v3.project(u, v);
        const q = v3.unproject(s.x, s.y)!;
        expect(hitSquare(L, tx + q.u * tw, ty + q.v * th, flip)).toBe(sq);
      }
  });
});
