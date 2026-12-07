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
            '가로·세로·대각선으로 돌 다섯 개를 먼저 이으면 이겨요.',
            'Get five of your stones in a row — horizontally, vertically or diagonally — to win.'
          ),
          L(
            '여섯 개 이상 이어져도 이겨요. 금지된 수는 없어요.',
            'Six or more in a row also wins (free-style, no forbidden moves).'
          ),
          L(
            '판이 다 찰 때까지 다섯 개를 못 이으면 비겨요.',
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
              '나이트: L자로 움직이고(두 칸 + 옆 한 칸), 다른 기물을 뛰어넘어요.',
              'Knight: an L-shape (two squares + one sideways); jumps over pieces.'
            )
          ),
          chess(
            'p',
            L(
              '폰: 앞으로 한 칸(처음엔 두 칸까지), 잡을 때는 대각선 앞으로. 끝 줄에 닿으면 승진.',
              'Pawn: one square forward (two on its first move), captures diagonally forward. Promotes on reaching the last rank.'
            )
          ),
          L('캐슬링·앙파상도 돼요.', 'Castling and en passant are allowed.'),
          L(
            '체크를 피할 수 없으면 체크메이트로 져요.',
            'If your king is in check and cannot escape, it is checkmate and you lose.'
          ),
          L(
            '스테일메이트, 50수 규칙, 같은 국면 3번, 기물 부족이면 비겨요.',
            'Stalemate, the 50-move rule, threefold repetition or insufficient material is a draw.'
          ),
        ],
      };
    case 'othello':
      return {
        title,
        items: [
          L(
            '가운데 돌 네 개로 시작하고, 흑부터 번갈아 둬요.',
            'Black goes first; players take turns placing one disc. The game starts with four discs in the center.'
          ),
          L(
            '상대 돌을 내 돌 사이에 끼우면(가로·세로·대각선) 그 돌이 모두 내 돌로 뒤집혀요.',
            'Trap opponent discs between yours (in any line) and all trapped discs flip to your color.'
          ),
          L(
            '뒤집을 수 있는 칸에만 둘 수 있어요(판에 작은 점으로 보여요).',
            'You may only play where you flip something (shown as small dots on the board).'
          ),
          L(
            '둘 곳이 없으면 저절로 차례가 넘어가요.',
            'If you have no legal move, your turn passes automatically.'
          ),
          L(
            '둘 다 둘 곳이 없으면 끝나고, 돌이 많은 쪽이 이겨요. 귀퉁이 돌은 뒤집히지 않아요.',
            'When neither side can move, the game ends and the one with more discs wins. Corner discs can never be flipped.'
          ),
        ],
      };
    case 'tetris':
      return {
        title,
        items: [
          L(
            '떨어지는 블록을 돌리고 옮겨 가로줄을 꽉 채우면 그 줄이 사라져요. 블록이 위까지 쌓이면 게임이 끝나요.',
            'Move and rotate falling blocks to fill rows; full rows clear. The game ends when blocks reach the top.'
          ),
          L(
            '한 번에 1·2·3·4줄을 지우면 100·300·500·800점 × 레벨이에요. 연속으로 지우면 보너스, 빨리 내리면 칸마다 1~2점이에요.',
            'Score: 1/2/3/4 lines = 100/300/500/800 × level, combo bonus, 1–2 points per cell dropped.'
          ),
          L(
            '10줄마다 레벨이 오르고 더 빨리 떨어져요.',
            'Every 10 lines the level rises and blocks fall faster.'
          ),
          L(
            '보관: 블록을 넣어 뒀다가 나중에 꺼내 써요. 블록 하나에 한 번만 돼요. 다음 블록 3개는 오른쪽에 보여요.',
            'Hold: stash the current block and swap later (once per block). The next 3 blocks are shown on the right.'
          ),
          L(
            '키보드: ←→ 이동, ↓ 천천히, Space 바로 떨어뜨리기, ↑·X 회전, Z 반대 회전, C·Shift 보관, P·Esc 일시정지.',
            'Keyboard: ←→ move, ↓ soft drop, Space hard drop, ↑/X rotate, Z rotate back, C/Shift hold, P/Esc pause.'
          ),
          L(
            '휴대폰: 끌어서 이동, 톡 하면 회전, 아래로 천천히 끌면 천천히 내리기, 아래로 쓸면 떨어뜨리기, 위로 쓸면 보관.',
            'Phone: swipe left/right to move, tap to rotate, drag down to soft drop, flick down to hard drop, flick up to hold.'
          ),
        ],
      };
    case 'baseball':
      return {
        title,
        items: [
          L(
            '투수와 타자의 승부만 하는 1이닝 야구예요. 수비와 주루는 알아서 돼요. 원정이 먼저 공격해요.',
            'Pitcher vs batter only, one inning (no fielding or running). Home pitches first, Away bats first.'
          ),
          L(
            '투수: 구종과 코스를 고르고, 좌우로 움직이는 타이밍 막대를 가운데에서 멈춰 던져요. 가운데에 가까울수록 빠르고 정확해요(포심 최고 154km/h). 많이 어긋나면 한가운데로 몰리는 실투가 나기도 해요. 2분 안에 안 던지면 볼이에요(피치 클락).',
            'Pitcher: pick one of your 3 chosen pitches and a location (9×9: 5×5 zone + two rings of balls), then stop the timing bar in the middle. Good timing = faster and on target (four-seam up to 154 km/h); the further off, the slower and wilder, and a badly timed release sometimes hangs over the middle of the zone. No pitch within 2 minutes = a ball (pitch clock).'
          ),
          L(
            '게임을 시작할 때 내 선수를 골라요. 던지는 손, 치는 손, 투구 폼, 구종을 정해요. 포심은 기본이고, 나머지 23가지 중 2가지를 더 골라요. 구종마다 빠르기와 휘는 모양이 달라요. 왼손 투수는 휘는 방향이 반대예요.',
            'At the start of each game, pick your player: throwing and batting hand, arm slot and pitches. Everyone has the four-seam, plus 2 of the other 23 (six are curves: curve, knuckle curve, power curve, slow curve, 12-6 curve, yo-yo curve). Each pitch has its own speed and break. Lefties mirror left and right.'
          ),
          L(
            '투구 폼마다 공이 달라요. 오버핸드는 가장 빠르고 위아래로 크게 휘어요. 스리쿼터는 빠르기와 휨이 고루 좋아요. 사이드암은 조금 느리지만 옆으로 크게 휘어요. 언더핸드는 느리지만 떠오르듯 들어와요.',
            'Arm slot changes every pitch: overhand releases high, fastest with big vertical break; three-quarter is balanced; sidearm releases wide, a bit slower with big horizontal run; underhand releases low, slowest but seems to rise.'
          ),
          L(
            '타자: 배트를 공 높이와 코스에 맞춰 두고, 공이 존에 올 때 쳐요. PC는 왼쪽 클릭(Z)이 왼쪽(3루 쪽), 오른쪽 클릭(X)이 오른쪽(1루 쪽)이에요. 우타는 왼쪽, 좌타는 오른쪽이 당겨치기예요. 휴대폰은 경기장을 끌어 배트를 맞추고 아래 [◀ 당겨치기|밀어치기 ▶] 단추로 쳐요. 경기장을 톡 누르면 일찍은 당겨치기, 늦게는 밀어치기가 돼요. 번트는 B(휴대폰은 경기장을 꾹 누르거나 [꾹 눌러 번트])를 누르고 있으면 공이 올 때 알아서 대요. 안 휘두르면 지켜봐요.',
            'Batter: move the bat up/down/left/right (even outside the zone) and hit toward a side as the ball reaches the zone. Left click (Z) hits to the left (third-base side), right click (X) to the right: for righties left is pulling, for lefties right is pulling. On phones, drag the field to place the bat and use the [◀ Pull|Opposite field ▶] buttons. Tapping the field as the ball arrives picks the side by timing (early pulls, late goes the other way). Hold B (on phones, press and hold the field or Hold to bunt) to square around; the bat meets the ball on its own as it arrives. You can still move the bat while holding, and letting go pulls it back. Do nothing to take it.'
          ),
          L(
            '당겨치기는 조금 일찍 맞혀야 하고 타이밍이 빡빡하지만, 세게 날아가 장타와 홈런이 나와요. 밀어치기는 조금 늦게 맞혀도 되고 넉넉하지만, 덜 세서 단타가 많아요. 몸쪽 공은 당겨치기, 바깥쪽 공은 밀어치기가 잘 맞아요.',
            'Pulling is power: meet the ball out front (a little early) with tighter timing and reach, but it flies hard for extra bases and homers. Going the other way is contact: a little late (let it travel) with looser timing and reach, but softer, mostly singles. Inside pitches suit pulling, outside pitches suit going the other way (the opposite edge gets you jammed or rolled over).'
          ),
          L(
            '배트가 공과 같은 높이면 라인드라이브(대개 안타, 아주 세면 홈런), 공보다 한 줄 아래면 뜬공(세면 홈런, 약하면 아웃), 한 줄 위면 땅볼(대개 아웃), 두 줄 어긋나면 빗맞아요. 타이밍이 맞을수록, 배트 가운데에 맞을수록, 공이 빠를수록 멀리 날아가요. 볼을 치면 덜 날아가요.',
            "Batted balls behave like the real thing: bat level with the ball makes a line drive (usually a hit, a homer if it is hard enough to clear the fence), one row under the ball a fly ball (hard ones clear the fence, soft ones are caught), one row over a grounder (hard ones get through, most are outs), two rows off a mishit (pop-up or weak roller). Better timing, the sweet spot and faster pitches make it fly harder; balls outside the zone come off softer. A small field in the bottom corner (opposite the batter: right for righties, left for lefties) shows the ball's path; the box above it shows where the last pitch came, your bat's reach and your timing; exit speed, launch angle and distance appear in a top corner. Buttons sit on the batter's side and the info on the other, so they swap for lefties."
          ),
          L(
            '번트: 배트 높이를 공에 맞추면 앞으로 굴려요. 좌우로 두 칸 어긋나면 파울이 잘 나요. 주자가 있고 2아웃 전이면 희생번트(주자는 한 베이스씩, 타자는 아웃)예요. 주자가 없으면 가끔 번트 안타가 나요. 한 줄 어긋나면 파울이나 번트 뜬공이고, 2스트라이크에서 번트 파울은 삼진이에요.',
            'Bunting: match the bat height to the ball to roll it in front. The bat is level, so it reaches two columns either side, but at two columns the ball comes off the end and often goes foul. With runners on and fewer than two outs it is a sacrifice (runners move up a base, the batter is out); with nobody on it is sometimes a bunt single. One row off fouls it or pops it up, and a foul bunt with two strikes is a strikeout.'
          ),
          L(
            '아깝게 빗나간 스윙은 배트에 스쳐 파울이 되기도 해요. 안 친 공은 존 안이면 스트라이크, 밖이면 볼이에요. 볼 4개면 볼넷, 스트라이크 3개면 삼진이고, 2스트라이크 뒤 파울은 그대로예요.',
            'A swing that just misses (timing slightly off, or the bat one row or column too far) sometimes grazes the ball for a foul. Taken pitches: in the zone is a strike, outside a ball. 4 balls walk, 3 strikes out, fouls with 2 strikes do nothing.'
          ),
          L(
            '안타가 나면 그만큼 주자가 나가요. 2아웃 전 땅볼은 1루 주자가 있으면 병살이 될 수 있고, 멀리(70m 넘게) 뜬 공은 잡혀도 3루 주자가 들어와요(희생플라이). 가운데로 낮고 세게 간 타구는 투수가 잡아요. 가끔 실책이 나면 타자는 1루, 주자는 한 베이스씩 가요. 3아웃이면 공수 교대, 한 공격에 10점이 나면 그 공격은 끝나요(콜드).',
            'Runners advance by the hit. On an out with fewer than 2 outs: a ground out with a runner on first can become a double play (more likely the harder it is hit; other runners move up one base), and a fly ball caught beyond 70 m scores a runner from third (sacrifice fly). Line outs and pop outs leave runners where they are. A low, hard ball up the middle is caught by the pitcher. Fielders sometimes drop the ball: on an error the batter reaches first and runners move up one base (most often on grounders). 3 outs switch sides; 10 runs in a half ends it (mercy rule).'
          ),
          L(
            '포수가 공을 놓치기도 해요. 존에서 멀리 빠진 공, 바닥에 꽂힌 공, 너클볼일수록 잦아요. 주자가 있으면 폭투(너클볼은 포일)로 주자가 한 베이스씩 가요. 3스트라이크를 놓치면 1루가 비었거나 2아웃일 때 타자가 1루로 가요(낫아웃).',
            "The catcher sometimes can't hold a pitch that isn't hit (taken or swung through). It happens more on pitches far outside the zone, pitches in the dirt (the bottom row), pitches released in the red part of the timing bar (slowest speed), and especially knuckleballs. With runners on, a wild pitch (a passed ball on a knuckleball) moves every runner up one base (a runner on third scores); on a dropped third strike the batter runs to first if first base is empty or there are two outs. With nobody on and no third strike, nothing changes."
          ),
          L(
            '1회 말에 홈이 앞서면 바로 끝나요(끝내기). 동점이면 3회까지 연장하고, 그래도 같으면 비겨요.',
            'Home wins as soon as it leads in the bottom (walk-off). Ties go to extras up to 3 innings, then a draw.'
          ),
        ],
      };
    case 'derby':
      return {
        title,
        items: [
          L(
            '혼자 하는 홈런더비예요. 나와 컴퓨터 7명이 같은 배팅볼 투수의 공을 쳐요. 치는 법은 야구와 같고 번트는 없어요.',
            'Solo Home Run Derby (MLB 2026 rules): you and 7 CPU hitters face the same batting practice pitcher (middle 9 cells of the zone, mostly the middle row). Hitting works like Baseball; no bunting.'
          ),
          L(
            '배팅볼 구종(포심 약 113km/h 또는 이퓨스볼)과 투구 폼은 대회 전에 골라요. 컴퓨터 실력은 난이도에 따라 달라요.',
            'Pick the pitch (four-seam about 113 km/h, or eephus) and arm slot when the derby starts. CPU skill follows the level you picked.'
          ),
          L(
            '1라운드는 스윙 20번이에요. 홈런 상위 4명이 준결승에 올라가요(1위 대 4위, 2위 대 3위). 준결승과 결승은 스윙 15번이에요.',
            'Round 1 is 20 swings and the top 4 in homers reach the semis (1 vs 4, 2 vs 3); semis and final are 15 swings.'
          ),
          L(
            '휘두른 공만 스윙으로 세요. 홈런이 아니면 파울도 안타도 스윙 하나가 줄어요. 마지막 스윙이 홈런이면 홈런이 안 나올 때까지 계속 쳐요.',
            'Only swings count (taking a pitch is free), and anything but a homer still uses a swing. If your last swing of a round is a homer, you keep swinging until you miss.'
          ),
          L(
            '순위가 낮은 쪽이 먼저 쳐요. 뒤에 치는 컴퓨터는 앞 기록을 넘는 순간 끝나요. 컴퓨터 기록은 내가 다 친 뒤에 나와서, 나는 늘 스윙을 다 써요.',
            'In a matchup the lower seed hits first, and a CPU hitting second stops the moment it passes. CPU scores are shown only after your round, so you always use all your swings.'
          ),
          L(
            '동점이면 1라운드는 가장 멀리 친 홈런으로 가려요. 준결승과 결승은 승부가 날 때까지 3스윙 승부를 해요.',
            'Ties: in Round 1 the longest homer wins; in the semis and final, 3-swing swing-offs until someone wins.'
          ),
          L(
            '홈런더비에서는 힘껏 올려 쳐서 야구보다 타구가 세고 잘 떠요. 공이 느려서 타이밍도 넉넉해요.',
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
            '두 사람이 같은 공을 같은 순서로, 각자 화면에서 동시에 쳐요. 배팅볼 투수는 선공이 고른 대로예요. 상대 홈런 수는 치는 동안 바로 보여요.',
            'You both hit the same pitches from the same BP pitcher (in the same order) at the same time, each on your own screen. The BP pitcher is the one the first player picked in Home Run Derby. You can see the other player’s homer count live.'
          ),
          L(
            '스윙 15번, 마지막 스윙이 홈런이면 홈런이 아닐 때까지 이어 쳐요. 휘두른 공만 세요.',
            '15 swings; if your last swing is a homer you keep going until you miss. Only swings count.'
          ),
          L(
            '홈런이 많으면 이겨요. 같으면 3스윙 승부를 승자가 나올 때까지 해요(20번 넘게 같으면 무승부).',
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
            '10×10 바다에 배 다섯 척(5·4·3·3·2칸)을 놓아요. [다시 놓기]로 마음에 드는 배치를 고른 뒤 확정해요.',
            'Place five ships (5, 4, 3, 3, 2 cells) on a 10×10 sea. Use [Shuffle] until you like the layout, then confirm.'
          ),
          L(
            '번갈아 상대 바다의 한 칸을 쏴요. 맞으면 붉은 얼음, 빗나가면 눈송이가 남아요.',
            'Take turns firing at one cell of the enemy sea. A hit leaves red ice; a miss leaves a snowflake.'
          ),
          L(
            '배의 모든 칸이 맞으면 가라앉아요(격침). 배끼리는 서로 닿지 않게 놓여요.',
            'A ship sinks when every cell is hit. Ships never touch each other.'
          ),
          L(
            '상대 배를 먼저 모두 가라앉히면 이겨요.',
            'Sink all enemy ships first to win.'
          ),
          L(
            '온라인에서는 마음먹으면 상대 배치를 엿볼 수 있어요. 친구끼리 가볍게 즐겨 주세요.',
            'Online, both sides must share the layouts, so a determined player could peek at yours (meant for playing with friends).'
          ),
        ],
      };
    case 'onecard':
      return {
        title,
        items: [
          L(
            '카드 54장(조커 2장 포함), 7장씩 나누고 한 장을 뒤집어 시작해요.',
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
            '공격: 2 = +2, A = +3(♠A = +5), 흑백 조커 = +5, 컬러 조커 = +7. 공격을 받으면 공격 카드로 맞받거나 쌓인 만큼 받아요.',
            'Attacks: 2 = +2, A = +3 (♠A = +5), black joker = +5, color joker = +7. When attacked, counter with an attack card or draw the stacked total.'
          ),
          L(
            '7은 무늬를 바꾸고, J·Q·K는 한 번 더 내요. 조커 다음에는 아무 카드나 낼 수 있어요.',
            '7: change suit · J/Q/K: play again · after a joker, any card.'
          ),
          L(
            '먼저 다 내면 이겨요. 20장을 넘게 들면 파산으로 져요.',
            'Empty your hand first to win. Holding more than 20 cards means bust and you lose.'
          ),
          L(
            '온라인에서는 마음먹으면 상대 패를 엿볼 수 있어요. 친구끼리 가볍게 즐겨 주세요.',
            'Online, both sides must share the shuffle order, so a determined player could peek at your hand (meant for playing with friends).'
          ),
        ],
      };
    case 'janggi':
      return {
        title,
        items: [
          L(
            '초, 한 순서로 상차림(마·상 자리)을 골라요. 그다음 초부터 둬요.',
            'First Cho, then Han picks a setup (Horse/Elephant positions). Then Cho moves first.'
          ),
          jang(
            'k',
            L(
              '궁(楚·漢): 궁성 안에서 줄을 따라 한 칸(궁성 대각선 포함).',
              'General (楚·漢): one step along the lines inside the palace (palace diagonals included).'
            )
          ),
          jang(
            'a',
            L(
              '사(士): 궁과 같이 궁성 안에서 한 칸.',
              'Guard (士): one step inside the palace, like the General.'
            )
          ),
          jang(
            'r',
            L(
              '차(車): 가로·세로로 막힘 없이 몇 칸이든, 궁성 안에서는 대각선 줄로도.',
              'Chariot (車): any distance straight if unblocked; also along diagonals in the palace.'
            )
          ),
          jang(
            'c',
            L(
              '포(包): 꼭 기물 하나를 넘어서 움직여요. 다른 포는 넘을 수도, 잡을 수도 없어요.',
              'Cannon (包): must jump exactly one piece to move. It cannot jump over or capture a Cannon.'
            )
          ),
          jang(
            'h',
            L(
              '마(馬): 한 칸 곧게 + 한 칸 대각선. 가는 길(멱)이 막히면 못 가요.',
              'Horse (馬): one step straight + one diagonal. Blocked if the path is occupied.'
            )
          ),
          jang(
            'e',
            L(
              '상(象): 한 칸 곧게 + 두 칸 대각선. 멱 두 곳 중 하나라도 막히면 못 가요.',
              'Elephant (象): one step straight + two diagonal. Blocked if either point on the path is occupied.'
            )
          ),
          jang(
            'p',
            L(
              '졸·병(卒·兵): 앞이나 옆으로 한 칸(뒤로는 못 감), 상대 궁성 안에서는 대각선 앞으로도.',
              'Soldier (卒·兵): one step forward or sideways (never back); also diagonally forward inside the enemy palace.'
            )
          ),
          L(
            '장군을 피할 수 없으면 외통으로 져요. 장군이 아닐 때는 한 수 쉴 수 있어요.',
            "If you can't escape check, it's checkmate and you lose. When not in check, you may pass."
          ),
          L(
            '두 궁이 사이에 아무것도 없이 마주 보면(빅장) 비겨요.',
            'If the two Generals face each other with nothing between (bikjang), it is a draw.'
          ),
          L(
            '같은 국면이 3번 나오거나, 200수가 되거나, 둘 다 연달아 쉬면 남은 기물 점수로 승부를 가려요(차 13 · 포 7 · 마 5 · 상 3 · 사 3 · 졸 2, 한은 덤 1.5).',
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
