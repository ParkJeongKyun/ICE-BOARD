/*
 * 야구 선수 고르기 창 (게임을 시작할 때): 투수 미리 보기 (공 날리기 포함) · 투구 폼 · 손 · 구종
 */
import { useContext, useEffect, useRef, useState } from 'react';
import {
  MIDDLE,
  PITCH_NAMES,
  BASE_PITCH,
  validPitches,
  pitchKmh,
  pitchMove,
  SLOT_NAMES,
  SPEEDS,
  MAX_EFFORT,
  kmhOf,
  derbyPitch,
} from '../rules/baseball';
import { speedLabel, speedOf, useSpeedUnit } from '../../../app/units';
import { L } from '../../../app/i18n';
import { Button } from '../../../app/theme';
import { BpPick, Player } from './common';
import { PITCH_GROUPS, PITCH_NOTE, SLOT_EN, SLOT_NOTE, TYPE_EN } from './text';
import { Setup } from './setupStyles';
import { PitcherPreview } from './PitcherPreview';
import { LeaveContext } from '../../../match/leave';

/**
 * 판을 시작할 때 내 선수 고르기: 투구 손·투구 폼·타격 손, 구종 5가지 중 3가지
 * 홈런더비 (bp가 있으면)는 타격 손과 배팅볼 투수 (구종 포심·이퓨스볼, 투구 폼)
 */
export function PlayerSetup({
  first,
  bp: firstBp,
  bpLocked = false,
  onDone,
}: {
  first: Player;
  bp?: BpPick;
  /** 배팅볼 투수를 바꿀 수 없음 (홈런더비 1대1: 두 사람이 같은 투수, 보여 주기만) */
  bpLocked?: boolean;
  onDone: (p: Player, bp?: BpPick) => void;
}) {
  /** 대전 화면의 나가기 (이 창이 화면을 덮으니 창 안에도 둠) */
  const leave = useContext(LeaveContext);
  const [p, setP] = useState(first);
  const batOnly = !!firstBp;
  const [bpPick, setBp] = useState<BpPick>(firstBp ?? { kind: 0, slot: 0 });
  // 바꿀 수 없으면 늘 받은 값 (창을 연 뒤에 정해져도 바로 따라감)
  const bp = bpLocked && firstBp ? firstBp : bpPick;
  /** 배팅볼 구속 범위 (km/h, 가장 느린·빠른 단계: 배팅볼엔 전력투구가 없음) */
  const bpKmh = [0, MAX_EFFORT - 1].map((v) =>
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
    pick: (v: number) => void,
    locked = false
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
            disabled={locked}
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
          {leave && (
            <Button
              $tone="ghost"
              className="leave"
              onClick={leave}
              aria-label={L('나가기', 'Leave')}
            >
              ←
            </Button>
          )}
          <small>PLAYER</small>
          <h2>{L('내 선수', 'Your player')}</h2>
          <p>
            {batOnly && bpLocked
              ? L(
                  '좌타·우타를 골라요. 배팅볼 투수는 둘이 같아요',
                  'Pick your side of the plate. You both face the same BP pitcher'
                )
              : batOnly
                ? L(
                    '좌타·우타와 배팅볼 투수를 골라요',
                    'Pick your side of the plate and your BP pitcher'
                  )
                : L(
                    '던지고 칠 내 선수를 골라요',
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
                    disabled={batOnly && bpLocked}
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
                  L('구종', 'Pitch'),
                  bp.kind,
                  [L('포심', 'Four-seam'), L('이퓨스볼', 'Eephus')],
                  (v) => setBp({ ...bp, kind: v }),
                  bpLocked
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
                      `${PITCH_NAMES[BASE_PITCH]}(기본, 늘 포함)`,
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
                `구종을 ${2 - others.length}가지 더 골라 주세요`,
                `Pick ${2 - others.length} more pitch${others.length === 1 ? '' : 'es'}`
              )}
        </Button>
      </div>
    </Setup>
  );
}
