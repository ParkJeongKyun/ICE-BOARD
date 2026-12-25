/*
 * 야구 판 그리기 고리 (useDrawLoop): 캔버스에 경기장·투수·공·타자·배트·타구 지도를 매 장면 그림
 */
import {
  type MutableRefObject,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {
  gridRow,
  gridCol,
  GRID,
  MIDDLE,
  BUNT,
  PULL,
  slotOf,
  throwHandOf,
} from '../rules/baseball';
import {
  BATTER_MODE,
  batterAt,
  drawCrowd,
  VIDEO_BATTER_ALPHA,
  batterIdleFrame,
  batterSwingFrame,
  followMs,
  windupMs,
  RELEASE_PHASE,
  batAt,
  batShift,
  mirrorAim,
  pitcherAxisX,
  plateAxisX,
  pitcherAt,
  stadium,
  warm,
} from '../scene';
import {
  Anim,
  BODY_FOLLOW_X,
  BODY_FOLLOW_Y,
  Mark,
  NO_OFF,
  barShift,
  SWING_LEN,
  SWING_PRE,
  SwingShot,
  meterAt,
  windupPhase,
} from './common';
import { drawPlay, drawPlayMap, drawReach, drawZone } from './draw';

/** 그리기 고리가 읽는 지금 판 모습 (렌더마다 새로 채움) */
export type View = {
  /** 투수가 고른 코스 (-1: 안 그림) */
  pickZone: number;
  /** 배트 자리 */
  aim: number;
  /** 배트를 그림 (내가 칠 차례) */
  bat: boolean;
  bunt: boolean;
  batHand: number;
  /** 상대 타자 손 (모르면 null) */
  oppBat: number | null;
  pitcherHand: number;
  pitcherSlot: number;
  derby: boolean;
  /** 타구 지도를 왼쪽에 */
  mapLeft: boolean;
  /** 조준 모서리가 움직이기 시작한 때 (null: 없음) */
  meter: number | null;
  /** 고른 구종 (조준 모서리의 이웃 칸 표시: 구종마다 빗나가는 거리가 다름) */
  pickType: number;
  /** 전력투구를 골랐음 (빗나갈 범위가 넓음) */
  effort: boolean;
};

/**
 * 경기장 그리기 고리 (화면 주사율마다): 배경·관중 → 투수 (와인드업·마무리) → 존 → 날아오는 공 → 타자·배트 → 타구 지도
 * 상태는 모두 ref로 읽음 (다시 그리기 때문에 React가 다시 렌더하지 않게)
 */
export function useDrawLoop(
  {
    canvas,
    shake,
    anim,
    view,
    pos,
    practice,
    marks,
  }: {
    canvas: RefObject<HTMLCanvasElement | null>;
    /** 화면 흔들림: 끝나는 때·세기 */
    shake: MutableRefObject<{ until: number; amp: number }>;
    anim: MutableRefObject<Anim | null>;
    view: MutableRefObject<View>;
    /** 배트의 실제 자리 (칸 단위 실수) */
    pos: MutableRefObject<[number, number]>;
    /** 연습 스윙 */
    practice: MutableRefObject<SwingShot | null>;
    marks: MutableRefObject<Mark[]>;
  },
  /** 처음 그릴 타자 손 (모를 때 이어 씀) */
  firstBatHand: number
) {
  /** 마지막으로 그린 타자 손 (모를 때 이어 씀, 처음엔 내 손) */
  const lastBatHand = useRef(firstBatHand);
  /** 영상 타자: 노리는 칸을 따라 옮긴 양 (화면 점, 부드럽게 따라감) */
  const bodyNudge = useRef({ x: 0, y: 0, at: 0 });
  /** 영상 타자: 진행 중인 스윙이 시작된 순간의 장과 번트 여부 (끝까지 고정) */
  const videoSwing = useRef<{
    at: number;
    bunt: boolean;
    start: number;
  } | null>(null);
  // 그리기 (투수·배트 입체 그림은 처음에 조금씩 나눠 미리 만들어 둠)
  const bg = useMemo(() => stadium(), []);
  useEffect(() => warm(), []);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // 세게 맞은 순간 캔버스를 살짝 흔듦 (끝나면 제자리)
      const sh = shake.current;
      if (now < sh.until) {
        const d = () => Math.round((Math.random() * 2 - 1) * sh.amp);
        cv.style.transform = `translate(${d()}px, ${d()}px)`;
      } else if (cv.style.transform) cv.style.transform = '';
      // 타이밍 게임이라 프레임을 거르지 않음 (화면 주사율 그대로)
      g.drawImage(bg, 0, 0);
      drawCrowd(g, now);
      const a = anim.current;
      const { pickZone, aim, bat } = view.current;
      // 투수: 와인드업 (놓기 전 windupMs 동안 0 → 던지는 순간) → 마무리 (놓은 뒤 followMs)
      let phase = 0;
      if (a) {
        const before = a.release - now;
        const wu = windupMs(slotOf(a.pitch));
        if (before > 0 && before < wu)
          phase = windupPhase(1 - before / wu, slotOf(a.pitch));
        else if (before <= 0)
          phase = Math.min(
            1,
            RELEASE_PHASE +
              (-before / followMs(slotOf(a.pitch))) * (1 - RELEASE_PHASE)
          );
        if (before < -1600) phase = 0;
      }
      // 던지는 동작은 그 공의 투구 폼으로, 마무리가 끝나면 (세트로 돌아온 뒤) 지금 투수로:
      // 공수가 바뀌어도 다음 공을 던질 때까지 앞 투수가 남아 있지 않게
      const throwing = !!a && a.release - now >= -1600;
      const p = pitcherAt(
        phase,
        throwing ? slotOf(a.pitch) : view.current.pitcherSlot
      );
      // 왼손 투수는 거울처럼 뒤집어 그림
      const ph = throwing ? throwHandOf(a.pitch) : view.current.pitcherHand;
      if (ph) {
        const ax = pitcherAxisX();
        g.save();
        g.translate(Math.round(ax * 2), 0);
        g.scale(-1, 1);
        g.drawImage(p.c, p.x, p.y);
        g.restore();
      } else g.drawImage(p.c, p.x, p.y);
      drawZone(
        g,
        pickZone,
        bat ? aim : -1,
        view.current.bunt,
        view.current.batHand
      );
      // 조준 모서리가 움직이는 동안: 지금 멈추면 공이 갈 수 있는 이웃 칸
      const meter = view.current.meter;
      if (meter !== null)
        drawReach(
          g,
          pickZone,
          Math.abs(meterAt(meter, now) - 0.5) * 2,
          view.current.pickType,
          view.current.effort
        );
      if (a) drawPlay(g, a, now);
      // 배트: 칠 차례이거나 스윙을 보여 주는 중
      // 진짜 스윙 (공에 대고)이 보이는 중이 아니면 연습 스윙
      const real = a?.swing;
      const kr = real ? (now - real.at + SWING_PRE) / SWING_LEN : -1;
      const sw = real && kr >= 0 && kr <= 1.8 ? real : practice.current;
      const k = sw ? (now - sw.at + SWING_PRE) / SWING_LEN : -1;
      const [bAim, bk, bh, bi, off]: [
        number,
        number,
        number,
        number,
        [number, number],
      ] =
        sw && k >= 0 && k <= 1.8
          ? [sw.aim, Math.min(1, k), sw.hand, sw.kind, sw.off]
          : bat
            ? [
                aim,
                -1,
                view.current.batHand,
                // 기다리는 자세: 번트 자세면 배트를 눕혀 댐
                view.current.bunt ? BUNT : PULL,
                [pos.current[0] - gridCol(aim), pos.current[1] - gridRow(aim)],
              ]
            : view.current.oppBat !== null
              ? [
                  MIDDLE,
                  -1,
                  view.current.oppBat,
                  0,
                  // 상대 배트 막대 가운데 (스윙 때와 같게 판정 칸에서 배트 끝 쪽으로 반 칸)
                  [barShift(view.current.oppBat, false), 0],
                ]
              : [-1, -1, 0, 0, NO_OFF];
      // 시험 타자 (영상 그림): 시간으로만 장을 고름 — 기다림(릴리스 기준 내딛기) → 스윙은 그 순간 장에서 이어서 → 마무리에 잠깐 멈춤
      if (BATTER_MODE !== 'none' && (bAim >= 0 || a)) {
        // 스윙은 끝나고 0.3초쯤 마무리 장에 멈춘 뒤 기다리는 장으로
        const HOLD_K = 1.8 + 300 / SWING_LEN;
        const cand = real && kr >= 0 && kr <= HOLD_K ? real : practice.current;
        const kk = cand ? (now - cand.at + SWING_PRE) / SWING_LEN : -1;
        const waitBunt = bAim >= 0 && view.current.bunt;
        let frame: number;
        let bunting: boolean;
        if (cand && kk >= 0 && kk <= HOLD_K) {
          // 스윙 시작 순간의 장·번트 여부를 잠가 두고 끝까지 같은 그림으로
          const vb = videoSwing.current;
          const lock =
            vb && vb.at === cand.at
              ? vb
              : {
                  at: cand.at,
                  bunt: cand.kind === BUNT,
                  start: batterIdleFrame(now, cand.kind === BUNT),
                };
          videoSwing.current = lock;
          bunting = lock.bunt;
          frame = batterSwingFrame(Math.min(kk, 1.8), lock.start, bunting);
        } else {
          bunting = waitBunt;
          frame = batterIdleFrame(now, bunting);
        }
        const body = batterAt(frame, bunting);
        if (body) {
          // 손을 모를 때 (공수 교대 쉼·상대가 아직 안 친 판): 오른손으로 바꾸지 말고 마지막으로 보인 손 그대로
          const hand =
            bAim >= 0
              ? bh
              : (view.current.oppBat ?? a?.swing?.hand ?? lastBatHand.current);
          lastBatHand.current = hand;
          g.save();
          if (hand) {
            g.translate(Math.round(plateAxisX() * 2), 0);
            g.scale(-1, 1);
          }
          // 노리는 칸을 따라 몸을 조금 옮김 (배트가 갈 자리의 절반쯤, 위아래는 더 조금): 좌타는 거울 자리 기준
          let tx = 0;
          let ty = 0;
          if (bAim >= 0) {
            const col = gridCol(bAim) + off[0];
            const row = gridRow(bAim) + off[1];
            const s = batShift(
              MIDDLE,
              (hand ? GRID - 1 - col : col) - 4,
              row - 4
            );
            tx = s.x * BODY_FOLLOW_X;
            ty = s.y * BODY_FOLLOW_Y;
          }
          // 스윙이 끝나 마우스 자리로 돌아갈 때 튀지 않게 부드럽게 따라감 (한동안 안 보였으면 바로 그 자리에: 공수 교대 뒤 앞 자리에서 미끄러져 오지 않게)
          const nb = bodyNudge.current;
          const ease = now - nb.at > 250 ? 1 : 0.25;
          nb.x += (tx - nb.x) * ease;
          nb.y += (ty - nb.y) * ease;
          nb.at = now;
          g.globalAlpha = VIDEO_BATTER_ALPHA;
          g.drawImage(
            body.c,
            body.x + Math.round(nb.x),
            body.y + Math.round(nb.y)
          );
          g.restore();
        }
      }
      if (bAim >= 0 && BATTER_MODE !== 'video') {
        // 칸 그림을 칸 안의 실제 자리만큼 밀어 그림 (손가락·마우스를 그대로 따라오게)
        const s = batShift(bAim, off[0], off[1]);
        // 좌타: 거울 자리의 오른손 배트를 뒤집어 그림
        const b = batAt(bh ? mirrorAim(bAim) : bAim, bk, bi);
        g.save();
        g.translate(Math.round(s.x), Math.round(s.y));
        if (bh) {
          g.translate(Math.round(plateAxisX() * 2), 0);
          g.scale(-1, 1);
        }
        g.drawImage(b.c, b.x, b.y);
        g.restore();
      }
      // 타구 길 작은 구장은 타자 위에
      // 홈런더비는 지도를 늘 (이 라운드에 떨어진 자리와 함께)
      if (a || view.current.derby)
        drawPlayMap(
          g,
          a,
          now,
          view.current.derby ? marks.current : null,
          a?.left ?? view.current.mapLeft
        );
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [bg]);
}
