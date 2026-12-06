/*
 * 화면 전환: 첫 화면 (게임·방식 고르기) → 컴퓨터와 / 한 화면 2인 / 연결 (방장·상대) → 온라인 대전
 * - 초대 링크 (#join=코드)로 열면 바로 참가 연결 화면 (게임은 방장이 정해 알려 줌)
 * - 새로 고침: 컴퓨터와·한 화면 2인 판 안이었으면 그 판으로 바로, 온라인은 첫 화면에서 "다시 연결"
 * - 온라인 연결이 끊기면 판을 들고 연결 화면으로 (새 코드로 다시 이으면 방장 기록으로 이어 둠)
 */
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { Level } from './games/omokAi';
import { isGameId, type AnyGame, type GameId, type Side } from './games/rules';
import type { Conn } from './net/conn';
import type { Role, Session } from './net/session';
import { answerFromHash, joinFromHash, roomFromHash } from './ui/online/links';
import { GAMES, preloadBoards, type PickId } from './ui/games';
import { LoadFail, lazyLoad, whenIdle } from './ui/lazyLoad';
import Home from './ui/screens/Home';
import { AiMatch, LocalMatch, OnlineMatch } from './ui/match';
import {
  loadAi,
  loadKind,
  loadLevel,
  loadName,
  loadScreen,
  loadSide,
  saveAi,
  saveKind,
  saveLevel,
  saveName,
  saveOnline,
  saveScreen,
  saveSide,
  type SidePick,
} from './ui/store';
import { Global } from './ui/theme';
import { useLang } from './ui/i18n';

// 첫 화면에 없는 화면은 열 때 불러옴 (처음 받는 양을 줄임)
const TetrisGame = lazyLoad(() => import('./ui/tetris/TetrisGame'));
const DerbyMatch = lazyLoad(() => import('./ui/match/DerbyMatch'));
const OgCard = lazyLoad(() => import('./ui/screens/OgCard'));
const Room = lazyLoad(() => import('./ui/online/Room'));
const Connect = lazyLoad(() => import('./ui/online/Connect'));
const AnswerRelay = lazyLoad(() =>
  import('./ui/online/Connect').then((m) => ({ default: m.AnswerRelay }))
);

type Screen =
  | { t: 'home' }
  /** 혼자 하기 (테트리스) */
  | { t: 'solo' }
  /** 야구 홈런더비 (혼자) */
  | { t: 'derby'; level: Level }
  /** 응답 링크 (QR)로 연 창: 방장 화면으로 응답 코드를 넘겨줌 */
  | { t: 'relay'; code: string }
  | { t: 'local'; kind: GameId }
  | {
      t: 'ai';
      kind: GameId;
      level: Level;
      resume?: { me: Side; game: AnyGame };
    }
  /** 방 번호로 연결 (기본) */
  | {
      t: 'room';
      role: Role;
      kind: GameId | null;
      code?: string;
      resume?: Session | null;
    }
  /** 서버 없이 코드로 연결 */
  | {
      t: 'connect';
      role: Role;
      kind: GameId | null;
      code?: string;
      resume?: Session | null;
    }
  /** 링크 미리 보기 그림 찍는 숨은 화면 (#og=게임) */
  | { t: 'og'; kind: GameId | 'home' }
  | {
      t: 'online';
      role: Role;
      kind: GameId | null;
      link: Conn;
      resume?: Session | null;
    };

/** 처음 화면: 초대 링크 > 새로 고침 전 판 > 첫 화면 */
function firstScreen(): Screen {
  const og = location.hash.match(/^#og=(\w+)$/)?.[1];
  if (og && (og === 'home' || isGameId(og))) return { t: 'og', kind: og };
  const code = joinFromHash();
  if (code) return { t: 'connect', role: 'guest', kind: null, code };
  const room = roomFromHash();
  if (room) return { t: 'room', role: 'guest', kind: null, code: room };
  const answer = answerFromHash();
  if (answer) return { t: 'relay', code: answer };
  const last = loadScreen();
  // 한 화면 둘이가 없는 게임 (원카드·배틀십)이면 첫 화면으로
  if (last?.t === 'local' && GAMES[last.kind].hotSeat)
    return { t: 'local', kind: last.kind };
  if (last?.t === 'ai') {
    const saved = loadAi();
    if (saved)
      return { t: 'ai', kind: saved.kind, level: saved.level, resume: saved };
  }
  return { t: 'home' };
}

export default function App() {
  // 말을 바꾸면 여기서부터 다시 그려 모든 글이 바뀜 (판·연결은 그대로)
  useLang();
  const [screen, setScreen] = useState<Screen>(firstScreen);
  // 초대 링크로 열었으면 주소의 초대 코드는 바로 지움 (대전 중 새로 고침해도 지난 초대로 다시 참가하지 않게)
  useEffect(() => {
    if (joinFromHash() || answerFromHash() || roomFromHash())
      history.replaceState(null, '', location.pathname + location.search);
    // 이미 열린 창에 방 링크·초대 링크를 붙여 넣으면 (주소 # 뒤만 바뀜) 첫 화면일 때 그리로
    const onHash = () => {
      if (!(joinFromHash() || answerFromHash() || roomFromHash())) return;
      const next = firstScreen();
      history.replaceState(null, '', location.pathname + location.search);
      setScreen((cur) => (cur.t === 'home' ? next : cur));
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const [name, setName] = useState(loadName);
  const [level, setLevel] = useState<Level>(loadLevel);
  const [kind, setKind] = useState<PickId>(loadKind);
  const [side, setSide] = useState<SidePick>(loadSide);

  // 판 안에 있는지 기억 (새로 고침하면 그 판으로)
  useEffect(() => {
    saveScreen(
      screen.t === 'local'
        ? { t: 'local', kind: screen.kind }
        : screen.t === 'ai'
          ? { t: 'ai' }
          : null
    );
  }, [screen]);

  const home = useCallback(() => {
    // 초대 링크로 들어왔던 주소는 지움 (새로 고침해도 다시 참가 화면으로 가지 않게)
    if (location.hash)
      history.replaceState(null, '', location.pathname + location.search);
    // 대전에서 나가면 연결을 닫음 (화면 정리 효과에서 닫으면 개발 모드에서 열자마자 닫힘)
    setScreen((s) => {
      if (s.t === 'online') s.link.close();
      return { t: 'home' };
    });
  }, []);
  const ready = useCallback(
    (role: Role, kind: GameId | null, resume?: Session | null) =>
      (link: Conn) =>
        setScreen({ t: 'online', role, kind, link, resume }),
    []
  );
  /** 끊긴 대국을 새 방으로 다시 연결 (방장: 새 방 번호, 상대: 방장의 새 방 번호를 넣음) */
  const reconnect = useCallback((s: Session) => {
    setScreen((cur) => {
      if (cur.t === 'online') cur.link.close();
      return { t: 'room', role: s.role, kind: s.kind, resume: s };
    });
  }, []);

  // 첫 화면이 뜬 뒤 쉬는 틈에 나머지 화면을 미리 받아 둠
  useEffect(
    () =>
      whenIdle(() => {
        preloadBoards();
        [TetrisGame, Room, Connect].forEach((c) => c.preload());
      }),
    []
  );

  return (
    <>
      {/* 바탕 글꼴·색은 화면을 받는 동안에도 그대로 (Suspense 밖) */}
      <Global />
      <LoadFail>
        <Suspense fallback={null}>
          {screen.t === 'home' && (
            <Home
              name={name}
              onName={(n) => {
                setName(n);
                saveName(n);
              }}
              level={level}
              onLevel={(l) => {
                setLevel(l);
                saveLevel(l);
              }}
              side={side}
              onSide={(v) => {
                setSide(v);
                saveSide(v);
              }}
              kind={kind}
              onKind={(k) => {
                setKind(k);
                saveKind(k);
              }}
              onPick={(p) => {
                // 테트리스 (혼자 하기)는 따로, 나머지는 1대1 게임
                if (p === 'solo') return setScreen({ t: 'solo' });
                if (p === 'derby') return setScreen({ t: 'derby', level });
                if (kind === 'tetris') return;
                // 홈런더비 카드의 온라인 단추: 친구와 1대1 (duel)
                if (kind === 'derby') {
                  if (p !== 'host' && p !== 'guest') return;
                  saveOnline(null);
                  return setScreen({
                    t: 'room',
                    role: p,
                    kind: p === 'host' ? 'duel' : null,
                  });
                }
                if (p === 'ai') {
                  // 새로 시작 (이어하기는 onResume)
                  saveAi(null);
                  setScreen({ t: 'ai', kind, level });
                } else if (p === 'local') setScreen({ t: 'local', kind });
                else {
                  // 새 온라인 대국: 전에 저장한 대국은 버림
                  saveOnline(null);
                  setScreen({
                    t: 'room',
                    role: p,
                    kind: p === 'host' ? kind : null,
                  });
                }
              }}
              onResume={(r) =>
                setScreen(
                  r.t === 'ai'
                    ? {
                        t: 'ai',
                        kind: r.save.kind,
                        level: r.save.level,
                        resume: r.save,
                      }
                    : {
                        t: 'room',
                        role: r.session.role,
                        kind: r.session.kind,
                        resume: r.session,
                      }
                )
              }
            />
          )}
          {screen.t === 'local' && (
            <LocalMatch key={screen.kind} kind={screen.kind} onExit={home} />
          )}
          {screen.t === 'ai' && (
            <AiMatch
              kind={screen.kind}
              level={screen.level}
              side={side}
              resume={screen.resume}
              onExit={home}
            />
          )}
          {screen.t === 'solo' && <TetrisGame onExit={home} />}
          {screen.t === 'derby' && (
            <DerbyMatch level={screen.level} onExit={home} />
          )}
          {screen.t === 'og' && <OgCard kind={screen.kind} />}
          {screen.t === 'relay' && (
            <AnswerRelay code={screen.code} onHome={home} />
          )}
          {screen.t === 'room' && (
            <Room
              role={screen.role}
              kind={screen.kind}
              initial={screen.code}
              resuming={!!screen.resume}
              onReady={ready(screen.role, screen.kind, screen.resume)}
              onManual={() =>
                setScreen({
                  t: 'connect',
                  role: screen.role,
                  kind: screen.kind,
                  resume: screen.resume,
                })
              }
              onBack={home}
            />
          )}
          {screen.t === 'connect' && (
            <Connect
              role={screen.role}
              kind={screen.kind}
              initial={screen.code}
              resuming={!!screen.resume}
              onReady={ready(screen.role, screen.kind, screen.resume)}
              onBack={home}
            />
          )}
          {screen.t === 'online' && (
            <OnlineMatch
              link={screen.link}
              role={screen.role}
              kind={screen.kind}
              name={name.trim()}
              resume={screen.resume}
              onExit={home}
              onReconnect={reconnect}
            />
          )}
        </Suspense>
      </LoadFail>
    </>
  );
}
