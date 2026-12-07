/*
 * 홈런더비 1대1 판 (온라인): 내 라운드는 홈런더비 판 그림 (BaseballBoard, 치기만)에서 직접 치고, 배팅볼은 씨앗대로 여기서 던짐
 * - 먼저 두는 쪽 화면이 씨앗 (배팅볼 투수·공 순서)을 둠 → 두 화면이 같은 공을 받음 (배팅볼 투수는 그 사람이 홈런더비에서 고른 것)
 * - 치는 동안 내 홈런 수를 알림 (tell)으로 보내 상대 화면에 실시간으로, 라운드가 끝나면 홈런 수를 수로 보냄
 *   (나중 쪽은 앞사람 결과가 온 뒤에: 그때까지 기다렸다가 저절로)
 * - 같으면 3스윙 승부: 두 사람이 다 내면 다음 라운드가 열림 (선수는 처음 한 번만 고름)
 * 새로 고침하면 치던 라운드는 처음부터 (주고받는 것은 결과뿐)
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  newDerbyRound,
  play as playBaseball,
  toMove as bbToMove,
  type Baseball,
} from '../rules/baseball';
import {
  DUEL_SWINGS,
  MAX_HR,
  SEEDS,
  duelPitch,
  extendOf,
  resultMove,
  seedMove,
  stageOf,
  swingsOf,
  type Duel,
  type Side,
} from '../rules/duel';
import { SWING_OFF } from '../rules/derby';
import { L } from '../../../app/i18n';
import { useHold } from '../../../match/hold';
import { loadDerbyPitch } from '../../../app/store';
import BaseballBoard from './BaseballBoard';

/** 알림 값: 라운드 (4로 나눈 나머지) × 64 + 지금 홈런 수 (63까지), 다른 라운드 값과 섞이지 않게 */
const tellOf = (stage: number, hr: number) =>
  (stage % 4) * 64 + Math.min(63, hr);
/** 상대가 알린 이 라운드 홈런 수 (다른 라운드 값·아직 없으면 null) */
const peerHr = (v: number | null, stage: number) =>
  v !== null && Math.floor(v / 64) === stage % 4 ? v % 64 : null;

/** 라운드 이름 */
export const duelStageName = (stage: number) =>
  stage <= 0
    ? L(`1대1 · 스윙 ${DUEL_SWINGS}`, `1v1 · ${DUEL_SWINGS} swings`)
    : L(`3스윙 승부 ${stage}`, `Swing-off ${stage}`);

export default function DuelBoard({
  game,
  playable,
  me,
  onMove,
  peer,
  onTell,
}: {
  game: Duel;
  /** 지금 내가 수를 낼 차례 (씨앗·결과) */
  playable: boolean;
  me: Side;
  onMove: (m: number) => void;
  /** 상대가 알린 값 (상대의 이 라운드 홈런 수) */
  peer: number | null;
  onTell?: (v: number) => void;
}) {
  const stage = stageOf(game);
  const s = Math.max(0, stage);
  /** 새 대결 (새 게임)마다 올림: 판 그림을 처음부터 (선수 고르기도 다시) */
  const [gen, setGen] = useState(0);
  const [seenLen, setSeenLen] = useState(game.moves.length);
  if (seenLen !== game.moves.length) {
    setSeenLen(game.moves.length);
    if (game.moves.length < seenLen) setGen(gen + 1);
  }
  const fresh = () => newDerbyRound(swingsOf(s), null, extendOf(s));
  const [round, setRound] = useState<Baseball>(fresh);
  /** 라운드가 바뀌면 (3스윙 승부·새 대결) 내 라운드를 처음부터 */
  const roundKey = `${gen}:${s}`;
  const [seenKey, setSeenKey] = useState(roundKey);
  if (seenKey !== roundKey) {
    setSeenKey(roundKey);
    setRound(fresh());
  }

  // 씨앗: 먼저 두는 쪽 화면이 바로 (배팅볼 투수는 내가 홈런더비에서 고른 것, 공 순서는 무작위)
  useEffect(() => {
    if (game.seed === null && playable)
      onMove(seedMove(loadDerbyPitch(), Math.random() * SEEDS));
  }, [game.seed, playable, onMove]);

  const hold = useHold();
  const over = round.result !== null;
  /** 이 라운드 내 결과를 이미 냄 */
  const sent = stage >= 0 && game.hr[stage][me] !== null;
  // 배팅볼: 씨앗이 정해진 뒤, 선수를 고르는 동안·친 공이 날아가는 동안은 멈춤 (홈런더비 혼자와 같음)
  const pitchTurn =
    stage >= 0 &&
    game.result === null &&
    !over &&
    !sent &&
    !hold &&
    round.pending === null;
  useEffect(() => {
    if (!pitchTurn) return;
    const t = setTimeout(
      () =>
        setRound((g) =>
          g === round
            ? (playBaseball(g, duelPitch(game, s, g.moves.length / 2)) ?? g)
            : g
        ),
      300
    );
    return () => clearTimeout(t);
  }, [pitchTurn, round, game, s]);

  const swing = useCallback(
    (m: number) =>
      setRound((g) =>
        g.result === null && bbToMove(g) === 1 ? (playBaseball(g, m) ?? g) : g
      ),
    []
  );

  const homers = round.derby?.homers ?? 0;
  // 치는 동안 내 홈런 수를 상대에게
  useEffect(() => {
    if (stage >= 0 && !sent) onTell?.(tellOf(s, homers));
  }, [stage, s, homers, sent, onTell]);

  // 라운드가 끝나면 결과를 냄 (내 차례가 올 때까지 기다림, 한 라운드에 한 번만)
  const sentFor = useRef('');
  useEffect(() => {
    if (!over || sent || !playable || stage < 0) return;
    if (sentFor.current === roundKey) return;
    sentFor.current = roundKey;
    onMove(resultMove(Math.min(homers, s === 0 ? MAX_HR : SWING_OFF)));
  }, [over, sent, playable, stage, roundKey, homers, s, onMove]);

  const opp = (1 - me) as Side;
  const theirs = stage >= 0 ? game.hr[stage][opp] : null;
  const live = peerHr(peer, s);
  const mark =
    game.seed === null
      ? L('배팅볼 투수를 정하는 중…', 'Setting up the BP pitcher…')
      : theirs !== null
        ? L(`상대 ${theirs}개 (끝)`, `Opp ${theirs} (done)`)
        : over
          ? L(
              `상대 ${live ?? 0}개 · 상대를 기다리는 중`,
              `Opp ${live ?? 0} · waiting`
            )
          : L(`상대 ${live ?? 0}개`, `Opp ${live ?? 0}`);

  return (
    <BaseballBoard
      key={roundKey}
      game={round}
      playable={!over && stage >= 0}
      me={1}
      onMove={swing}
      derby={{
        round: duelStageName(s),
        mark,
        // 선수는 대결 처음에만 (3스윙 승부는 바로)
        ask: s === 0,
        bp: game.bp ?? loadDerbyPitch(),
        onBp: () => {},
        bpLocked: true,
      }}
    />
  );
}
