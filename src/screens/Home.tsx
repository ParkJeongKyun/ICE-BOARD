/*
 * 첫 화면: 게임 고르기 (오목·오셀로·체스·장기·원카드·배틀십) → 컴퓨터와 / 한 화면 2인 / 방 만들기 / 방 들어가기
 * 저장된 판이 있으면 맨 위에 이어하기 (컴퓨터와), 다시 연결 (온라인)
 * 온라인 이름·진동은 [설정], 규칙은 아래 [○○ 규칙]
 */
import styled from 'styled-components';
import type { Level } from '../games/omok/ai';
import { RULES, type GameId } from '../games/rules';
import { over, type Session } from '../net/session';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GAMES,
  LEVEL_NAME,
  levelName,
  PICK_ORDER,
  gameName,
  isSolo,
  sideName,
  type PickId,
} from '../games/registry';
import { useConfirm } from '../components/Confirm';
import { L, getLang } from '../app/i18n';
import { distText, useDistUnit } from '../app/units';
import { gameIcon } from './gameIcon';
import AsciiLogo from './AsciiLogo';
import { isFontReady, whenFontReady } from '../games/janggi/pixel';
import Rules from './Rules';
import Settings from './Settings';
import {
  loadAi,
  loadOnline,
  loadTetrisBest,
  loadDerbyBest,
  type AiSave,
  type SidePick,
} from '../app/store';
import { Button, C, PHONE, panel, pixelBox } from '../app/theme';

// 하단 저작권 표시: ICE · ICE Docs와 같은 꼴, 처음 공개한 해 (2026)부터 빌드한 해까지 (같으면 한 해만)
const YEAR = new Date().getFullYear();
const COPYRIGHT_YEARS = YEAR > 2026 ? `2026-${YEAR}` : '2026';

export type Resume =
  { t: 'ai'; save: AiSave } | { t: 'online'; session: Session };

export type Pick = 'ai' | 'local' | 'host' | 'guest' | 'solo' | 'derby';

export default function Home({
  name,
  onName,
  level,
  onLevel,
  side,
  onSide,
  kind,
  onKind,
  onPick,
  onResume,
}: {
  name: string;
  onName: (n: string) => void;
  level: Level;
  onLevel: (l: Level) => void;
  /** 컴퓨터와 둘 때 내 쪽 */
  side: SidePick;
  onSide: (v: SidePick) => void;
  kind: PickId;
  onKind: (k: PickId) => void;
  onPick: (p: Pick) => void;
  onResume: (r: Resume) => void;
}) {
  const [rules, setRules] = useState(false);
  /** 1대1 게임 (테트리스면 null: 혼자 하기) */
  const game: GameId | null = isSolo(kind) ? null : kind;
  const tetrisBest = useMemo(loadTetrisBest, []);
  const derbyBest = useMemo(loadDerbyBest, []);
  // 거리 단위를 바꾸면 홈런더비 기록도 다시 그림
  useDistUnit();
  /** 게임 줄: 고른 게임을 가운데로 (처음엔 바로, 그 뒤로는 부드럽게) */
  const strip = useRef<HTMLElement>(null);
  const firstScroll = useRef(true);
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>(
      `[data-game="${kind}"]`
    );
    el?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: firstScroll.current ? 'instant' : 'smooth',
    });
    firstScroll.current = false;
  }, [kind]);
  /** 이전·다음 게임 (끝에서 돌아감), focus면 그 카드에 초점 (키보드) */
  const step = (d: number, focus = false) => {
    const i = PICK_ORDER.indexOf(kind);
    const next = PICK_ORDER[(i + d + PICK_ORDER.length) % PICK_ORDER.length];
    onKind(next);
    if (focus)
      requestAnimationFrame(() =>
        strip.current
          ?.querySelector<HTMLElement>(`[data-game="${next}"]`)
          ?.focus()
      );
  };
  const [settings, setSettings] = useState(false);
  // 장기 아이콘 글자는 글꼴을 불러온 뒤 다시 그림
  const [font, setFont] = useState(isFontReady);
  useEffect(() => whenFontReady(() => setFont(true)), []);
  // 끝나지 않은 저장된 판 (컴퓨터와·온라인): 화면을 열 때 한 번만 읽음 (기록을 다시 두어 보니 그릴 때마다 하지 않게)
  const aiOpen = useMemo(() => {
    const ai = loadAi();
    return ai &&
      RULES[ai.kind].winner(ai.game) === null &&
      ai.game.moves.length > 0
      ? ai
      : null;
  }, []);
  const onlineOpen = useMemo(() => {
    const online = loadOnline();
    return online && !over(online) ? online : null;
  }, []);
  // 새로 시작하면 이어하던 판 (같은 방식)은 사라지므로 한 번 물음
  const [dialog, ask] = useConfirm();
  const start = async (p: Pick) => {
    const lost =
      p === 'ai'
        ? aiOpen?.kind
        : p === 'host' || p === 'guest'
          ? onlineOpen?.kind
          : null;
    if (
      lost &&
      !(await ask(
        L(
          `하던 ${gameName(lost)} 게임은 사라져요. 새로 시작할까요?`,
          `Your unfinished ${gameName(lost)} game will be lost. Start a new one?`
        ),
        L('새로 시작', 'Start new')
      ))
    )
      return;
    onPick(p);
  };
  return (
    <Wrap>
      <header>
        {/* 제목은 아스키 로고 그림으로 보이고, 글은 검색 엔진·화면 읽기용 */}
        <h1>
          <AsciiLogo className="logo" />
          <span className="sr">ICE BOARD</span>
        </h1>
        <div className="tools">
          <Button onClick={() => setRules(true)}>{L('규칙', 'Rules')}</Button>
          <Button onClick={() => setSettings(true)}>
            {L('설정', 'Settings')}
          </Button>
        </div>
      </header>

      {(aiOpen || onlineOpen) && (
        <section className="resume" aria-label={L('이어하기', 'Continue')}>
          {aiOpen && (
            <Button
              $tone="ice"
              onClick={() => onResume({ t: 'ai', save: aiOpen })}
            >
              {L('이어하기', 'Continue')} · {gameName(aiOpen.kind)} (
              {L('컴퓨터', 'CPU')} {levelName(aiOpen.level)})
            </Button>
          )}
          {onlineOpen && onlineOpen.kind && (
            <Button
              onClick={() => onResume({ t: 'online', session: onlineOpen })}
            >
              {L('다시 연결', 'Reconnect')} · {gameName(onlineOpen.kind)}{' '}
              {L('온라인', 'online')}
              {onlineOpen.peerName ? ` (${onlineOpen.peerName})` : ''}
            </Button>
          )}
        </section>
      )}

      <h2 className="label">{L('게임', 'Game')}</h2>
      {/* 게임 고르기: 한 줄 캐러셀 (좌우로 밀기·화살표·키보드 ←→), 고른 게임은 가운데로 */}
      <div className="carousel">
        <button
          className="nav"
          aria-label={L('이전 게임', 'Previous game')}
          onClick={() => step(-1)}
        >
          ‹
        </button>
        <section
          className="games"
          ref={strip}
          role="radiogroup"
          aria-label={L('게임', 'Game')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              step(e.key === 'ArrowLeft' ? -1 : 1, true);
            }
          }}
        >
          {PICK_ORDER.map((g) => (
            <button
              key={g}
              className="game"
              role="radio"
              aria-checked={g === kind}
              tabIndex={g === kind ? 0 : -1}
              data-on={g === kind}
              data-game={g}
              onClick={() => onKind(g)}
            >
              <img src={gameIcon(g, font)} alt="" />
              <b>{gameName(g)}</b>
            </button>
          ))}
        </section>
        <button
          className="nav"
          aria-label={L('다음 게임', 'Next game')}
          onClick={() => step(1)}
        >
          ›
        </button>
      </div>
      <div className="pager" aria-hidden="true">
        {PICK_ORDER.map((g) => (
          <i key={g} data-on={g === kind} />
        ))}
      </div>

      {game ? (
        <>
          <h2 className="label">
            {L('누구와 플레이할까요?', 'Who to play with')}
          </h2>
          <section
            className="modes"
            aria-label={L(`${gameName(game)} 시작`, `Start ${gameName(game)}`)}
          >
            <div className="cpu">
              <Button $tone="ice" onClick={() => start('ai')}>
                {L('컴퓨터와 하기', 'Play vs computer')}
              </Button>
              <Chips
                label={L('난이도', 'Level')}
                value={level}
                options={(Object.keys(LEVEL_NAME) as Level[]).map((l) => [
                  l,
                  levelName(l),
                ])}
                onPick={onLevel}
              />
              <Chips
                label={L('내 쪽', 'My side')}
                value={side}
                options={[
                  // 쪽 이름이 이미 선공·후공이면 그대로, 야구는 누가 먼저 던지고 치는지, 그 밖은 '흑 (선공)'처럼
                  [
                    0,
                    game === 'baseball'
                      ? L('홈(먼저 던짐)', 'Home (pitch first)')
                      : RULES[game].sides[0] === '선공'
                        ? sideName(game, 0)
                        : L(
                            `${sideName(game, 0)}(선공)`,
                            `${sideName(game, 0)} (1st)`
                          ),
                  ],
                  [
                    1,
                    game === 'baseball'
                      ? L('원정(먼저 침)', 'Away (bat first)')
                      : sideName(game, 1),
                  ],
                  ['random', L('랜덤', 'Random')],
                ]}
                onPick={onSide}
              />
            </div>
            {/* 패·배치를 숨겨야 하는 게임 (원카드·배틀십)은 한 화면 둘이가 맞지 않음: 자리는 두고 못 누르게 */}
            <Button
              disabled={!GAMES[game].hotSeat}
              onClick={() => onPick('local')}
            >
              {L('한 화면에서 둘이', '2 players, one screen')}
              {!GAMES[game].hotSeat && (
                <small>{L('(온라인에서만)', '(online only)')}</small>
              )}
            </Button>
            <div className="online">
              <Button onClick={() => start('host')}>
                {L('온라인 방 만들기', 'Create online room')}
              </Button>
              <Button onClick={() => start('guest')}>
                {L('방 들어가기', 'Join room')}
              </Button>
            </div>
          </section>
        </>
      ) : kind === 'derby' ? (
        <>
          <h2 className="label">{L('혼자 하기', 'Solo')}</h2>
          {/* 홈런더비: 야구 판으로 컴퓨터 7명과 대회 (컴퓨터 솜씨는 난이도) */}
          <section
            className="modes solo"
            aria-label={L('홈런더비 시작', 'Start Home Run Derby')}
          >
            <div className="cpu">
              <Button $tone="ice" onClick={() => onPick('derby')}>
                {L('홈런더비 시작', 'Start Home Run Derby')}
              </Button>
              <Chips
                label={L('난이도', 'Level')}
                value={level}
                options={(Object.keys(LEVEL_NAME) as Level[]).map((l) => [
                  l,
                  levelName(l),
                ])}
                onPick={onLevel}
              />
            </div>
            {derbyBest.homers > 0 && (
              <p className="best">
                {L('최다 홈런', 'Most')} <b>{derbyBest.homers}</b> ·{' '}
                {L('가장 멀리', 'Longest')} <b>{distText(derbyBest.long)}</b> ·{' '}
                {L('우승', 'Titles')} <b>{derbyBest.wins}</b>
              </p>
            )}
          </section>
          {/* 친구와 1대1: 같은 공을 동시에 쳐서 홈런 수로 (온라인만) */}
          <h2 className="label">{L('친구와 1대1', '1v1 with a friend')}</h2>
          <section
            className="modes"
            aria-label={L('홈런더비 1대1', 'Home Run Derby 1v1')}
          >
            <div className="online">
              <Button onClick={() => start('host')}>
                {L('온라인 방 만들기', 'Create online room')}
              </Button>
              <Button onClick={() => start('guest')}>
                {L('방 들어가기', 'Join room')}
              </Button>
            </div>
          </section>
        </>
      ) : (
        <>
          <h2 className="label">{L('혼자 하기', 'Solo')}</h2>
          <section
            className="modes solo"
            aria-label={L('테트리스 시작', 'Start Tetris')}
          >
            <Button $tone="ice" onClick={() => onPick('solo')}>
              {L('테트리스 시작', 'Start Tetris')}
            </Button>
            <p className="best">
              {L('최고 점수', 'Best score')}{' '}
              <b>{tetrisBest.toLocaleString()}</b>
            </p>
          </section>
        </>
      )}

      <footer>
        {/* 문서 (하는 법·규칙)는 ICE-DOCS 사이트, 개발자 소개·개인정보 처리방침은 ICE 웹사이트의 것을 함께 씀 (ICE BOARD 항목 있음) */}
        <a
          href={`https://docs.ice-forensic.com/${getLang()}/board`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {L('문서', 'Docs')}
        </a>{' '}
        ·{' '}
        <a
          href={`https://www.ice-forensic.com/${getLang()}/about`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {L('개발자 소개', 'About the developer')}
        </a>{' '}
        ·{' '}
        <a
          href={`https://www.ice-forensic.com/${getLang()}/privacy`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {L('개인정보 처리방침', 'Privacy')}
        </a>{' '}
        · v{__APP_VERSION__}
        <p>© {COPYRIGHT_YEARS} Park Jeong Kyun</p>
      </footer>
      {rules && <Rules kind={kind} onClose={() => setRules(false)} />}
      {settings && (
        <Settings
          name={name}
          onName={onName}
          onClose={() => setSettings(false)}
        />
      )}
      {dialog}
    </Wrap>
  );
}

/** 고르는 칩 한 줄 (고른 것은 테두리로: 시작 단추처럼 칠해 보이지 않게) */
function Chips<T extends string | number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onPick: (v: T) => void;
}) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      {options.map(([v, name]) => (
        <button
          key={String(v)}
          role="radio"
          aria-checked={value === v}
          data-on={value === v}
          onClick={() => onPick(v)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9em;
  width: min(34rem, 100%);
  min-height: 100dvh;
  margin: 0 auto;
  padding: max(1.4em, env(safe-area-inset-top)) 1.2em 1.4em;

  header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.6em;
    margin-bottom: 0.4em;
    h1 {
      flex: 0 1 auto;
      min-width: 0;
      margin: 0;
      line-height: 0;
      color: ${C.ice};
    }
    .logo {
      display: block;
      width: auto;
      max-width: 100%;
      height: 2.9em;
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    .tools {
      display: flex;
      gap: 0.3em;
      font-size: 0.85em;
    }
  }
  .label {
    margin: 0.4em 0 -0.3em;
    font-size: 0.8em;
    font-weight: normal;
    color: ${C.sub};
  }

  .resume {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    > button {
      min-height: 2.8em;
    }
  }
  /* 한 줄 캐러셀: 옆으로 밀어 보고 (칸마다 멈춤), 양옆 화살표 */
  .carousel {
    display: flex;
    align-items: stretch;
    gap: 0.35em;
  }
  .nav {
    flex: none;
    width: 1.6em;
    padding: 0;
    border: 0;
    font: inherit;
    font-size: 1.2em;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
    &:hover {
      color: ${C.ice};
      ${pixelBox(C.accent)}
    }
  }
  .games {
    flex: 1;
    display: flex;
    gap: 0.5em;
    min-width: 0;
    padding: 4px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
  }
  .pager {
    display: flex;
    justify-content: center;
    gap: 5px;
    margin-top: -0.2em;
    i {
      width: 6px;
      height: 6px;
      background: ${C.line};
    }
    i[data-on='true'] {
      background: ${C.ice};
    }
  }
  .game {
    flex: 0 0 7.2rem;
    scroll-snap-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4em;
    padding: 0.7em 0.2em 0.6em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    ${panel}
    img {
      width: 80px;
      height: 60px;
      image-rendering: pixelated;
      opacity: 0.75;
    }
    b {
      font-size: 0.95em;
      font-weight: normal;
    }
  }
  .game[data-on='true'] {
    color: ${C.text};
    ${pixelBox(C.accent)}
    img {
      opacity: 1;
    }
  }

  .solo .best {
    margin: 0;
    text-align: center;
    color: ${C.sub};
    b {
      color: ${C.ice};
      font-weight: 400;
    }
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    > button {
      min-height: 3em;
    }
    small {
      font-size: 0.8em;
    }
  }
  /* 컴퓨터와: 시작 단추 + 난이도·내 쪽을 한 상자에 */
  .cpu {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    padding: 0.6em 0.6em 0.4em;
    ${panel}
    > button {
      min-height: 3em;
    }
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    > span {
      min-width: 3.4em;
      font-size: 0.8em;
      color: ${C.sub};
    }
    button {
      min-height: 44px;
      padding: 0 0.9em;
      border: 0;
      font: inherit;
      font-size: 0.9em;
      cursor: pointer;
      color: ${C.sub};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
    /* 고른 것: 테두리·글자만 밝게 (시작 단추처럼 칠하지 않음) */
    button[data-on='true'] {
      color: ${C.ice};
      ${pixelBox(C.accent)}
    }
  }
  .online {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5em;
    > button {
      min-height: 3em;
    }
  }

  footer {
    margin-top: 0.6em;
    text-align: right;
    font-size: 0.75em;
    color: ${C.faint};

    a {
      color: inherit;
    }
    p {
      margin: 0.3em 0 0;
    }
  }

  ${PHONE} {
    justify-content: flex-start;
    header .logo {
      height: 2.3em;
    }
    .game img {
      width: 60px;
      height: 45px;
    }
  }
`;
