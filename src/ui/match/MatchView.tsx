/*
 * 대전 화면 모양 (세 대전이 같이 씀)
 * 위: 나가기·게임 이름·시점 (아이콘)·규칙·설정, 두 사람 (차례인 쪽 강조, 잡은 기물, 말풍선), 상태 글
 * 가운데: 판, 아래: 판 밖 수 (한수쉼)·무르기·새 판·기권·채팅 (빠른 말은 채팅 창 안)
 * 되돌릴 수 없는 것 (진행 중 새 판·기권·온라인 나가기)은 확인 팝업으로 한 번 더 물음
 * 결과 창: 판이 보이게 아래쪽에, 열리면 [한 판 더]에 초점, X·Esc로 닫고 끝난 판을 봄
 */
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import styled, { keyframes } from 'styled-components';
import type { GameId } from '../../games/rules';
import { useConfirm } from '../Confirm';
import { useEscape } from '../escape';
import GamePicker from './GamePicker';
import { L, tr } from '../i18n';
import { IconButton } from '../icons';
import Rules from '../screens/Rules';
import Settings from '../screens/Settings';
import { GAMES, gameName, type Took } from '../games';
import { Button, C, PHONE, panel, pixelBox } from '../theme';
import { EmotePop } from './Emotes';
import type { Bubble } from './hooks';

export type Player = Took & {
  icon: string;
  name: string;
  active: boolean;
  /** 이름 옆 말풍선 (채팅) */
  bubble?: Bubble;
  /** 이름표 위에 잠깐 뜨는 감정 표현 (key: 같은 표현을 또 보내도 다시 튀어나오게) */
  emote?: { id: number; key: number };
};

export type Result = {
  title: string;
  sub: string;
  /** [한 판 더] (온라인은 청하기) */
  again: { label: string; disabled?: boolean; onClick: () => void };
  /** [다른 게임] (온라인 방: 게임 바꾸기 창을 엶) */
  other?: { label: string; disabled?: boolean; onClick: () => void };
  /** 결과 창을 닫고 판 보기 */
  onView: () => void;
  prompt?: ReactNode;
};

export default function MatchView({
  kind,
  rulesKind,
  pending = false,
  mode,
  onExit,
  online,
  players,
  status,
  notice,
  prompt,
  board,
  flat,
  extra,
  actions,
  newGame,
  resign,
  switchGame,
  chat,
  emotes,
  result,
}: {
  kind: GameId;
  /** 이름·규칙 창에 보일 게임 (다르면: 홈런더비는 야구 판이지만 이름·규칙은 따로) */
  rulesKind?: 'derby';
  /** 아직 어떤 게임인지 모름 (온라인 상대가 방장의 시작을 기다리는 중): 게임 이름·규칙·시점 단추를 숨김 */
  pending?: boolean;
  mode: string;
  onExit: () => void;
  online?: 'on' | 'off';
  /** [나, 상대] */
  players: [Player, Player];
  status: string;
  notice?: string | null;
  prompt?: ReactNode;
  board: ReactNode;
  /** 시점 바꾸기 (판을 기울여 볼 수 있는 게임만 단추가 보임) */
  flat: { on: boolean; toggle: () => void };
  /** 판 밖 단추로 두는 수 (장기 한수쉼) */
  extra?: { enabled: boolean; onPress: () => void };
  /** 아래 단추들 (무르기) */
  actions: ReactNode;
  /** 새 판: ask가 있으면 (판이 진행 중) 그 말로 한 번 더 묻고 나서 */
  newGame: {
    label: string;
    enabled: boolean;
    ask: string | null;
    onNew: () => void;
  };
  /** 기권 (온라인만, 묻고 나서) */
  resign?: { enabled: boolean; onResign: () => void };
  /** 게임 바꾸기 (온라인 방): 고른 게임으로 새 판을 청함, ask가 있으면 (판이 진행 중) 한 번 더 묻고 나서 */
  switchGame?: {
    label: string;
    enabled: boolean;
    ask: ((k: GameId) => string) | null;
    onPick: (k: GameId) => void;
  };
  /** 채팅 단추 (단추 줄 끝, 누르면 팝업) */
  chat: ReactNode;
  /** 감정 표현 단추 (단추 줄 끝 채팅 바로 옆, 누르면 위로 펼쳐짐) */
  emotes?: ReactNode;
  result: Result | null;
}) {
  const [dialog, ask] = useConfirm();
  const [picking, setPicking] = useState(false);
  // 고르는 사이 상대 요청이 오거나 연결이 흔들리면 (못 청함) 창을 닫아 요청이 보이게
  const canSwitch = !!switchGame?.enabled;
  useEffect(() => {
    if (!canSwitch) setPicking(false);
  }, [canSwitch]);
  const pick = async (k: GameId) => {
    setPicking(false);
    if (!switchGame) return;
    if (
      !switchGame.ask ||
      (await ask(switchGame.ask(k), L('바꾸자고 청하기', 'Ask to switch')))
    )
      switchGame.onPick(k);
  };
  const [rules, setRules] = useState(false);
  const [settings, setSettings] = useState(false);
  const UI = GAMES[kind];
  // 화면을 꽉 채우는 게임 (야구): 이 화면에 있는 동안 페이지가 위아래로 스크롤·출렁이지 않게
  useEffect(() => {
    if (!UI.fill) return;
    const els = [document.documentElement, document.body];
    const before = els.map((e) => [
      e.style.overflow,
      e.style.overscrollBehavior,
    ]);
    for (const e of els) {
      e.style.overflow = 'hidden';
      e.style.overscrollBehavior = 'none';
    }
    return () =>
      els.forEach((e, i) => {
        e.style.overflow = before[i][0];
        e.style.overscrollBehavior = before[i][1];
      });
  }, [UI.fill]);
  const leave = async () => {
    if (
      online !== 'on' ||
      (await ask(
        L(
          '대전에서 나갈까요? 연결이 끊겨요',
          'Leave the match? You will be disconnected'
        ),
        L('나가기', 'Leave'),
        true
      ))
    )
      onExit();
  };
  return (
    <Wrap $fill={!!UI.fill}>
      <section className="side">
        <Top>
          <Button onClick={leave} aria-label={L('나가기', 'Leave')}>
            ←
          </Button>
          <div className="title">
            <b>
              {pending
                ? L('온라인 대전', 'Online match')
                : gameName(rulesKind ?? kind)}
            </b>
            <small>
              {online && <i className="dot" data-on={online === 'on'} />}
              {mode}
            </small>
          </div>
          {/* 시점: 지금 3D면 평면 아이콘 (누르면 평면), 평면이면 정육면체 */}
          {UI.views3d && !pending && (
            <IconButton
              className="view"
              icon={flat.on ? 'cube' : 'flat'}
              label={
                flat.on
                  ? L('3D로 보기', '3D view')
                  : L('평면으로 보기', 'Flat view')
              }
              onClick={flat.toggle}
            />
          )}
          <Button
            className={UI.views3d && !pending ? 'small' : 'rules'}
            disabled={pending}
            onClick={() => setRules(true)}
          >
            {L('규칙', 'Rules')}
          </Button>
          <Button className="small" onClick={() => setSettings(true)}>
            {L('설정', 'Settings')}
          </Button>
        </Top>
        {rules && (
          <Rules kind={rulesKind ?? kind} onClose={() => setRules(false)} />
        )}
        {settings && <Settings onClose={() => setSettings(false)} />}

        <Players className="players">
          {players.map((p, k) => (
            <div key={k} className="p" data-active={p.active}>
              <img className="chip" src={p.icon} alt="" />
              <div className="who">
                <span>{p.name}</span>
                {(p.took?.length || p.lead) && (
                  <span
                    className="took"
                    aria-label={L(
                      `잡은 기물 ${p.took?.length ?? 0}개`,
                      `${p.took?.length ?? 0} captured`
                    )}
                  >
                    {p.took?.map((src, j) => (
                      <img key={j} src={src} alt="" />
                    ))}
                    {!!p.lead && <b>+{p.lead}</b>}
                  </span>
                )}
              </div>
              {p.bubble && <em key={p.bubble.key}>{p.bubble.text}</em>}
              {p.emote && <EmotePop key={p.emote.key} id={p.emote.id} />}
            </div>
          ))}
        </Players>

        <p className="status" role="status">
          {status}
        </p>
        {notice && <p className="notice">{notice}</p>}
        {!result && prompt}
      </section>

      <section className="stage">
        <Suspense fallback={null}>{board}</Suspense>
      </section>

      <section className="bar">
        <Actions>
          {UI.extra && extra && (
            <Button disabled={!extra.enabled} onClick={extra.onPress}>
              {tr(UI.extra.label)}
            </Button>
          )}
          {actions}
          <Button
            disabled={!newGame.enabled}
            onClick={async () =>
              (!newGame.ask ||
                (await ask(newGame.ask, L('새 게임', 'New game')))) &&
              newGame.onNew()
            }
          >
            {newGame.label}
          </Button>
          {switchGame && (
            <Button
              disabled={!switchGame.enabled}
              onClick={() => setPicking(true)}
            >
              {switchGame.label}
            </Button>
          )}
          {resign && (
            <Button
              $tone="red"
              disabled={!resign.enabled}
              onClick={async () =>
                (await ask(
                  L('기권할까요?', 'Resign?'),
                  L('기권', 'Resign'),
                  true
                )) && resign.onResign()
              }
            >
              {L('기권', 'Resign')}
            </Button>
          )}
          {chat}
          {emotes}
        </Actions>
      </section>

      {/* 결과 창은 다른 창 (게임 고르기·확인·규칙·설정)이 닫힌 뒤에: 위에 뜬 창의 초점·Esc를 빼앗지 않게 */}
      {result && !picking && !dialog && !rules && !settings && (
        <ResultCard
          {...result}
          other={
            switchGame && {
              label: L('다른 게임', 'Other game'),
              disabled: !switchGame.enabled,
              onClick: () => setPicking(true),
            }
          }
        />
      )}
      {picking && switchGame && (
        <GamePicker
          current={kind}
          onPick={pick}
          onClose={() => setPicking(false)}
        />
      )}
      {dialog}
    </Wrap>
  );
}

function ResultCard({ title, sub, again, other, onView, prompt }: Result) {
  const first = useRef<HTMLButtonElement>(null);
  // 열릴 때 한 번만 초점 (다시 그려질 때마다 옮기면 채팅 입력 중 초점을 빼앗아 Enter가 [한 판 더]를 누름)
  useEffect(() => {
    // 글을 쓰는 중이면 (채팅) 초점을 빼앗지 않음: Enter가 [한 판 더]를 누르지 않게
    const t = document.activeElement;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    // 손가락 기기는 키보드로 누를 일이 없어 초점 테두리만 보이므로 옮기지 않음
    if (matchMedia('(pointer: coarse)').matches) return;
    first.current?.focus();
  }, []);
  useEscape(onView);
  return (
    <ResultBox role="dialog" aria-modal="true" aria-label={title}>
      <div className="card">
        {/* X: 결과 창을 닫고 끝난 판을 봄 */}
        <IconButton
          className="x"
          icon="close"
          label={L('닫기', 'Close')}
          onClick={onView}
        />
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
        {prompt}
        <div className="row">
          <Button
            ref={first}
            $tone="ice"
            disabled={again.disabled}
            onClick={again.onClick}
          >
            {again.label}
          </Button>
          {other && (
            <Button disabled={other.disabled} onClick={other.onClick}>
              {other.label}
            </Button>
          )}
        </div>
      </div>
    </ResultBox>
  );
}

const pop = keyframes`
  0% { opacity: 0; transform: translate(-50%, 0.3em) scale(0.9); }
  15%, 85% { opacity: 1; transform: translate(-50%, 0) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -0.3em); }
`;
const rise = keyframes`
  from { opacity: 0; transform: translateY(0.6em); }
  to { opacity: 1; transform: none; }
`;

const Wrap = styled.main<{ $fill: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6em;
  min-height: 100dvh;
  /* 꽉 채우는 게임: 화면 높이 그대로, 넘치는 것 없이 (판이 남은 자리에 맞춰 줄어듦) */
  ${(p) =>
    p.$fill &&
    `
    height: 100dvh;
    min-height: 0;
    overflow: hidden;
    && .stage {
      align-items: stretch;
    }
    /* 휴대폰: 경기장에 자리를 더 주려고 둘레를 조금씩 줄임 */
    ${PHONE} {
      gap: 0.35em;
      && .side {
        gap: 0.35em;
      }
      && .p {
        padding: 0.35em 0.7em;
      }
      && .bar {
        padding-top: 0.3em;
        padding-bottom: max(0.5em, env(safe-area-inset-bottom));
      }
    }
  `}
  padding: max(0.8em, env(safe-area-inset-top)) 0.8em 0;
  overflow-x: hidden;
  user-select: none;

  .side,
  .bar {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    width: min(40rem, 100%);
  }
  /* 판: 남은 자리 가운데 */
  .stage {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
  }
  /* 단추 줄: 아래 (휴대폰은 화면 아래에 붙여 엄지로) */
  .bar {
    padding-bottom: max(1em, env(safe-area-inset-bottom));
  }
  ${PHONE} {
    .bar {
      position: sticky;
      bottom: 0;
      z-index: 5;
      padding-top: 0.5em;
      background: ${C.bg};
    }
  }
  /* 휴대폰 가로: 판은 왼쪽, 나머지는 오른쪽 */
  @media (orientation: landscape) and (max-height: 540px) {
    display: grid;
    grid-template-columns: 1fr minmax(14rem, 38%);
    grid-template-rows: auto 1fr;
    grid-template-areas: 'stage side' 'stage bar';
    align-items: start;
    padding: max(0.5em, env(safe-area-inset-top))
      max(0.8em, env(safe-area-inset-right)) 0.5em
      max(0.8em, env(safe-area-inset-left));
    .side {
      grid-area: side;
      width: 100%;
    }
    .stage {
      grid-area: stage;
      height: 100%;
    }
    .bar {
      grid-area: bar;
      position: static;
      width: 100%;
      align-self: end;
    }
  }

  /*
   * 꽉 채우는 게임 (야구)의 휴대폰 가로: 위에 얇은 줄 하나 (나가기·이름·두 사람·상태 | 단추),
   * 그 아래는 판이 화면을 다 씀 (판 안에서 왼쪽·오른쪽 엄지 단추와 가운데 경기장)
   */
  ${(p) =>
    p.$fill &&
    `
    @media (orientation: landscape) and (max-height: 540px) {
      && {
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-rows: auto minmax(0, 1fr);
        grid-template-areas: 'side bar' 'stage stage';
        gap: 0.3em 0.6em;
        padding-top: max(0.35em, env(safe-area-inset-top));
        padding-bottom: max(0.35em, env(safe-area-inset-bottom));
      }
      && .side {
        flex-direction: row;
        align-items: center;
        gap: 0.5em;
        min-width: 0;
        font-size: 0.78em;
      }
      && .side > header {
        width: auto;
        flex: none;
        gap: 0.45em;
      }
      && .side > header button {
        padding-left: 0.55em;
        padding-right: 0.55em;
      }
      /* 게임 이름이 글자마다 줄바꿈되지 않게 한 줄로 */
      && .side > header .title {
        white-space: nowrap;
      }
      && .players {
        width: auto;
        flex: none;
      }
      && .players .p {
        padding: 0.25em 0.55em;
      }
      /* 말풍선·감정 표현은 이름표 아래로 (위는 화면 끝) */
      && .players .p > em {
        bottom: auto;
        top: calc(100% + 0.3em);
      }
      && .players .p > img:not(.chip) {
        bottom: auto;
        top: calc(100% - 0.3em);
      }
      && .status {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      && .bar {
        flex-direction: row;
        align-self: center;
        width: auto;
        padding: 0;
        font-size: 0.78em;
      }
      && .bar > div {
        flex-wrap: nowrap;
        gap: 0.35em;
      }
      /* 위 줄 단추는 낮게 (경기장에 높이를 더 주려고) */
      && .side button,
      && .bar button {
        min-height: 0;
        height: 2.5em;
        padding-top: 0;
        padding-bottom: 0;
      }
      && .bar .toggle {
        width: 2.5em;
        height: 2.5em;
        padding: 0;
      }
      && .bar .toggle img {
        width: 70%;
        height: auto;
      }
      /* 감정 표현 고르기는 단추 아래로 펼침 */
      && .bar .fan {
        bottom: auto;
        top: calc(100% + 10px);
      }
    }
  `}
  .status {
    margin: 0;
    font-size: 0.95em;
    font-weight: 650;
    color: ${C.ice};
  }
  .notice {
    margin: 0;
    padding: 0.4em 0.8em;
    font-size: 0.85em;
    color: ${C.sub};
    background: ${C.panelDeep};
  }
`;

const Top = styled.header`
  display: flex;
  align-items: center;
  gap: 0.8em;
  width: min(40rem, 100%);

  .title {
    display: flex;
    flex-direction: column;
    b {
      font-size: 1.15em;
    }
    small {
      display: flex;
      align-items: center;
      gap: 0.35em;
      font-size: 0.75em;
      color: ${C.sub};
    }
  }
  .rules,
  .view {
    margin-left: auto;
    font-size: 0.85em;
  }
  .small {
    font-size: 0.85em;
  }
  .dot {
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: ${C.red};
  }
  .dot[data-on='true'] {
    background: #5fd39a;
  }
`;

const Players = styled.div`
  display: flex;
  gap: 0.5em;
  width: min(40rem, 100%);

  .p {
    position: relative;
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.55em;
    min-width: 0;
    padding: 0.6em 0.8em;
    ${panel}
    color: ${C.sub};
    transition:
      box-shadow 0.2s,
      color 0.2s;
  }
  .who {
    display: flex;
    flex-direction: column;
    min-width: 0;
    > span:first-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  /* 잡은 기물: 작은 그림 줄 + 점수 차 */
  .took {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1px;
    min-height: 14px;
    img {
      height: 14px;
      width: auto;
      image-rendering: pixelated;
    }
    b {
      margin-left: 4px;
      font-weight: 400;
      font-size: 0.8em;
      color: ${C.ice};
    }
  }
  .p[data-active='true'] {
    color: ${C.text};
    background: #15305a;
    ${pixelBox(C.accent)}
  }
  .chip {
    flex-shrink: 0;
    width: auto;
    height: 28px;
    image-rendering: pixelated;
  }
  em {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 0.3em);
    z-index: 5;
    padding: 0.3em 0.7em;
    font-style: normal;
    font-size: 0.85em;
    white-space: nowrap;
    color: ${C.ink};
    background: ${C.ice};
    animation: ${pop} 2.2s ease forwards;
    pointer-events: none;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5em;

  ${PHONE} {
    width: 100%;
    > * {
      flex: 1;
      padding: 0 0.6em;
    }
  }
`;

export const Prompt = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5em;
  padding: 0.5em 0.6em 0.5em 1em;
  background: ${C.panel};
  ${pixelBox(C.accent)}
  span {
    font-size: 0.9em;
  }
`;

/* 결과 창: 아래쪽에 (끝난 판이 보이게) */
const ResultBox = styled.div`
  position: fixed;
  inset: 0;
  /* 채팅 창 (50)보다 위: 결과 창이 보이는 맨 위 창이라 Esc도 이것부터 닫힘 */
  z-index: 55;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1em 1em max(14dvh, 1em + env(safe-area-inset-bottom));
  background: rgba(6, 11, 22, 0.4);

  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6em;
    min-width: min(20rem, 100%);
    padding: 1.4em 1.4em 1.2em;
    text-align: center;
    background: ${C.panel};
    ${pixelBox(C.lineStrong, '#040a16')}
    animation: ${rise} 0.3s ease-out;
  }
  .x {
    position: absolute;
    top: 0.3em;
    right: 0.3em;
  }
  h2 {
    margin: 0;
    font-size: 2em;
    font-weight: 400;
    color: ${C.ice};
  }
  p {
    margin: 0 0 0.5em;
    color: ${C.sub};
    /* 한글은 낱말 사이에서만 줄바꿈 (이름이 글자 중간에서 끊기지 않게) */
    word-break: keep-all;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5em;
  }
`;
