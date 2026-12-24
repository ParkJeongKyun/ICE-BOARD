/*
 * 설정 창 (첫 화면·대전 화면의 [설정]), 세 묶음:
 * - 일반: 언어 (한국어·English), 온라인 이름 (첫 화면에서만), 버그 제보 (GitHub 이슈 양식, 환경·판 기록을 미리 채움)
 * - 소리·진동: 배경 음악 (켜고 끔·크기), 효과음 (야구 타격음), 진동 (지원하는 기기만)
 * - 야구: 투구 궤적, 속도 단위 (km/h·mph)·거리 단위 (m·ft), 타이밍 보정 (직접·재기)
 * 고른 값은 바로 이 브라우저에 저장, 바깥을 누르거나 Esc·X로 닫음
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { loadBuzz, loadTracer, saveBuzz, saveTracer } from '../app/store';
import { loadMusic, loadMusicVol, setMusic, setMusicVol } from '../app/music';
import { loadSfx, saveSfx } from '../app/sfx';
import { useEscape } from '../components/escape';
import {
  setDistUnit,
  setSpeedUnit,
  useDistUnit,
  useSpeedUnit,
} from '../app/units';
import { L, setLang, useLang } from '../app/i18n';
import { TIMING_MAX, setTimingOffset, useTimingOffset } from '../app/timing';
import TimingCheck from './TimingCheck';
import { openBugReport } from '../app/bugReport';
import { IconButton } from '../components/icons';
import { C, backdrop, dialogCard, pixelBox } from '../app/theme';

export default function Settings({
  name,
  onName,
  onClose,
}: {
  /** 온라인 이름 (대전 중에는 바꿀 수 없으니 넘기지 않음) */
  name?: string;
  onName?: (n: string) => void;
  onClose: () => void;
}) {
  const [vibrate, setVibrate] = useState(loadBuzz);
  const [tracer, setTracer] = useState(loadTracer);
  const [music, setMusicOn] = useState(loadMusic);
  const [vol, setVol] = useState(loadMusicVol);
  const [sfx, setSfx] = useState(loadSfx);
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;
  const close = useRef<HTMLButtonElement>(null);
  const lang = useLang();
  const unit = useSpeedUnit();
  const dist = useDistUnit();
  const timing = useTimingOffset();
  const [checking, setChecking] = useState(false);
  const done = useRef(onClose);
  done.current = onClose;
  useEffect(() => close.current?.focus(), []);
  useEscape(() => done.current());

  return (
    <Back onClick={onClose}>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={L('설정', 'Settings')}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>{L('설정', 'Settings')}</h2>
          <IconButton
            icon="close"
            label={L('닫기', 'Close')}
            onClick={onClose}
            ref={close}
          />
        </header>
        <section className="group" aria-label={L('일반', 'General')}>
          <h3>{L('일반', 'General')}</h3>
          <div className="row">
            <span>{L('언어', 'Language')}</span>
            <div className="seg" role="radiogroup" aria-label="Language">
              {(
                [
                  ['ko', '한국어'],
                  ['en', 'English'],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={lang === id}
                  onClick={() => setLang(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          {onName && (
            <label className="row">
              <span>{L('온라인 이름', 'Online name')}</span>
              <input
                value={name ?? ''}
                maxLength={16}
                placeholder={L('이름', 'Name')}
                onChange={(e) => onName(e.target.value)}
              />
            </label>
          )}
          <div className="row">
            <span>{L('버그 제보', 'Report a bug')}</span>
            <button className="mini" onClick={openBugReport}>
              {L('GitHub에 알리기', 'Open on GitHub')}
            </button>
          </div>
        </section>
        <section
          className="group"
          aria-label={L('소리·진동', 'Sound & vibration')}
        >
          <h3>{L('소리·진동', 'Sound & vibration')}</h3>
          <div className="row">
            <span>{L('배경 음악', 'Music')}</span>
            <button
              className="switch"
              role="switch"
              aria-label={L('배경 음악', 'Music')}
              aria-checked={music}
              onClick={() => {
                setMusic(!music);
                setMusicOn(!music);
              }}
            >
              <i className="track" aria-hidden="true">
                <i className="knob" />
              </i>
              {music ? L('켜짐', 'On') : L('꺼짐', 'Off')}
            </button>
            {music && (
              <input
                className="vol"
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={vol}
                aria-label={L('음악 크기', 'Music volume')}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVol(v);
                  setMusicVol(v);
                }}
              />
            )}
          </div>
          <div className="row">
            <span>{L('효과음', 'Sound effects')}</span>
            <button
              className="switch"
              role="switch"
              aria-label={L('효과음', 'Sound effects')}
              aria-checked={sfx}
              onClick={() => {
                saveSfx(!sfx);
                setSfx(!sfx);
              }}
            >
              <i className="track" aria-hidden="true">
                <i className="knob" />
              </i>
              {sfx ? L('켜짐', 'On') : L('꺼짐', 'Off')}
            </button>
          </div>
          <div className="row">
            <span>{L('진동', 'Vibration')}</span>
            {canVibrate ? (
              <button
                className="switch"
                role="switch"
                aria-label={L('진동', 'Vibration')}
                aria-checked={vibrate}
                onClick={() => {
                  saveBuzz(!vibrate);
                  setVibrate(!vibrate);
                }}
              >
                <i className="track" aria-hidden="true">
                  <i className="knob" />
                </i>
                {vibrate ? L('켜짐', 'On') : L('꺼짐', 'Off')}
              </button>
            ) : (
              <small>
                {L(
                  '이 기기는 진동을 지원하지 않아요',
                  "This device doesn't support vibration"
                )}
              </small>
            )}
          </div>
        </section>
        <section className="group" aria-label={L('야구', 'Baseball')}>
          <h3>{L('야구', 'Baseball')}</h3>
          <div className="row">
            <span>{L('투구 궤적', 'Pitch tracer')}</span>
            <button
              className="switch"
              role="switch"
              aria-label={L('야구 투구 궤적', 'Pitch tracer')}
              aria-checked={tracer}
              onClick={() => {
                saveTracer(!tracer);
                setTracer(!tracer);
              }}
            >
              <i className="track" aria-hidden="true">
                <i className="knob" />
              </i>
              {tracer ? L('켜짐', 'On') : L('꺼짐', 'Off')}
            </button>
          </div>
          <div className="row">
            <span>{L('속도 단위', 'Speed unit')}</span>
            <div
              className="seg"
              role="radiogroup"
              aria-label={L('속도 단위', 'Speed unit')}
            >
              {(
                [
                  ['kmh', 'km/h'],
                  ['mph', 'mph'],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={unit === id}
                  onClick={() => setSpeedUnit(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className="row">
            <span>{L('거리 단위', 'Distance unit')}</span>
            <div
              className="seg"
              role="radiogroup"
              aria-label={L('거리 단위', 'Distance unit')}
            >
              {(
                [
                  ['m', 'm'],
                  ['ft', 'ft'],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={dist === id}
                  onClick={() => setDistUnit(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
          <div className="row timing">
            <span>{L('타이밍 보정', 'Timing offset')}</span>
            <input
              className="vol"
              type="range"
              min={-TIMING_MAX}
              max={TIMING_MAX}
              step={5}
              value={timing}
              aria-label={L('타이밍 보정', 'Timing offset')}
              aria-valuetext={`${timing}ms`}
              onChange={(e) => setTimingOffset(Number(e.target.value))}
            />
            <b>{`${timing > 0 ? '+' : ''}${timing}ms`}</b>
            <button className="mini" onClick={() => setChecking(true)}>
              {L('재기', 'Measure')}
            </button>
          </div>
          <small className="hint">
            {L(
              '늘 늦게 맞는다면 +쪽으로. [재기]로 기기에 맞게 재 줘요.',
              'Hits always late? Move toward +. [Measure] finds it for your device.'
            )}
          </small>
        </section>
      </div>
      {checking && (
        <TimingCheck
          onApply={setTimingOffset}
          onClose={() => setChecking(false)}
        />
      )}
    </Back>
  );
}

const Back = styled.div`
  ${backdrop}

  .card {
    display: flex;
    flex-direction: column;
    gap: 1em;
    width: min(22rem, 100%);
    /* 작은 화면에서는 창 안에서 넘겨 봄 (묶음이 늘어 창이 화면보다 길어질 때) */
    max-height: calc(100dvh - 2rem);
    overflow-y: auto;
    padding: 1.1em 1.2em 1em;
    ${dialogCard}
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  /* 언어: 둘 중 하나 */
  .seg {
    display: flex;
    gap: 4px;
    button {
      min-height: 36px;
      padding: 0 0.8em;
      border: 0;
      font: inherit;
      cursor: pointer;
      color: ${C.sub};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
    button[aria-checked='true'] {
      color: ${C.ice};
      ${pixelBox(C.accent)}
    }
  }
  h2 {
    margin: 0;
    font-size: 1.1em;
    color: ${C.ice};
  }
  /* 묶음 (일반·소리·야구): 작은 머리말 아래 줄들 */
  .group {
    display: flex;
    flex-direction: column;
    gap: 0.8em;
    padding-top: 0.8em;
    border-top: 1px solid ${C.line};
  }
  .group:first-of-type {
    padding-top: 0;
    border-top: 0;
  }
  h3 {
    margin: 0;
    font-size: 0.78em;
    font-weight: 400;
    letter-spacing: 0.05em;
    color: ${C.ice};
  }
  .row {
    display: flex;
    /* 좁은 화면에서 영어처럼 글이 길면 다음 줄로 (막대가 손잡이만 남을 만큼 줄지 않게) */
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5em 0.8em;
    font-size: 0.9em;
    color: ${C.sub};
    /* 이름 칸 너비를 같게 (조절 칸이 줄마다 같은 자리에서 시작) */
    > span {
      min-width: 6.5em;
    }
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 0.5em 0.7em;
    border: 0;
    font: inherit;
    color: ${C.text};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
  }
  /* 켜고 끄는 단추: 칸 안 네모가 오른쪽 (켜짐)·왼쪽 (꺼짐) */
  /* 음악 크기: 도트 막대 */
  .vol {
    flex: 1;
    min-width: 7em;
    accent-color: ${C.accent};
  }
  .switch {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.6em;
    white-space: nowrap;
    min-height: 44px;
    padding: 0 0.2em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    background: none;
  }
  .track {
    position: relative;
    flex-shrink: 0;
    width: 2.8em;
    height: 1.4em;
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
  }
  .knob {
    position: absolute;
    top: 0.2em;
    left: 0.2em;
    width: 1em;
    height: 1em;
    background: ${C.faint};
    transition: left 0.12s steps(3);
  }
  .switch[aria-checked='true'] {
    color: ${C.ice};
    .track {
      background: #15305a;
      ${pixelBox(C.accent)}
    }
    .knob {
      left: 1.6em;
      background: ${C.ice};
    }
  }
  small {
    color: ${C.faint};
  }
  .timing b {
    min-width: 3.6em;
    font-weight: normal;
    text-align: right;
    color: ${C.ice};
    font-variant-numeric: tabular-nums;
  }
  .mini {
    min-height: 32px;
    padding: 0 0.7em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.ice};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
  }
  .hint {
    margin-top: -0.6em;
    font-size: 0.75em;
  }
`;
