/*
 * 슬래시 서바이벌 강화의 이름·설명 (규칙은 rules.ts의 choose, 여기는 화면에 보이는 글만)
 */
import { L } from '../../app/i18n';
import type { Upgrade } from './rules';

export const upgradeText = (u: Upgrade): { name: string; desc: string } =>
  ({
    ki: {
      name: L('기력 칸 +1', 'Energy +1'),
      desc: L('돌진을 한 번 더 이어서 해요', 'One more dash in a row'),
    },
    flow: {
      name: L('빠른 호흡', 'Quick breath'),
      desc: L('기력이 더 빨리 차요', 'Energy refills faster'),
    },
    surge: {
      name: L('되찾는 기력', 'Second wind'),
      desc: L(
        '적을 깨면 기력이 한 칸 더 차요',
        'Shattering foes restores one more energy'
      ),
    },
    stride: {
      name: L('긴 돌진', 'Long dash'),
      desc: L('돌진이 더 멀리 나가요', 'Dash farther'),
    },
    edge: {
      name: L('넓은 칼날', 'Wide blade'),
      desc: L('길에서 더 먼 적도 베여요', 'Cut foes farther from your path'),
    },
    draw: {
      name: L('빠른 납도', 'Quick sheathe'),
      desc: L('칼을 더 빨리 넣어요', 'Sheathe faster'),
    },
    frost: {
      name: L('깊은 서리', 'Deep frost'),
      desc: L('금 간 적이 더 늦게 녹아요', 'Cracked foes thaw later'),
    },
    swift: {
      name: L('가벼운 발', 'Light feet'),
      desc: L('더 빨리 달려요', 'Run faster'),
    },
    gust: {
      name: L('칼바람', 'Gust'),
      desc: L(
        '돌진을 멈춘 자리 둘레도 베요',
        'Also cut around where your dash stops'
      ),
    },
    shard: {
      name: L('얼음 파편', 'Ice shards'),
      desc: L(
        '깨진 적 곁의 적에도 금이 가요',
        'Shattered foes crack their neighbors'
      ),
    },
    heart: {
      name: L('숨 고르기', 'Catch breath'),
      desc: L('체력을 하나 되찾아요', 'Recover one heart'),
    },
  })[u];
