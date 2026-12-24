/*
 * 첫 화면: 게임 고르기 → 온라인 (방 만들기·들어가기) / 이 기기에서 (한 화면 2인·컴퓨터와)
 * 저장된 판이 있으면 맨 위에 이어하기 (컴퓨터와), 다시 연결 (온라인)
 * 온라인 이름·진동은 [설정], 규칙은 아래 [○○ 규칙]
 */
import styled from 'styled-components';
import type { Level } from '../games/omok/ai';
import { RULES, type GameId } from '../games/rules';
import { over, type Session } from '../net/session';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { openBugReport } from '../app/bugReport';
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
          <AsciiLogo />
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
          {/* 흔한 순서: 온라인 (친구와) 먼저, 구분선 아래 이 기기에서 (한 화면 둘이·컴퓨터) */}
          <h2 className="label">{L('온라인', 'Online')}</h2>
          <section
            className="modes"
            aria-label={L(
              `${gameName(game)} 온라인`,
              `${gameName(game)} online`
            )}
          >
            <div className="online">
              <Button $tone="ice" onClick={() => start('host')}>
                {L('온라인 방 만들기', 'Create online room')}
              </Button>
              <Button onClick={() => start('guest')}>
                {L('방 들어가기', 'Join room')}
              </Button>
            </div>
          </section>
          <hr className="divider" />
          <section
            className="modes"
            aria-label={L(`${gameName(game)} 시작`, `Start ${gameName(game)}`)}
          >
            {/* 한 화면 둘이가 안 되는 게임 (패·배치를 숨겨야 하는 원카드·배틀십, 야구)은 단추를 안 보임 */}
            {GAMES[game].hotSeat && (
              <Button onClick={() => onPick('local')}>
                {L('한 화면에서 둘이', '2 players, one screen')}
              </Button>
            )}
            <div className="cpu">
              {/* 난이도·내 쪽: 한 줄 아이콘 스위치 (이름은 툴팁·화면 읽기) */}
              <div className="switches">
                <Switch
                  label={L('난이도', 'Level')}
                  value={level}
                  options={LEVELS.map((l, i) => [
                    l,
                    levelName(l),
                    <LevelIcon key={l} n={i + 1} />,
                  ])}
                  onPick={onLevel}
                />
                <Switch
                  label={L('내 쪽', 'My side')}
                  value={side}
                  options={[
                    // 야구는 누가 먼저 던지고 치는지 (공·배트), 그 밖은 선공 ●·후공 ○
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
                      game === 'baseball' ? <BallIcon /> : <DiscIcon filled />,
                    ],
                    [
                      1,
                      game === 'baseball'
                        ? L('원정(먼저 침)', 'Away (bat first)')
                        : sideName(game, 1),
                      game === 'baseball' ? <BatIcon /> : <DiscIcon />,
                    ],
                    ['random', L('랜덤', 'Random'), <DiceIcon />],
                  ]}
                  onPick={onSide}
                />
              </div>
              <Button onClick={() => start('ai')}>
                {L('컴퓨터와 하기', 'Play vs computer')}
              </Button>
            </div>
          </section>
        </>
      ) : kind === 'derby' ? (
        <>
          {/* 친구와 1대1: 같은 공을 동시에 쳐서 홈런 수로 (온라인만) */}
          <h2 className="label">{L('온라인', 'Online')}</h2>
          <section
            className="modes"
            aria-label={L('홈런더비 1대1', 'Home Run Derby 1v1')}
          >
            <div className="online">
              <Button $tone="ice" onClick={() => start('host')}>
                {L('온라인 방 만들기', 'Create online room')}
              </Button>
              <Button onClick={() => start('guest')}>
                {L('방 들어가기', 'Join room')}
              </Button>
            </div>
          </section>
          <hr className="divider" />
          {/* 홈런더비: 야구 판으로 컴퓨터 7명과 대회 (컴퓨터 솜씨는 난이도) */}
          <section
            className="modes solo"
            aria-label={L('홈런더비 시작', 'Start Home Run Derby')}
          >
            <div className="cpu">
              <div className="switches">
                <Switch
                  label={L('난이도', 'Level')}
                  value={level}
                  options={LEVELS.map((l, i) => [
                    l,
                    levelName(l),
                    <LevelIcon key={l} n={i + 1} />,
                  ])}
                  onPick={onLevel}
                />
              </div>
              <Button onClick={() => onPick('derby')}>
                {L('홈런더비 시작', 'Start Home Run Derby')}
              </Button>
            </div>
            {derbyBest.homers > 0 && (
              <p className="best">
                {L('최다 홈런', 'Most')} <b>{derbyBest.homers}</b> ·{' '}
                {L('가장 멀리', 'Longest')} <b>{distText(derbyBest.long)}</b> ·{' '}
                {L('우승', 'Titles')} <b>{derbyBest.wins}</b>
              </p>
            )}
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
        · {/* 버그 제보: GitHub 이슈 양식 (환경·판 기록을 누를 때 채움) */}
        <a
          href="https://github.com/ParkJeongKyun/ICE-BOARD/issues/new?template=bug_report.yml"
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            e.preventDefault();
            openBugReport();
          }}
        >
          {L('버그 제보', 'Report a bug')}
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

const LEVELS = Object.keys(LEVEL_NAME) as Level[];

/**
 * 작은 아이콘 스위치 한 묶음 (난이도·내 쪽): 이름표 + 아이콘 단추, 고른 것은 테두리로 (시작 단추처럼 칠하지 않음)
 * 단추 글은 툴팁·화면 읽기용 이름, 고른 이름은 이름표 옆에 작게
 */
function Switch<T extends string | number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  options: [T, string, ReactNode][];
  onPick: (v: T) => void;
}) {
  const now = options.find(([v]) => v === value)?.[1];
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      <span className="name">
        {label}
        <b>{now}</b>
      </span>
      <div className="opts">
        {options.map(([v, name, icon]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={value === v}
            aria-label={name}
            title={name}
            data-on={value === v}
            onClick={() => onPick(v)}
          >
            {icon}
          </button>
        ))}
      </div>
    </div>
  );
}

/* 16×16 도트 아이콘 (글자색을 따라감) */
const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    {children}
  </svg>
);
/** 난이도: 막대 n개가 밝음 */
const LevelIcon = ({ n }: { n: number }) => (
  <Icon>
    {[0, 1, 2].map((k) => (
      <rect
        key={k}
        x={2 + k * 5}
        y={12 - k * 4}
        width="3"
        height={3 + k * 4}
        fill="currentColor"
        opacity={k < n ? 1 : 0.25}
      />
    ))}
  </Icon>
);
/** 야구 홈 (먼저 던짐): 공 */
const BallIcon = () => (
  <Icon>
    <path
      d="M6 2h4v1h2v1h1v2h1v4h-1v2h-1v1h-2v1H6v-1H4v-1H3v-2H2V6h1V4h1V3h2z"
      fill="currentColor"
    />
    <path
      d="M5 4h1v2H5zM4 6h1v4H4zM5 10h1v2H5zM10 4h1v2h-1zM11 6h1v4h-1zM10 10h1v2h-1z"
      fill="#e0505a"
    />
  </Icon>
);
/** 야구 원정 (먼저 침): 배트 */
const BatIcon = () => (
  <Icon>
    <path
      d="M12 1h2v1h1v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5v-1H4V9h1V8h1V7h1V6h1V5h1V4h1V3h1V2h1z"
      fill="currentColor"
    />
    <path
      d="M3 10h1v1h1v1h1v1H5v1H4v1H2v-1H1v-2h1v-1h1z"
      fill="currentColor"
      opacity="0.6"
    />
  </Icon>
);
/** 선공 ● · 후공 ○ */
const DiscIcon = ({ filled = false }: { filled?: boolean }) => (
  <Icon>
    <path
      d="M6 2h4v1h2v1h1v2h1v4h-1v2h-1v1h-2v1H6v-1H4v-1H3v-2H2V6h1V4h1V3h2z"
      fill="currentColor"
    />
    {!filled && (
      <path
        d="M6 4h4v1h1v1h1v4h-1v1h-1v1H6v-1H5v-1H4V6h1V5h1z"
        fill="var(--bg)"
      />
    )}
  </Icon>
);
/** 랜덤: 주사위 */
const DiceIcon = () => (
  <Icon>
    <path d="M2 2h12v12H2z" fill="currentColor" />
    <path d="M4 4h2v2H4zM7 7h2v2H7zM10 10h2v2h-2z" fill="var(--bg)" />
  </Icon>
);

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
      flex: 1 1 auto;
      min-width: 0;
      margin: 0;
      line-height: 0;
      color: ${C.ice};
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
    padding: 0.6em;
    ${panel}
    > button {
      min-height: 3em;
    }
  }
  /* 난이도·내 쪽: 한 줄에 나란히 (아주 좁으면 두 줄), 묶음마다 이름표 + 작은 아이콘 단추 */
  .switches {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    padding-bottom: 0.2em;
  }
  /* 묶음: 위에 작은 이름표 (이름 · 고른 것), 아래 아이콘 단추
     (이름을 .switch로 하면 첫 화면에서 연 설정 창의 켜고 끄는 단추 (.switch)까지 이 모양이 됨) */
  .choice {
    --bg: ${C.panelDeep};
    display: flex;
    flex-direction: column;
    gap: 4px;
    .name {
      display: flex;
      gap: 0.4em;
      font-size: 0.72em;
      line-height: 1.2;
      white-space: nowrap;
      color: ${C.sub};
      b {
        font-weight: 400;
        color: ${C.ice};
      }
    }
    .opts {
      display: flex;
      gap: 3px;
    }
    button {
      display: grid;
      place-items: center;
      /* 손가락으로 누르기 쉬운 크기 (44px) */
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      cursor: pointer;
      color: ${C.faint};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
      svg {
        width: 20px;
        height: 20px;
      }
    }
    /* 고른 것: 테두리·아이콘만 밝게 (시작 단추처럼 칠하지 않음) */
    button[data-on='true'] {
      color: ${C.ice};
      ${pixelBox(C.accent)}
    }
  }
  /* 온라인과 이 기기에서 (한 화면 둘이·컴퓨터, 홈런더비 혼자 하기) 사이 */
  .divider {
    width: 100%;
    height: 0;
    margin: 0.3em 0;
    border: 0;
    border-top: 2px solid ${C.line};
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
    text-align: center;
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
    .game img {
      width: 60px;
      height: 45px;
    }
  }
`;
