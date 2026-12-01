/*
 * 컴퓨터가 둘 수 (게임마다): 오목은 바로, 체스·장기는 따로 도는 일꾼 (Web Worker)에서 읽어 화면이 멈추지 않게
 * 일꾼을 못 쓰는 곳 (시험 등)에서는 그냥 바로 읽음
 */
import { chessMove } from './chessAi';
import type { Chess } from './chess';
import { janggiMove } from './janggiAi';
import { othelloMove } from './othelloAi';
import type { Othello } from './othello';
import type { Janggi } from './janggi';
import type { Omok } from './omok';
import { aiMove, type Level } from './omokAi';
import { onecardMove } from './onecardAi';
import { battleMove } from './battleshipAi';
import type { Battle } from './battleship';
import type { OneCard } from './onecard';
import { baseballMove } from './baseballAi';
import type { Baseball } from './baseball';
import type { AnyGame, GameId } from './rules';

let worker: Worker | null = null;
let broken = false;
/** 일꾼에게 보낸 판 (일꾼이 죽으면 다시 읽으려고) */
const jobs = new Map<number, { kind: GameId; game: AnyGame; level: Level }>();

/** 일꾼 없이 바로 읽기 (체스·장기) */
const direct = (kind: GameId, g: AnyGame, level: Level) =>
  kind === 'janggi'
    ? janggiMove(g as Janggi, level)
    : kind === 'othello'
      ? othelloMove(g as Othello, level)
      : chessMove(g as Chess, level);
let seq = 0;
const waiting = new Map<number, (m: number) => void>();

function chessWorker(): Worker | null {
  if (worker || broken || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./chessWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (e: MessageEvent<{ id: number; move: number }>) => {
      waiting.get(e.data.id)?.(e.data.move);
      waiting.delete(e.data.id);
    };
    // 일꾼 파일을 못 불러오면 (올린 곳 설정 등) 기다리던 수는 바로 읽고, 다음부터는 일꾼 없이
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      broken = true;
      for (const [id, done] of waiting) {
        const job = jobs.get(id);
        if (job) done(direct(job.kind, job.game, job.level));
      }
      waiting.clear();
      jobs.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}

/**
 * 읽던 것을 버림 (컴퓨터가 생각하는 사이 무르기·새 판·나가기): 일꾼을 끝내 다음 생각이 옛 계산 뒤에 줄 서지 않게
 * 기다리던 것은 답이 오지 않음 (부른 쪽은 이미 그 답을 버리기로 함)
 */
export function stopThinking() {
  if (!worker || !waiting.size) return;
  worker.terminate();
  worker = null;
  waiting.clear();
  jobs.clear();
}

export function think(kind: GameId, g: AnyGame, level: Level): Promise<number> {
  if (kind === 'omok') return Promise.resolve(aiMove(g as Omok, level));
  if (kind === 'onecard')
    return Promise.resolve(onecardMove(g as OneCard, level));
  if (kind === 'battle') return Promise.resolve(battleMove(g as Battle, level));
  if (kind === 'baseball')
    return Promise.resolve(baseballMove(g as Baseball, level));
  const w = chessWorker();
  if (!w) return Promise.resolve(direct(kind, g, level));
  const id = ++seq;
  return new Promise((done) => {
    waiting.set(id, (m) => {
      jobs.delete(id);
      done(m);
    });
    jobs.set(id, { kind, game: g, level });
    w.postMessage({ id, kind, game: g, level });
  });
}
