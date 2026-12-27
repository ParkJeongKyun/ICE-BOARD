/*
 * 슬래시 서바이벌 강화의 이름·설명 (규칙은 rules.ts의 choose, 여기는 화면에 보이는 글만)
 */
import { L } from '../../app/i18n';
import { CAP, LINE, type Upgrade } from './rules';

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
    chain: {
      name: L('가속', 'Momentum'),
      desc: L(
        '쉬지 않고 이어서 돌진할수록 더 멀리 나가요',
        'Each dash chained without a pause goes farther'
      ),
    },
    frenzy: {
      name: L('무쌍', 'Frenzy'),
      desc: L(
        '한 번에 다섯 넘게 깨면 잠깐 기력이 안 들어요',
        'Shatter five or more at once and dashes are free for a moment'
      ),
    },
    sword: {
      name: L('얼음 검', 'Ice sword'),
      desc: L(
        '떠 있는 검이 가까운 적에게 날아가 금을 내요',
        'A floating sword flies at a nearby foe and cracks it'
      ),
    },
    volley: {
      name: L('잦은 검', 'Quick swords'),
      desc: L('얼음 검이 더 자주 날아가요', 'Ice swords fly more often'),
    },
    range: {
      name: L('먼 검', 'Far swords'),
      desc: L('얼음 검이 더 먼 적까지 가요', 'Ice swords reach farther foes'),
    },
    rain: {
      name: L('검우', 'Sword rain'),
      desc: L(
        '칼을 넣는 순간 모든 검이 한꺼번에 날아가요',
        'Every sword flies out the moment you sheathe'
      ),
    },
    parry: {
      name: L('맞받아치기', 'Parry'),
      desc: L(
        '내려치기 직전의 적을 돌진으로 베면 기력을 돌려받아요',
        'Dash through a foe just before it strikes to get the energy back'
      ),
    },
    stance: {
      name: L('대기 자세', 'Stance'),
      desc: L(
        '가만히 서 있으면 다음 한 대를 막고 둘레를 베요',
        'Stand still to block the next hit and cut around you'
      ),
    },
    reflect: {
      name: L('되돌리기', 'Reflect'),
      desc: L(
        '벤 불덩이가 얼음이 되어 적에게 날아가요',
        'Fireballs you cut turn to ice and fly at foes'
      ),
    },
    mirror: {
      name: L('명경지수', 'Still water'),
      desc: L(
        '패링 뒤 다음 돌진은 기력이 안 들고 두 배 멀리 나가요',
        'After a parry the next dash is free and twice as long'
      ),
    },
  })[u];

/** 갈래 이름 (공용 강화는 null) */
export const lineText = (u: Upgrade): string | null => {
  const line = LINE[u];
  if (!line) return null;
  const cap = CAP[line] === u;
  const name = {
    rush: L('연속 돌진', 'Rush'),
    blade: L('이기어검', 'Flying swords'),
    guard: L('반격', 'Counter'),
  }[line];
  return cap ? L(`${name} 완성기`, `${name} finisher`) : name;
};
