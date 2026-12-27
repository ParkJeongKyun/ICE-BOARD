/*
 * 첫 화면: 게임 고르기 → 온라인 (방 만들기·들어가기) / 이 기기에서 (한 화면 2인·컴퓨터와)
 * 저장된 판이 있으면 맨 위에 이어하기 (컴퓨터와), 다시 연결 (온라인)
 * 온라인 이름·진동은 [설정], 규칙은 아래 [○○ 규칙]
 */
import styled from 'styled-components';
import type { Level } from '../games/omok/ai';
import { RULES, type GameId } from '../games/rules';
import { over, type Session } from '../net/session';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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
import {
  canPreload,
  preloadPreviews,
  previewImg,
  previewStill,
  warmPreview,
} from './gamePreview';
import { whenIdle } from '../components/lazyLoad';
import AsciiLogo from './AsciiLogo';
import { isFontReady, whenFontReady } from '../games/janggi/pixel';
import Rules from './Rules';
import Settings from './Settings';
import {
  loadAi,
  loadOnline,
  loadTetrisBest,
  loadSlashBest,
  loadDerbyBest,
  type AiSave,
  type SidePick,
} from '../app/store';
import { Button, C, PHONE, panel, pixelBox } from '../app/theme';

// 하단 저작권 표시: ICE · ICE Docs와 같은 꼴, 처음 공개한 해 (2026)부터 빌드한 해까지 (같으면 한 해만)
const YEAR = new Date().getFullYear();
const COPYRIGHT_YEARS = YEAR > 2026 ? `2026-${YEAR}` : '2026';
/** 첫 화면 큰 화면이 다음 게임으로 넘어가는 간격 (ms) */
const SPOT_MS = 4000;
/** 숨은 게임을 여는 법: 제목을 taps번, 누르는 사이는 gap (ms) 안쪽 */
const SECRET = { taps: 5, gap: 600 };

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
  /** 1대1 게임 (테트리스·홈런더비·슬래시 서바이벌이면 null: 혼자 하기) */
  const game: GameId | null = isSolo(kind) ? null : kind;
  const tetrisBest = useMemo(loadTetrisBest, []);
  const slashBest = useMemo(loadSlashBest, []);
  const derbyBest = useMemo(loadDerbyBest, []);
  // 거리 단위를 바꾸면 홈런더비 기록도 다시 그림
  useDistUnit();
  /**
   * 첫 화면은 게임 격자, 게임을 누르면 그 게임 화면 (시작 방법·난이도)
   * 게임 화면은 방문 기록에 한 칸 넣어 둠: 휴대폰·브라우저의 뒤로 가기로 격자로 돌아옴
   */
  // 게임 화면에서 판을 시작했다 돌아오거나 새로 고치면 (방문 기록이 그 게임 화면 칸이면) 다시 그 게임 화면: 뒤로 가기는 격자로
  const [open, setOpen] = useState(
    () =>
      (history.state as { iceBoardGame?: string } | null)?.iceBoardGame === kind
  );
  const grid = useRef<HTMLElement>(null);
  const backBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // 격자로 돌아갈 때 열려 있던 규칙·설정 창도 닫음 (격자 위에 남지 않게)
    const onPop = () => {
      setOpen(false);
      setRules(false);
      setSettings(false);
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);
  const openGame = (g: PickId) => {
    onKind(g);
    setOpen(true);
    history.pushState({ iceBoardGame: g }, '');
  };
  // 숨은 게임 (슬래시 서바이벌): 제목을 잇달아 다섯 번 누르면 열림 (누르는 사이가 뜨면 처음부터 다시 셈)
  const knocks = useRef({ n: 0, at: 0 });
  const knock = (e: React.MouseEvent) => {
    const k = knocks.current;
    k.n = e.timeStamp - k.at < SECRET.gap ? k.n + 1 : 1;
    k.at = e.timeStamp;
    if (k.n < SECRET.taps) return;
    k.n = 0;
    openGame('slash');
  };
  // 게임 목록이 뜬 뒤 쉬는 틈에 미리보기 그림을 받아 둠 (게임 화면을 열 때 그림이 늦게 떠 깜빡이지 않게)
  useEffect(() => whenIdle(() => preloadPreviews(PICK_ORDER)), []);
  // 키보드로 오가도 초점이 제자리에: 게임 화면은 뒤로 단추, 격자는 방금 연 게임
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (open) backBtn.current?.focus();
    else
      grid.current
        ?.querySelector<HTMLElement>(`[data-game="${kind}"]`)
        ?.focus();
  }, [open, kind]);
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
  /**
   * 큰 화면에 비추는 게임: 몇 초마다 다음 게임 장면으로, 게임 칸에 마우스·손가락·초점이 닿으면 그 게임으로 바뀌어 머묾
   * 움직임 줄이기·데이터 절약이면 돌지 않고 멈춘 그림
   */
  const [spot, setSpot] = useState(0);
  const hold = useRef(false);
  const still = useMemo(
    () =>
      matchMedia('(prefers-reduced-motion: reduce)').matches || !canPreload(),
    []
  );
  useEffect(() => {
    if (open || still) return;
    const id = setInterval(() => {
      if (!hold.current) setSpot((v) => (v + 1) % PICK_ORDER.length);
    }, SPOT_MS);
    return () => clearInterval(id);
  }, [open, still]);
  const spotGame = PICK_ORDER[spot];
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
    <Wrap data-view={open ? 'game' : 'grid'}>
      {open ? (
        <header className="bar">
          <Button
            $tone="ghost"
            ref={backBtn}
            className="back"
            aria-label={L('게임 목록으로', 'Back to games')}
            onClick={() => history.back()}
          >
            ←
          </Button>
          <img src={gameIcon(kind, font)} alt="" />
          <h1>{gameName(kind)}</h1>
          <div className="tools">
            <Button $tone="ghost" onClick={() => setRules(true)}>
              {L('규칙', 'Rules')}
            </Button>
            <Button $tone="ghost" onClick={() => setSettings(true)}>
              {L('설정', 'Settings')}
            </Button>
          </div>
        </header>
      ) : (
        <header>
          {/* 제목은 아스키 로고 그림으로 보이고, 글은 검색 엔진·화면 읽기용 */}
          <h1 onClick={knock}>
            <AsciiLogo />
            <span className="sr">ICE BOARD</span>
          </h1>
          <div className="tools">
            <Button $tone="ghost" onClick={() => setSettings(true)}>
              {L('설정', 'Settings')}
            </Button>
          </div>
        </header>
      )}

      {!open && (
        <>
          <div className="deck">
            {/* 큰 화면: 지금 비추는 게임이 실제로 노는 장면 (누르면 그 게임) */}
            <button
              className="screen"
              onClick={() => openGame(spotGame)}
              aria-label={L(
                `${gameName(spotGame)} 미리보기`,
                `${gameName(spotGame)} preview`
              )}
              tabIndex={-1}
            >
              <img
                src={still ? previewStill(spotGame) : previewImg(spotGame)}
                alt=""
                style={{ backgroundImage: `url(${previewStill(spotGame)})` }}
              />
              <span className="name">{gameName(spotGame)}</span>
            </button>
            {/* 게임 격자: 모든 게임이 한눈에, 누르면 그 게임 화면 */}
            <section
              className="grid"
              ref={grid}
              aria-label={L('게임 고르기', 'Choose a game')}
            >
              {PICK_ORDER.map((g, i) => {
                const show = () => {
                  warmPreview(g);
                  hold.current = true;
                  setSpot(i);
                };
                return (
                  <button
                    key={g}
                    className="game"
                    data-game={g}
                    data-spot={spot === i}
                    onPointerEnter={show}
                    onPointerLeave={() => (hold.current = false)}
                    onPointerDown={show}
                    onFocus={show}
                    onBlur={() => (hold.current = false)}
                    onClick={() => openGame(g)}
                  >
                    <img src={gameIcon(g, font)} alt="" />
                    <b>{gameName(g)}</b>
                  </button>
                );
              })}
            </section>
          </div>
          {/* 하던 게임: 처음 온 사람에겐 상관없으니 격자 아래 */}
          {(aiOpen || onlineOpen) && (
            <section className="resume" aria-label={L('이어하기', 'Continue')}>
              {aiOpen && (
                <Button onClick={() => onResume({ t: 'ai', save: aiOpen })}>
                  ▶ {L('이어하기', 'Continue')} · {gameName(aiOpen.kind)} (
                  {L('컴퓨터', 'CPU')} {levelName(aiOpen.level)})
                </Button>
              )}
              {onlineOpen && onlineOpen.kind && (
                <Button
                  onClick={() => onResume({ t: 'online', session: onlineOpen })}
                >
                  ▶ {L('다시 연결', 'Reconnect')} · {gameName(onlineOpen.kind)}{' '}
                  {L('온라인', 'online')}
                  {onlineOpen.peerName ? ` (${onlineOpen.peerName})` : ''}
                </Button>
              )}
            </section>
          )}
        </>
      )}

      {open && (
        // 무슨 게임인지: 실제로 노는 장면 (움직이는 그림)
        <figure className="preview">
          <picture>
            <source
              media="(prefers-reduced-motion: reduce)"
              srcSet={previewStill(kind)}
            />
            {/* 움직이는 그림이 오기 전에도 빈칸이 아니게: 멈춘 그림을 밑에 깔아 둠 */}
            <img
              src={previewImg(kind)}
              alt=""
              style={{ backgroundImage: `url(${previewStill(kind)})` }}
            />
          </picture>
        </figure>
      )}

      {!open ? null : game ? (
        <>
          {/* 노는 방식 셋을 칸마다 따로: 온라인 · 한 기기에서 둘이 · 컴퓨터와 (흔한 순서, 친구와 먼저) */}
          <Mode
            title={L('온라인으로', 'Online')}
            desc={L(
              '친구에게 방 번호를 보내 같이 해요.',
              'Send a room code to a friend.'
            )}
          >
            <div className="online">
              <Button $tone="ice" onClick={() => start('host')}>
                {L('방 만들기', 'Create room')}
              </Button>
              <Button onClick={() => start('guest')}>
                {L('방 들어가기', 'Join room')}
              </Button>
            </div>
          </Mode>
          {/* 한 기기에서 둘이가 안 되는 게임 (패·배치를 숨겨야 하는 원카드·배틀십, 야구)은 칸을 안 보임 */}
          {GAMES[game].hotSeat && (
            <Mode
              inline
              title={L('한 기기에서 둘이', 'Two players, one device')}
              desc={L('기기 하나로 번갈아 둬요.', 'Take turns on this device.')}
            >
              <Button
                aria-label={L('한 기기에서 둘이 시작', 'Start two players')}
                onClick={() => onPick('local')}
              >
                {L('시작', 'Start')}
              </Button>
            </Mode>
          )}
          <Mode title={L('컴퓨터와', 'Vs computer')}>
            <div className="switches">
              <Switch
                label={L('난이도', 'Level')}
                value={level}
                options={LEVELS.map((l) => [l, levelName(l)])}
                onPick={onLevel}
              />
              <Switch
                label={L('순서', 'Turn order')}
                value={side}
                options={[
                  // 야구는 누가 먼저 던지고 치는지, 그 밖은 먼저·나중 (작은 글로 둘째 줄)
                  game === 'baseball'
                    ? [0, L('홈', 'Home'), L('먼저 던짐', 'pitch first')]
                    : RULES[game].sides[0] === '선공'
                      ? [0, L('먼저', 'First')]
                      : [0, sideName(game, 0), L('먼저', 'first')],
                  game === 'baseball'
                    ? [1, L('원정', 'Away'), L('먼저 침', 'bat first')]
                    : RULES[game].sides[0] === '선공'
                      ? [1, L('나중', 'Second')]
                      : [1, sideName(game, 1), L('나중', 'second')],
                  ['random', L('랜덤', 'Random')],
                ]}
                onPick={onSide}
              />
            </div>
            <Button
              aria-label={L('컴퓨터와 시작', 'Start vs computer')}
              onClick={() => start('ai')}
            >
              {L('시작', 'Start')}
            </Button>
          </Mode>
        </>
      ) : kind === 'derby' ? (
        <>
          {/* 친구와 1대1: 같은 공을 동시에 쳐서 홈런 수로 (온라인만) */}
          <Mode
            title={L('온라인으로 1대1', 'Online 1v1')}
            desc={L(
              '같은 공을 쳐서 홈런 수로 겨뤄요.',
              'Same pitches, most homers wins.'
            )}
          >
            <div className="online">
              <Button $tone="ice" onClick={() => start('host')}>
                {L('방 만들기', 'Create room')}
              </Button>
              <Button onClick={() => start('guest')}>
                {L('방 들어가기', 'Join room')}
              </Button>
            </div>
          </Mode>
          {/* 홈런더비: 야구 판으로 컴퓨터 7명과 대회 (컴퓨터 솜씨는 난이도) */}
          <Mode
            title={L('혼자 대회', 'Solo tournament')}
            desc={L('컴퓨터 타자 7명과 겨뤄요.', 'Compete with 7 CPU hitters.')}
          >
            <div className="switches">
              <Switch
                label={L('난이도', 'Level')}
                value={level}
                options={LEVELS.map((l) => [l, levelName(l)])}
                onPick={onLevel}
              />
            </div>
            <Button onClick={() => onPick('derby')}>
              {L('홈런더비 시작', 'Start Home Run Derby')}
            </Button>
            {derbyBest.homers > 0 && (
              <p className="best">
                {L('최다 홈런', 'Most')} <b>{derbyBest.homers}</b> ·{' '}
                {L('가장 멀리', 'Longest')} <b>{distText(derbyBest.long)}</b> ·{' '}
                {L('우승', 'Titles')} <b>{derbyBest.wins}</b>
              </p>
            )}
          </Mode>
        </>
      ) : (
        <Mode title={L('혼자', 'Solo')}>
          <Button $tone="ice" onClick={() => onPick('solo')}>
            {kind === 'slash'
              ? L('슬래시 서바이벌 시작', 'Start Slash Survival')
              : L('테트리스 시작', 'Start Tetris')}
          </Button>
          <p className="best">
            {L('최고 점수', 'Best score')}{' '}
            <b>
              {(kind === 'slash' ? slashBest : tetrisBest).toLocaleString()}
            </b>
          </p>
        </Mode>
      )}

      {!open && (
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
      )}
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

/** 노는 방식 한 칸: 제목 + 한 줄 설명 + 단추 (칸마다 바탕으로 나뉨) */
function Mode({
  title,
  desc,
  inline = false,
  children,
}: {
  title: string;
  desc?: string;
  /** 한 줄로: 왼쪽 제목·설명, 오른쪽 단추 (단추 하나뿐인 칸, 세로 자리를 아낌) */
  inline?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const head = (
    <>
      <h2 id={id}>{title}</h2>
      {desc && <p className="desc">{desc}</p>}
    </>
  );
  return (
    <section className="mode" data-inline={inline} aria-labelledby={id}>
      {inline ? <div className="head">{head}</div> : head}
      {children}
    </section>
  );
}

/** 고르기 한 줄 (난이도·순서): 이름표 + 글자 단추, 고른 것은 테두리로 (시작 단추처럼 칠하지 않음) */
function Switch<T extends string | number>({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: T;
  /** [값, 이름, 작은 설명 (둘째 줄)] */
  options: [T, string, string?][];
  onPick: (v: T) => void;
}) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      <span className="name">{label}</span>
      <div className="opts">
        {options.map(([v, name, sub]) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={value === v}
            aria-label={sub ? L(`${name}(${sub})`, `${name} (${sub})`) : name}
            data-on={value === v}
            onClick={() => onPick(v)}
          >
            {name}
            {sub && <small>{sub}</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.9em;
  width: min(36rem, 100%);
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
  /* 게임 화면 머리: ← · 게임 그림 · 이름 · 규칙·설정 */
  header.bar {
    align-items: center;
    .back {
      flex: none;
      width: 2.6em;
      height: 2.6em;
      padding: 0;
    }
    img {
      flex: none;
      width: 48px;
      height: 36px;
      image-rendering: pixelated;
    }
    /* 긴 이름 (Home Run Derby)은 자르지 않고 두 줄로 */
    h1 {
      line-height: 1.15;
      font-size: 1.3em;
      font-weight: normal;
      word-break: keep-all;
    }
    /* 좁은 휴대폰: 게임 그림을 빼서 이름 자리를 넓힘 */
    @media (max-width: 420px) {
      img {
        display: none;
      }
      h1 {
        font-size: 1.15em;
      }
    }
  }

  .resume {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    > button {
      min-height: 2.8em;
    }
  }
  /* 미리보기: 높이를 정해 둬서 그림을 받는 동안에도 아래 단추가 움직이지 않게 */
  .preview {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    picture {
      display: block;
    }
    img {
      display: block;
      width: 100%;
      height: 11rem;
      /* 휴대폰: 세 칸이 한 화면에 들어오게 그림은 낮게 */
      @media (max-width: 640px) {
        height: 10rem;
      }
      object-fit: contain;
      /* 판 장면의 바탕 (화면 바탕색)과 같게: 그림 둘레가 이어져 보이게, 멈춘 그림은 움직이는 그림과 같은 자리·크기로 밑에 */
      background-color: ${C.bg};
      background-position: center;
      background-size: contain;
      background-repeat: no-repeat;
    }
  }
  /*
   * 첫 화면: 큰 화면 (지금 비추는 게임 장면) + 게임 격자 3×3
   * 넓은 화면은 나란히 (왼쪽 큰 화면), 휴대폰은 위 큰 화면이 남는 높이를 채우고 격자는 엄지 닿는 아래쪽
   */
  &[data-view='grid'] {
    width: min(50rem, 100%);
  }
  .deck {
    display: grid;
    /* 미리보기 그림은 작게 찍은 것 (340~400px)이라 크게 늘리면 흐려서 화면은 그림 크기쯤으로 */
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
    gap: 1.2em;
    @media (min-width: 721px) and (max-height: 520px) {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.8fr);
    }
    @media (max-width: 720px) {
      gap: 0.5em;
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }
  }
  .screen {
    display: flex;
    flex-direction: column;
    min-height: 12rem;
    padding: 0;
    border: 0;
    font: inherit;
    cursor: pointer;
    overflow: hidden;
    /* 판 장면 바탕색 화면에 테두리 (텔레비전처럼): 판 그림 둘레가 바탕과 이어짐 */
    background: ${C.bg};
    ${pixelBox(C.line)}
    @media (max-width: 720px) {
      flex: 1 1 auto;
      min-height: 7rem;
      max-height: 26rem;
    }
    /* 장면 전체가 보이게 (게임마다 그림 비율이 달라 자르지 않고 맞춤), 남는 둘레는 판 장면 바탕색 */
    img {
      flex: 1 1 0;
      display: block;
      width: 100%;
      height: 0;
      min-height: 0;
      object-fit: contain;
      background-color: ${C.bg};
      background-position: center;
      background-size: contain;
      background-repeat: no-repeat;
      image-rendering: pixelated;
    }
    /* 아래 띠: 지금 비추는 게임 이름 */
    .name {
      flex: none;
      ${panel}
      padding: 0.35em 0.7em;
      text-align: left;
      font-size: 0.9em;
      color: ${C.text};
    }
    &:hover,
    &:focus-visible {
      ${pixelBox(C.accent)}
    }
  }
  /* 게임 격자: 3×3, 낮은 가로 화면 (휴대폰 가로)은 5칸 두 줄 */
  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5em;
    /* 넓은 화면: 칸은 작게, 사이는 넓게 */
    @media (min-width: 721px) {
      gap: 0.8em;
      .game {
        padding: 0.6em 0.2em 0.5em;
        img {
          width: 64px;
          height: 48px;
        }
      }
    }
    @media (min-width: 721px) and (max-height: 520px) {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }
  .game {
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
    /* 큰 화면과 같은 테두리 */
    ${pixelBox(C.line)}
    img {
      width: 80px;
      height: 60px;
      image-rendering: pixelated;
    }
    b {
      font-size: 0.95em;
      font-weight: normal;
      white-space: nowrap;
    }
    &:hover,
    &:focus-visible,
    &[data-spot='true'] {
      color: ${C.text};
      ${pixelBox(C.accent)}
    }
  }

  /* 난이도·내 쪽: 줄마다 이름표 + 글자 단추 */
  .switches {
    display: flex;
    flex-direction: column;
    gap: 0.35em;
  }
  /* 한 줄: 왼쪽 이름표, 오른쪽 글자 단추 (같은 너비로 나눔)
     (이름을 .switch로 하면 첫 화면에서 연 설정 창의 켜고 끄는 단추 (.switch)까지 이 모양이 됨) */
  .choice {
    display: grid;
    grid-template-columns: 4.5em minmax(0, 1fr);
    align-items: center;
    gap: 0.5em;
    .name {
      font-size: 0.85em;
      color: ${C.sub};
      white-space: nowrap;
    }
    .opts {
      display: grid;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      gap: 4px;
    }
    button {
      /* 위아래는 얇게 (그래도 손가락으로 누를 만큼 36px) */
      min-height: 36px;
      padding: 0.1em 0.3em;
      border: 0;
      font: inherit;
      font-size: 0.85em;
      line-height: 1.2;
      word-break: keep-all;
      cursor: pointer;
      small {
        display: block;
        font-size: 0.78em;
        line-height: 1.1;
        opacity: 0.8;
      }
      color: ${C.sub};
      background: ${C.panelDeep};
    }
    /* 고른 것: 테두리·글만 밝게 (시작 단추처럼 칠하지 않음) */
    button[data-on='true'] {
      color: ${C.ice};
      ${pixelBox(C.accent)}
    }
  }
  /* 노는 방식 한 칸: 바탕으로 나뉨 (테두리 없음), 제목 · 설명 · 단추 */
  .mode {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    padding: 0.75em 0.8em 0.5em;
    background: ${C.panelSoft};
    h2 {
      margin: 0;
      font-size: 1em;
      font-weight: normal;
      color: ${C.ice};
    }
    .desc {
      margin: -0.3em 0 0;
      font-size: 0.82em;
      line-height: 1.45;
      color: ${C.sub};
      word-break: keep-all;
    }
    > button {
      min-height: 3em;
    }
    /* 한 줄 칸: 제목·설명 | 단추 */
    &[data-inline='true'] {
      flex-direction: row;
      align-items: center;
      gap: 0.8em;
      .head {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 0.2em;
      }
      .desc {
        margin: 0;
      }
      > button {
        flex: none;
        min-width: 7.5em;
        min-height: 2.8em;
      }
    }
    .best {
      margin: 0;
      text-align: center;
      color: ${C.sub};
      b {
        color: ${C.ice};
        font-weight: 400;
      }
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
  /* 아주 낮은 화면 (아이폰 SE 1세대·휴대폰 가로): 게임 칸을 낮게 해서 스크롤 없이 */
  @media (max-height: 600px) {
    &[data-view='grid'] {
      gap: 0.6em;
      padding-top: max(0.8em, env(safe-area-inset-top));
      padding-bottom: 0.8em;
    }
    .game {
      gap: 0.2em;
      padding: 0.45em 0.2em 0.4em;
      img {
        width: 48px;
        height: 36px;
      }
    }
  }
`;
