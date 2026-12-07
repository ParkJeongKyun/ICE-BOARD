/*
 * 원카드 판 (화면 요소로): 얼음 카드 (도트 테두리, 무늬·숫자, 조커는 얼음 결정), 위 상대 패 (뒷면), 가운데 더미·바닥, 아래 내 패
 * - 낼 수 있는 카드는 살짝 올라와 빛남, 누르면 냄 (7은 바꿀 무늬를 고름)
 * - [카드 받기]: 공격을 받는 중이면 [공격 받기 +N]
 * - 처음에는 선공 쪽 화면이 저절로 섞어 나눔 (DEAL + 씨앗)
 * - 글: 공격 +N!, 한 번 더!, 무늬 바꿈, 원카드! (한 장 남았을 때)
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import styled, { keyframes } from 'styled-components';
import {
  DEAL,
  DRAW,
  RANKS,
  SEEDS,
  SUITS,
  again,
  attackOf,
  canPlay,
  cardName,
  cardOf,
  isJoker,
  isRed,
  rankOf,
  suitChoice,
  suitOf,
  top,
  type OneCard,
  type Side,
} from './rules';
import { useBanner } from '../../components/Banner';
import { L } from '../../app/i18n';
import { Button, C, pixelBox } from '../../app/theme';

const sideLabel = (x: Side) => (x === 0 ? L('선공', '1st') : L('후공', '2nd'));

/** 카드 이름 (조커만 말이 있음) */
const nameOf = (c: number) => {
  const n = cardName(c);
  return n === '흑백 조커'
    ? L(n, 'Black joker')
    : n === '컬러 조커'
      ? L(n, 'Color joker')
      : n;
};

/** 내 패 정렬: 무늬 → 숫자, 조커는 끝 */
const order = (a: number, b: number) =>
  (isJoker(a) ? 100 + a : suitOf(a) * 20 + rankOf(a)) -
  (isJoker(b) ? 100 + b : suitOf(b) * 20 + rankOf(b));

/** 화면 칸에 쓰는 작은 카드 뒷면 그림 (쪽마다 빛깔: 선공 파랑, 후공 빨강) */
const iconCache = new Map<number, string>();
export function cardBackIcon(side: 0 | 1 = 0) {
  const hit = iconCache.get(side);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 10;
  c.height = 14;
  const g = c.getContext('2d')!;
  g.fillStyle = side === 0 ? '#9fd4f5' : '#f5b0b8';
  g.fillRect(0, 0, 10, 14);
  g.fillStyle = side === 0 ? '#1b3a63' : '#6a1f2c';
  g.fillRect(1, 1, 8, 12);
  g.fillStyle = side === 0 ? '#bfe8ff' : '#ffd6dc';
  for (const [x, y] of [
    [4, 3],
    [5, 3],
    [3, 6],
    [6, 6],
    [4, 9],
    [5, 9],
    [4, 6],
    [5, 6],
  ])
    g.fillRect(x, y, 1, 1);
  const url = c.toDataURL();
  iconCache.set(side, url);
  return url;
}

export function Card({
  c,
  back = false,
  small = false,
}: {
  c?: number;
  back?: boolean;
  small?: boolean;
}) {
  if (back || c === undefined)
    return (
      <Face data-back data-small={small} aria-label={L('뒷면', 'Card back')}>
        <i>❄</i>
      </Face>
    );
  if (isJoker(c))
    return (
      <Face data-joker={c === 53 ? 'color' : 'black'} data-small={small}>
        <span className="corner">JK</span>
        <b>❄</b>
        <span className="name">{c === 53 ? 'COLOR' : 'JOKER'}</span>
      </Face>
    );
  return (
    <Face data-red={isRed(c)} data-small={small}>
      <span className="corner">
        {RANKS[rankOf(c) - 1]}
        <br />
        {SUITS[suitOf(c)]}
      </span>
      <b>{SUITS[suitOf(c)]}</b>
      <span className="corner end">
        {RANKS[rankOf(c) - 1]}
        <br />
        {SUITS[suitOf(c)]}
      </span>
    </Face>
  );
}

export default function CardBoard({
  game,
  playable,
  me,
  onMove,
}: {
  game: OneCard;
  playable: boolean;
  me: Side;
  onMove: (m: number) => void;
}) {
  const theirs: Side = me === 0 ? 1 : 0;
  const hand = useMemo(() => game.hands[me].slice().sort(order), [game, me]);
  const myTurn =
    playable && game.turn === me && game.dealt && game.result === null;
  const [pick7, setPick7] = useState<number | null>(null);
  const [banner, say, hush] = useBanner();
  // 둘 수 없게 되면 (연결 끊김 등) 무늬 고르기 창을 닫음
  useEffect(() => {
    if (!myTurn) setPick7(null);
  }, [myTurn]);

  // 처음: 먼저 두는 쪽이 섞어 나눔 (판마다 한 번만, 다시 그려져도 두 번 나누지 않게)
  const dealtFor = useRef<OneCard | null>(null);
  useEffect(() => {
    if (game.dealt || !playable || game.turn !== me) return;
    if (dealtFor.current === game) return;
    dealtFor.current = game;
    onMove(DEAL + Math.floor(Math.random() * SEEDS));
  }, [game, playable, me, onMove]);

  // 새 수마다 글 (무르기·새 판·처음은 지움)
  const prev = useRef(game.moves.length);
  useEffect(() => {
    setPick7(null);
    const was = prev.current;
    prev.current = game.moves.length;
    if (game.moves.length !== was + 1) return hush();
    const m = game.moves.at(-1)!;
    if (m === DRAW || m >= DEAL) return;
    const c = cardOf(m);
    if (attackOf(c))
      say(
        L(`공격 +${game.attack}!`, `Attack +${game.attack}!`),
        game.attack >= 5
      );
    else if (rankOf(c) === 7)
      say(
        L(
          `${SUITS[suitChoice(m)]}로 바꿈`,
          `Suit changed to ${SUITS[suitChoice(m)]}`
        )
      );
    else if (again(c) && game.result === null) say(L('한 번 더!', 'One more!'));
  }, [game, say, hush]);
  // 한 장 남으면 원카드!
  const ones = `${game.hands[0].length === 1}${game.hands[1].length === 1}`;
  useEffect(() => {
    if (game.dealt && game.result === null && ones.includes('true'))
      say(L('원카드!', 'One card!'), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ones]);

  const playCard = (c: number) => {
    if (!myTurn || !canPlay(game, c)) return;
    if (rankOf(c) === 7) return setPick7(c);
    onMove(c);
  };

  const t = game.dealt ? top(game) : undefined;
  const forced = game.suit;
  return (
    <Table>
      {/* 얼음 탁자 (원근으로 눕힘): 상대 패·더미·바닥 */}
      <div className="stage">
        <div className="felt">
          <div
            className="opp"
            aria-label={L(
              `상대 패 ${game.hands[theirs].length}장`,
              `Opponent hand: ${game.hands[theirs].length} cards`
            )}
          >
            <div className="fan">
              {game.hands[theirs].slice(0, 24).map((_, k) => (
                <Card key={k} back small />
              ))}
            </div>
            <small>
              {sideLabel(theirs)} ·{' '}
              {L(
                `${game.hands[theirs].length}장`,
                `${game.hands[theirs].length} cards`
              )}
            </small>
          </div>

          <div className="mid">
            <div
              className="deck"
              aria-label={L(
                `더미 ${game.deck.length}장`,
                `Deck: ${game.deck.length} cards`
              )}
            >
              {game.deck.length ? (
                // 남은 장 수만큼 두께 (여섯 장마다 한 겹)
                <div
                  className="stack"
                  style={
                    {
                      '--n': Math.min(8, Math.ceil(game.deck.length / 6)),
                    } as CSSProperties
                  }
                >
                  <Card back />
                </div>
              ) : (
                <div className="empty" />
              )}
              <small>
                {L(`${game.deck.length}장`, `${game.deck.length} cards`)}
              </small>
            </div>
            <div className="pile" aria-label={L('바닥 카드', 'Discard pile')}>
              {/* 직전 두 장은 비틀어진 채 아래에 (쌓인 느낌) */}
              {game.pile.slice(-3, -1).map((c, k) => (
                <div
                  key={`${c}-${k}`}
                  className="under"
                  style={{ transform: `rotate(${tilt(c)}deg)` }}
                >
                  <Card c={c} />
                </div>
              ))}
              {t !== undefined && (
                <Slam
                  // 낸 장 수로 (받을 더미를 다시 섞어 바닥이 줄어도 새로 낸 것처럼 튀지 않게)
                  key={game.moves.filter((m) => m < DRAW).length}
                  style={{ '--r': `${tilt(t) / 3}deg` } as CSSProperties}
                >
                  <Card c={t} />
                </Slam>
              )}
            </div>
            <div className="info">
              {game.attack > 0 && (
                <Chip data-tone="red">
                  {L('공격', 'Attack')} +{game.attack}
                </Chip>
              )}
              {forced !== null && (
                <Chip data-red={forced === 1 || forced === 2}>
                  {L(`${SUITS[forced]} 만`, `${SUITS[forced]} only`)}
                </Chip>
              )}
              {game.free && game.attack === 0 && (
                <Chip>{L('아무 카드나', 'Any card')}</Chip>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mine">
        <div className="hand" aria-label={L('내 패', 'My hand')}>
          {hand.map((c, k) => {
            const ok = myTurn && canPlay(game, c);
            // 손에 든 부채꼴: 가운데에서 멀수록 기울고 내려감
            const d = k - (hand.length - 1) / 2;
            const spread = Math.min(4, 40 / Math.max(1, hand.length));
            return (
              <button
                key={`${c}-${k}`}
                className="cardBtn"
                style={
                  {
                    '--r': `${d * spread}deg`,
                    '--y': `${(d * d * spread) / 40}em`,
                  } as CSSProperties
                }
                data-ok={ok}
                disabled={!ok}
                onClick={() => playCard(c)}
                aria-label={nameOf(c)}
              >
                <Card c={c} />
              </button>
            );
          })}
        </div>
        <div className="act">
          <Button
            $tone={game.attack > 0 ? 'red' : undefined}
            disabled={!myTurn}
            onClick={() => onMove(DRAW)}
          >
            {game.attack > 0
              ? L(`공격 받기 +${game.attack}`, `Take attack +${game.attack}`)
              : L('카드 받기', 'Draw card')}
          </Button>
          <small>
            {L(`내 패 ${hand.length}장`, `My hand: ${hand.length} cards`)}
          </small>
        </div>
      </div>

      {pick7 !== null && (
        <Pick role="dialog" aria-label={L('바꿀 무늬', 'Choose suit')}>
          <span>{L('바꿀 무늬', 'Choose suit')}</span>
          {SUITS.map((s, k) => (
            <Button
              key={s}
              data-red={k === 1 || k === 2}
              onClick={() => {
                setPick7(null);
                onMove(pick7 | ((k + 1) << 6));
              }}
            >
              {s}
            </Button>
          ))}
          <Button onClick={() => setPick7(null)}>{L('취소', 'Cancel')}</Button>
        </Pick>
      )}
      {banner}
    </Table>
  );
}

/** 카드마다 정해진 기울기 (-8~8도, 같은 카드는 늘 같게) */
const tilt = (c: number) => ((c * 37) % 17) - 8;

const slam = keyframes`
  0% { transform: translateY(-60%) scale(1.3) rotate(-14deg); opacity: 0.2; }
  60% { transform: translateY(4%) scale(0.96) rotate(var(--r, 0deg)); opacity: 1; }
  100% { transform: rotate(var(--r, 0deg)); }
`;
const Slam = styled.div`
  position: relative;
  animation: ${slam} 0.28s steps(6) both;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Face = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.6em;
  height: 5.1em;
  flex: none;
  color: #1b3557;
  background: linear-gradient(160deg, #ffffff 0%, #e6f4fd 55%, #c9e5f7 100%);
  /* 도트 테두리 + 아래로 카드 두께 (얼음 옆면) + 바닥 그림자 */
  box-shadow:
    0 -2px 0 0 #6f9cc0,
    -2px 0 0 0 #6f9cc0,
    2px 0 0 0 #6f9cc0,
    0 2px 0 0 #6f9cc0,
    0 4px 0 0 #a9c8e0,
    -2px 4px 0 0 #6f9cc0,
    2px 4px 0 0 #6f9cc0,
    0 6px 0 0 #0a1c33,
    4px 10px 0 0 rgba(2, 8, 20, 0.35);
  &[data-red='true'] {
    color: #cf2f45;
  }
  b {
    font-size: 1.7em;
    font-weight: normal;
  }
  .corner {
    position: absolute;
    left: 0.3em;
    top: 0.25em;
    font-size: 0.72em;
    line-height: 1.05;
    text-align: center;
  }
  .corner.end {
    left: auto;
    top: auto;
    right: 0.3em;
    bottom: 0.25em;
    transform: rotate(180deg);
  }
  .name {
    position: absolute;
    bottom: 0.35em;
    font-size: 0.55em;
    letter-spacing: 0.05em;
  }
  &[data-joker] b {
    font-size: 2em;
  }
  &[data-joker='black'] {
    color: #1b3557;
  }
  &[data-joker='color'] {
    color: #cf2f45;
    background: linear-gradient(
      160deg,
      #ffffff 0%,
      #ffe3ea 35%,
      #e2f4ff 65%,
      #d8ffe9 100%
    );
  }
  &[data-back] {
    color: #bfe8ff;
    background:
      repeating-linear-gradient(
        45deg,
        rgba(191, 232, 255, 0.14) 0 3px,
        transparent 3px 9px
      ),
      repeating-linear-gradient(
        -45deg,
        rgba(191, 232, 255, 0.14) 0 3px,
        transparent 3px 9px
      ),
      #1b3a63;
    i {
      font-style: normal;
      font-size: 1.4em;
    }
  }
  &[data-small='true'] {
    width: 2.1em;
    height: 3em;
    font-size: 0.8em;
  }
`;

const Chip = styled.span`
  padding: 0.2em 0.55em;
  font-size: 0.85em;
  color: ${C.text};
  background: ${C.panel};
  ${pixelBox(C.line)}
  &[data-tone='red'] {
    color: #ffd6dc;
    background: #5a1a2a;
  }
  &[data-red='true'] {
    color: #ff8a9a;
  }
`;

const Table = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.1em;
  width: min(100%, 44rem);
  padding: 0.6em 0 0.2em;

  /* 큰 글은 상대 패 쪽 (가운데 더미·바닥을 가리지 않게) */
  > [role='status'] {
    top: 6%;
  }
  small {
    font-size: 0.8em;
    color: ${C.sub};
  }
  .stage {
    width: 100%;
    perspective: 900px;
    perspective-origin: 50% 0%;
  }
  /* 얼음 탁자: 서리 무늬 + 눕힌 원근 + 앞면 두께 */
  .felt {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1em;
    padding: 1.1em 1em 1.4em;
    transform: rotateX(28deg);
    transform-origin: 50% 100%;
    background:
      radial-gradient(
          circle at 20% 30%,
          rgba(255, 255, 255, 0.5) 0 1px,
          transparent 2px
        )
        0 0 / 23px 19px,
      radial-gradient(
          circle at 70% 60%,
          rgba(120, 170, 210, 0.35) 0 1px,
          transparent 2px
        )
        0 0 / 31px 27px,
      linear-gradient(180deg, #d3ecfa 0%, #bddff3 100%);
    box-shadow:
      0 -2px 0 0 #ffffff,
      -2px 0 0 0 #ffffff,
      2px 0 0 0 #a6d0ea,
      0 8px 0 0 #82b5d8,
      0 14px 0 0 #5585b0,
      0 18px 0 0 #43709a,
      0 30px 24px rgba(2, 8, 20, 0.6);
    small {
      color: #2f5f8a;
    }
  }
  .stack {
    /* 더미 두께: 아래로 겹겹이 */
    filter: drop-shadow(0 calc(var(--n) * 1px) 0 #9cc3df)
      drop-shadow(0 calc(var(--n) * 1px) 0 #0a1c33);
  }
  .pile {
    position: relative;
    display: grid;
    > * {
      grid-area: 1 / 1;
    }
    .under {
      opacity: 0.9;
    }
  }
  .opp {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35em;
  }
  .fan {
    display: flex;
    min-height: 2.5em;
    > * + * {
      margin-left: -1.15em;
    }
  }
  .mid {
    display: flex;
    align-items: center;
    gap: 1.4em;
  }
  .deck {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3em;
  }
  .empty {
    width: 3.6em;
    height: 5.1em;
    border: 2px dashed ${C.line};
  }
  .pile > div > div {
    font-size: 1.25em;
  }
  .info {
    display: flex;
    flex-direction: column;
    gap: 0.4em;
    min-width: 6em;
  }
  .mine {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.7em;
    width: 100%;
  }
  .hand {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.35em 0;
    padding-top: 0.6em;
    > * + * {
      margin-left: -0.9em;
    }
  }
  .cardBtn {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    cursor: default;
    transform-origin: 50% 120%;
    transform: translateY(var(--y, 0)) rotate(var(--r, 0deg));
    transition: transform 0.08s steps(2);
    &[data-ok='true'] {
      cursor: pointer;
      transform: translateY(calc(var(--y, 0em) - 0.55em)) rotate(var(--r, 0deg));
      filter: drop-shadow(0 0 3px #9fe0ff);
    }
    &[data-ok='true']:hover,
    &[data-ok='true']:focus-visible {
      transform: translateY(calc(var(--y, 0em) - 1em)) rotate(var(--r, 0deg))
        scale(1.06);
      outline: none;
      z-index: 2;
    }
    &:disabled {
      opacity: 1;
    }
    &[data-ok='false'] > div {
      filter: saturate(0.6) brightness(0.86);
    }
  }
  .act {
    display: flex;
    align-items: center;
    gap: 0.8em;
  }
`;

const Pick = styled.div`
  position: absolute;
  left: 50%;
  top: 45%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  background: ${C.panel};
  ${pixelBox(C.accent, '#040a16')}
  span {
    margin-right: 4px;
    color: ${C.ice};
  }
  button {
    padding: 0 0.6em;
    font-size: 1.2em;
  }
  button[data-red='true'] {
    color: #ff8a9a;
  }
`;
