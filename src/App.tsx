/*
 * 화면 전환: 첫 화면 (게임·방식 고르기) → 컴퓨터와 / 한 화면 2인 / 연결 (방장·상대) → 온라인 대전
 * - 초대 링크 (#join=코드)로 열면 바로 참가 연결 화면 (게임은 방장이 정해 알려 줌)
 * - 새로 고침: 컴퓨터와·한 화면 2인 판 안이었으면 그 판으로 바로, 온라인은 첫 화면에서 "다시 연결"
 * - 온라인 연결이 끊기면 판을 들고 연결 화면으로 (새 코드로 다시 이으면 방장 기록으로 이어 둠)
 */
import { useCallback, useEffect, useState } from 'react';
import type { Level } from './games/omokAi';
import type { AnyGame, GameId, Side } from './games/rules';
import type { Link } from './net/link';
import type { Role, Session } from './net/session';
import Connect, { joinFromHash } from './ui/Connect';
import Home from './ui/Home';
import { AiMatch, LocalMatch, OnlineMatch } from './ui/Match';
import {
  loadAi,
  loadKind,
  loadLevel,
  loadName,
  loadScreen,
  saveAi,
  saveKind,
  saveLevel,
  saveName,
  saveOnline,
  saveScreen,
} from './ui/store';
import { Global } from './ui/theme';

type Screen =
  | { t: 'home' }
  | { t: 'local'; kind: GameId }
  | {
      t: 'ai';
      kind: GameId;
      level: Level;
      resume?: { me: Side; game: AnyGame };
    }
  | {
      t: 'connect';
      role: Role;
      kind: GameId | null;
      code?: string;
      resume?: Session | null;
    }
  | {
      t: 'online';
      role: Role;
      kind: GameId | null;
      link: Link;
      resume?: Session | null;
    };

/** 처음 화면: 초대 링크 > 새로 고침 전 판 > 첫 화면 */
function firstScreen(): Screen {
  const code = joinFromHash();
  if (code) return { t: 'connect', role: 'guest', kind: null, code };
  const last = loadScreen();
  if (last?.t === 'local') return { t: 'local', kind: last.kind };
  if (last?.t === 'ai') {
    const saved = loadAi();
    if (saved)
      return { t: 'ai', kind: saved.kind, level: saved.level, resume: saved };
  }
  return { t: 'home' };
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(firstScreen);
  // 초대 링크로 열었으면 주소의 초대 코드는 바로 지움 (대전 중 새로 고침해도 지난 초대로 다시 참가하지 않게)
  useEffect(() => {
    if (joinFromHash())
      history.replaceState(null, '', location.pathname + location.search);
  }, []);
  const [name, setName] = useState(loadName);
  const [level, setLevel] = useState<Level>(loadLevel);
  const [kind, setKind] = useState<GameId>(loadKind);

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
      (link: Link) =>
        setScreen({ t: 'online', role, kind, link, resume }),
    []
  );
  /** 끊긴 대국을 새 코드로 다시 연결 (방장: 새 초대 코드, 상대: 방장의 새 초대 코드를 넣음) */
  const reconnect = useCallback((s: Session) => {
    setScreen((cur) => {
      if (cur.t === 'online') cur.link.close();
      return { t: 'connect', role: s.role, kind: s.kind, resume: s };
    });
  }, []);

  return (
    <>
      <Global />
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
          kind={kind}
          onKind={(k) => {
            setKind(k);
            saveKind(k);
          }}
          onPick={(p) => {
            if (p === 'ai') {
              // 새로 시작 (이어하기는 onResume)
              saveAi(null);
              setScreen({ t: 'ai', kind, level });
            } else if (p === 'local') setScreen({ t: 'local', kind });
            else {
              // 새 온라인 대국: 전에 저장한 대국은 버림
              saveOnline(null);
              setScreen({
                t: 'connect',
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
                    t: 'connect',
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
          resume={screen.resume}
          onExit={home}
        />
      )}
      {screen.t === 'connect' && (
        <Connect
          role={screen.role}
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
    </>
  );
}
