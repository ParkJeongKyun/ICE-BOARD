/*
 * 화면 전환: 첫 화면 (게임·방식 고르기) → 컴퓨터와 / 한 화면 2인 / 연결 (방장·상대) → 온라인 대전
 * - 방 링크 (#room=번호 P2P · #relay=번호 서버)로 열면 바로 들어가는 연결 화면 (게임은 방장이 정해 알려 줌)
 * - 새로 고침: 컴퓨터와·한 화면 2인 판 안이었으면 그 판으로 바로, 온라인은 첫 화면에서 "다시 연결"
 * - 온라인 연결이 끊기면 판을 들고 연결 화면으로 (새 방으로 다시 이으면 방장 기록으로 이어 둠)
 */
import {
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useState,
} from 'react';
import type { Level } from '../games/omok/ai';
import { isGameId, type AnyGame, type GameId, type Side } from '../games/rules';
import type { Conn } from '../net/conn';
import type { Role, Session } from '../net/session';
import { roomFromHash } from '../online/links';
import { GAMES, preloadBoards, type PickId } from '../games/registry';
import { LoadFail, Loading, lazyLoad, whenIdle } from '../components/lazyLoad';
import Home from '../screens/Home';
import { AiMatch, LocalMatch, OnlineMatch } from '../match';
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
  type Via,
} from './store';
import { Global } from './theme';
import { useLang } from './i18n';

// 첫 화면에 없는 화면은 열 때 불러옴 (처음 받는 양을 줄임)
const TetrisGame = lazyLoad(() => import('../games/tetris/TetrisGame'));
const SlashGame = lazyLoad(() => import('../games/slash/SlashGame'));
const DerbyMatch = lazyLoad(() => import('../match/DerbyMatch'));
const OgCard = lazyLoad(() => import('../screens/OgCard'));
const PitchAtlas = lazyLoad(() => import('../games/baseball/ui/PitchAtlas'));
const Room = lazyLoad(() => import('../online/Room'));

type Screen =
  | { t: 'home' }
  /** 혼자 하기 (테트리스) */
  | { t: 'solo' }
  /** 혼자 하기 (슬래시 서바이벌) */
  | { t: 'slash' }
  /** 야구 홈런더비 (혼자) */
  | { t: 'derby'; level: Level }
  | { t: 'local'; kind: GameId }
  | {
      t: 'ai';
      kind: GameId;
      level: Level;
      resume?: { me: Side; game: AnyGame };
    }
  /** 방 번호로 연결 (P2P·서버), 링크로 열었으면 방 번호와 방식 */
  | {
      t: 'room';
      role: Role;
      kind: GameId | null;
      code?: string;
      via?: Via;
      resume?: Session | null;
    }
  /** 링크 미리 보기 그림 찍는 숨은 화면 (#og=게임) */
  | { t: 'og'; kind: GameId | 'home' }
  /** 야구 투구 도감 (숨은 화면 #atlas, 문서·검토용) */
  | { t: 'atlas' }
  | {
      t: 'online';
      role: Role;
      kind: GameId | null;
      link: Conn;
      resume?: Session | null;
    };

/** 처음 화면: 방 링크 > 새로 고침 전 판 > 첫 화면 */
function firstScreen(): Screen {
  const og = location.hash.match(/^#og=(\w+)$/)?.[1];
  if (og && (og === 'home' || isGameId(og))) return { t: 'og', kind: og };
  if (/^#atlas(\?|$)/.test(location.hash)) return { t: 'atlas' };
  const room = roomFromHash();
  if (room) return { t: 'room', role: 'guest', kind: null, ...room };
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
  // 방 링크로 열었으면 주소의 방 번호는 바로 지움 (대전 중 새로 고침해도 지난 방으로 다시 들어가지 않게)
  useEffect(() => {
    if (roomFromHash())
      history.replaceState(null, '', location.pathname + location.search);
    // 이미 열린 창에 방 링크를 붙여 넣으면 (주소 # 뒤만 바뀜) 첫 화면일 때 그리로
    const onHash = () => {
      if (!roomFromHash()) return;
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
  /** 끊긴 대국을 새 방으로 다시 연결 (방장: 새 방 번호, 상대: 방장의 새 방 번호를 넣음), 연결 방식은 하던 대로 */
  const reconnect = useCallback((s: Session) => {
    setScreen((cur) => {
      if (cur.t !== 'online')
        return { t: 'room', role: s.role, kind: s.kind, resume: s };
      cur.link.close();
      const via: Via = cur.link.via === 'server' ? 'server' : 'p2p';
      return { t: 'room', role: s.role, kind: s.kind, via, resume: s };
    });
  }, []);

  /**
   * 첫 화면에서 고르면: 따로 받는 화면 (테트리스·슬래시 서바이벌·홈런더비·방)은 다 받을 때까지 첫 화면을 그대로 둠 (빈 화면을 거치지 않게)
   * 판 (컴퓨터와·한 화면 둘이)은 바로 바꿈: 판 틀은 이미 있고, 판을 받다 실패해 새로 고쳐도 그 판으로 돌아오게
   */
  const go = useCallback((s: Screen) => {
    if (s.t === 'ai' || s.t === 'local') setScreen(s);
    else startTransition(() => setScreen(s));
  }, []);

  // 첫 화면이 뜬 뒤 쉬는 틈에 나머지 화면을 미리 받아 둠
  useEffect(
    () =>
      whenIdle(() => {
        preloadBoards();
        [TetrisGame, Room].forEach((c) => c.preload());
      }),
    []
  );
  // 숨은 게임은 그 게임 화면을 열었을 때만 받음 (첫 화면에서는 받지 않음)
  useEffect(() => {
    if (kind === 'slash') SlashGame.preload();
  }, [kind]);

  return (
    <>
      {/* 바탕 글꼴·색은 화면을 받는 동안에도 그대로 (Suspense 밖) */}
      <Global />
      <LoadFail>
        <Suspense fallback={<Loading />}>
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
                // 테트리스·슬래시 서바이벌 (혼자 하기)은 따로, 나머지는 1대1 게임
                if (p === 'solo')
                  return go({ t: kind === 'slash' ? 'slash' : 'solo' });
                if (p === 'derby') return go({ t: 'derby', level });
                if (kind === 'tetris' || kind === 'slash') return;
                // 홈런더비 카드의 온라인 단추: 친구와 1대1 (duel)
                if (kind === 'derby') {
                  if (p !== 'host' && p !== 'guest') return;
                  saveOnline(null);
                  return go({
                    t: 'room',
                    role: p,
                    kind: p === 'host' ? 'duel' : null,
                  });
                }
                if (p === 'ai') {
                  // 새로 시작 (이어하기는 onResume)
                  saveAi(null);
                  go({ t: 'ai', kind, level });
                } else if (p === 'local') go({ t: 'local', kind });
                else {
                  // 새 온라인 대국: 전에 저장한 대국은 버림
                  saveOnline(null);
                  go({
                    t: 'room',
                    role: p,
                    kind: p === 'host' ? kind : null,
                  });
                }
              }}
              onResume={(r) =>
                go(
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
          {screen.t === 'slash' && <SlashGame onExit={home} />}
          {screen.t === 'derby' && (
            <DerbyMatch level={screen.level} onExit={home} />
          )}
          {screen.t === 'og' && <OgCard kind={screen.kind} />}
          {screen.t === 'atlas' && <PitchAtlas />}
          {screen.t === 'room' && (
            <Room
              role={screen.role}
              kind={screen.kind}
              initial={screen.code}
              initialVia={screen.via}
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
