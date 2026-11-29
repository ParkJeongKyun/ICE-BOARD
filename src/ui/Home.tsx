/*
 * 첫 화면: 게임 고르기 (오목·체스·장기) → 컴퓨터와 / 한 화면 2인 / 방 만들기 / 초대받아 들어가기
 * 저장된 판이 있으면 맨 위에 이어하기 (컴퓨터와), 다시 연결 (온라인)
 */
import styled from 'styled-components';
import type { Level } from '../games/omokAi';
import { RULES, type GameId } from '../games/rules';
import { over, type Session } from '../net/session';
import { useState } from 'react';
import { loadAi, loadBuzz, loadOnline, saveBuzz, type AiSave } from './store';
import { Button, C, PHONE, panel, pixelBox } from './theme';

const GAMES: GameId[] = ['omok', 'chess', 'janggi'];

export type Resume =
  { t: 'ai'; save: AiSave } | { t: 'online'; session: Session };

export type Pick = 'ai' | 'local' | 'host' | 'guest';

export const LEVELS: { id: Level; name: string }[] = [
  { id: 'easy', name: '쉬움' },
  { id: 'normal', name: '보통' },
  { id: 'hard', name: '어려움' },
];

export default function Home({
  name,
  onName,
  level,
  onLevel,
  kind,
  onKind,
  onPick,
  onResume,
}: {
  name: string;
  onName: (n: string) => void;
  level: Level;
  onLevel: (l: Level) => void;
  kind: GameId;
  onKind: (k: GameId) => void;
  onPick: (p: Pick) => void;
  onResume: (r: Resume) => void;
}) {
  const [vibrate, setVibrate] = useState(loadBuzz);
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;
  // 끝나지 않은 저장된 판 (컴퓨터와·온라인)
  const ai = loadAi();
  const aiOpen =
    ai && RULES[ai.kind].winner(ai.game) === null && ai.game.moves.length > 0
      ? ai
      : null;
  const online = loadOnline();
  const onlineOpen = online && !over(online) ? online : null;
  const LEVEL_NAME = Object.fromEntries(LEVELS.map((l) => [l.id, l.name]));
  return (
    <Wrap>
      <header>
        <h1>ICE BOARD</h1>
      </header>

      {(aiOpen || onlineOpen) && (
        <section className="resume" aria-label="이어하기">
          {aiOpen && (
            <Button
              $tone="ice"
              onClick={() => onResume({ t: 'ai', save: aiOpen })}
            >
              이어하기 · {RULES[aiOpen.kind].name} 컴퓨터{' '}
              {LEVEL_NAME[aiOpen.level]} ({aiOpen.game.moves.length}수)
            </Button>
          )}
          {onlineOpen && onlineOpen.kind && (
            <Button
              onClick={() => onResume({ t: 'online', session: onlineOpen })}
            >
              다시 연결 · {RULES[onlineOpen.kind].name} 온라인
              {onlineOpen.peerName ? ` (${onlineOpen.peerName})` : ''} (
              {onlineOpen.game?.moves.length ?? 0}수)
            </Button>
          )}
        </section>
      )}

      <section className="games" role="radiogroup" aria-label="게임">
        {GAMES.map((g) => (
          <button
            key={g}
            className="game"
            role="radio"
            aria-checked={g === kind}
            data-on={g === kind}
            onClick={() => onKind(g)}
          >
            <b>{RULES[g].name}</b>
          </button>
        ))}
      </section>

      <section className="modes">
        <div className="ai">
          <Button $tone="ice" onClick={() => onPick('ai')}>
            컴퓨터와
          </Button>
          <div className="levels" role="radiogroup" aria-label="컴퓨터 난이도">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={level === l.id}
                data-on={level === l.id}
                onClick={() => onLevel(l.id)}
              >
                {l.name}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={() => onPick('local')}>한 화면에서 둘이</Button>
        <div className="online">
          <Button onClick={() => onPick('host')}>방 만들기</Button>
          <Button onClick={() => onPick('guest')}>초대받아 들어가기</Button>
        </div>
        <label className="name">
          <span>온라인 이름</span>
          <input
            value={name}
            maxLength={16}
            placeholder="이름"
            onChange={(e) => onName(e.target.value)}
          />
        </label>
        {canVibrate && (
          <button
            className="toggle"
            role="switch"
            aria-checked={vibrate}
            onClick={() => {
              saveBuzz(!vibrate);
              setVibrate(!vibrate);
            }}
          >
            진동 {vibrate ? '켜짐' : '꺼짐'}
          </button>
        )}
      </section>

      <footer>v{__APP_VERSION__}</footer>
    </Wrap>
  );
}

const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  gap: 1.6em;
  width: min(34rem, 100%);
  min-height: 100%;
  margin: 0 auto;
  padding: 12vh 1.2em 2em;

  header {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    small {
      font-size: 0.7em;
      font-weight: 650;
      letter-spacing: 0.3em;
      color: ${C.accent};
    }
    h1 {
      margin: 0;
      font-size: 3.2em;
      font-weight: 400;
      line-height: 1;
      color: ${C.ice};
      /* 도트 글자 그림자: 아래로 두 칸 짙은 얼음색 (얼음 덩어리처럼) */
      text-shadow:
        0 3px 0 ${C.iceDeep},
        0 6px 0 #2f6591;
    }
    p {
      margin: 0;
      line-height: 1.6;
      color: ${C.sub};
    }
  }

  .resume {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    > button {
      min-height: 3em;
    }
  }
  .games {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5em;
  }
  .game {
    border: 0;
    text-align: left;
    cursor: pointer;
    color: ${C.text};
    display: flex;
    flex-direction: column;
    gap: 0.25em;
    padding: 0.8em;
    ${panel}
    b {
      font-size: 1.05em;
    }
    small {
      font-size: 0.72em;
      line-height: 1.4;
      color: ${C.sub};
    }
  }
  .game[data-ready='false'] {
    opacity: 0.4;
  }
  .game[data-on='true'] {
    ${pixelBox(C.accent)}
  }

  .modes {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    > button {
      min-height: 3em;
    }
  }
  .ai {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.5em;
    > button {
      min-height: 3em;
    }
  }
  .levels {
    display: flex;
    gap: 6px;
    margin: 2px 2px 6px;
    button {
      min-width: 3.6em;
      padding: 0 0.7em;
      border: 0;
      cursor: pointer;
      color: ${C.sub};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
    button[data-on='true'] {
      color: ${C.ink};
      background: ${C.accent};
      ${pixelBox('#ffffff')}
    }
  }
  .online {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5em;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 0.7em;
    margin-top: 0.4em;
    font-size: 0.85em;
    color: ${C.sub};
    input {
      flex: 1;
      min-width: 0;
      padding: 0.55em 0.7em;
      border: 0;
      color: ${C.text};
      background: ${C.panelDeep};
      ${pixelBox(C.line)}
    }
  }

  .toggle {
    align-self: flex-start;
    padding: 0.2em 0;
    border: 0;
    font: inherit;
    font-size: 0.85em;
    color: ${C.sub};
    background: none;
    cursor: pointer;
    &[aria-checked='false'] {
      color: ${C.faint};
    }
  }

  footer {
    margin-top: auto;
    font-size: 0.75em;
    color: ${C.faint};
  }

  ${PHONE} {
    padding-top: 8vh;
    .games {
      grid-template-columns: repeat(3, 1fr);
    }
  }
`;
