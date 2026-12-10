/*
 * 야구 판 작은 부품: 터치패드 (배트 자리), 투구 타이밍 막대, 방금 공 칸, 볼카운트 점
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import {
  GREEN,
  GRID,
  TAKE,
  aimOf,
  BUNT,
  kindOf,
  swingTiming,
  zoneOf,
} from '../rules/baseball';
import { H, W } from '../scene';
import { L } from '../../../app/i18n';
import { C, pixelBox } from '../../../app/theme';
import { CELL_H, MAP, meterAt } from './common';

/** 터치패드에서 배트 한 칸을 옮기는 손가락 거리 (px, 천천히 끌 때) */
export const PAD_PX = 16;

/**
 * 배트 자리 터치패드 (휴대폰): 노트북 터치패드처럼 손가락을 끈 만큼 배트가 미끄러지듯 움직임
 * 빠르게 밀면 더 멀리 (가속), 손을 뗐다가 다시 끌면 그 자리에서 이어서. 패드 어디를 눌러도 됨
 */
export function TouchPad({
  name,
  onSlide,
}: {
  name: string;
  /** 옮길 만큼 (칸 단위, 실수) */
  onSlide: (dx: number, dy: number) => void;
}) {
  const pad = useRef<HTMLDivElement>(null);
  /** 손가락 자리 (패드 안 px, 떼면 null): 빛으로 보임 */
  const [dot, setDot] = useState<[number, number] | null>(null);
  const st = useRef<{ id: number; x: number; y: number; t: number } | null>(
    null
  );
  const slideRef = useRef(onSlide);
  slideRef.current = onSlide;
  const local = (e: React.PointerEvent): [number, number] => {
    const r = pad.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const stop = () => {
    st.current = null;
    setDot(null);
  };
  return (
    <div
      ref={pad}
      className="pad"
      role="group"
      aria-label={name}
      onPointerDown={(e) => {
        e.preventDefault();
        // 손가락이 패드 밖으로 나가도 계속 받음 (만든 이벤트 등 잡을 수 없는 포인터면 그냥 둠)
        try {
          pad.current?.setPointerCapture(e.pointerId);
        } catch {
          /* 무시 */
        }
        st.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          t: e.timeStamp,
        };
        setDot(local(e));
      }}
      onPointerMove={(e) => {
        const s = st.current;
        if (!s || s.id !== e.pointerId) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        // 빠르게 밀수록 더 멀리 (터치패드 가속): 천천히는 한 칸에 PAD_PX, 빠르면 최대 2.5배
        const speed = Math.hypot(dx, dy) / Math.max(1, e.timeStamp - s.t);
        const gain = 1 + Math.min(1.5, Math.max(0, speed - 0.25) * 1.2);
        if (dx || dy)
          slideRef.current((dx * gain) / PAD_PX, (dy * gain) / PAD_PX);
        st.current = { ...s, x: e.clientX, y: e.clientY, t: e.timeStamp };
        setDot(local(e));
      }}
      onPointerUp={(e) => st.current?.id === e.pointerId && stop()}
      onPointerCancel={(e) => st.current?.id === e.pointerId && stop()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <b
        className="dot"
        data-on={dot !== null}
        style={
          dot
            ? {
                transform: `translate(${dot[0].toFixed(1)}px, ${dot[1].toFixed(1)}px)`,
              }
            : undefined
        }
      />
    </div>
  );
}

/** 투구 타이밍 막대: 표시가 좌우로 오가고 가운데 (초록)에서 멈추면 노린 곳 그대로 */
export function PitchMeter({ t0 }: { t0: number }) {
  const mark = useRef<HTMLElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (mark.current)
        mark.current.style.left = `${meterAt(t0, performance.now()) * 100}%`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [t0]);
  return (
    <Meter aria-hidden>
      <span className="sweet" />
      <i ref={mark} />
    </Meter>
  );
}

export const Meter = styled.div`
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 9%;
  height: 14px;
  background: linear-gradient(
    90deg,
    #ff6b78 0%,
    #ffd36b 28%,
    #5fd39a ${50 - GREEN * 50}%,
    #5fd39a ${50 + GREEN * 50}%,
    #ffd36b 72%,
    #ff6b78 100%
  );
  box-shadow:
    0 0 0 2px #0b1f3a,
    0 0 0 4px #c4ebff;
  pointer-events: none;
  i {
    position: absolute;
    top: -6px;
    width: 4px;
    height: 26px;
    margin-left: -2px;
    background: #ffffff;
    box-shadow: 0 0 0 2px #0b1f3a;
  }
`;

/**
 * 방금 공 (오른쪽 아래 타구 지도 위 작은 칸, 중계 화면의 스트라이크존처럼): 9×9 칸에 공이 온 칸 (점),
 * 휘두른 배트 칸 (노란 테두리), 아래에 타이밍 (정타 때보다 빠르거나 늦은 ms, 판정과 같은 기준)
 */
export function LastPitch({
  left,
  pitch,
  swing,
  missed,
}: {
  /** 왼쪽 아래에 (좌타자일 때) */
  left: boolean;
  pitch: number;
  swing: number;
  /** 휘둘렀는데 못 맞힘 (헛스윙): 타이밍·자리 중 무엇이 빗나갔는지 함께 */
  missed: boolean;
}) {
  const zone = zoneOf(pitch);
  const t = swingTiming(pitch, swing);
  const bat = swing === TAKE ? -1 : aimOf(swing);
  const timing = !t
    ? L('지켜봄', 'Taken')
    : kindOf(swing) === BUNT
      ? L('번트', 'Bunt')
      : t.grade === 0
        ? L('타이밍 딱 맞음', 'On time')
        : t.late > 0
          ? L(`${Math.round(t.late)}ms 늦음`, `${Math.round(t.late)}ms late`)
          : L(
              `${Math.round(-t.late)}ms 빠름`,
              `${Math.round(-t.late)}ms early`
            );
  // 헛스윙: 타이밍이 범위 밖이면 타이밍, 아니면 배트 자리 (위아래·좌우 세 칸 넘게)가 빗나간 것
  const why = !missed
    ? null
    : t && t.grade === 3
      ? L('헛스윙 · 타이밍이 빗나감', 'Miss · timing')
      : L('헛스윙 · 배트 위치가 빗나감', 'Miss · bat position');
  const label = why ? `${timing} · ${why}` : timing;
  // 큰 화면의 칸과 같은 비율 (실제 스트라이크존처럼 세로로 긴 칸): 칸 너비 10, 높이 CELL_H
  const cell = (z: number) => [(z % GRID) * 10, Math.floor(z / GRID) * CELL_H];
  const [bx, by] = cell(zone);
  const lines = Array.from({ length: GRID + 1 }, (_, k) => k);
  return (
    <LastBox
      $left={left}
      aria-label={L(`방금 공: ${label}`, `Last pitch: ${label}`)}
    >
      <svg viewBox={`-1 -1 92 ${GRID * CELL_H + 2}`} aria-hidden>
        {/* 9×9 칸 전체 (바깥 볼 두 겹은 옅게), 가운데 5×5 스트라이크존은 진하게: 큰 화면과 같은 모양 */}
        <rect
          x="0"
          y="0"
          width="90"
          height={GRID * CELL_H}
          fill="rgba(200,240,255,0.08)"
        />
        {lines.map((k) => (
          <g key={k} stroke="rgba(235,248,255,0.22)" strokeWidth="0.6">
            <line x1={k * 10} y1="0" x2={k * 10} y2={GRID * CELL_H} />
            <line x1="0" y1={k * CELL_H} x2="90" y2={k * CELL_H} />
          </g>
        ))}
        <rect
          x="20"
          y={2 * CELL_H}
          width="50"
          height={5 * CELL_H}
          fill="rgba(200,240,255,0.1)"
          stroke="rgba(235,248,255,0.85)"
          strokeWidth="1.3"
        />
        {/* 배트 범위: 큰 화면의 배트와 같게 (가장 옅음 빗맞는 끝 두 칸 · 옅음 한 칸 · 진함 배트가 지나는 줄), 휘두른 칸은 테두리 */}
        {bat >= 0 &&
          (
            [
              [2, 2, 0.1],
              [1, 1, 0.16],
              [0, 1, 0.38],
            ] as const
          ).map(([dr, dc, a]) => {
            const c = bat % GRID;
            const r = Math.floor(bat / GRID);
            const c0 = Math.max(0, c - dc);
            const r0 = Math.max(0, r - dr);
            const c1 = Math.min(GRID, c + dc + 1);
            const r1 = Math.min(GRID, r + dr + 1);
            return (
              <rect
                key={`${dr}${dc}`}
                x={c0 * 10}
                y={r0 * CELL_H}
                width={(c1 - c0) * 10}
                height={(r1 - r0) * CELL_H}
                fill={`rgba(255,226,122,${a})`}
              />
            );
          })}
        {bat >= 0 && (
          <rect
            x={cell(bat)[0] + 0.9}
            y={cell(bat)[1] + 0.9}
            width="8.2"
            height={CELL_H - 1.8}
            fill="none"
            stroke="#ffe27a"
            strokeWidth="1.8"
          />
        )}
        <circle
          cx={bx + 5}
          cy={by + CELL_H / 2}
          r="4"
          fill="#ffffff"
          stroke="#0b1f3a"
          strokeWidth="1.3"
        />
      </svg>
      <figcaption data-on={!missed && t?.grade === 0}>
        {timing}
        {why && <small>{why}</small>}
      </figcaption>
    </LastBox>
  );
}

export function Dots({
  label,
  n,
  of,
  tone,
}: {
  label: string;
  n: number;
  of: number;
  tone: string;
}) {
  return (
    <span className="dots" data-tone={tone} aria-label={`${label} ${n}`}>
      <small>{label}</small>
      {Array.from({ length: of }, (_, k) => (
        <i key={k} data-on={k < n} />
      ))}
    </span>
  );
}

/** 구속 표시 (중계 화면처럼 판 오른쪽 위, 잠깐 떴다 사라짐) */
/** 방금 공 칸: 타구 지도 (캔버스 아래 구석 MAP)와 같은 너비로 바로 위에, 타자 반대쪽 (우타 오른쪽 · 좌타 왼쪽) */
export const LastBox = styled.figure<{ $left: boolean }>`
  position: absolute;
  /* 구속 표시 (SpeedTag)와 같은 때에 떴다가 사라짐 */
  animation: lastIn 3.2s steps(8) forwards;
  @keyframes lastIn {
    0% {
      opacity: 0;
    }
    8%,
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  display: flex;
  align-items: center;
  margin: 0;
  ${(p) => (p.$left ? 'left' : 'right')}: ${(3 / W) * 100}%;
  bottom: ${((MAP.h + 3 + 3) / H) * 100}%;
  width: ${(MAP.w / W) * 100}%;
  background: rgba(8, 19, 41, 0.82);
  ${pixelBox(C.line)}
  pointer-events: none;
  /* 칸 그림과 타이밍 글을 옆으로 (위 구속 표시와 겹치지 않게 낮게) */
  svg {
    display: block;
    flex: none;
    width: 44%;
    height: auto;
  }
  figcaption {
    flex: 1;
    padding: 0 0.2em;
    font-size: 0.7em;
    line-height: 1.25;
    text-align: center;
    word-break: keep-all;
    color: ${C.sub};
  }
  figcaption[data-on='true'] {
    color: #ffe27a;
  }
  figcaption small {
    display: block;
    font-size: 0.85em;
    color: #ff9aa4;
  }
`;
