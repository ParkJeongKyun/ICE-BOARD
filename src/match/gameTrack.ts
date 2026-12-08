/*
 * 게임 시작·끝을 애널리틱스로 (어떤 게임을 어떤 방식으로 하는지, 끝까지 하는지): 게임 종류·방식·난이도·결과·수 개수만
 * 새로 시작한 판 (수 0개)만 시작으로 세고 (새로 고침해 이어 하는 판은 안 셈), 끝은 판마다 한 번
 */
import { useEffect, useRef } from 'react';
import { track, type GameResult, type Play } from '../net/telemetry';

export function useGameTrack({
  game,
  play,
  level,
  moves,
  result,
}: {
  game: string;
  play: Play;
  level?: string;
  /** 지금 판의 수 개수 (판이 아직 없으면 −1) */
  moves: number;
  /** 끝났으면 결과, 아니면 null */
  result: GameResult | null;
}) {
  const prev = useRef<number | null>(null);
  const ended = useRef(false);
  useEffect(() => {
    if (moves < 0) return;
    // 수가 0개로 돌아옴 (처음·새 게임·다시 하기): 새 판
    if (moves === 0 && prev.current !== 0) {
      ended.current = false;
      track('game_start', { game, play, level });
    }
    prev.current = moves;
  }, [moves, game, play, level]);
  useEffect(() => {
    if (result === null || ended.current) return;
    ended.current = true;
    track('game_end', { game, play, level, result, moves });
    // 결과가 정해진 순간만 (수 개수는 그때 값)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
}
