/*
 * 야구 판 점수판과 그 아래 한 줄 (피치 클락·직전 공·투구 수와 삼진)
 */
import {
  CLOCK,
  batter,
  pitchKmh,
  type Baseball,
  type Side,
} from '../rules/baseball';
import { distText, speedText } from '../../../app/units';
import { L } from '../../../app/i18n';
import { Dots } from './parts';
import { Board, Clock } from './styles';
import { pitchName } from './text';

/** 점수판 (회·초말·점수·볼카운트·주자, 홈런더비는 라운드·홈런·남은 스윙) + 그 아래 줄 (피치 클락 · 직전 공 · 지금 투수의 투구 수와 삼진) */
export default function ScoreBoard({
  shown,
  game,
  me,
  derby,
  mound,
  pitchTurn,
  clockLeft,
}: {
  /** 점수판에 보이는 판 (결과는 공이 홈에 닿을 때 바뀜) */
  shown: Baseball;
  /** 지금 판 (내 공격·수비 표시) */
  game: Baseball;
  me: Side;
  derby?: { round: string; mark: string | null };
  /** 투구 수·삼진을 보여 줄 투수 쪽 */
  mound: Side;
  /** 피치 클락을 보여 줌 */
  pitchTurn: boolean;
  /** 피치 클락 남은 ms */
  clockLeft: number;
}) {
  const side = (s: Side) => (s === 1 ? L('원정', 'Away') : L('홈', 'Home'));
  return (
    <>
      {derby && shown.derby ? (
        <Board
          className="score"
          aria-label={L('점수판', 'Scoreboard')}
          data-derby
        >
          <div className="inn">{derby.round}</div>
          <div className="score">
            <span data-me>
              {L('홈런', 'HR')} <b>{shown.derby.homers}</b>
            </span>
            {derby.mark && <span>{derby.mark}</span>}
          </div>
          <div className="swings">
            {shown.derby.used < shown.derby.swings
              ? L(
                  `남은 스윙 ${shown.derby.swings - shown.derby.used}`,
                  `${shown.derby.swings - shown.derby.used} swings left`
                )
              : shown.derby.extend && shown.result === null
                ? L('홈런이면 계속', 'Keep going while it flies')
                : L('스윙 끝', 'Out of swings')}
          </div>
        </Board>
      ) : (
        <Board className="score" aria-label={L('점수판', 'Scoreboard')}>
          <div className="inn">
            {L(
              `${shown.inning + 1}회 ${shown.half === 0 ? '초' : '말'}`,
              `${shown.half === 0 ? 'Top' : 'Bot'} ${shown.inning + 1}`
            )}
            <small>
              {game.result !== null
                ? ''
                : batter(game) === me
                  ? L(' · 내 공격', ' · You bat')
                  : L(' · 내 수비', ' · You pitch')}
            </small>
          </div>
          <div className="score">
            <span data-me={me === 1}>
              {side(1)} <b>{shown.runs[1]}</b>
            </span>
            <span data-me={me === 0}>
              {side(0)} <b>{shown.runs[0]}</b>
            </span>
          </div>
          <div className="count">
            <Dots label="B" n={shown.balls} of={3} tone="ball" />
            <Dots label="S" n={shown.strikes} of={2} tone="strike" />
            <Dots label="O" n={shown.outs} of={2} tone="out" />
          </div>
          <div className="bases" aria-label={L('주자', 'Runners')}>
            <i data-on={shown.bases[1]} className="b2" />
            <i data-on={shown.bases[2]} className="b3" />
            <i data-on={shown.bases[0]} className="b1" />
          </div>
        </Board>
      )}
      <Clock className="clock" aria-live="off">
        {pitchTurn ? (
          <span
            className="left"
            data-hurry={clockLeft <= 10_000}
            aria-label={L(
              `피치 클락 ${Math.ceil(clockLeft / 1000)}초`,
              `Pitch clock ${Math.ceil(clockLeft / 1000)}s`
            )}
          >
            ⏱ {Math.floor(Math.ceil(clockLeft / 1000) / 60)}:
            {String(Math.ceil(clockLeft / 1000) % 60).padStart(2, '0')}
          </span>
        ) : (
          // 시계가 없을 때도 같은 자리를 차지 (가로 화면은 한 줄 높이도 그대로)
          <span className="left" aria-hidden>
            {'\u00a0'}
          </span>
        )}
        {/* 직전 공의 구종·구속 (중계 화면처럼, 던진 뒤에만) */}
        <span className="last">
          {shown.last && shown.last.pitch !== CLOCK
            ? `${pitchName(shown.last.pitch)} ${speedText(pitchKmh(shown.last.pitch))}`
            : ''}
        </span>
        {derby ? (
          <span className="pc">
            {shown.derby && shown.derby.longest > 0
              ? L(
                  `가장 멀리 ${distText(shown.derby.longest)}`,
                  `Longest ${distText(shown.derby.longest)}`
                )
              : ''}
          </span>
        ) : (
          <span
            className="pc"
            aria-label={L(
              `${side(mound)} 투수 투구 수 ${shown.pitches[mound]} · 삼진 ${shown.ks[mound]}`,
              `${side(mound)} pitcher: ${shown.pitches[mound]} pitches · ${shown.ks[mound]} K`
            )}
          >
            {/* 지금 던지는 투수만: 투구 수와 삼진 (KKK처럼 쌓임, 많으면 K×n) */}
            {side(mound)} · {L('투구 수', 'Pitches')}{' '}
            <b>{shown.pitches[mound]}</b>
            {shown.ks[mound] > 0 && (
              <span className="ks">
                {shown.ks[mound] <= 9
                  ? 'K'.repeat(shown.ks[mound])
                  : `K×${shown.ks[mound]}`}
              </span>
            )}
          </span>
        )}
      </Clock>
    </>
  );
}
