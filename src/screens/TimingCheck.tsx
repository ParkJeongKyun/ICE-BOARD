/*
 * 타이밍 보정 재기 (설정 → 타이밍 보정 → [재기]): 일정하게 지나가는 표시가 가운데 선에 닿을 때마다 누름
 * 누른 때와 실제로 닿은 때의 차이를 모아 가운데값 (튀는 몇 번에 휘둘리지 않게)을 보정으로 권함
 * 처음 두 번은 손을 푸는 셈 치고 빼고, 들쭉날쭉하면 (가운데 절반의 폭이 넓으면) 다시 재자고 함
 * 판정과 같은 시각 (pressedAt: 실제 입력 시각·화면 지연 보정)으로 재서, 잰 값을 그대로 보정에 쓰면 됨
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { useEscape } from '../components/escape';
import { L } from '../app/i18n';
import { Button, C, backdrop, dialogCard, pixelBox } from '../app/theme';
import { TIMING_MAX, pressedAt } from '../app/timing';

/** 표시가 왼쪽 끝에서 오른쪽 끝까지 가는 시간 (ms): 가운데 선에 닿는 때가 이만큼마다 */
const PERIOD = 1000;
/** 손 풀기 (빼는 누름 수) · 재는 누름 수 */
const WARMUP = 2;
const COUNT = 10;
/** 가운데 절반 (사분위 범위)이 이보다 넓으면 들쭉날쭉: 다시 재기 */
const STEADY_MS = 70;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quart = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};

export default function TimingCheck({
  onApply,
  onClose,
}: {
  onApply: (ms: number) => void;
  onClose: () => void;
}) {
  const [t0, setT0] = useState(() => performance.now());
  const [taps, setTaps] = useState<number[]>([]);
  const mark = useRef<HTMLElement>(null);
  const area = useRef<HTMLDivElement>(null);
  useEscape(onClose);

  const done = taps.length >= WARMUP + COUNT;
  const used = taps.slice(WARMUP);
  const result = done ? Math.round(median(used) / 5) * 5 : null;
  const steady = done && quart(used, 0.75) - quart(used, 0.25) <= STEADY_MS;
  const clamped =
    result === null ? 0 : Math.max(-TIMING_MAX, Math.min(TIMING_MAX, result));

  // 표시: 왼쪽 → 오른쪽으로 일정하게 (가운데 선에 닿는 때는 t0 + PERIOD × (k + 0.5))
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const p = (((performance.now() - t0) % PERIOD) + PERIOD) % PERIOD;
      if (mark.current) mark.current.style.left = `${(p / PERIOD) * 100}%`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [t0]);
  useEffect(() => area.current?.focus(), []);

  /** 누름 하나: 가장 가까운 가운데 선에 닿는 때와의 차이 (ms, + 늦음) */
  const press = (e: { timeStamp: number }) => {
    if (done) return;
    const t = pressedAt(e) - t0 - PERIOD / 2;
    const d = t - Math.round(t / PERIOD) * PERIOD;
    setTaps((xs) => [...xs, d]);
  };
  const again = () => {
    setTaps([]);
    setT0(performance.now());
    area.current?.focus();
  };

  const ms = (v: number) => `${v > 0 ? '+' : ''}${v}ms`;
  return (
    <Back onClick={(e) => e.stopPropagation()}>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={L('타이밍 보정 재기', 'Measure timing offset')}
      >
        <h2>{L('타이밍 보정 재기', 'Measure timing offset')}</h2>
        <p>
          {L(
            '움직이는 표시가 가운데 선에 닿을 때마다 누르세요. 아래 칸을 톡 누르거나 Space를 눌러요.',
            'Press each time the moving mark touches the center line: tap the box below or press Space.'
          )}
        </p>
        <div
          ref={area}
          className="area"
          tabIndex={0}
          role="button"
          aria-label={L('여기를 누르기', 'Press here')}
          onPointerDown={(e) => {
            e.preventDefault();
            press(e);
          }}
          onKeyDown={(e) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault();
            if (!e.repeat) press(e);
          }}
        >
          <div className="bar">
            <i className="line" />
            <i ref={mark} className="mark" />
          </div>
          <span className="count">
            {done
              ? L('다 쟀어요', 'Done')
              : taps.length < WARMUP
                ? L(
                    `손 풀기 ${taps.length + 1}/${WARMUP}`,
                    `Warm-up ${taps.length + 1}/${WARMUP}`
                  )
                : `${taps.length - WARMUP + 1}/${COUNT}`}
          </span>
        </div>
        {done && (
          <p className="result" role="status">
            {steady
              ? L(
                  `평균 ${ms(result!)} ${result! > 0 ? '늦게' : result! < 0 ? '일찍' : ''} 눌렀어요. 보정을 ${ms(clamped)}로 할까요?`,
                  `You pressed ${ms(result!)} on average. Set the offset to ${ms(clamped)}?`
                )
              : L(
                  '누른 때가 들쭉날쭉해요. 표시를 보며 다시 재 볼까요?',
                  'Your presses were uneven. Try again while watching the mark?'
                )}
          </p>
        )}
        <div className="row">
          <Button onClick={onClose}>{L('닫기', 'Close')}</Button>
          <Button onClick={again}>{L('다시', 'Again')}</Button>
          <Button
            $tone="ice"
            disabled={!done || !steady}
            onClick={() => {
              onApply(clamped);
              onClose();
            }}
          >
            {L('적용', 'Apply')}
          </Button>
        </div>
      </div>
    </Back>
  );
}

const Back = styled.div`
  ${backdrop}
  z-index: 70;

  .card {
    display: flex;
    flex-direction: column;
    gap: 0.8em;
    width: min(24rem, 100%);
    padding: 1.1em 1.2em 1em;
    ${dialogCard}
  }
  h2 {
    margin: 0;
    font-size: 1.1em;
    color: ${C.ice};
  }
  p {
    margin: 0;
    font-size: 0.9em;
    line-height: 1.5;
    color: ${C.sub};
  }
  .result {
    color: ${C.text};
  }
  .area {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.7em;
    padding: 1.4em 1em 1em;
    cursor: pointer;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    outline: none;
  }
  .area:focus-visible {
    ${pixelBox(C.accent)}
  }
  .bar {
    position: relative;
    width: 100%;
    height: 14px;
    background: #1a3156;
  }
  .line {
    position: absolute;
    left: 50%;
    top: -6px;
    bottom: -6px;
    width: 2px;
    margin-left: -1px;
    background: #5fd39a;
  }
  .mark {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 4px;
    margin-left: -2px;
    background: #ffffff;
  }
  .count {
    font-size: 0.85em;
    color: ${C.faint};
  }
  .row {
    display: flex;
    gap: 0.5em;
    > * {
      flex: 1;
    }
  }
`;
