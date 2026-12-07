/*
 * 세 대전 화면 (컴퓨터와·한 화면 둘이·온라인)이 같이 쓰는 것
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnyGame, GameId, Rules, Side } from '../games/rules';
import { cleanChat } from '../net/protocol';
import type { Emote, Session } from '../net/session';
import { EMOTE_MS, cpuReply } from './Emotes';
import { sideName } from '../games/registry';
import { L } from '../app/i18n';
import { loadFlat, saveFlat } from '../app/store';

/** 시점 (기울임·위에서) 기억 */
export function useFlat() {
  const [flat, setFlat] = useState(loadFlat);
  const toggle = () =>
    setFlat((f) => {
      saveFlat(!f);
      return !f;
    });
  return [flat, toggle] as const;
}

/**
 * 결과 창 보이기: 판이 끝나는 순간에는 1.6초 늦게 (얼음 연출·체크메이트 글을 먼저 보게)
 * 새로 고침으로 끝난 판을 불러왔을 때는 바로
 */
export function useResultShow(sig: string, instant = false, delay = 1600) {
  // 판이 바뀐 것은 그리는 중에 바로 반영 (효과에서 하면 끝난 판의 결과 창이 한 장면 번쩍였다가 사라짐)
  const [st, setSt] = useState({ sig, show: true, wait: false });
  if (st.sig !== sig) setSt({ sig, show: instant, wait: !instant });
  useEffect(() => {
    if (!st.wait) return;
    const t = setTimeout(
      () =>
        setSt((v) =>
          v.sig === st.sig ? { ...v, show: true, wait: false } : v
        ),
      delay
    );
    return () => clearTimeout(t);
  }, [st.wait, st.sig, delay]);
  const setShow = useCallback(
    (show: boolean) => setSt((v) => ({ ...v, show, wait: false })),
    []
  );
  return [st.sig === sig ? st.show : instant, setShow] as const;
}

/**
 * 저절로 두는 수 (오셀로: 둘 곳이 없으면 넘김): 잠깐 보여 준 뒤 둠
 * onMove는 그릴 때마다 새 함수여도 기다림이 처음부터 다시 시작되지 않게 ref로
 */
export function useAutoMove(
  R: Rules | null,
  game: AnyGame | null,
  ready: boolean,
  onMove: (m: number) => void
) {
  const move = useRef(onMove);
  move.current = onMove;
  const m = ready && R && game ? (R.auto?.(game) ?? null) : null;
  useEffect(() => {
    if (m === null) return;
    const t = setTimeout(() => move.current(m), 900);
    return () => clearTimeout(t);
  }, [m, game]);
}

/** 이름 옆 말풍선 (새 채팅 글): key가 바뀌면 같은 글이어도 다시 떠오름 */
export type Bubble = { text: string; key: number };

/** 말풍선 글 (긴 글은 앞부분만) */
export const bubbleOf = (text: string, key: number): Bubble => ({
  text: text.length > 22 ? text.slice(0, 21) + '…' : text,
  key,
});

/** 글이 오면 잠깐 말풍선으로 */
export function useBubble<T>(src: T | null | undefined, ms: number) {
  const [shown, setShown] = useState<T | null>(null);
  // 화면을 열 때 이미 있던 글 (다시 연결해 이어 온 채팅 등)은 띄우지 않음: 그 뒤에 온 글만
  const first = useRef(src);
  useEffect(() => {
    if (!src || src === first.current) return;
    setShown(src);
    const t = setTimeout(() => setShown(null), ms);
    return () => clearTimeout(t);
  }, [src, ms]);
  return shown;
}

/**
 * 컴퓨터와·한 화면 둘이의 채팅 (화면을 온라인과 같게): 보낸 글이 기록과 내 이름 옆 말풍선으로 (답은 없음)
 */
export function useLocalChat() {
  const [log, setLog] = useState<Session['chat']>([]);
  const shown = useBubble(log.at(-1), 3200);
  const send = (text: string) => {
    const t = cleanChat(text);
    if (!t) return;
    setLog((l) =>
      [...l, { text: t, by: 'me' as const, at: Date.now() }].slice(-30)
    );
  };
  return {
    log,
    send,
    bubble: shown ? bubbleOf(shown.text, shown.at) : undefined,
  };
}

/** 이름표 위 감정 표현 (MatchView Player.emote 꼴로) */
export const emotePop = (e: Emote | null) =>
  e ? { id: e.id, key: e.at } : undefined;

/**
 * 컴퓨터와의 감정 표현: 내 것은 내 이름표 위에, 컴퓨터는 절반쯤 잠깐 생각한 뒤 받아 줌
 */
export function useLocalEmotes() {
  const [mine, setMine] = useState<Emote | null>(null);
  const [theirs, setTheirs] = useState<Emote | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const shownMine = useBubble(mine, EMOTE_MS);
  const shownTheirs = useBubble(theirs, EMOTE_MS);
  const pick = (id: number) => {
    setMine({ id, at: Date.now() });
    clearTimeout(timer.current);
    const r = cpuReply(id);
    if (r !== null)
      timer.current = setTimeout(
        () => setTheirs({ id: r, at: Date.now() }),
        900 + Math.random() * 700
      );
  };
  return { mine: emotePop(shownMine), cpu: emotePop(shownTheirs), pick };
}

/** 상태 글의 내 차례: 쪽 이름이 선공·후공이면 붙이지 않음 (흑·백·초·한만) */
export const myTurnText = (kind: GameId, R: Rules, me: Side) =>
  R.sides[me] === '선공' || R.sides[me] === '후공'
    ? L('내 차례', 'Your turn')
    : L(`내 차례 (${R.sides[me]})`, `Your turn (${sideName(kind, me)})`);
