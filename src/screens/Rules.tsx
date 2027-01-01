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
    case 'slash':
      return {
        title,
        items: [
          L(
            '돌진해서 지나간 길의 적을 베요. 돌진하는 동안은 맞지 않아요.',
            'Dash through foes to cut them. You cannot be hit while dashing.'
          ),
          L(
            '베인 적은 얼어붙어 금만 가요. 가만히 있으면 칼을 넣고, 다 넣는 순간 금 간 적이 모두 깨져요.',
            'Cut foes freeze and crack. Stand still to sheathe your blade; once it clicks in, every cracked foe shatters.'
          ),
          L(
            '점수는 한 번에 깬 수의 제곱 × 10이에요. 3콤보면 90점, 8콤보면 640점이에요.',
            'Score = (foes shattered at once)² × 10: 3 at once is 90, 8 at once is 640.'
          ),
          L(
            '금 간 적은 5초가 지나면 녹아서 다시 움직여요. 발밑 막대가 남은 시간이에요.',
            'Cracked foes thaw after 5 seconds and move again. The bar at their feet shows the time left.'
          ),
          L(
            '돌진은 기력 한 칸을 써요. 처음엔 두 칸이고, 시간이 지나면 한 칸씩 차요. 캐릭터 아래의 작은 얼음 결정은 남은 횟수이고, 빈 결정이 밝아지면 다음 칸이 차고 있는 거예요.',
            'Each dash uses one energy cell. You start with two, and they refill one at a time. The upper left shows your charges and the next refill; the ring at your feet shows your energy too.'
          ),
          L(
            '캐릭터 아래의 겹서리꽃은 납도 상태예요. 꽃잎이 차례로 밝아지면 칼을 넣고 있는 중이고, 멈춤 표식은 이동·겨누기로 중단된 상태예요. 아래 숫자는 납도할 대상 수예요.',
            'The small scabbard below your character shows sheathing: brass dots mean preparing, a teal bar means sheathing, and a pause mark means movement or aiming has interrupted it. The number counts your sheathing targets.'
          ),
          L(
            '느낌표가 뜬 적은 곧 내려쳐요. 세 번 맞으면 끝나요. 칼을 넣다가 맞으면 다시 넣어야 해요.',
            'A foe showing “!” is about to strike. Three hits end the game. Getting hit interrupts sheathing.'
          ),
          L(
            '적은 쉴 틈 없이 나오고 시간이 지날수록 거세져요. 적을 깨면 경험치가 차고 (한 번에 많이 깰수록 더 많이), 가득 차면 레벨이 올라 강화 셋 가운데 하나를 골라요. 고른 강화는 그 판이 끝날 때까지 이어져요.',
            'Foes never stop coming, and grow fiercer over time. Shattering them fills your experience (more for bigger combos); when it is full you level up and choose one of three upgrades. Upgrades last until the run ends.'
          ),
          L(
            '강화에는 세 계열이 있어요. 연속 돌진은 쉬지 않고 이어서 돌진할수록 멀리 나가고, 이기어검은 떠 있는 얼음 검이 가까운 적에게 날아가 금을 내고, 반격은 적이 공격하기 직전에 돌진으로 베면 (패링) 기력을 돌려받아요. 한 계열을 세 번 고르면 그 계열의 궁극기가 나와요.',
            'Upgrades come in three lines. Rush sends each dash farther when you chain them without a pause, Flying swords sends floating ice swords to crack nearby foes, and Counter gives your energy back when you dash through a foe just before it strikes (a parry). Choose a line three times and its ultimate appears.'
          ),
          L(
            '조금 지나면 주변을 내려찍는 초록 도깨비가 나와요. 바닥에 붉은 자리가 깔리면 곧 터지니 밖으로 피하거나, 그 도깨비를 베어서 멈춰요.',
            'Before long, green ogres appear and slam the ground around them. A red circle on the floor is about to burst: get out of it, or cut the ogre to stop it.'
          ),
          L(
            '1분마다 보스가 나와요. 보스는 얼지 않고, 벨 때마다 칼금이 남아 칼을 넣으면 그만큼 체력이 깎여요 (한 돌진에 한 번만 베여요). 주변 내려찍기, 사방으로 불덩이, 발밑에 잇달아 떨어뜨리기를 차례로 쓰고, 보스가 있는 동안은 졸개도 끊이지 않고 나와요.',
            'A boss appears every 60 seconds. It never freezes: each cut leaves a mark, and sheathing takes that much health (one cut per dash). It slams around itself, fires in all directions, then drops bursts at your feet, and minions keep coming while it lives.'
          ),
          L(
            '멀리서 불덩이를 쏘는 보라 도깨비도 나와요. 겨눈 줄이 보이면 곧 쏘니, 달려서 피하거나 돌진으로 불덩이를 베어 없애요. 시간이 더 지나면 세 갈래로 쏴요.',
            'Purple imps also throw fireballs from afar. An aim line means a shot is coming: run aside, or dash through the fireball to cut it. Later on they fire three at once.'
          ),
          L(
            'PC: 누른 자리로 돌진, 또는 방향키·WASD로 겨누고 Space. P·Esc 일시정지.',
            'PC: click to dash there, or aim with arrows/WASD and press Space. P/Esc pause.'
          ),
          L(
            'PC: 마우스 오른쪽 단추를 누르면 그 자리로 달려가요 (누른 채 끌면 따라가요). 달리는 동안은 벨 수 없고, 맞을 수 있고, 칼도 넣지 않아요.',
            'PC: right-click to run there (hold and drag to keep steering). While running you cannot cut, you can be hit, and you do not sheathe.'
          ),
          L(
            '휴대폰: 아무 데나 끌었다 놓으면 그쪽으로 돌진해요. 끌다가 처음 자리로 돌아와 놓으면 취소예요. 끌지 않고 톡 누르면 그 자리로 달려가요.',
            'Phone: drag anywhere and release to dash that way; drag back to where you started to cancel. Tap without dragging to run there.'
          ),
        ],
      };
    case 'baseball':
      return {
        title,
        items: [
          L(
            '투수와 타자의 승부만 하는 1이닝 야구예요. 수비와 주루는 알아서 돼요. 원정이 먼저 공격해요.',
            'Pitcher vs batter, one inning. Fielding and running are automatic. Away bats first.'
          ),
          L(
            '투수: 코스와 구종을 고르고 던지기를 누르면 조준점 둘레 모서리가 벌어졌다 모여요. 모서리가 점에 붙을 때 누를수록 빠르고 정확해요. 전력(4)을 켜면 더 빠르지만 덜 정확해요. 2분 안에 안 던지면 볼이에요.',
            'Pitcher: pick a spot and a pitch, then press Pitch: the corners around the aim dot open and close. Press as they close on the dot for a faster, more accurate pitch. Max (4) throws harder but less accurately. No pitch in 2 minutes is a ball.'
          ),
          L(
            '시작할 때 던지는 손, 치는 손, 투구 폼, 구종을 골라요. 포심은 기본이고 23가지 중 2가지를 더 골라요. 왼손 투수는 반대로 휘어요.',
            'Before the game, pick your throwing and batting hand, arm slot and pitches: the four-seam plus 2 of 23 others. Lefties break the other way.'
          ),
          L(
            '오버핸드는 빠르고 위아래로 크게 휘고, 사이드암은 옆으로 크게 휘어요. 스리쿼터는 그 중간이고, 언더핸드는 느리지만 떠오르듯 들어와요.',
            'Overhand is fastest with big vertical break, sidearm breaks sideways, three-quarter is in between, underhand is slow but seems to rise.'
          ),
          L(
            '타자: 배트를 공 자리에 맞추고, 공이 올 때 쳐요. PC는 왼쪽·오른쪽 클릭(Z·X)으로 그쪽으로 치고, 휴대폰은 경기장을 끌어 배트를 맞춘 뒤 아래 단추로 쳐요. 안 치면 지켜봐요.',
            'Batter: set the bat where the ball will be and hit as it arrives. On PC, left/right click (Z/X) hits to that side; on phones, drag the field and use the buttons below. Do nothing to take.'
          ),
          L(
            '당겨치기는 일찍 맞혀야 하지만 멀리 날아가요. 밀어치기는 늦어도 되지만 단타가 많아요.',
            'Pulling needs earlier timing but goes far. Going the other way is easier but mostly singles.'
          ),
          L(
            '배트가 공과 같은 높이면 라인드라이브·뜬공이 많고, 한 줄 아래면 높이 뜬 공, 한 줄 위면 땅볼이에요. 타이밍이 좋고 공이 빠를수록 멀리 날아가요.',
            'Bat level with the ball: mostly line drives and fly balls. One row under: high fly. One row over: grounder. Good timing and fast pitches go farther.'
          ),
          L(
            '배트는 노란 막대 가로 4칸이 잘 맞아요. 막대 한가운데가 손가락(마우스) 자리예요. 그 바깥 한 칸씩은 빗맞아요.',
            'The yellow bar covers 4 columns well, centered on your finger (or mouse). One more column on either side is a mishit.'
          ),
          L(
            '아웃은 타구가 가는 곳으로 정해요. 수비수 정면이면 잡히고, 수비수 사이로 가거나 못 따라갈 만큼 멀리 가면 안타예요. 파울 라인 밖으로 높이 뜬 공도 관중석에 닿기 전에 잡히면 아웃이에요.',
            'Outs depend on where the ball goes: hit it at a fielder and it is caught; between fielders or beyond their reach is a hit. A high foul fly caught before the stands is also an out.'
          ),
          L(
            '번트: B(휴대폰은 경기장을 꾹)를 누르고 있으면 공이 올 때 대요. 위아래 두 줄·좌우 세 칸까지 닿고, 한 줄·두 칸 안이면 대개 앞에 굴러가요(멀수록 파울이나 뜬공). 주자가 있으면 대개 희생번트지만 가끔 타자만 아웃되거나 실책이 나요. 없으면 가끔 번트 안타예요. 2스트라이크에서 번트 파울은 삼진이에요.',
            'Bunt: hold B (on phones, press and hold the field). It reaches two rows and three columns either side; within a row and two columns it usually rolls fair (more fouls and pop-ups farther out). With runners on it is usually a sacrifice, though sometimes only the batter is out or the defense errs; otherwise sometimes a bunt single. A foul bunt with 2 strikes is a strikeout.'
          ),
          L(
            '안 친 공은 존 안이면 스트라이크, 밖이면 볼이에요. 볼 4개면 볼넷, 스트라이크 3개면 삼진이에요.',
            'Taken pitches: in the zone is a strike, outside is a ball. 4 balls walk, 3 strikes out.'
          ),
          L(
            '2아웃 전에는 병살이나 희생플라이가 나와요. 가끔 실책도 나요. 한 공격에 10점이 나면 끝나요(콜드).',
            'With fewer than 2 outs, double plays and sacrifice flies happen. Fielders sometimes make errors. 10 runs in a half ends it.'
          ),
          L(
            '존 밖일수록, 변화구일수록, 너클볼은 특히 포수가 공을 놓쳐요. 그러면 주자가 한 베이스씩 가고(폭투), 3스트라이크면 타자가 1루로 뛸 수 있어요(낫아웃).',
            'The catcher drops more pitches outside the zone, breaking balls, and especially knuckleballs. Runners move up a base (wild pitch), and on a dropped third strike the batter can run to first.'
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
            'Solo Home Run Derby: you and 7 CPU hitters face the same batting practice pitcher. Hitting works like Baseball, no bunting.'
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
            '휘두른 공만 스윙으로 세요(지켜본 공은 안 세요). 마지막 스윙이 홈런이면 홈런이 안 나올 때까지 이어 쳐요.',
            'Only swings count (takes are free). If your last swing is a homer, keep going until you miss.'
          ),
          L(
            '순위가 낮은 쪽이 먼저 쳐요. 컴퓨터 기록은 내가 다 친 뒤에 나와요.',
            'The lower seed hits first. CPU scores show after your round.'
          ),
          L(
            '동점이면 1라운드는 가장 멀리 친 홈런으로 가리고, 그것도 같으면(둘 다 0개) 제비뽑기예요. 준결승과 결승은 승부가 날 때까지 3스윙 승부를 해요.',
            'Ties: in Round 1 the longest homer wins, then drawing lots (e.g. both at zero); in the semis and final, 3-swing swing-offs until someone wins.'
          ),
          L(
            '홈런더비에서는 힘껏 올려 쳐서 야구보다 타구가 세고 잘 떠요. 공이 느려서 타이밍도 넉넉해요.',
            'Derby swings are all-out uppercuts, so the ball flies harder and higher. Slow pitches give more timing room.'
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
            '둘이 같은 공을 각자 화면에서 동시에 쳐요. 상대 홈런 수는 바로 보여요.',
            'You both hit the same pitches at the same time, each on your own screen. The other homer count shows live.'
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
