/*
 * 이 브라우저에 저장해 두는 것 (새로 고침·창을 닫았다 열어도 남음)
 * - 설정: 이름·컴퓨터 난이도·고른 게임·시점 (기울임/위에서)·진동
 * - 하던 판: 컴퓨터와·한 화면 2인 (판 기록), 온라인 (판 기록 + 방장/상대·몇 번째 판 → 새 코드로 다시 연결해 이어 둠)
 * - 마지막 화면: 컴퓨터와·한 화면 2인 판 안에서 새로 고침하면 그 판으로 바로
 * 불러올 때는 기록을 규칙대로 다시 두어 보고 맞을 때만 씀 (망가진 저장으로 화면이 깨지지 않게)
 * 저장이 막힌 브라우저 (사생활 보호 모드 등)에서는 저장 없이 그대로 돌아감
 */
import type { Level } from '../games/omokAi';
import {
  RULES,
  isGameId,
  type AnyGame,
  type GameId,
  type Side,
} from '../games/rules';
import { restore, snapshot, type Session, type Snapshot } from '../net/session';

const KEY = {
  name: 'ice-board/name',
  level: 'ice-board/level',
  game: 'ice-board/game',
  flat: 'ice-board/flat',
  buzz: 'ice-board/buzz',
  local: 'ice-board/save/local',
  ai: 'ice-board/save/ai',
  online: 'ice-board/save/online',
  screen: 'ice-board/screen',
};

function read(key: string): unknown {
  try {
    const v = localStorage.getItem(key);
    return v === null ? null : JSON.parse(v);
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // 저장이 막힌 브라우저: 이번에만
  }
}

const isLevel = (v: unknown): v is Level =>
  v === 'easy' || v === 'normal' || v === 'hard';
const isMoves = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length <= 2000 && v.every(Number.isInteger);

/** 기록 → 판 (규칙에 맞지 않으면 null) */
function gameOf(kind: GameId, moves: unknown): AnyGame | null {
  if (!isMoves(moves)) return null;
  try {
    return RULES[kind].replay(moves);
  } catch {
    return null;
  }
}

/* ---------- 설정 ---------- */

export const loadName = () => {
  const v = read(KEY.name);
  return typeof v === 'string' ? v.slice(0, 16) : '';
};
export const saveName = (v: string) => write(KEY.name, v.slice(0, 16));
export const loadLevel = (): Level => {
  const v = read(KEY.level);
  return isLevel(v) ? v : 'normal';
};
export const saveLevel = (v: Level) => write(KEY.level, v);
export const loadKind = (): GameId => {
  const v = read(KEY.game);
  return isGameId(v) ? v : 'omok';
};
export const saveKind = (v: GameId) => write(KEY.game, v);
export const loadFlat = () => read(KEY.flat) === true;
export const saveFlat = (v: boolean) => write(KEY.flat, v);
/** 진동 (처음에는 켜짐) */
export const loadBuzz = () => read(KEY.buzz) !== false;
export const saveBuzz = (v: boolean) => write(KEY.buzz, v);

/* ---------- 하던 판 ---------- */

/** 한 화면 2인: 게임마다 판 하나 */
export function loadLocal(kind: GameId): AnyGame | null {
  const all = read(KEY.local) as Record<string, unknown> | null;
  return all && typeof all === 'object' ? gameOf(kind, all[kind]) : null;
}
export function saveLocal(kind: GameId, g: AnyGame | null) {
  const all = (read(KEY.local) as Record<string, unknown> | null) ?? {};
  write(KEY.local, {
    ...(typeof all === 'object' ? all : {}),
    [kind]: g && g.moves.length ? g.moves : undefined,
  });
}

/** 컴퓨터와: 마지막 판 하나 */
export type AiSave = { kind: GameId; level: Level; me: Side; game: AnyGame };
export function loadAi(): AiSave | null {
  const v = read(KEY.ai) as {
    kind?: unknown;
    level?: unknown;
    me?: unknown;
    moves?: unknown;
  } | null;
  if (
    !v ||
    !isGameId(v.kind) ||
    !isLevel(v.level) ||
    (v.me !== 0 && v.me !== 1)
  )
    return null;
  const game = gameOf(v.kind, v.moves);
  return game ? { kind: v.kind, level: v.level, me: v.me, game } : null;
}
export const saveAi = (v: AiSave | null) =>
  write(
    KEY.ai,
    v && { kind: v.kind, level: v.level, me: v.me, moves: v.game.moves }
  );

/** 온라인: 마지막 대국 (다시 연결해 이어 두기) */
export function loadOnline(): Session | null {
  return restore(read(KEY.online));
}
export function saveOnline(s: Session | null) {
  const snap: Snapshot | null = s ? snapshot(s) : null;
  write(KEY.online, snap);
}

/** 마지막 화면 (새로 고침하면 그 판으로) */
export type LastScreen = { t: 'local'; kind: GameId } | { t: 'ai' };
export function loadScreen(): LastScreen | null {
  const v = read(KEY.screen) as { t?: unknown; kind?: unknown } | null;
  if (v?.t === 'ai') return { t: 'ai' };
  if (v?.t === 'local' && isGameId(v.kind)) return { t: 'local', kind: v.kind };
  return null;
}
export const saveScreen = (v: LastScreen | null) => write(KEY.screen, v);
