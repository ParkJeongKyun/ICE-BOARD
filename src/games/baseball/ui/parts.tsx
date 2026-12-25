/*
 * 야구 판 작은 부품: 터치패드 (배트 자리), 조준점, 방금 공 칸, 볼카운트 점
 */
import { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import {
  gridRow,
  gridCol,
  GREEN,
  GRID,
  TAKE,
  aimOf,
  batHandOf,
  BUNT,
  kindOf,
  swingTiming,
  zoneOf,
} from '../rules/baseball';
import { H, W } from '../scene';
import { L } from '../../../app/i18n';
import { C, pixelBox } from '../../../app/theme';
import { CELL_H, MAP, batReach, meterAt } from './common';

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

/**
 * 조준점 (투수): 노린 칸 가운데 점 + 네 귀퉁이 ㄱ자
 * 고를 때는 모서리가 점 둘레에 붙어 있고, 던지기를 누르면 (t0) 모서리가 벌어졌다 모임 (예전 타이밍 막대와 같은 시간표):
 * 점에 꼭 붙을 때 (초록 구간) 누르면 노린 칸 그대로, 색은 딱 맞음 하늘색 · 가까움 노랑 · 멂 빨강
 * 경기장 캔버스 (도트)는 소수 배율로 늘어나 1점 선의 굵기가 들쭉날쭉해서, 화면 픽셀 단위로 덧그림 (늘 대칭·같은 크기)
 * x·y: 노린 칸 가운데 (화면 px), unit: 도트 한 점의 화면 크기 (px)
 */
export function AimMark({
  x,
  y,
  unit,
  t0,
  fire = false,
  perfect = GREEN,
}: {
  x: number;
  y: number;
  unit: number;
  t0: number | null;
  /** 전력투구를 켬: 조준이 불꽃색이 되고 네 모서리에서 불씨가 솟음 */
  fire?: boolean;
  /** 딱 맞음 (하늘색·하얗게)으로 볼 어긋남 (전력투구는 절반) */
  perfect?: number;
}) {
  const box = useRef<HTMLDivElement>(null);
  // 선 굵기: 도트 한 점보다 조금 굵게 (밝은 흙·잔디 위에서도 또렷하게)
  const px = Math.max(3, Math.round(unit * 1.4));
  // 쉴 때 모서리 반폭 (점 가운데에서 모서리까지, 도트 4점쯤), 움직일 때 더 벌어지는 만큼 (도트 8점)
  const rest = px * 4;
  const spread = unit * 8;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const set = (miss: number | null) => {
      // 쉴 때는 점 둘레에 띄워 두고, 움직이는 동안은 딱 맞을 때 점에 닿을 때까지 모임
      const d = miss === null ? rest : px + Math.round(miss * (rest + spread));
      el.style.setProperty('--d', `${d}px`);
      // 점에 가까워지면 팔도 짧아져 겹치지 않음: 딱 맞으면 모서리가 점과 하나로 합쳐짐
      el.style.setProperty('--arm', `${Math.min(px * 3, d)}px`);
      el.dataset.tone =
        miss === null
          ? 'rest'
          : miss < perfect
            ? 'hit'
            : miss < 0.35
              ? 'near'
              : 'far';
    };
    if (t0 === null) return set(null);
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      set(Math.abs(meterAt(t0, performance.now()) - 0.5) * 2);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [t0, rest, spread, perfect]);
  return (
    <Aim
      ref={box}
      aria-hidden
      data-fire={fire}
      style={{
        left: Math.round(x),
        top: Math.round(y),
        ['--px' as string]: `${px}px`,
      }}
    >
      <i className="tl" />
      <i className="tr" />
      <i className="bl" />
      <i className="br" />
      <b />
      {/* 불씨: 네 모서리 바깥에서 하나씩 솟았다 사라짐 (조준 안은 비워 가리지 않게) */}
      {fire &&
        SPARKS.map(([sx, sy, fx, fy, delay, dx], k) => (
          <em
            key={k}
            style={{
              left: `calc(var(--d) * ${sx} + var(--px) * ${fx})`,
              top: `calc(var(--d) * ${sy} + var(--px) * ${fy})`,
              animationDelay: `-${delay}s`,
              ['--dx' as string]: `calc(var(--px) * ${dx})`,
            }}
          />
        ))}
    </Aim>
  );
}

/**
 * 불씨 [모서리 가로·세로 (-1·1: 조준 가운데에서 --d만큼), 거기서 더 옮김 (점 크기 배), 시작 늦춤 (초), 옆으로 흐르는 양]:
 * 모서리마다 둘, 바깥쪽에서 위로 솟으며 노랑 → 주황 → 빨강으로 식어 사라짐
 */
const SPARKS: [number, number, number, number, number, number][] = [
  [-1, -1, 0, -1, 0, -1],
  [-1, -1, -1, 0, 0.5, -1],
  [1, -1, -1, -1, 0.25, 1],
  [1, -1, 0, 0, 0.75, 1],
  [-1, 1, -1, -1, 0.125, -1],
  [-1, 1, 0, 0, 0.625, -1],
  [1, 1, 0, -1, 0.375, 1],
  [1, 1, -1, 0, 0.875, 1],
];
const spark = keyframes`
  0% { transform: translate(0, 0); opacity: 1; background: #ffe48a; }
  50% { opacity: 1; background: #ff8a3c; }
  100% { transform: translate(var(--dx), calc(var(--px) * -4)); opacity: 0; background: #ff4a3c; }
`;

const Aim = styled.div`
  --d: 0px;
  --c: #ffe27a;
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
  /* 딱 맞음: 얼음빛 하늘색 (흰 스트라이크존 선·흙·잔디 어디서나 구별) */
  &[data-tone='hit'] {
    --c: #6fe9ff;
  }
  &[data-tone='near'] {
    --c: #ffe27a;
  }
  &[data-tone='far'] {
    --c: #ff6b78;
  }
  /* 전력투구: 쉴 때·가까울 때는 주황 불꽃, 딱 맞으면 하얗게 달아오름, 멀면 빨강 */
  &[data-fire='true'] {
    --c: #ff8a3c;
    &[data-tone='hit'] {
      --c: #fff3c4;
    }
    &[data-tone='far'] {
      --c: #ff4a3c;
    }
  }
  /* 불씨: 한 점 크기 네모 (도트 그림) */
  em {
    position: absolute;
    width: var(--px);
    height: var(--px);
    opacity: 0;
    animation: ${spark} 1s steps(5) infinite;
  }
  /* 가운데 점 (도트 두 점 크기: 짝수라 가운데에 정확히) */
  b {
    position: absolute;
    left: calc(var(--px) * -1);
    top: calc(var(--px) * -1);
    width: calc(var(--px) * 2);
    height: calc(var(--px) * 2);
    background: var(--c);
  }
  /* 모서리: 가운데에서 같은 거리 (--d)에, 두께 한 점·팔 세 점 */
  i {
    position: absolute;
    width: var(--arm);
    height: var(--arm);
    border: 0 solid var(--c);
  }
  .tl {
    left: calc(var(--d) * -1);
    top: calc(var(--d) * -1);
    border-width: var(--px) 0 0 var(--px);
  }
  .tr {
    left: calc(var(--d) - var(--arm));
    top: calc(var(--d) * -1);
    border-width: var(--px) var(--px) 0 0;
  }
  .bl {
    left: calc(var(--d) * -1);
    top: calc(var(--d) - var(--arm));
    border-width: 0 0 var(--px) var(--px);
  }
  .br {
    left: calc(var(--d) - var(--arm));
    top: calc(var(--d) - var(--arm));
    border-width: 0 var(--px) var(--px) 0;
  }
`;

/**
 * 방금 공 (오른쪽 아래 타구 지도 위 작은 칸, 중계 화면의 스트라이크존처럼): 9×9 칸에 공이 온 칸 (점),
 * 휘두른 배트 막대 (노란 테두리), 아래에 타이밍 (정타 때보다 빠르거나 늦은 ms, 판정과 같은 기준)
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
  const cell = (z: number) => [gridCol(z) * 10, gridRow(z) * CELL_H];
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
        {/* 배트 범위: 큰 화면의 노란 막대와 같게 (가장 옅음 빗맞는 끝 · 옅음 위아래 한 줄 · 진함 배트가 지나는 줄,
            휘두르면 가로 4칸 · 번트는 양쪽 세 칸), 배트가 지나는 줄 (휘두른 막대)은 테두리 */}
        {bat >= 0 &&
          batReach(bat, batHandOf(swing), kindOf(swing) === BUNT).map(
            ({ level, c0, r0, c1, r1 }) => (
              <rect
                key={level}
                x={c0 * 10 + (level === 2 ? 0.9 : 0)}
                y={r0 * CELL_H + (level === 2 ? 0.9 : 0)}
                width={(c1 - c0) * 10 - (level === 2 ? 1.8 : 0)}
                height={(r1 - r0) * CELL_H - (level === 2 ? 1.8 : 0)}
                fill={`rgba(255,226,122,${[0.1, 0.16, 0.38][level]})`}
                stroke={level === 2 ? '#ffe27a' : 'none'}
                strokeWidth="1.4"
              />
            )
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

/**
 * 바뀌는 글 (던지기 ↔ 멈춰 던지기처럼): 모든 글을 같은 자리에 겹쳐 두고 지금 것만 보이게 → 칸 크기가 가장 긴 글에 맞춰
 * 늘 같음 (글이 바뀔 때 단추·옆 칸이 늘었다 줄었다 하지 않게), 읽는 프로그램에는 지금 글만
 */
export function SteadyLabel({
  texts,
  show,
}: {
  texts: string[];
  show: number;
}) {
  return (
    <span style={{ display: 'inline-grid', justifyItems: 'center' }}>
      {texts.map((t, i) => (
        <span
          key={i}
          aria-hidden={i !== show}
          style={{
            gridArea: '1 / 1',
            visibility: i === show ? 'visible' : 'hidden',
            whiteSpace: 'nowrap',
          }}
        >
          {t}
        </span>
      ))}
    </span>
  );
}
