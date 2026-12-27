/*
 * 슬래시 서바이벌 (발도술, 혼자 하기) 화면: 위 점수·웨이브·최다 콤보·최고 점수, 가운데 캔버스 하나 (틀은 테트리스 화면 것을 같이 씀)
 * - 손가락: 아무 데나 끌었다 놓으면 그쪽으로 돌진 (끈 만큼 멀리), 끌다가 처음 자리로 돌아와 놓으면 취소
 *   끌지 않고 톡 누르면 그 자리로 달려감
 * - 마우스: 누르고 있으면 겨눔, 놓으면 그 자리로 돌진. 오른쪽 단추는 누른 자리로 달려감 (누른 채 끌면 따라감)
 * - 키보드: 방향키·WASD로 겨누고 Space로 돌진, P·Esc 일시정지
 * - 겨누는 동안은 잠깐 느려지고, 손을 떼고 가만히 있으면 칼을 넣음
 * - 웨이브를 넘기면 강화 셋 가운데 하나를 고르는 창 (숫자 키 1~3으로도), 고를 때까지 판이 멈춤
 * - 화면을 떠나면 (다른 앱) 저절로 일시정지, 최고 점수는 이 브라우저에 기억
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { L } from '../../app/i18n';
import { loadSlashBest, saveSlashBest } from '../../app/store';
import { hurtSound, sheatheSound, slashSound } from '../../app/sfx';
import { Button, PHONE, PHONE_Q } from '../../app/theme';
import { useBanner } from '../../components/Banner';
import { useConfirm } from '../../components/Confirm';
import { useFitScale } from '../../engine/boardKit';
import { buzz } from '../../engine/pixel';
import { track } from '../../net/telemetry';
import Rules from '../../screens/Rules';
import Settings from '../../screens/Settings';
import { Over, Stats, Top, Wrap } from '../tetris/styles';
import { BREAK_GAP, ZOOM, draw, newLook, react, type Look } from './draw';
import {
  UPGRADES,
  UP_MAX,
  choose,
  dash,
  dashTo,
  move,
  newSlash,
  step,
  type Slash,
} from './rules';
import { upgradeText } from './upgrades';

/** 판 크기: 넓은 화면은 가로로, 휴대폰은 세로로 */
const WIDE = { w: 320, h: 208 };
const TALL = { w: 184, h: 300 };
/** 끈 거리 → 돌진 거리 (조금만 끌어도 멀리) */
const PULL = 1.7;
/** 이만큼 (화면 px)도 안 끌었으면 돌진하지 않음 */
const TAP = 12;
/** 손가락: 한 번도 TAP 넘게 끌지 않고 이 시간 (ms) 안에 떼면 톡 누른 것 (그 자리로 달려감) */
const TAP_MS = 300;
/** 오른쪽 단추를 누른 채 끌 때 갈 자리를 다시 정하는 간격 (ms) */
const STEER = 60;
/** 웨이브를 넘긴 뒤 강화 창이 뜰 때까지 (ms): 마지막 적이 깨지는 모습을 보여 줌 */
const PICK_MS = 800;
/** 쓰러진 뒤 결과 창이 뜰 때까지 (ms): 구르며 날아가 눕는 동안 */
const FALL_MS = 900;

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
};

type Aim = {
  id: number;
  mouse: boolean;
  x0: number;
  y0: number;
  x: number;
  y: number;
  /** 누른 때·한 번이라도 TAP 넘게 끌었는지 (손가락: 톡 누른 것과 끌다 만 것을 가림) */
  t0: number;
  far: boolean;
};

/** 겨누는 동안 느려지는 정도: 0.6초 동안 0.3배, 그 뒤 1.4초까지 제 속도로 */
const slowing = (ms: number) =>
  ms < 600 ? 0.3 : Math.min(1, 0.3 + ((ms - 600) / 800) * 0.7);

const seed = () => Math.floor(Math.random() * 2 ** 31);

/** 강화 카드: 이름·설명·단계 (넓은 화면은 옆으로, 휴대폰은 아래로) */
const Cards = styled.div`
  display: flex;
  justify-content: center;
  gap: 0.6em;
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4em;
    width: 10.5em;
    padding: 0.8em 0.5em;
    line-height: 1.35;
    white-space: normal;
  }
  small {
    font-size: 0.78em;
    opacity: 0.8;
  }
  .pips {
    font-size: 0.7em;
    letter-spacing: 0.25em;
    opacity: 0.65;
  }
  ${PHONE} {
    flex-direction: column;
    button {
      width: 15em;
      padding: 0.6em 0.5em;
    }
  }
`;

/** 이번 판에 고른 강화 (이름 ×횟수) */
const taken = (s: Slash) =>
  UPGRADES.filter((u) => s.ups[u])
    .map((u) => upgradeText(u).name + (s.ups[u] > 1 ? ` ×${s.ups[u]}` : ''))
    .join(' · ');

export default function SlashGame({ onExit }: { onExit: () => void }) {
  const [size] = useState(() => (matchMedia(PHONE_Q).matches ? TALL : WIDE));
  const phone = size === TALL;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useFitScale(size.w, size.h, wrap, true);
  const [first] = useState(() => newSlash(size.w, size.h, seed()));
  const game = useRef<Slash>(first);
  const look = useRef<Look | null>(null);
  const [, redraw] = useState(0);
  const [best, setBest] = useState(loadSlashBest);
  /** 이번 판을 시작할 때의 최고 점수 (같은 점수는 새 기록이 아님) */
  const bestAtStart = useRef(best);
  const [rules, setRules] = useState(false);
  const [settings, setSettings] = useState(false);
  const [dialog, ask] = useConfirm();
  /** 처음엔 조작법 창을 띄우고 멈춰 있음 */
  const [intro, setIntro] = useState(true);
  const [paused, setPaused] = useState(false);
  /** 강화를 고르는 창이 떠 있음 */
  const [picking, setPicking] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused || intro || rules || settings || picking;
  const introRef = useRef(true);
  introRef.current = intro;
  /** 쓰러지는 모습을 보여 준 뒤에 결과 창을 띄움 */
  const [fallen, setFallen] = useState(false);
  /** 결과 창이 뜬 직후 잠깐은 [다시 하기]를 막음 (연타하던 손이 결과를 못 보고 넘기지 않게) */
  const [again, setAgain] = useState(false);
  const againRef = useRef<HTMLButtonElement>(null);
  const [banner, say, hush] = useBanner();
  const aim = useRef<Aim | null>(null);
  const keys = useRef(new Set<string>());
  /** 겨누기 시작한 때 (느려지는 시간 재기), 안 겨누면 0 */
  const aimAt = useRef(0);
  /** 마지막으로 갈 자리를 정한 때 (오른쪽 단추) */
  const steered = useRef(0);

  const letGo = () => {
    aim.current = null;
    keys.current.clear();
  };

  /** 강화 창에서 k번째를 고름 (창이 안 떠 있거나 없는 번호면 false) */
  const pick = (k: number) => {
    if (!picking || paused || !choose(game.current, k)) return false;
    setPicking(false);
    return true;
  };
  const pickRef = useRef(pick);
  pickRef.current = pick;

  /** 지금 겨누는 쪽과 거리 (판의 점), 안 겨누거나 너무 짧게 끌었으면 null */
  const aimed = useCallback(() => {
    const a = aim.current;
    const cv = canvas.current;
    if (a && cv) {
      const r = cv.getBoundingClientRect();
      const k = r.width / size.w;
      if (a.mouse) {
        const { x, y } = game.current.hero;
        const dx = (a.x - r.left) / k - x;
        // 마우스는 발이 아니라 몸을 겨누게 조금 아래로
        const dy = (a.y - r.top) / k + 6 - y;
        return { dx, dy, len: Math.hypot(dx, dy) };
      }
      const dx = a.x - a.x0;
      const dy = a.y - a.y0;
      const d = Math.hypot(dx, dy);
      return d < TAP ? null : { dx, dy, len: (d / k) * PULL };
    }
    let dx = 0;
    let dy = 0;
    for (const c of keys.current) {
      dx += KEYS[c][0];
      dy += KEYS[c][1];
    }
    return dx || dy ? { dx, dy, len: game.current.stat.dash } : null;
  }, [size]);

  const go = useCallback((d: { dx: number; dy: number; len: number }) => {
    if (dash(game.current, d.dx, d.dy, d.len)) aimAt.current = 0;
  }, []);

  const restart = () => {
    track('game_start', { game: 'slash', play: 'solo' });
    bestAtStart.current = loadSlashBest();
    game.current = newSlash(size.w, size.h, seed());
    look.current = newLook(size.w, size.h);
    letGo();
    hush();
    setFallen(false);
    setPicking(false);
    setAgain(false);
    setPaused(false);
    redraw((v) => v + 1);
  };

  // 시간 흐름 + 그리기
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    look.current ??= newLook(size.w, size.h);
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      const s = game.current;
      const lk = look.current!;
      const a = aimed();
      if (!pausedRef.current && !s.over) {
        const aiming = !!a;
        if (!aiming) aimAt.current = 0;
        else if (!aimAt.current) aimAt.current = now;
        if (now >= lk.freeze)
          step(
            s,
            dt *
              (aiming && s.hero.st !== 'dash'
                ? slowing(now - aimAt.current)
                : 1),
            aiming
          );
        // 시작하면 판 밖에서 달려 들어옴
        lk.enter ||= now;
        const list = s.ev.splice(0);
        for (const e of list) {
          react(lk, s, e, now, (n) => L(`${n}콤보`, `${n} combo`));
          if (e.t === 'dash') slashSound();
          else if (e.t === 'slash' && e.n) buzz(12);
          else if (e.t === 'break') {
            const n = e.foes.length;
            sheatheSound(n, Math.min(BREAK_GAP, 520 / n) / 1000);
            buzz(Math.min(60, 20 + n * 5));
          } else if (e.t === 'hurt') {
            hurtSound();
            buzz(70);
          } else if (e.t === 'pop') buzz(8);
          else if (e.t === 'pick') {
            letGo();
            setTimeout(() => game.current === s && setPicking(true), PICK_MS);
          } else if (e.t === 'wave') say(L(`웨이브 ${e.n}`, `Wave ${e.n}`));
        }
        // 점수판이 바뀔 일만 다시 그림 (갈 자리를 정한 것은 캔버스만)
        if (list.some((e) => e.t !== 'move')) redraw((v) => v + 1);
        if (s.over) {
          letGo();
          track('game_end', {
            game: 'slash',
            play: 'solo',
            result: 'done',
            score: s.score,
          });
          if (s.score > loadSlashBest()) {
            saveSlashBest(s.score);
            setBest(s.score);
          }
          setTimeout(() => game.current === s && setFallen(true), FALL_MS);
          setTimeout(() => {
            if (game.current !== s) return;
            setAgain(true);
            requestAnimationFrame(() => againRef.current?.focus());
          }, FALL_MS + 700);
        }
      }
      // 겨누는 쪽을 봄
      if (a && s.hero.st !== 'dash' && Math.abs(a.dx) > 2)
        s.hero.face = a.dx > 0 ? 1 : -1;
      const to = a && !s.over ? dashTo(s, a.dx, a.dy, a.len) : null;
      draw(g, s, lk, now, s.hero.st === 'dash' ? null : to, !!a);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size, aimed, say]);

  // 키보드, 화면을 떠나면 일시정지
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // 다른 창 (규칙·설정·확인)이 떠 있으면 무시
      if (
        document.querySelector(
          '[role="dialog"]:not([data-pause]), [role="alertdialog"]'
        )
      )
        return;
      if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        letGo();
        if (!game.current.over && !introRef.current) setPaused((v) => !v);
        return;
      }
      // 강화 고르기: 숫자 키
      const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (k >= 0 && pickRef.current(k)) return e.preventDefault();
      if (pausedRef.current || game.current.over) return;
      if (KEYS[e.code]) {
        e.preventDefault();
        keys.current.add(e.code);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        go(
          aimed() ?? {
            dx: game.current.hero.face,
            dy: 0,
            len: game.current.stat.dash,
          }
        );
      }
    };
    const up = (e: KeyboardEvent) => void keys.current.delete(e.code);
    const hidden = () => {
      if (document.visibilityState !== 'hidden') return;
      letGo();
      setPaused(true);
    };
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
      removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [aimed, go]);

  /** 마우스 오른쪽 단추·손가락으로 톡: 누른 자리로 달려감 (겨누는 중에는 무시) */
  const walk = (e: React.PointerEvent) => {
    const cv = canvas.current;
    if (!cv || aim.current || pausedRef.current || game.current.over) return;
    const r = cv.getBoundingClientRect();
    const k = r.width / size.w;
    steered.current = e.timeStamp;
    // 겨눌 때처럼 발이 아니라 몸이 누른 자리에 오게 조금 아래로
    move(game.current, (e.clientX - r.left) / k, (e.clientY - r.top) / k + 6);
  };
  const capture = (e: React.PointerEvent) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 이미 뗀 손가락
    }
  };
  const press = (e: React.PointerEvent) => {
    if (aim.current || pausedRef.current || game.current.over) return;
    aim.current = {
      id: e.pointerId,
      mouse: e.pointerType === 'mouse',
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      t0: e.timeStamp,
      far: false,
    };
    capture(e);
  };
  const release = (e: React.PointerEvent) => {
    const a = aim.current;
    if (a?.id !== e.pointerId) return;
    a.x = e.clientX;
    a.y = e.clientY;
    const d = aimed();
    aim.current = null;
    if (d) {
      if (!pausedRef.current) go(d);
    } else if (!a.mouse && !a.far && e.timeStamp - a.t0 < TAP_MS) walk(e);
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button === 2) {
      walk(e);
      capture(e);
    } else if (!e.button) press(e);
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') {
      // 한 단추를 누른 채 다른 단추를 누르거나 떼면 pointerdown·up이 아니라 여기로 옴 (button = 바뀐 단추)
      if (e.button === 0) return e.buttons & 1 ? press(e) : release(e);
      if (
        e.buttons & 2 &&
        (e.button === 2 || e.timeStamp - steered.current >= STEER)
      )
        walk(e);
    }
    const a = aim.current;
    if (a?.id !== e.pointerId) return;
    a.x = e.clientX;
    a.y = e.clientY;
    a.far ||= Math.hypot(a.x - a.x0, a.y - a.y0) >= TAP;
  };
  const onUp = release;

  const s = game.current;
  const stats = (
    <Stats>
      <span>
        <small>{L('점수', 'Score')}</small>
        <b>{s.score.toLocaleString()}</b>
      </span>
      <span>
        <small>{L('웨이브', 'Wave')}</small>
        <b>{s.wave}</b>
      </span>
      <span>
        <small>{L('최다 콤보', 'Best combo')}</small>
        <b>{s.most}</b>
      </span>
      <span className="best">
        <small>{L('최고', 'Best')}</small>
        <b>{best.toLocaleString()}</b>
      </span>
      <Button
        className="pause"
        onClick={() => !s.over && setPaused(true)}
        aria-label={L('일시정지', 'Pause')}
      >
        ❚❚
      </Button>
    </Stats>
  );
  return (
    <Wrap>
      <Top>
        <Button
          onClick={async () => {
            if (intro || s.over || !s.cuts) return onExit();
            setPaused(true);
            if (
              await ask(
                L(
                  '그만할까요? 지금 게임은 사라져요',
                  'Quit? This game will be lost'
                ),
                L('나가기', 'Quit'),
                true
              )
            )
              onExit();
          }}
          aria-label={L('나가기', 'Leave')}
        >
          ←
        </Button>
        {phone ? (
          stats
        ) : (
          <>
            <div className="title">
              <b>{L('슬래시 서바이벌', 'Slash Survival')}</b>
              <small>{L('혼자 하기', 'Solo')}</small>
            </div>
            <Button className="rules" onClick={() => setRules(true)}>
              {L('규칙', 'Rules')}
            </Button>
            <Button className="small" onClick={() => setSettings(true)}>
              {L('설정', 'Settings')}
            </Button>
          </>
        )}
      </Top>
      {rules && <Rules kind="slash" onClose={() => setRules(false)} />}
      {settings && <Settings onClose={() => setSettings(false)} />}
      {!phone && stats}
      <div
        className="touch"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={(e) => {
          if (aim.current?.id === e.pointerId) aim.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="stage" ref={wrap}>
          <div
            className="frame"
            style={{ width: size.w * scale, height: size.h * scale }}
          >
            <canvas
              ref={canvas}
              width={size.w * ZOOM}
              height={size.h * ZOOM}
              style={{
                width: size.w * scale,
                height: size.h * scale,
                touchAction: 'none',
              }}
              role="img"
              aria-label={L(
                `슬래시 서바이벌, 점수 ${s.score}`,
                `Slash Survival, score ${s.score}`
              )}
            />
            {banner}
            {intro && (
              <Over
                role="dialog"
                data-pause
                aria-label={L('하는 법', 'How to play')}
              >
                <h2>{L('슬래시 서바이벌', 'Slash Survival')}</h2>
                <p>
                  <b>
                    {phone
                      ? L('끌었다 놓으면 돌진', 'Drag & release to dash')
                      : L('누른 자리로 돌진', 'Click to dash there')}
                  </b>
                  <br />
                  {L('지나간 적에 금이 가요', 'Foes you pass get cracked')}
                </p>
                <p>
                  <b>{L('손 떼고 가만히 납도', 'Hold still to sheathe')}</b>
                  <br />
                  {L('금 간 적이 한꺼번에 깨져요', 'All cracked foes shatter')}
                </p>
                <p className="tip">
                  {phone
                    ? L('톡 누르면 그 자리로 이동', 'Tap to move there')
                    : L('오른쪽 단추로 이동', 'Right-click to move')}
                  <br />
                  {L('많이 벨수록 점수가 크게', 'More at once, more points')}
                </p>
                <Button
                  $tone="ice"
                  onClick={() => {
                    track('game_start', { game: 'slash', play: 'solo' });
                    setIntro(false);
                  }}
                  autoFocus
                >
                  {L('시작', 'Start')}
                </Button>
              </Over>
            )}
            {!intro && !paused && picking && s.pick && (
              <Over
                role="dialog"
                data-pause
                aria-label={L('강화 고르기', 'Choose an upgrade')}
              >
                <h2>
                  {L(`웨이브 ${s.wave} 클리어`, `Wave ${s.wave} cleared`)}
                </h2>
                <p>{L('강화를 하나 고르세요', 'Choose one upgrade')}</p>
                <Cards>
                  {s.pick.map((u, k) => {
                    const { name, desc } = upgradeText(u);
                    return (
                      <Button
                        key={u}
                        $tone="ice"
                        onClick={() => pick(k)}
                        autoFocus={!k}
                      >
                        <b>{name}</b>
                        <small>{desc}</small>
                        {UP_MAX[u] < 9 && (
                          <span className="pips" aria-hidden>
                            {'●'.repeat(s.ups[u] + 1)}
                            {'○'.repeat(UP_MAX[u] - s.ups[u] - 1)}
                          </span>
                        )}
                      </Button>
                    );
                  })}
                </Cards>
              </Over>
            )}
            {!intro && (paused || (s.over && fallen)) && (
              <Over
                role="dialog"
                data-pause
                aria-label={
                  s.over ? L('쓰러짐', 'Defeated') : L('일시정지', 'Paused')
                }
              >
                <h2>
                  {s.over ? L('쓰러짐', 'Defeated') : L('일시정지', 'Paused')}
                </h2>
                {s.over && (
                  <p>
                    {L('점수', 'Score')} <b>{s.score.toLocaleString()}</b>
                    {' · '}
                    {L('벤 적', 'Kills')} <b>{s.kills}</b>
                    {' · '}
                    {L('최다 콤보', 'Best combo')} <b>{s.most}</b>
                    {s.score > bestAtStart.current && (
                      <em>{L(' · 최고 기록!', ' · New best!')}</em>
                    )}
                  </p>
                )}
                {taken(s) && <p className="tip">{taken(s)}</p>}
                <div className="row">
                  {!s.over && (
                    <Button
                      $tone="ice"
                      onClick={() => setPaused(false)}
                      autoFocus
                    >
                      {L('계속', 'Resume')}
                    </Button>
                  )}
                  <Button
                    ref={againRef}
                    $tone={s.over ? 'ice' : undefined}
                    disabled={s.over && !again}
                    onClick={restart}
                  >
                    {s.over
                      ? L('다시 하기', 'Play again')
                      : L('처음부터', 'Restart')}
                  </Button>
                </div>
                {phone && (
                  <>
                    <div className="row">
                      <Button className="small" onClick={() => setRules(true)}>
                        {L('규칙', 'Rules')}
                      </Button>
                      <Button
                        className="small"
                        onClick={() => setSettings(true)}
                      >
                        {L('설정', 'Settings')}
                      </Button>
                    </div>
                    <p>
                      {L('최고 점수', 'Best')} <b>{best.toLocaleString()}</b>
                    </p>
                  </>
                )}
              </Over>
            )}
          </div>
        </div>
        <p className="keys">
          {phone
            ? L(
                '끌었다 놓기 돌진 · 톡 누르면 이동 · 가만히 납도',
                'Drag: dash · tap: move · hold still: sheathe'
              )
            : L(
                '누른 자리로 돌진 (방향키 + Space) · 오른쪽 단추 이동 · 손 떼고 가만히 납도 · P 일시정지',
                'Click: dash there (arrows + Space) · right-click: move · hands off: sheathe · P pause'
              )}
        </p>
      </div>
      {dialog}
    </Wrap>
  );
}
