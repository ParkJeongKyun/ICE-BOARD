/*
 * 대전 화면 모양 (세 대전이 같이 씀)
 * 위: 나가기·게임 이름·시점 (아이콘)·규칙·설정, 두 사람 (차례인 쪽 강조, 잡은 기물, 말풍선), 상태 글
 * 가운데: 판, 아래: 판 밖 수 (한수쉼)·무르기·새 판·기권·채팅 (빠른 말은 채팅 창 안)
 * 되돌릴 수 없는 것 (진행 중 새 판·기권·온라인 나가기)은 확인 팝업으로 한 번 더 물음
 * 결과 창: 판이 보이게 아래쪽에, 열리면 [한 판 더]에 초점, X·Esc로 닫고 끝난 판을 봄
 */
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameId } from '../games/rules';
import { useConfirm } from '../components/Confirm';
import { Loading } from '../components/lazyLoad';
import { LeaveContext } from './leave';
import { useEscape } from '../components/escape';
import GamePicker from './GamePicker';
import { L, tr } from '../app/i18n';
import { IconButton } from '../components/icons';
import Rules from '../screens/Rules';
import Settings from '../screens/Settings';
import { GAMES, gameName, type Took } from '../games/registry';
import { Button } from '../app/theme';
import { EmotePop } from './Emotes';
import { Wrap, Top, Players, Actions, ResultBox } from './matchStyles';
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
      (await ask(switchGame.ask(k), L('바꾸자고 하기', 'Ask to switch')))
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
          '나갈까요? 상대와 연결이 끊겨요',
          'Leave the match? You will be disconnected'
        ),
        L('나가기', 'Leave'),
        true
      ))
    )
      onExit();
  };
  return (
    <LeaveContext.Provider value={leave}>
      <Wrap $fill={!!UI.fill}>
        <section className="side">
          <Top>
            <Button
              $tone="ghost"
              onClick={leave}
              aria-label={L('나가기', 'Leave')}
            >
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
              $tone="ghost"
              className={UI.views3d && !pending ? 'small' : 'rules'}
              disabled={pending}
              onClick={() => setRules(true)}
            >
              {L('규칙', 'Rules')}
            </Button>
            <Button
              $tone="ghost"
              className="small"
              onClick={() => setSettings(true)}
            >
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
                {p.icon && <img className="chip" src={p.icon} alt="" />}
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
          <Suspense fallback={<Loading />}>{board}</Suspense>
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
                    L(
                      '기권할까요? 이 게임은 지게 돼요',
                      'Resign? You will lose this game.'
                    ),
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
    </LeaveContext.Provider>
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
