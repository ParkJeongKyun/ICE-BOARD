/*
 * 게임마다 간단한 규칙 (대전 화면·첫 화면의 [규칙]으로 엶): 이 게임에서 실제로 쓰는 규칙만, 짧게
 * 바깥을 누르거나 Esc·X로 닫음
 */
import { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import type { Kind } from '../games/chess/rules';
import type { Piece } from '../games/janggi/rules';
import { pieceSprite3d } from '../games/chess/pieces3d';
import { janggiIcon, whenFontReady } from '../games/janggi/pixel';
import { useEscape } from '../components/escape';
import { gameName, type PickId } from '../games/registry';
import { L } from '../app/i18n';
import { IconButton } from '../components/icons';
import { C, backdrop, dialogCard } from '../app/theme';

/** 규칙 한 줄 (말 그림이 있으면 앞에: 실제 판에 나오는 그림 그대로) */
type Item = string | { icons: () => string[]; text: string };
/** 규칙 창용 큰 체스 말 그림 (작은 아이콘은 글자 옆에서 너무 작음) */
const big = new Map<string, string>();
const bigPiece = (c: 'w' | 'b', k: Kind) => {
  let v = big.get(c + k);
  if (!v) big.set(c + k, (v = pieceSprite3d(c, k, 28).toDataURL()));
  return v;
};
const chess = (k: Kind, text: string): Item => ({
  icons: () => [bigPiece('w', k), bigPiece('b', k)],
  text,
});
const jang = (k: string, text: string): Item => ({
  icons: () => [janggiIcon(k.toUpperCase() as Piece), janggiIcon(k as Piece)],
  text,
});

/** 규칙 글 (지금 말: 그릴 때마다 읽음) */
const text = (kind: PickId): { title: string; items: Item[] } => {
  const title = gameName(kind);
  switch (kind) {
    case 'omok':
      return {
        title,
        items: [
          L(
            '흑이 먼저, 번갈아 한 수씩 교차점에 돌을 둬요.',
            'Black goes first; players take turns placing a stone on an intersection.'
          ),
          L(
            '가로·세로·대각선으로 내 돌 다섯 개를 잇달아 놓으면 이겨요.',
            'Get five of your stones in a row — horizontally, vertically or diagonally — to win.'
          ),
          L(
            '여섯 개 이상 이어져도 이겨요 (금수 없는 자유 규칙).',
            'Six or more in a row also wins (free-style, no forbidden moves).'
          ),
          L(
            '판이 다 차도 다섯이 없으면 비겨요.',
            'If the board fills up with no five in a row, it is a draw.'
          ),
        ],
      };
    case 'chess':
      return {
        title,
        items: [
          L(
            '백이 먼저, 번갈아 기물 하나씩 움직여요.',
            'White goes first; players take turns moving one piece.'
          ),
          chess(
            'k',
            L('킹: 모든 방향으로 한 칸.', 'King: one square in any direction.')
          ),
          chess(
            'q',
            L(
              '퀸: 가로·세로·대각선으로 막힘 없이 몇 칸이든.',
              'Queen: any number of squares straight or diagonally, if unblocked.'
            )
          ),
          chess(
            'r',
            L(
              '룩: 가로·세로로 몇 칸이든.',
              'Rook: any number of squares horizontally or vertically.'
            )
          ),
          chess(
            'b',
            L(
              '비숍: 대각선으로 몇 칸이든.',
              'Bishop: any number of squares diagonally.'
            )
          ),
          chess(
            'n',
            L(
              '나이트: L자 (두 칸 + 옆 한 칸), 다른 말을 넘어가요.',
              'Knight: an L-shape (two squares + one sideways); jumps over pieces.'
            )
          ),
          chess(
            'p',
            L(
              '폰: 앞으로 한 칸 (처음엔 두 칸까지), 잡을 때는 대각선 앞으로. 끝 줄에 닿으면 승진.',
              'Pawn: one square forward (two on its first move), captures diagonally forward. Promotes on reaching the last rank.'
            )
          ),
          L('캐슬링·앙파상도 돼요.', 'Castling and en passant are allowed.'),
          L(
            '킹이 잡힐 상황 (체크)에서 피할 수 없으면 체크메이트로 져요.',
            'If your king is in check and cannot escape, it is checkmate and you lose.'
          ),
          L(
            '스테일메이트 · 50수 · 같은 국면 세 번 · 기물 부족이면 비겨요.',
            'Stalemate, the 50-move rule, threefold repetition or insufficient material is a draw.'
          ),
        ],
      };
    case 'othello':
      return {
        title,
        items: [
          L(
            '흑이 먼저, 번갈아 한 칸씩 돌을 둬요. 가운데 네 돌에서 시작해요.',
            'Black goes first; players take turns placing one disc. The game starts with four discs in the center.'
          ),
          L(
            '상대 돌을 내 돌 사이에 (가로·세로·대각선) 끼우게 두면, 끼인 돌이 모두 내 돌로 뒤집혀요.',
            'Trap opponent discs between yours (in any line) and all trapped discs flip to your color.'
          ),
          L(
            '뒤집을 수 있는 칸에만 둘 수 있어요 (판에 작은 점으로 보여요).',
            'You may only play where you flip something (shown as small dots on the board).'
          ),
          L(
            '둘 곳이 없으면 저절로 차례가 넘어가요.',
            'If you have no legal move, your turn passes automatically.'
          ),
          L(
            '둘 다 둘 곳이 없으면 끝, 돌이 많은 쪽이 이겨요. 귀퉁이를 잡으면 절대 뒤집히지 않아요.',
            'When neither side can move, the game ends and the one with more discs wins. Corner discs can never be flipped.'
          ),
        ],
      };
    case 'tetris':
      return {
        title,
        items: [
          L(
            '떨어지는 블록을 돌리고 옮겨 가로줄을 꽉 채우면 그 줄이 사라져요. 블록이 위까지 쌓이면 끝.',
            'Move and rotate falling blocks to fill rows; full rows clear. The game ends when blocks reach the top.'
          ),
          L(
            '점수: 1·2·3·4줄 한 번에 100·300·500·800 × 레벨, 잇달아 지우면 보너스, 내리면 칸마다 1~2점.',
            'Score: 1/2/3/4 lines = 100/300/500/800 × level, combo bonus, 1–2 points per cell dropped.'
          ),
          L(
            '10줄마다 레벨이 오르고 더 빨리 떨어져요.',
            'Every 10 lines the level rises and blocks fall faster.'
          ),
          L(
            '보관: 지금 블록을 넣어 두고 꺼내 써요 (블록이 놓일 때까지 한 번). 오른쪽에 다음 블록 3개.',
            'Hold: stash the current block and swap later (once per block). The next 3 blocks are shown on the right.'
          ),
          L(
            '키보드: ←→ 이동, ↓ 천천히, Space 바로 떨어뜨리기, ↑·X 회전, Z 반대 회전, C·Shift 보관, P·Esc 멈춤.',
            'Keyboard: ←→ move, ↓ soft drop, Space hard drop, ↑/X rotate, Z rotate back, C/Shift hold, P/Esc pause.'
          ),
          L(
            '휴대폰: 판을 좌우로 밀어 이동, 톡 치면 회전, 아래로 끌면 천천히, 아래로 빠르게 쓸면 바로 떨어뜨리기, 위로 빠르게 쓸면 보관.',
            'Phone: swipe left/right to move, tap to rotate, drag down to soft drop, flick down to hard drop, flick up to hold.'
          ),
        ],
      };
    case 'baseball':
      return {
        title,
        items: [
          L(
            '투수와 타자의 승부만 하는 1회 야구예요 (수비·주루 없음). 홈이 먼저 던지고, 원정이 먼저 쳐요.',
            'Pitcher vs batter only, one inning (no fielding or running). Home pitches first, Away bats first.'
          ),
          L(
            '투수: 고른 구종 3가지 중 하나와 코스 (9×9 칸: 가운데 존 5×5 + 둘레 볼 두 겹)를 고르고, 좌우로 오가는 타이밍 막대를 가운데에서 멈춰 던져요. 잘 맞추면 빠르고 정확하게 (포심 최고 154km/h), 어긋날수록 느리고 노린 곳에서 빗나가요. 크게 어긋나면 가끔 공이 존 한가운데로 몰리는 실투가 돼요. 2분 안에 안 던지면 볼 하나 (피치 클락).',
            'Pitcher: pick one of your 3 chosen pitches and a location (9×9: 5×5 zone + two rings of balls), then stop the timing bar in the middle. Good timing = faster and on target (four-seam up to 154 km/h); the further off, the slower and wilder, and a badly timed release sometimes hangs over the middle of the zone. No pitch within 2 minutes = a ball (pitch clock).'
          ),
          L(
            '게임을 시작할 때 내 선수를 골라요: 투구·타격 손 (우투·좌투, 우타·좌타), 투구 폼, 구종 13가지 (포심 · 커브 · 슬라이더 · 체인지업 · 커터 · 스위퍼 · 이퓨스볼 · 포크볼 · 투심 · 너클볼 · 스플리터 · 슬러브 · 너클 커브): 포심은 기본이고 나머지 중 2가지를 골라요. 포심은 빠르고 곧게, 커브는 느리게 떠올랐다 떨어지고, 슬라이더는 늦게 옆으로 크게, 체인지업은 직구처럼 오다 느리게 가라앉고, 커터는 빠르다가 끝에서 살짝 꺾이고, 스위퍼는 옆으로 훨씬 크게 쓸고 나가고, 이퓨스볼은 아주 느리게 무지개처럼 떨어지고, 포크볼은 직구처럼 오다 끝에서 뚝 떨어져요. 투심은 빠르게 팔 쪽으로 가라앉고, 너클볼은 날아오는 동안 이리저리 흔들리고 (던진 사람도 어디로 갈지 잘 몰라요), 스플리터는 포크볼보다 빠르고 덜 떨어지고, 슬러브는 대각선으로 크게, 너클 커브는 커브보다 빠르고 날카롭게 떨어져요. 왼손은 휘는 방향과 몸쪽·당겨치는 쪽이 거울처럼 반대예요.',
            'At the start of each game, pick your player: throwing and batting hand, arm slot, and pitches (Four-seam · Curve · Slider · Changeup · Cutter · Sweeper · Eephus · Forkball · Two-seam · Knuckleball · Splitter · Slurve · Knuckle curve): everyone has the four-seam, plus 2 more of your choice. Four-seamers are quick and straight, curves float then drop, sliders break wide and late, changeups look like fastballs but arrive slow and sink, cutters are fast with a small late break, sweepers sweep far sideways, eephus pitches float in like a slow rainbow, forkballs look like fastballs then drop sharply. Two-seamers run and sink, knuckleballs flutter unpredictably (even for the pitcher), splitters are faster forkballs with less drop, slurves break big and diagonal, knuckle curves drop harder and faster than curves. Lefties mirror the break, the inside corner and the pull side.'
          ),
          L(
            '투구 폼에 따라 같은 구종도 달라요: 오버핸드는 높이 놓아 가장 빠르고 세로로 크게 (커브·체인지업이 뚝), 스리쿼터는 비스듬히 놓아 빠르기와 휨이 고루, 사이드암은 팔을 땅과 수평으로 옆에서 놓아 조금 느리지만 가로로 크게 (직구도 팔 쪽으로 흐름), 언더핸드 (잠수함)는 몸을 숙여 땅 가까이에서 놓아 느리지만 떠오르듯 들어와요.',
            'Arm slot changes every pitch: overhand releases high, fastest with big vertical break; three-quarter is balanced; sidearm releases wide, a bit slower with big horizontal run; underhand releases low, slowest but seems to rise.'
          ),
          L(
            '타자: 배트를 위아래·좌우로 (존 밖까지) 옮겨 두고, 공이 존에 닿는 순간 보내고 싶은 쪽으로 쳐요. 왼쪽 클릭 (Z)은 왼쪽 (3루 쪽), 오른쪽 클릭 (X)은 오른쪽 (1루 쪽)으로: 우타는 왼쪽이 당겨치기, 좌타는 오른쪽이 당겨치기예요. 휴대폰은 경기장을 끌어 배트를 맞추고 아래 [◀ 당겨치기|밀어치기 ▶] 단추로 쳐요. 공이 올 때 경기장을 톡 누르면 치는 때로 방향이 정해져요 (일찍이면 당겨치기, 늦으면 밀어치기). 번트는 B (휴대폰은 경기장을 꾹 누르거나 [누르는 동안 번트])를 누르고 있는 동안 자세를 잡고, 공이 오면 저절로 대요. 그동안 배트를 옮길 수 있고, 떼면 거둬들여요. 안 휘두르면 지켜봐요.',
            'Batter: move the bat up/down/left/right (even outside the zone) and hit toward a side as the ball reaches the zone. Left click (Z) hits to the left (third-base side), right click (X) to the right: for righties left is pulling, for lefties right is pulling. On phones, drag the field to place the bat and use the [◀ Pull|Opposite field ▶] buttons. Tapping the field as the ball arrives picks the side by timing (early pulls, late goes the other way). Hold B (on phones, press and hold the field or Hold to bunt) to square around; the bat meets the ball on its own as it arrives. You can still move the bat while holding, and letting go pulls it back. Do nothing to take it.'
          ),
          L(
            '당겨치기는 힘: 공을 조금 앞에서 (일찍) 맞혀야 하고 타이밍·좌우가 빡빡하지만 세게 날아가 장타·홈런이 나와요. 밀어치기는 맞히기: 조금 늦게 (끝까지 보고) 맞히고 타이밍·좌우가 넉넉하지만 덜 세게, 단타 위주예요. 몸쪽 공은 당겨치기가, 바깥쪽 공은 밀어치기가 잘 맞아요 (반대 끝 코스는 빗맞음).',
            'Pulling is power: meet the ball out front (a little early) with tighter timing and reach, but it flies hard for extra bases and homers. Going the other way is contact: a little late (let it travel) with looser timing and reach, but softer, mostly singles. Inside pitches suit pulling, outside pitches suit going the other way (the opposite edge gets you jammed or rolled over).'
          ),
          L(
            '맞은 공은 실제 타구처럼: 배트가 공과 같은 높이면 라인드라이브 (대개 안타, 아주 세서 펜스를 넘으면 홈런), 공보다 한 줄 아래면 뜬공 (세면 펜스를 넘어 홈런, 약하면 뜬공 아웃), 한 줄 위면 땅볼 (셀수록 빠져나가지만 대개 아웃), 두 줄이면 빗맞음 (팝플라이·힘없는 땅볼). 타이밍·배트 가운데로 맞힐수록, 빠른 공일수록 세게 날아가요. 볼을 치면 덜 세요. 아래 구석 작은 구장에 타구 길 (타자 반대쪽: 우타면 오른쪽, 좌타면 왼쪽), 그 위 작은 칸에 방금 공이 온 자리·휘두른 배트 범위·타이밍, 위 구석에 타구 속도·발사각·비거리가 나와요. 단추는 타자 쪽, 정보는 반대쪽이라 좌타면 좌우가 바뀌어요.',
            "Batted balls behave like the real thing: bat level with the ball makes a line drive (usually a hit, a homer if it is hard enough to clear the fence), one row under the ball a fly ball (hard ones clear the fence, soft ones are caught), one row over a grounder (hard ones get through, most are outs), two rows off a mishit (pop-up or weak roller). Better timing, the sweet spot and faster pitches make it fly harder; balls outside the zone come off softer. A small field in the bottom corner (opposite the batter: right for righties, left for lefties) shows the ball's path; the box above it shows where the last pitch came, your bat's reach and your timing; exit speed, launch angle and distance appear in a top corner. Buttons sit on the batter's side and the info on the other, so they swap for lefties."
          ),
          L(
            '번트: 배트 높이를 공에 맞추면 앞에 굴려요. 배트를 눕혀 대니 좌우는 두 칸까지 닿지만, 두 칸이면 배트 끝에 맞아 파울이 잘 나요. 주자가 있고 2아웃 전이면 희생번트 (주자가 한 베이스씩, 타자는 아웃), 주자가 없으면 가끔 번트 안타. 한 줄 어긋나면 파울이나 번트 뜬공, 2스트라이크에서 번트 파울은 삼진이에요.',
            'Bunting: match the bat height to the ball to roll it in front. The bat is level, so it reaches two columns either side, but at two columns the ball comes off the end and often goes foul. With runners on and fewer than two outs it is a sacrifice (runners move up a base, the batter is out); with nobody on it is sometimes a bunt single. One row off fouls it or pops it up, and a foul bunt with two strikes is a strikeout.'
          ),
          L(
            '아깝게 빗나간 스윙 (타이밍이 조금 늦거나 이르거나, 배트가 한 줄·한 칸 더 어긋남)은 배트에 스쳐 파울이 되기도 해요. 안 친 공: 존 안은 스트라이크, 밖은 볼. 4볼 볼넷, 3스트라이크 삼진, 2스트라이크 뒤 파울은 그대로.',
            'A swing that just misses (timing slightly off, or the bat one row or column too far) sometimes grazes the ball for a foul. Taken pitches: in the zone is a strike, outside a ball. 4 balls walk, 3 strikes out, fouls with 2 strikes do nothing.'
          ),
          L(
            '안타 종류만큼 주자가 진루해요. 2아웃 전 아웃 때: 1루 주자가 있으면 땅볼 아웃이 병살이 될 수 있고 (셀수록 잘 돼요, 다른 주자는 한 베이스씩), 3루 주자가 있으면 멀리 (70m 넘게) 뜬 공이 잡혀도 희생플라이로 들어와요. 직선타·팝플라이는 주자가 그대로예요. 가운데로 낮고 세게 간 타구는 투수가 잡아요 (투수 직선타). 수비가 가끔 공을 놓쳐 실책이 나면 타자는 1루, 주자는 한 베이스씩 가요 (땅볼에서 가장 잦아요). 3아웃이면 공수 교대, 한 공격 10점이면 그 공격은 끝 (콜드).',
            'Runners advance by the hit. On an out with fewer than 2 outs: a ground out with a runner on first can become a double play (more likely the harder it is hit; other runners move up one base), and a fly ball caught beyond 70 m scores a runner from third (sacrifice fly). Line outs and pop outs leave runners where they are. A low, hard ball up the middle is caught by the pitcher. Fielders sometimes drop the ball: on an error the batter reaches first and runners move up one base (most often on grounders). 3 outs switch sides; 10 runs in a half ends it (mercy rule).'
          ),
          L(
            '포수가 공을 놓치기도 해요 (안 친 공·헛스윙). 존에서 멀리 빠진 공, 바닥으로 꽂힌 맨 아래 줄 공, 타이밍 막대 빨간 쪽에서 던진 공 (가장 느린 구속)일수록 잦고, 너클볼은 흔들려서 포수가 자주 놓쳐요. 주자가 있으면 폭투 (너클볼은 포일)로 주자가 한 베이스씩 가고 (3루 주자는 득점), 3스트라이크를 놓치면 1루가 비었거나 2아웃일 때 타자가 1루로 가요 (낫아웃). 주자도 없고 3스트라이크도 아니면 놓쳐도 바뀌는 게 없어요.',
            "The catcher sometimes can't hold a pitch that isn't hit (taken or swung through). It happens more on pitches far outside the zone, pitches in the dirt (the bottom row), pitches released in the red part of the timing bar (slowest speed), and especially knuckleballs. With runners on, a wild pitch (a passed ball on a knuckleball) moves every runner up one base (a runner on third scores); on a dropped third strike the batter runs to first if first base is empty or there are two outs. With nobody on and no third strike, nothing changes."
          ),
          L(
            '1회 말에 홈이 앞서면 바로 끝 (끝내기). 같으면 3회까지 연장, 그래도 같으면 무승부.',
            'Home wins as soon as it leads in the bottom (walk-off). Ties go to extras up to 3 innings, then a draw.'
          ),
        ],
      };
    case 'derby':
      return {
        title,
        items: [
          L(
            '혼자 하는 야구 홈런더비예요 (메이저리그 2026 규칙). 나와 컴퓨터 7명이 같은 배팅볼 투수의 공 (존 가운데 9칸, 가운데 높이 줄이 가장 잦음)을 쳐요. 치는 법은 야구와 같고 번트는 없어요.',
            'Solo Home Run Derby (MLB 2026 rules): you and 7 CPU hitters face the same batting practice pitcher (middle 9 cells of the zone, mostly the middle row). Hitting works like Baseball; no bunting.'
          ),
          L(
            '구종 (포심 약 113km/h · 이퓨스볼)과 투구 폼은 대회를 시작할 때 골라요. 컴퓨터 솜씨는 고른 난이도를 따라요.',
            'Pick the pitch (four-seam about 113 km/h, or eephus) and arm slot when the derby starts. CPU skill follows the level you picked.'
          ),
          L(
            '1라운드는 스윙 20번, 홈런 상위 4명이 준결승 (1위 대 4위, 2위 대 3위), 준결승·결승은 스윙 15번이에요.',
            'Round 1 is 20 swings and the top 4 in homers reach the semis (1 vs 4, 2 vs 3); semis and final are 15 swings.'
          ),
          L(
            '휘두른 공만 세고 (지켜본 공은 안 셈), 홈런이 아니면 파울·안타도 스윙 하나예요. 라운드 마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 쳐요.',
            'Only swings count (taking a pitch is free), and anything but a homer still uses a swing. If your last swing of a round is a homer, you keep swinging until you miss.'
          ),
          L(
            '맞대결은 시드가 낮은 쪽이 먼저 치고, 뒤에 치는 컴퓨터는 넘기는 순간 끝나요. 컴퓨터 기록은 내 라운드가 끝난 뒤에 나와서, 나는 뒤에 쳐도 스윙을 다 써요.',
            'In a matchup the lower seed hits first, and a CPU hitting second stops the moment it passes. CPU scores are shown only after your round, so you always use all your swings.'
          ),
          L(
            '동점은 1라운드는 가장 먼 홈런으로, 준결승·결승은 3스윙 승부를 승자가 나올 때까지 해요.',
            'Ties: in Round 1 the longest homer wins; in the semis and final, 3-swing swing-offs until someone wins.'
          ),
          L(
            '홈런더비 타자는 띄우려고 끝까지 세게 올려 쳐서 타구가 경기보다 세고 잘 떠요. 공이 느린 만큼 타이밍 여유도 넓어요.',
            'Derby hitters swing all out with an uppercut, so the ball comes off harder and higher than in a game, and slower pitches give more timing room.'
          ),
        ],
      };
    case 'duel':
      return {
        title,
        items: [
          L(
            '친구와 온라인으로 하는 홈런더비 1대1이에요. 첫 화면 홈런더비에서 [온라인 방 만들기]로 방을 만들고, 친구는 [방 들어가기]로 들어와요.',
            'Home Run Derby head-to-head with a friend online. Pick Home Run Derby on the home screen and Create online room; your friend uses Join room.'
          ),
          L(
            '두 사람이 같은 배팅볼 투수의 같은 공 (순서까지 같음)을 각자 화면에서 동시에 쳐요. 배팅볼 투수는 먼저 하는 쪽이 홈런더비에서 고른 것이에요. 치는 동안 상대 홈런 수가 실시간으로 보여요.',
            'You both hit the same pitches from the same BP pitcher (in the same order) at the same time, each on your own screen. The BP pitcher is the one the first player picked in Home Run Derby. You can see the other player’s homer count live.'
          ),
          L(
            '스윙 15번, 마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 쳐요. 휘두른 공만 세요.',
            '15 swings; if your last swing is a homer you keep going until you miss. Only swings count.'
          ),
          L(
            '홈런이 많으면 이겨요. 같으면 3스윙 승부를 승자가 나올 때까지 해요 (20번 넘게 같으면 무승부).',
            'Most homers wins. Ties go to 3-swing swing-offs until someone wins (a draw after 20 tied swing-offs).'
          ),
          L(
            '먼저 끝난 쪽은 상대가 끝날 때까지 기다려요. 새로 고침하면 치던 라운드는 처음부터예요.',
            'Whoever finishes first waits for the other. Refreshing restarts the round you were hitting.'
          ),
        ],
      };
    case 'battle':
      return {
        title,
        items: [
          L(
            '10×10 바다에 배 다섯 척 (5·4·3·3·2칸)을 놓아요. [다시 섞기]로 마음에 드는 배치를 고른 뒤 확정해요.',
            'Place five ships (5, 4, 3, 3, 2 cells) on a 10×10 sea. Use [Shuffle] until you like the layout, then confirm.'
          ),
          L(
            '번갈아 상대 바다의 한 칸을 쏴요. 맞으면 붉은 얼음, 빗나가면 눈송이가 남아요.',
            'Take turns firing at one cell of the enemy sea. A hit leaves red ice; a miss leaves a snowflake.'
          ),
          L(
            '배의 모든 칸이 맞으면 가라앉아요 (격침). 배끼리는 서로 닿지 않게 놓여요.',
            'A ship sinks when every cell is hit. Ships never touch each other.'
          ),
          L(
            '상대 배를 먼저 모두 가라앉히면 이겨요.',
            'Sink all enemy ships first to win.'
          ),
          L(
            '온라인에서는 배치를 두 쪽이 같이 알아야 해서, 마음먹으면 상대 배치를 볼 수 있어요 (친구끼리 즐기는 용).',
            'Online, both sides must share the layouts, so a determined player could peek at yours (meant for playing with friends).'
          ),
        ],
      };
    case 'onecard':
      return {
        title,
        items: [
          L(
            '카드 54장 (조커 2장 포함), 7장씩 나누고 한 장을 뒤집어 시작해요.',
            '54 cards (2 jokers). Each player gets 7, and one card is turned up to start.'
          ),
          L(
            '바닥 카드와 무늬나 숫자가 같은 카드를 내요. 조커는 언제나 낼 수 있어요.',
            'Play a card matching the top card in suit or rank. Jokers can be played anytime.'
          ),
          L(
            '낼 카드가 없거나 내기 싫으면 [카드 받기]로 한 장 받고 차례가 넘어가요.',
            "If you can't or don't want to play, [Draw card] and your turn ends."
          ),
          L(
            '공격: 2 = +2, A = +3 (♠A = +5), 흑백 조커 = +5, 컬러 조커 = +7. 공격을 받으면 공격 카드로 맞받거나 쌓인 만큼 받아요.',
            'Attacks: 2 = +2, A = +3 (♠A = +5), black joker = +5, color joker = +7. When attacked, counter with an attack card or draw the stacked total.'
          ),
          L(
            '7: 무늬 바꾸기 · J·Q·K: 한 번 더 내기 · 조커 다음에는 아무 카드나.',
            '7: change suit · J/Q/K: play again · after a joker, any card.'
          ),
          L(
            '먼저 다 내면 이겨요. 20장을 넘게 들면 파산으로 져요.',
            'Empty your hand first to win. Holding more than 20 cards means bust and you lose.'
          ),
          L(
            '온라인에서는 섞은 순서를 두 쪽이 같이 알아야 해서, 마음먹으면 상대 패를 볼 수 있어요 (친구끼리 즐기는 용).',
            'Online, both sides must share the shuffle order, so a determined player could peek at your hand (meant for playing with friends).'
          ),
        ],
      };
    case 'janggi':
      return {
        title,
        items: [
          L(
            '처음에 초 → 한 순서로 상차림 (마·상 자리)을 골라요. 그다음 초가 먼저 둬요.',
            'First Cho, then Han picks a setup (Horse/Elephant positions). Then Cho moves first.'
          ),
          jang(
            'k',
            L(
              '궁 (楚·漢): 궁성 안에서 줄을 따라 한 칸 (궁성 대각선 포함).',
              'General (楚·漢): one step along the lines inside the palace (palace diagonals included).'
            )
          ),
          jang(
            'a',
            L(
              '사 (士): 궁과 같이 궁성 안에서 한 칸.',
              'Guard (士): one step inside the palace, like the General.'
            )
          ),
          jang(
            'r',
            L(
              '차 (車): 가로·세로로 막힘 없이 몇 칸이든, 궁성 안에서는 대각선 줄로도.',
              'Chariot (車): any distance straight if unblocked; also along diagonals in the palace.'
            )
          ),
          jang(
            'c',
            L(
              '포 (包): 꼭 하나를 넘어서 움직여요. 포는 넘지도 잡지도 못해요.',
              'Cannon (包): must jump exactly one piece to move. It cannot jump over or capture a Cannon.'
            )
          ),
          jang(
            'h',
            L(
              '마 (馬): 한 칸 곧게 + 한 칸 대각선. 가는 길 (멱)이 막히면 못 가요.',
              'Horse (馬): one step straight + one diagonal. Blocked if the path is occupied.'
            )
          ),
          jang(
            'e',
            L(
              '상 (象): 한 칸 곧게 + 두 칸 대각선. 멱 두 곳 중 하나라도 막히면 못 가요.',
              'Elephant (象): one step straight + two diagonal. Blocked if either point on the path is occupied.'
            )
          ),
          jang(
            'p',
            L(
              '졸·병 (卒·兵): 앞이나 옆으로 한 칸 (뒤로는 못 감), 상대 궁성 안에서는 대각선 앞으로도.',
              'Soldier (卒·兵): one step forward or sideways (never back); also diagonally forward inside the enemy palace.'
            )
          ),
          L(
            '장군을 피할 수 없으면 외통으로 져요. 장군이 아닐 때는 한수쉼을 할 수 있어요.',
            "If you can't escape check, it's checkmate and you lose. When not in check, you may pass."
          ),
          L(
            '두 궁이 사이에 아무것도 없이 마주 보면 (빅장) 비겨요.',
            'If the two Generals face each other with nothing between (bikjang), it is a draw.'
          ),
          L(
            '같은 국면 세 번 · 200수 · 둘 다 잇달아 쉼이면 남은 기물 점수로 가려요 (차 13 · 포 7 · 마 5 · 상 3 · 사 3 · 졸 2, 한은 덤 1.5).',
            'Threefold repetition, 200 moves or both passing in a row is decided by remaining material (Chariot 13 · Cannon 7 · Horse 5 · Elephant 3 · Guard 3 · Soldier 2; Han gets +1.5).'
          ),
        ],
      };
  }
};

export default function Rules({
  kind,
  onClose,
}: {
  kind: PickId;
  onClose: () => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  // 부모가 다시 그려져도 (대전 중) 초점이 튀지 않게 한 번만
  const done = useRef(onClose);
  done.current = onClose;
  useEffect(() => close.current?.focus(), []);
  useEscape(() => done.current());
  // 장기 글자는 글꼴을 불러온 뒤 다시 그림
  const [, setFont] = useState(0);
  useEffect(() => whenFontReady(() => setFont((n) => n + 1)), []);
  const t = text(kind);
  return (
    <Back onClick={onClose}>
      <div
        className="card"
        role="dialog"
        aria-modal="true"
        aria-label={L(`${t.title} 규칙`, `${t.title} rules`)}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <h2>{L(`${t.title} 규칙`, `${t.title} rules`)}</h2>
          <IconButton
            ref={close}
            icon="close"
            label={L('닫기', 'Close')}
            onClick={onClose}
          />
        </header>
        <ul>
          {t.items.map((it) =>
            typeof it === 'string' ? (
              <li key={it}>{it}</li>
            ) : (
              <li key={it.text} className="piece">
                <span className="icons">
                  {it.icons().map((src, k) => (
                    <img key={k} src={src} alt="" />
                  ))}
                </span>
                <span>{it.text}</span>
              </li>
            )
          )}
        </ul>
      </div>
    </Back>
  );
}

const Back = styled.div`
  ${backdrop}

  .card {
    display: flex;
    flex-direction: column;
    gap: 0.8em;
    width: min(30rem, 100%);
    max-height: 85vh;
    overflow-y: auto;
    padding: 1.1em 1.2em 1em;
    ${dialogCard}
  }
  h2 {
    margin: 0;
    font-size: 1.1em;
    color: ${C.ice};
  }
  li.piece {
    display: flex;
    align-items: center;
    gap: 0.6em;
    list-style: none;
    margin-left: -1.1em;
  }
  .icons {
    display: flex;
    flex: none;
    gap: 2px;
    min-width: 4.4em;
    img {
      height: 1.9em;
      width: auto;
      image-rendering: pixelated;
    }
  }
  ul {
    margin: 0;
    padding-left: 1.1em;
    display: flex;
    flex-direction: column;
    gap: 0.45em;
    font-size: 0.88em;
    line-height: 1.55;
    color: ${C.text};
    @media (min-width: 700px) {
      font-size: 0.95em;
    }
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.6em;
    > button {
      margin: 0;
    }
  }
`;
