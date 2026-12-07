/*
 * 다국어 (한국어·영어): 글을 쓰는 자리에서 두 말을 나란히 L('새 게임', 'New game')
 * - 처음에는 기기 말 (한국어면 한국어, 그 밖에는 영어), [설정]에서 바꾸면 이 브라우저에 기억
 * - 말을 바꾸면 App이 다시 그려져 모든 글이 바뀜 (판·연결 상태는 그대로)
 * 규칙·통신 (games/·net/)은 한국어 그대로 두고 화면에서 바꿔 보여 줌 (끝난 이유·알림: tr)
 */
import { useSyncExternalStore } from 'react';

export type Lang = 'ko' | 'en';
const KEY = 'ice-board/lang';

function first(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'ko' || v === 'en') return v;
  } catch {
    // 저장이 막힌 브라우저
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'ko';
  return /^ko\b/i.test(nav ?? '') ? 'ko' : 'en';
}

let lang: Lang = first();
const subs = new Set<() => void>();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const getLang = () => lang;

export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    // 이번에만
  }
  document.documentElement.lang = l;
  subs.forEach((f) => f());
}

/** 지금 말 (바뀌면 다시 그림): App 맨 위에서 한 번 부르면 아래가 모두 따라 바뀜 */
export function useLang() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    getLang,
    getLang
  );
}

/** 한국어·영어 중 지금 말 */
export const L = (ko: string, en: string) => (lang === 'en' ? en : ko);

/**
 * 한국어 조사: 앞말 끝 글자의 받침에 맞춰 (이/가 · 을/를 · 으로/로)
 * 한글이 아니면 (영어 이름 등) 둘을 다 적음 (이(가))
 */
export function josa(word: string, pair: '이가' | '을를' | '으로') {
  const [a, b] =
    pair === '이가'
      ? ['이', '가']
      : pair === '을를'
        ? ['을', '를']
        : ['으로', '로'];
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  if (!(c >= 0 && c < 11172)) return `${word}${a}(${b})`;
  const tail = c % 28;
  // 받침 없음, 또는 'ㄹ' 받침 + 로 → 뒤의 것
  return word + (tail === 0 || (pair === '으로' && tail === 8) ? b : a);
}

/**
 * 규칙·통신이 한국어로 준 글 (끝난 이유·알림 등) → 지금 말로
 * 표에 없으면 그대로 (한국어)
 */
const EN: Record<string, string> = {
  // 체스
  체크메이트: 'Checkmate',
  스테일메이트: 'Stalemate',
  '50수 규칙': '50-move rule',
  '같은 국면 3번': 'Threefold repetition',
  '기물 부족': 'Insufficient material',
  // 장기
  외통: 'Checkmate',
  빅장: 'Facing generals',
  '둘 다 한 수 쉼': 'Both passed',
  '수 제한': 'Move limit',
  '한 수 쉬기': 'Pass',
  // 원카드
  '카드를 다 냈어요': 'Played all cards',
  '파산(20장 넘음)': 'Bust (over 20 cards)',
  '수 제한(카드 적은 쪽 승리)': 'Move limit (fewer cards wins)',
  // 야구
  끝내기: 'Walk-off',
  '경기 끝': 'Final',
  '연장까지 동점': 'Tied after extras',
  '라운드 끝': 'Round over',
  // 온라인 알림
  '상대가 무르기를 거절했어요': 'Opponent declined the undo',
  '상대가 새 게임을 거절했어요': 'Opponent declined the rematch',
  '상대가 게임 바꾸기를 거절했어요': 'Opponent declined the game switch',
};
export const tr = (ko: string) => (lang === 'en' ? (EN[ko] ?? ko) : ko);
