/*
 * 이 브라우저에 저장해 두는 것 (새로 고침·창을 닫았다 열어도 남음)
 * - 설정: 이름·컴퓨터 난이도·고른 게임·시점 (기울임/위에서)·진동·야구 선수 (손·폼·구종)
 * - 하던 판: 컴퓨터와·한 화면 2인 (판 기록), 온라인 (판 기록 + 방장/상대·몇 번째 판 → 새 방으로 다시 연결해 이어 둠)
 * - 마지막 화면: 컴퓨터와·한 화면 2인 판 안에서 새로 고침하면 그 판으로 바로
 * 불러올 때는 기록을 규칙대로 다시 두어 보고 맞을 때만 씀 (망가진 저장으로 화면이 깨지지 않게)
 * 저장이 막힌 브라우저 (사생활 보호 모드 등)에서는 저장 없이 그대로 돌아감
 */
import type { Level } from '../games/omok/ai';
import { BASE_PITCH, SLOTS, TYPES } from '../games/baseball/rules/baseball';
import {
  RULES,
  isGameId,
  ruleVer,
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
  side: 'ice-board/side',
  taps: 'ice-board/taps',
  local: 'ice-board/save/local',
  ai: 'ice-board/save/ai',
  online: 'ice-board/save/online',
  screen: 'ice-board/screen',
  tetrisBest: 'ice-board/tetris-best',
  slashBest: 'ice-board/slash-best',
  derbyBest: 'ice-board/derby-best',
  derbyPitch: 'ice-board/derby-pitch',
  baseballPlayer: 'ice-board/baseball-player',
  units: 'ice-board/units',
  dist: 'ice-board/dist-unit',
  timing: 'ice-board/timing-offset',
  tracer: 'ice-board/pitch-tracer',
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
export const loadKind = (): GameId | 'tetris' | 'derby' | 'slash' => {
  const v = read(KEY.game);
  return v === 'tetris' || v === 'derby' || v === 'slash' || isGameId(v)
    ? v
    : 'baseball';
};
export const saveKind = (v: GameId | 'tetris' | 'derby' | 'slash') =>
  write(KEY.game, v);
export const loadFlat = () => read(KEY.flat) === true;
export const saveFlat = (v: boolean) => write(KEY.flat, v);
/** 손가락으로 두 번 눌러 둔 횟수 (몇 번 해 보면 안내를 그만 띄움) */
export const loadTaps = () => {
  const v = read(KEY.taps);
  return typeof v === 'number' && v >= 0 ? v : 0;
};
export const saveTaps = (n: number) => write(KEY.taps, n);
/** 온라인 연결 방식: p2p 브라우저끼리 바로 · server 중계 서버로 */
export type Via = 'p2p' | 'server';
/** 컴퓨터와 둘 때 내 쪽: 0 먼저 (흑·백·초·선), 1 나중, 'random' 무작위 */
export type SidePick = Side | 'random';
export const loadSide = (): SidePick => {
  const v = read(KEY.side);
  return v === 0 || v === 1 || v === 'random' ? v : 0;
};
export const saveSide = (v: SidePick) => write(KEY.side, v);
/** 야구에서 마지막으로 고른 선수 (새 판 고르기의 처음 값): 투구 손·투구 폼·타격 손·구종 3개 (포심 + 다른 둘) */
export type BaseballPlayer = {
  throws: number;
  slot: number;
  bats: number;
  pitches: number[];
};
const isHand = (v: unknown) => v === 0 || v === 1;
export const loadBaseballPlayer = (): BaseballPlayer | null => {
  const v = read(KEY.baseballPlayer) as Partial<BaseballPlayer> | null;
  if (!v || typeof v !== 'object') return null;
  const { throws, slot, bats, pitches } = v;
  if (!isHand(throws) || !isHand(bats)) return null;
  if (!Number.isInteger(slot) || slot! < 0 || slot! >= SLOTS) return null;
  // 구종: 서로 다른 셋, 그중 하나는 포심 (규칙)
  if (
    !Array.isArray(pitches) ||
    pitches.length !== 3 ||
    new Set(pitches).size !== 3 ||
    !pitches.every((t) => Number.isInteger(t) && t >= 0 && t < TYPES) ||
    !pitches.includes(BASE_PITCH)
  )
    return null;
  return { throws: throws!, slot: slot!, bats: bats!, pitches: [...pitches] };
};
export const saveBaseballPlayer = (p: BaseballPlayer) =>
  write(KEY.baseballPlayer, {
    throws: p.throws,
    slot: p.slot,
    bats: p.bats,
    pitches: p.pitches,
  });
/** 테트리스 최고 점수 */
export const loadTetrisBest = () => {
  const v = read(KEY.tetrisBest);
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
};
export const saveTetrisBest = (n: number) => write(KEY.tetrisBest, n);
/** 슬래시 서바이벌 최고 점수 */
export const loadSlashBest = () => {
  const v = read(KEY.slashBest);
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
};
export const saveSlashBest = (n: number) => write(KEY.slashBest, n);
/** 홈런더비 기록: 한 라운드 최다 홈런, 가장 먼 홈런 (m), 우승 횟수 */
export type DerbyBest = { homers: number; long: number; wins: number };
export const loadDerbyBest = (): DerbyBest => {
  const v = read(KEY.derbyBest) as Partial<DerbyBest> | null;
  const n = (x: unknown) =>
    typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0;
  return { homers: n(v?.homers), long: n(v?.long), wins: n(v?.wins) };
};
export const saveDerbyBest = (b: DerbyBest) => write(KEY.derbyBest, b);
/** 홈런더비 배팅볼 투수 (구종 0 포심 · 1 이퓨스볼, 투구 폼), 고른 적 없으면 포심 오버핸드 */
export const loadDerbyPitch = (): { kind: number; slot: number } => {
  const v = read(KEY.derbyPitch) as { kind?: unknown; slot?: unknown } | null;
  const ok = (x: unknown, n: number) =>
    Number.isInteger(x) && (x as number) >= 0 && (x as number) < n;
  return {
    kind: ok(v?.kind, 2) ? (v!.kind as number) : 0,
    slot: ok(v?.slot, SLOTS) ? (v!.slot as number) : 0,
  };
};
export const saveDerbyPitch = (p: { kind: number; slot: number }) =>
  write(KEY.derbyPitch, { kind: p.kind, slot: p.slot });
/** 진동 (처음에는 켜짐) */
/** 타이밍 보정 (ms, + 늦게 누르는 기기·사람): 없거나 이상하면 0 */
export const loadTimingOffset = () => {
  const v = read(KEY.timing);
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 150
    ? Math.round(v)
    : 0;
};
export const saveTimingOffset = (ms: number) => write(KEY.timing, ms);
/** 야구 속도 단위 (km/h·m 또는 mph·ft), 고른 적 없으면 null (말을 따름: units.ts) */
export const loadUnits = (): 'kmh' | 'mph' | null => {
  const v = read(KEY.units);
  return v === 'kmh' || v === 'mph' ? v : null;
};
export const saveUnits = (v: 'kmh' | 'mph') => write(KEY.units, v);
/** 야구 거리 단위 (m·ft), 고른 적 없으면 null (속도 단위를 따름: units.ts) */
export const loadDistUnit = (): 'm' | 'ft' | null => {
  const v = read(KEY.dist);
  return v === 'm' || v === 'ft' ? v : null;
};
export const saveDistUnit = (v: 'm' | 'ft') => write(KEY.dist, v);
/** 야구 투구 궤적 표시 (중계 화면의 피치 트레이서처럼 공이 지나간 길을 잠깐 남김): 기본 켜짐, 그릴 때마다 읽으니 기억해 둠 */
let tracer: boolean | null = null;
export const loadTracer = () => (tracer ??= read(KEY.tracer) !== false);
export const saveTracer = (v: boolean) => {
  tracer = v;
  write(KEY.tracer, v);
};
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
    rv?: unknown;
  } | null;
  if (
    !v ||
    !isGameId(v.kind) ||
    // 옛 규칙으로 하던 판은 버림 (규칙 버전을 적지 않은 판은 0)
    (v.rv ?? 0) !== ruleVer(v.kind) ||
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
    v && {
      kind: v.kind,
      level: v.level,
      me: v.me,
      moves: v.game.moves,
      rv: ruleVer(v.kind),
    }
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
