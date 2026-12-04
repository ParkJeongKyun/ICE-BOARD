/*
 * 홈런더비 (혼자): 대회 (games/derby.ts)를 라운드마다 이어 감
 * 내 라운드는 야구 판 그림 (BaseballBoard, 치기만)에서 직접 치고, 배팅볼은 여기서 던짐
 * 라운드가 끝나면 결과 창에 순위·맞대결 기록, [다음 라운드]로 이어 감, 대회가 끝나면 우승자
 * 한 라운드 최다 홈런·가장 먼 홈런·우승 횟수는 이 브라우저에 저장 (첫 화면에 보임)
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import {
  newDerbyRound,
  play as playBaseball,
  toMove,
  type Baseball,
} from '../../games/baseball';
import {
  ME,
  bpPitch,
  myRound,
  newTour,
  ranking,
  record,
  type BpPick,
  type Duel,
  type MyRound,
  type Tour,
} from '../../games/derby';
import type { Level } from '../../games/omokAi';
import BaseballBoard from '../BaseballBoard';
import { GAMES, levelName } from '../games';
import { L } from '../i18n';
import {
  loadDerbyBest,
  loadDerbyPitch,
  saveDerbyBest,
  saveDerbyPitch,
} from '../store';
import { C } from '../theme';
import { distText } from '../units';
import { useHold } from './hold';
import { useResultShow } from './hooks';
import MatchView from './MatchView';

/** 타자 이름 (0번은 나) */
const nameOf = (i: number) =>
  i === ME ? L('나', 'You') : L(`컴퓨터 ${i}`, `CPU ${i}`);

const stageName = (r: MyRound) => {
  const base =
    r.stage === 'r1'
      ? L('1라운드', 'Round 1')
      : r.stage === 'semi'
        ? L('준결승', 'Semifinal')
        : L('결승', 'Final');
  return r.off > 0
    ? L(`${base} · 3스윙 승부 ${r.off}`, `${base} · Swing-off ${r.off}`)
    : base;
};

const roundGame = (r: MyRound | null): Baseball =>
  newDerbyRound(r?.swings ?? 0, r?.beat ?? null, r?.extend ?? true);

/** 1라운드에서 준결승에 오르려면 넘겨야 하는 기록: 컴퓨터 7명 중 4위 */
const cutOf = (t: Tour) =>
  t.r1
    .filter((s, i) => i !== ME && s)
    .map((s) => s!.hr)
    .sort((a, b) => b - a)[3];

export default function DerbyMatch({
  level,
  onExit,
}: {
  level: Level;
  onExit: () => void;
}) {
  const [tour, setTour] = useState(() => newTour(level, loadDerbyPitch()));
  const mine = myRound(tour);
  const [game, setGame] = useState(() => roundGame(mine));
  /** 몇 번째 라운드 (판 그림을 라운드마다 새로) */
  const [no, setNo] = useState(0);
  const hold = useHold();
  const over = game.result !== null;
  // 판 그림이 타격 손을 고르는 동안은 안 던짐
  const pitchTurn = !over && !hold && game.pending === null && !!mine;

  // 배팅볼: 결과를 본 뒤 바로 다음 공 (판 그림이 앞 승부가 끝난 뒤에 와인드업을 시작함)
  useEffect(() => {
    if (!pitchTurn) return;
    const t = setTimeout(
      () =>
        setGame((g) =>
          g === game ? (playBaseball(g, bpPitch(tour.bp)) ?? g) : g
        ),
      300
    );
    return () => clearTimeout(t);
  }, [pitchTurn, game, tour.bp]);

  const swing = useCallback(
    (m: number) =>
      setGame((g) =>
        g.result === null && toMove(g) === 1 ? (playBaseball(g, m) ?? g) : g
      ),
    []
  );

  /** 이 라운드를 넣은 뒤의 대회 (라운드가 끝났을 때만, 컴퓨터 차례도 계산됨) */
  const after = useMemo(
    () =>
      over && game.derby
        ? record(tour, { hr: game.derby.homers, long: game.derby.longest })
        : null,
    [over, game, tour]
  );

  // 기록 저장: 라운드가 끝날 때 한 번 (최다 홈런·가장 먼 홈런, 우승하면 우승 횟수)
  useEffect(() => {
    if (!after || !game.derby) return;
    const b = loadDerbyBest();
    saveDerbyBest({
      homers: Math.max(b.homers, game.derby.homers),
      long: Math.max(b.long, game.derby.longest),
      wins: b.wins + (after.champ === ME && tour.champ !== ME ? 1 : 0),
    });
  }, [after, game.derby, tour.champ]);

  const [showResult, setShowResult] = useResultShow(
    `${no}:${over}`,
    false,
    2600
  );

  /** 첫 라운드를 시작할 때 배팅볼 투수를 고름: 컴퓨터 1라운드도 그 투수의 공으로 다시 침 */
  const pickBp = useCallback(
    (bp: BpPick) => {
      saveDerbyPitch(bp);
      setTour((t) =>
        t.bp.kind === bp.kind && t.bp.slot === bp.slot ? t : newTour(level, bp)
      );
    },
    [level]
  );

  const next = () => {
    const t = after && myRound(after) ? after : newTour(level, tour.bp);
    setTour(t);
    setGame(roundGame(myRound(t)));
    setNo((n) => n + 1);
  };
  const restart = () => {
    const t = newTour(level, tour.bp);
    setTour(t);
    setGame(roundGame(myRound(t)));
    setNo((n) => n + 1);
  };

  const UI = GAMES.baseball;
  const mark =
    mine?.stage === 'r1'
      ? L(`4위 기록 ${cutOf(tour)}개`, `4th place: ${cutOf(tour)}`)
      : mine?.beat != null
        ? L(
            `${nameOf(mine.vs!)} ${mine.beat}개`,
            `${nameOf(mine.vs!)}: ${mine.beat}`
          )
        : null;

  return (
    <MatchView
      kind="baseball"
      mode={L(
        `홈런더비 · ${levelName(level)}`,
        `Home Run Derby · ${levelName(level)}`
      )}
      onExit={onExit}
      players={[
        { icon: UI.icon(1), name: nameOf(ME), active: !over },
        {
          icon: UI.icon(0),
          name:
            mine?.vs != null
              ? nameOf(mine.vs)
              : L('컴퓨터 7명', '7 CPU hitters'),
          active: false,
        },
      ]}
      status={
        !mine
          ? L('대회가 끝났어요', 'The derby is over')
          : hold
            ? L('타석을 고르는 중…', 'Choosing your side…')
            : over
              ? L('라운드가 끝났어요', 'Round over')
              : statusOf(mine)
      }
      board={
        <BaseballBoard
          key={no}
          game={game}
          playable={!over}
          me={1}
          onMove={swing}
          derby={{
            round: mine ? stageName(mine) : '',
            mark,
            ask: no === 0,
            bp: tour.bp,
            onBp: pickBp,
          }}
        />
      }
      flat={{ on: false, toggle: () => {} }}
      actions={null}
      newGame={{
        label: L('새 대회', 'New derby'),
        enabled: game.moves.length > 0 || no > 0,
        ask:
          mine && !(over && after && !myRound(after))
            ? L(
                '새 대회를 시작할까요? 지금 대회는 사라져요',
                'Start a new derby? This one will be lost'
              )
            : null,
        onNew: restart,
      }}
      chat={null}
      result={
        over && after && showResult
          ? {
              ...resultOf(mine!, game, after),
              again: {
                label: myRound(after)
                  ? L(
                      `다음: ${stageName(myRound(after)!)}`,
                      `Next: ${stageName(myRound(after)!)}`
                    )
                  : L('새 대회', 'New derby'),
                onClick: next,
              },
              onView: () => setShowResult(false),
              prompt: <Standings tour={after} />,
            }
          : null
      }
    />
  );
}

/** 라운드 중 상태 글 */
function statusOf(r: MyRound) {
  if (r.stage === 'r1')
    return L(
      '컴퓨터 7명은 다 쳤어요. 4위 안에 들면 준결승이에요',
      'The other 7 have hit. Finish top 4 to reach the semis'
    );
  if (r.beat === null)
    return L(
      '먼저 쳐요. 상대는 이 기록을 넘겨야 해요',
      'You hit first. Your opponent has to beat this'
    );
  return L(
    `${r.beat + 1}개를 치면 이겨요 (같으면 3스윙 승부)`,
    `Hit ${r.beat + 1} to win (a tie goes to a swing-off)`
  );
}

/** 결과 창 제목·아래 글 */
function resultOf(r: MyRound, g: Baseball, t: Tour) {
  const hr = g.derby?.homers ?? 0;
  const mineText = L(`홈런 ${hr}개`, `${hr} HR`);
  if (r.stage === 'r1') {
    const rank = ranking(t.r1).indexOf(ME) + 1;
    return {
      title: L(`1라운드 ${rank}위`, `Round 1: #${rank}`),
      sub:
        rank <= 4
          ? L(
              `${mineText} · 준결승에 올라가요`,
              `${mineText} · On to the semis`
            )
          : L(
              `${mineText} · 준결승에 못 올라갔어요. 우승은 ${nameOf(t.champ!)}`,
              `${mineText} · Missed the semis. ${nameOf(t.champ!)} won`
            ),
    };
  }
  const d = r.stage === 'final' ? t.final! : t.semi!.find(isMine)!;
  const opp = d.a === ME ? d.b : d.a;
  const last = d.rounds[r.off];
  const theirs = (d.a === ME ? last.b : last.a)?.hr ?? 0;
  const score = L(
    `나 ${hr} : ${theirs} ${nameOf(opp)}`,
    `You ${hr} : ${theirs} ${nameOf(opp)}`
  );
  if (d.winner === null)
    return {
      title: L('동점 · 3스윙 승부', 'Tie · Swing-off'),
      sub: score,
    };
  if (d.winner === ME)
    return r.stage === 'final'
      ? { title: L('우승!', 'Champion!'), sub: score }
      : { title: L('준결승 승리', 'Semifinal won'), sub: score };
  return {
    title:
      r.stage === 'final'
        ? L('결승에서 졌어요', 'Lost in the final')
        : L('준결승에서 졌어요', 'Lost in the semis'),
    sub: L(
      `${score} · 우승은 ${nameOf(t.champ!)}`,
      `${score} · ${nameOf(t.champ!)} won`
    ),
  };
}

const isMine = (d: Duel) => d.a === ME || d.b === ME;

/** 결과 창 안 기록: 1라운드 순위 (상위 4명 표시), 준결승·결승 맞대결 */
function Standings({ tour }: { tour: Tour }) {
  const order = ranking(tour.r1);
  const duel = (d: Duel, name: string) => {
    const sum = (k: 'a' | 'b') =>
      d.rounds
        .map((r) => r[k]?.hr)
        .filter((v) => v !== undefined)
        .join('·');
    return (
      <li key={name}>
        <span>{name}</span>
        <b data-me={d.b === ME} data-win={d.winner === d.b}>
          {nameOf(d.b)} {sum('b') || '-'}
        </b>
        <i>:</i>
        <b data-me={d.a === ME} data-win={d.winner === d.a}>
          {sum('a') || '-'} {nameOf(d.a)}
        </b>
      </li>
    );
  };
  return (
    <Box>
      <ol aria-label={L('1라운드 순위', 'Round 1 standings')}>
        {order.map((i, k) => (
          <li key={i} data-me={i === ME} data-cut={k === 3}>
            <span>{k + 1}</span>
            <b>{nameOf(i)}</b>
            <span>{tour.r1[i]?.hr ?? '-'}</span>
            <small>{tour.r1[i]?.long ? distText(tour.r1[i]!.long) : ''}</small>
          </li>
        ))}
      </ol>
      {tour.semi && (
        <ul aria-label={L('맞대결', 'Matchups')}>
          {duel(tour.semi[0], L('준결승 1', 'Semi 1'))}
          {duel(tour.semi[1], L('준결승 2', 'Semi 2'))}
          {tour.final && duel(tour.final, L('결승', 'Final'))}
        </ul>
      )}
    </Box>
  );
}

const Box = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  margin: 0.4em 0 0.8em;
  font-size: 0.85em;
  ol,
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ol li {
    display: grid;
    grid-template-columns: 1.6em 1fr 2em 4.5em;
    gap: 0.4em;
    padding: 0.1em 0.3em;
    color: ${C.sub};
    b {
      font-weight: normal;
      color: ${C.text};
    }
    small {
      text-align: right;
    }
  }
  ol li[data-cut='true'] {
    border-bottom: 1px dashed ${C.line};
  }
  li[data-me='true'] b,
  b[data-me='true'] {
    color: ${C.ice};
  }
  ul li {
    display: grid;
    grid-template-columns: 4.5em 1fr auto 1fr;
    gap: 0.4em;
    align-items: center;
    span {
      color: ${C.sub};
    }
    b {
      font-weight: normal;
    }
    b:last-child {
      text-align: right;
    }
    b[data-win='true'] {
      text-decoration: underline;
    }
  }
`;
