/*
 * 야구 판 승부 다시 보기 (useReplay): 결과·점수판을 공이 홈에 닿을 때 보여 주고, 다음 공까지 쉼
 */
import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import {
  CLOCK,
  comebacker,
  TAKE,
  aimOf,
  batHandOf,
  batter,
  pitcher,
  BUNT,
  PULL,
  fenceAt,
  kindOf,
  offsetMs,
  pitchKmh,
  timeOf,
  zoneOf,
  type Baseball,
  type Batted,
  type Side,
} from '../rules/baseball';
import { PATH_DT, battedPath, targetOf } from '../scene';
import { L } from '../../../app/i18n';
import { buzz } from '../../../engine/pixel';
import { catchSound, hitSound } from '../../../app/sfx';
import {
  Anim,
  CAUGHT,
  HIT,
  Mark,
  barShift,
  TURN_REST,
  flightMs,
  foulSide,
} from './common';
import { SpeedTag } from './styles';
import { resultText } from './text';

export type SpeedTag = {
  kmh: number;
  pitch: number;
  at: number;
  hit: Batted | null;
  /** 이 공의 타자가 좌타 (구속·방금 공 칸을 왼쪽에) */
  left: boolean;
};

/**
 * 승부를 보여 주는 차례: 결과가 오면 공 → 스윙 → 타구를 판 그대로 다시 보여 주고, 공이 홈에 닿을 때 점수판·결과 글·구속을 바꿈
 * 다음 공까지 쉼 (공수 교대면 더 길게), 맞는 순간 진동·타격음·화면 흔들림, 홈런더비는 공이 다 날아갈 때까지 다음 배팅볼을 멈춤
 */
export function useReplay(
  game: Baseball,
  {
    anim,
    marks,
    leftRef,
    say,
    hush,
    me,
  }: {
    /** 지금 보이는 승부 (그리기 고리와 같이 씀) */
    anim: MutableRefObject<Anim | null>;
    /** 홈런더비: 이 라운드에 친 공이 떨어진 자리 */
    marks: MutableRefObject<Mark[]>;
    /** 그 쪽 타자가 좌타인지 (구속·방금 공 칸을 그 타자 반대쪽에) */
    leftRef: MutableRefObject<(side: Side) => boolean>;
    say: (text: string, big?: boolean) => void;
    hush: () => void;
    /** 내 쪽 (내가 던진 공인지: 전력투구 불꽃은 던진 쪽 화면에서만) */
    me: Side;
  }
) {
  const len = game.moves.length;
  /**
   * 홈런더비: 친 공이 아직 날아가는 중 (경기장·작은 지도에서 공이 다 날아갈 때까지 다음 배팅볼을 멈춰 둠,
   * 배팅볼은 바로 이어 던져서 다음 투구가 날아가던 공을 지워 버리지 않게)
   */
  const [flying, setFlying] = useState(false);
  const flyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(flyTimer.current), []);
  /**
   * 승부 사이 쉼: 앞 승부 (공·타구·결과 글)가 끝나기 전엔 다음 공을 못 던짐 ('play'),
   * 공수 교대 때는 더 길게 쉬고 그동안 배트도 숨김 ('turn': 투수·타자 그림이 겹치지 않게)
   */
  const [rest, setRest] = useState<'play' | 'turn' | null>(null);
  /**
   * 공수 교대인데 방금 승부 (공·타구)가 아직 끝나지 않음: 그동안은 그 승부의 투수·타자를 그대로 그림
   * (세 번째 아웃 타구가 날아가는 중에 새 투수로 바뀌거나 타자가 사라지지 않게), 끝나면 교대
   */
  const [holdSides, setHoldSides] = useState(false);
  const sideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  /** 쉼이 끝나는 때 (performance.now): 다음 투구·와인드업은 이 뒤에 */
  const restUntil = useRef(0);

  // 승부가 끝남: last가 새것일 때만 (공을 던진 것만으로는 기록이 늘어도 승부가 끝난 게 아님)
  //  내가 친 것이면 그 자리에서 결과만, 상대·컴퓨터 것이면 처음부터 다시 보여 줌, 무르기·다시 맞춤이면 지움
  //  (이 효과가 아래 '칠 차례' 효과보다 먼저: 같은 때 둘 다 바뀌면 칠 차례가 마지막에 공을 다시 준비함)
  const last = game.last;
  const seen = useRef({ last, len });
  /** 지난번 본 회·초말 (공수 교대를 알아봄) */
  const halfSeen = useRef({ half: game.half, inning: game.inning });
  const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  /** 이때 (performance.now)까지 쉼 */
  const restFor = (until: number, turn: boolean) => {
    restUntil.current = until;
    clearTimeout(restTimer.current);
    const wait = until - performance.now();
    if (wait <= 0) return setRest(null);
    setRest(turn ? 'turn' : 'play');
    restTimer.current = setTimeout(() => setRest(null), wait);
  };
  /** '공수 교대' 글 예약 (무르기·나갈 때 지움) */
  const turnTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  useEffect(
    () => () => {
      clearTimeout(restTimer.current);
      clearTimeout(turnTimer.current);
      clearTimeout(sideTimer.current);
    },
    []
  );
  /** 결과 큰 글 예약 (다음 공을 던져도 지우지 않음: 무르기·나갈 때만) */
  const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** 방금 공의 구속과 맞았으면 타구 속도·발사각·비거리 (판 오른쪽 위에 잠깐, 중계 화면처럼) */
  const [speedTag, setSpeedTag] = useState<SpeedTag | null>(null);
  /** 배트에 맞는 순간의 손맛 (진동·타격음·화면 흔들림): 결과 글보다 먼저, 맞는 그때 */
  const feelTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  useEffect(() => () => clearTimeout(feelTimer.current), []);
  /** 화면 흔들림: 끝나는 때·세기 (px), 그리기 고리가 캔버스를 살짝 흔듦 */
  const shake = useRef({ until: 0, amp: 0 });
  useEffect(() => {
    if (!speedTag) return;
    const t = setTimeout(() => setSpeedTag(null), 3200);
    return () => clearTimeout(t);
  }, [speedTag]);
  useEffect(() => () => clearTimeout(sayTimer.current), []);
  /**
   * 점수판에 보이는 판: 결과가 난 승부는 공이 홈에 닿아 결과 글이 뜰 때 함께 바뀜
   * (컴퓨터·상대가 일찍 답해도 다시 보기 전에 볼카운트·아웃·점수로 결과가 새지 않게)
   */
  const [shown, setShown] = useState(game);
  const latest = useRef(game);
  latest.current = game;
  const holding = useRef(false);
  useEffect(() => {
    const was = seen.current;
    seen.current = { last, len };
    if (len < was.len) {
      // 무르기: 쉼 없이 바로 (지금 회·초말부터 다시 셈)
      halfSeen.current = {
        half: latest.current.half,
        inning: latest.current.inning,
      };
      restFor(0, false);
      clearTimeout(turnTimer.current);
      clearTimeout(sideTimer.current);
      setHoldSides(false);
      anim.current = null;
      clearTimeout(sayTimer.current);
      // 물린 공의 타격음·포구음이 뒤늦게 나지 않게
      clearTimeout(feelTimer.current);
      hush();
      setSpeedTag(null);
      holding.current = false;
      setShown(latest.current);
      return;
    }
    // 같은 수 수인데 기록만 새로 맞춘 것 (판 맞추기로 다시 만든 판)은 다시 보여 주지 않음
    if (!last || last === was.last || len === was.len) return;
    // 피치 클락 위반: 던진 공이 없으니 글만
    if (last.pitch === CLOCK) {
      restFor(performance.now() + 1000, false);
      anim.current = null;
      clearTimeout(sayTimer.current);
      setSpeedTag(null);
      holding.current = false;
      setShown(latest.current);
      say(
        last.outcome === 'walk'
          ? L('시간 초과 · 볼넷', 'Pitch clock · Walk')
          : L('시간 초과 · 볼', 'Pitch clock · Ball'),
        false
      );
      return;
    }
    const a = anim.current;
    const now = performance.now();
    const release =
      a && a.live && a.pitch === last.pitch ? a.release : now + 700;
    const flight = flightMs(last.pitch);
    // 이 공을 친 쪽: 공수가 바뀌었으면 지금 타자의 반대쪽
    const g = latest.current;
    const turn =
      g.half !== halfSeen.current.half || g.inning !== halfSeen.current.inning;
    halfSeen.current = { half: g.half, inning: g.inning };
    const left = leftRef.current(turn ? ((1 - batter(g)) as Side) : batter(g));
    anim.current = {
      pitch: last.pitch,
      release,
      live: false,
      outcome: last.outcome,
      wild: !!last.wild,
      left,
      // 이 공을 던진 쪽: 공수가 바뀌었으면 지금 타자 쪽 (방금 수비하던 쪽)
      mine: (turn ? batter(g) : pitcher(g)) === me,
      // 맞은 공이 날아갈 길 (엔진이 정한 타구 그대로)
      // 아웃이면 잡힌 곳에서 멈춤 (뜬공·직선타는 떨어지기 직전, 땅볼은 내야 끝), 굴러가는 공은 펜스에서
      path: last.ball
        ? battedPath(
            foulSide(last.ball, last.outcome),
            batHandOf(last.swing),
            targetOf(zoneOf(last.pitch)),
            CAUGHT.includes(last.outcome)
              ? last.outcome === 'out' && comebacker(last.ball)
                ? 'pitcher'
                : last.ball.la >= 10
                  ? 'air'
                  : 'ground'
              : null,
            fenceAt
          )
        : undefined,
      swing:
        last.swing === TAKE
          ? undefined
          : {
              at: release + flight + offsetMs(timeOf(last.swing)),
              aim: aimOf(last.swing),
              hand: batHandOf(last.swing),
              kind: kindOf(last.swing),
              // 내가 친 것이면 휘두른 그 자리 그대로 (칸 가운데로 튀지 않게)
              // (상대가 친 것이면 배트 막대 가운데: 판정한 칸에서 배트 끝 쪽으로 반 칸)
              off:
                a?.swing && a.pitch === last.pitch
                  ? a.swing.off
                  : [
                      barShift(
                        batHandOf(last.swing),
                        kindOf(last.swing) === BUNT
                      ),
                      0,
                    ],
            },
    };
    // 홈런더비: 날아간 길과 떨어진 자리를 지도에 남김 (공이 다 날아간 뒤부터 보임)
    const path = anim.current.path;
    if (latest.current.derby && path && last.swing !== TAKE) {
      // 공이 떨어지고 잠깐 뒤까지 다음 공을 기다림
      const landed = release + flight + path.length * PATH_DT * 1000;
      setFlying(true);
      clearTimeout(flyTimer.current);
      flyTimer.current = setTimeout(
        () => setFlying(false),
        Math.max(0, landed + 500 - now)
      );
      marks.current.push({
        path: path
          .filter((_, k) => k % 4 === 0 || k === path.length - 1)
          .map(([x, , z]) => [x, z] as [number, number]),
        homer: last.outcome === 'homer',
        at: landed,
      });
    }
    // 다음 공까지 쉼: 공이 홈에 닿고 결과 글을 볼 만큼 (타구는 날아가는 동안 더: 높이 뜬 공이 떨어지거나 잡힐 때까지,
    // 길어도 5초), 공수 교대면 더 길게
    const down = path ? path.findIndex((p, k) => k > 0 && p[1] <= 0.05) : -1;
    const air = path
      ? Math.min(5000, (down < 0 ? path.length : down) * PATH_DT * 1000 + 400)
      : 0;
    const settled =
      release +
      flight +
      (HIT.includes(last.outcome) ? Math.max(1900, air) : 1100);
    restFor(settled + (turn ? TURN_REST : 0), turn);
    clearTimeout(sideTimer.current);
    setHoldSides(turn && settled > now);
    if (turn && settled > now)
      sideTimer.current = setTimeout(() => setHoldSides(false), settled - now);
    clearTimeout(turnTimer.current);
    if (turn && g.result === null)
      turnTimer.current = setTimeout(
        () => {
          if (seen.current.len === len)
            say(L('공수 교대', 'Switch sides'), true);
        },
        Math.max(0, settled - now)
      );
    // 결과 글: 아웃은 타구 모양, 안타는 방향 (당겨친·밀어친)
    const r = resultText(
      last.outcome,
      last.ball,
      last.swing === TAKE ? PULL : kindOf(last.swing)
    );
    // 포수가 놓침: 낫아웃이면 타자가 1루로, 아니면 폭투·포일로 주자가 한 베이스씩
    const { text, big } = last.wild
      ? {
          text: last.dropped
            ? L('낫아웃! 타자 1루로', 'Dropped third strike! Batter to first')
            : `${r.text} · ${last.wild === 'pb' ? L('포일!', 'Passed ball!') : L('폭투!', 'Wild pitch!')} ${L('주자 진루', 'Runners advance')}`,
          big: true,
        }
      : r;
    clearTimeout(sayTimer.current);
    clearTimeout(feelTimer.current);
    // 배트에 맞은 순간: 타구 속도만큼 진동·타격음, 세게 맞으면 화면이 살짝 흔들림 (헛스윙·지켜봄은 조용히)
    const ball = last.ball;
    const contactAt = anim.current.swing?.at ?? release + flight;
    if (ball)
      feelTimer.current = setTimeout(
        () => {
          const homer = last.outcome === 'homer';
          if (last.swing !== TAKE && kindOf(last.swing) === BUNT) {
            buzz(8);
            hitSound(0.1, true);
            return;
          }
          buzz(
            homer
              ? [35, 40, 70]
              : ball.ev >= 145
                ? 30
                : ball.ev >= 110
                  ? 18
                  : 10
          );
          hitSound(homer ? 1 : Math.max(0, Math.min(1, (ball.ev - 90) / 80)));
          if (homer || ball.ev >= 145)
            shake.current = {
              until: performance.now() + (homer ? 220 : 150),
              amp: homer ? 3 : 2,
            };
        },
        Math.max(0, contactAt - now)
      );
    else if (last.pitch !== CLOCK)
      // 공이 미트에 꽂힘: 포구음 (빠른 공일수록 크게, 놓치면 둔하게)
      feelTimer.current = setTimeout(
        () =>
          catchSound(
            Math.max(0, Math.min(1, (pitchKmh(last.pitch) - 110) / 45)),
            !!last.wild
          ),
        Math.max(0, release + flight - now)
      );
    holding.current = true;
    sayTimer.current = setTimeout(
      () => {
        holding.current = false;
        setShown(latest.current);
        const d = latest.current.derby;
        // 홈런더비는 홈런일 때만 글 (아웃·안타 모양은 상관없음, 타구 속도·방향은 구속 표시와 지도에)
        if (!d || last.outcome === 'homer')
          say(
            last.scored > 0
              ? `${text} ${L(`+${last.scored}점`, `+${last.scored}`)}`
              : d && last.outcome === 'homer'
                ? `${text} ${L(`${d.homers}개`, `#${d.homers}`)}`
                : text,
            big || last.scored > 0
          );
        // 중계 화면처럼 구속 (공이 홈에 닿은 뒤)
        setSpeedTag({
          kmh: pitchKmh(last.pitch),
          pitch: last.pitch,
          at: performance.now(),
          // 번트·파울은 타구 정보 없이
          hit:
            ball && last.outcome !== 'foul' && kindOf(last.swing) !== BUNT
              ? ball
              : null,
          left,
        });
      },
      Math.max(0, release + flight + 120 - now)
    );
  }, [last, len, say, hush]);
  // 결과를 기다리는 중이 아니면 점수판은 지금 판 그대로 (투구·다시 맞춤 등)
  useEffect(() => {
    if (!holding.current) setShown(game);
  }, [game]);

  return { shown, speedTag, rest, restUntil, shake, flying, holdSides };
}
