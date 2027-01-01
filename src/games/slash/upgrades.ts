/*
 * 슬래시 서바이벌 강화의 이름·설명 (규칙은 rules.ts의 choose, 여기는 화면에 보이는 글만)
 */
import { L } from '../../app/i18n';
import { CAP, LINE, type Upgrade } from './rules';

export const upgradeText = (u: Upgrade): { name: string; desc: string } =>
  ({
    ki: {
      name: L('기력 +1', 'Energy +1'),
      desc: L('돌진을 한 번 더 이어서 할 수 있어요', 'One more dash in a row'),
    },
    flow: {
      name: L('기력 충전', 'Recharge'),
      desc: L('기력이 더 빨리 차요', 'Energy refills faster'),
    },
    surge: {
      name: L('기력 흡수', 'Energy drain'),
      desc: L(
        '칼을 넣어 적을 깨면 기력이 한 칸 차요',
        'Sheathing to shatter foes restores one energy'
      ),
    },
    stride: {
      name: L('돌진 거리', 'Dash range'),
      desc: L('돌진이 더 멀리 나가요', 'Dash farther'),
    },
    edge: {
      name: L('베기 범위', 'Slash width'),
      desc: L('돌진할 때 더 넓게 베요', 'Dashes cut a wider path'),
    },
    draw: {
      name: L('빠른 납도', 'Quick sheathe'),
      desc: L('칼을 더 빨리 넣어요', 'Sheathe faster'),
    },
    frost: {
      name: L('빙결 지속', 'Longer freeze'),
      desc: L(
        '금 간 적이 더 오래 얼어 있어요',
        'Cracked foes stay frozen longer'
      ),
    },
    swift: {
      name: L('이동 속도', 'Move speed'),
      desc: L('더 빨리 달려요', 'Run faster'),
    },
    gust: {
      name: L('칼바람', 'Gust'),
      desc: L(
        '돌진이 끝난 자리 주변도 베요',
        'Also cut around where your dash ends'
      ),
    },
    shard: {
      name: L('얼음 파편', 'Ice shards'),
      desc: L(
        '깨진 적 주변의 적에도 금이 가요',
        'Shattered foes crack the foes around them'
      ),
    },
    heart: {
      name: L('회복', 'Heal'),
      desc: L('체력을 하나 회복해요', 'Recover one heart'),
    },
    chain: {
      name: L('가속', 'Momentum'),
      desc: L(
        '쉬지 않고 이어서 돌진할수록 더 멀리 나가요',
        'Each dash chained without a pause goes farther'
      ),
    },
    smash: {
      name: L('쇄빙', 'Icebreaker'),
      desc: L(
        '금 간 적을 돌진으로 한 번 더 베면 바로 깨져요',
        'Dash through a cracked foe again to shatter it at once'
      ),
    },
    frenzy: {
      name: L('무쌍', 'Frenzy'),
      desc: L(
        '한 번에 다섯 이상 깨면 잠깐 기력 없이 돌진해요',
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
      name: L('검 공격 속도', 'Sword speed'),
      desc: L('얼음 검이 더 자주 날아가요', 'Ice swords fly more often'),
    },
    range: {
      name: L('검 사거리', 'Sword range'),
      desc: L(
        '얼음 검이 더 먼 적까지 날아가요',
        'Ice swords reach farther foes'
      ),
    },
    rain: {
      name: L('검무', 'Sword dance'),
      desc: L(
        '칼을 넣는 순간 모든 검이 한꺼번에 날아가요',
        'Every sword flies out the moment you sheathe'
      ),
    },
    parry: {
      name: L('패링', 'Parry'),
      desc: L(
        '적이 공격하기 직전에 돌진으로 베면 기력을 돌려받아요',
        'Dash through a foe just before it strikes to get the energy back'
      ),
    },
    stance: {
      name: L('방어 자세', 'Guard'),
      desc: L(
        '가만히 서 있으면 다음 공격을 한 번 막고 주변을 베요',
        'Stand still to block the next hit and cut around you'
      ),
    },
    reflect: {
      name: L('탄 반사', 'Reflect'),
      desc: L(
        '벤 불덩이가 얼음이 되어 적에게 날아가요',
        'Fireballs you cut turn to ice and fly at foes'
      ),
    },
    mirror: {
      name: L('역습', 'Riposte'),
      desc: L(
        '패링 뒤 다음 돌진은 기력 없이 두 배 멀리 나가요',
        'After a parry the next dash is free and twice as long'
      ),
    },
  })[u];

/** 강화의 계열 이름 (공용 강화는 null) */
export const lineText = (u: Upgrade): string | null => {
  const line = LINE[u];
  if (!line) return null;
  const cap = CAP[line] === u;
  const name = {
    rush: L('연속 돌진', 'Rush'),
    blade: L('이기어검', 'Flying swords'),
    guard: L('반격', 'Counter'),
  }[line];
  return cap ? L(`${name} 궁극기`, `${name} ultimate`) : name;
};
