/*
 * 연결 화면 (Room)의 작은 조각: 복사, 카카오톡 안 브라우저, P2P 연결이 안 된 이유, 화면 틀·상자·방식 고르기·방 번호 칸
 */
import styled from 'styled-components';
import { L } from '../app/i18n';
import { C, PHONE, panel, pixelBox } from '../app/theme';

/**
 * 글을 클립보드로
 * 클립보드를 못 쓰는 곳 (https가 아닌 주소 등)에서는 그 글을 잠깐 만든 입력 칸에 넣고 골라 복사 명령
 */
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(box);
    box.focus();
    box.setSelectionRange(0, text.length);
    try {
      return document.execCommand?.('copy') ?? false;
    } finally {
      box.remove();
    }
  }
}

/** 연결 정보 (SDP) 속 주소 후보 종류별 개수: 내부 · 외부 (STUN) · 중계 */
function candidateKinds(sdp: string) {
  const out = { local: 0, public: 0, relay: 0 };
  for (const m of sdp.matchAll(/ typ (host|srflx|prflx|relay)/g))
    if (m[1] === 'host') out.local++;
    else if (m[1] === 'relay') out.relay++;
    else out.public++;
  return out;
}

/** 카카오톡 안 브라우저 (대화방으로 돌아가면 닫히거나 멈춤) */
export const inKakao =
  typeof navigator !== 'undefined' && /KAKAOTALK/i.test(navigator.userAgent);
/** 카카오톡 밖 브라우저 (크롬·사파리)로 열기 (주소의 방 번호는 이미 지웠으므로 방 링크를 다시 만들어 넘김) */
export const openOutside = (url: string) =>
  (location.href =
    'kakaotalk://web/openExternal?url=' + encodeURIComponent(url));

/** 진단용: 연결 정보 속 내부 주소 (진짜 IP는 그대로, 숨긴 이름은 '숨김') */
function hostsOf(sdp = '') {
  const all = [...sdp.matchAll(/ (\S+) \d+ typ host/g)].map((m) => m[1]);
  const ips = [...new Set(all.filter((a) => !a.endsWith('.local')))];
  const hidden = all.some((a) => a.endsWith('.local'));
  if (!all.length) return L('없음', 'none');
  return [...ips.slice(0, 2), ...(hidden ? [L('숨김', 'hidden')] : [])].join(
    ', '
  );
}

/**
 * P2P 연결이 안 된 이유 짐작: 두 쪽 연결 정보에 든 주소 후보 종류
 * 외부 주소가 없으면 STUN에 못 닿은 것, 둘 다 있는데 안 되면 네트워크 (휴대폰 데이터·회사 망)가 직접 연결을 막는 것
 */
export function Why({
  pc,
  lan,
}: {
  pc: RTCPeerConnection | null;
  /** 같은 와이파이 연결 단추: button 아래에 있음 · on 이미 켜짐 */
  lan?: 'button' | 'on';
}) {
  const mine = candidateKinds(pc?.localDescription?.sdp ?? '');
  const theirs = candidateKinds(pc?.remoteDescription?.sdp ?? '');
  const noPublic = !mine.public || !theirs.public;
  // 두 쪽 바깥 주소가 같음 = 같은 공유기 (같은 와이파이): 공유기가 안쪽 기기끼리 이어 주지 않는 경우 (헤어핀 없음·손님 와이파이·AP 격리)
  const pubs = (sdp: string) =>
    new Set([...sdp.matchAll(/ (\S+) \d+ typ srflx/g)].map((m) => m[1]));
  const minePub = pubs(pc?.localDescription?.sdp ?? '');
  const samePlace = [...pubs(pc?.remoteDescription?.sdp ?? '')].some((a) =>
    minePub.has(a)
  );
  return (
    <p className="why">
      {samePlace
        ? lan === 'button'
          ? L(
              '같은 와이파이라 내부 주소로 이어야 해요. 아래 [같은 와이파이 연결 켜기]를 눌러 주세요 (한 사람만). 그래도 안 되면 공유기가 기기끼리 연결을 막는 것 (손님 와이파이·AP 격리)이라 한 사람만 데이터 (LTE)로 들어와 주세요.',
              "You're on the same Wi-Fi, so you need to connect by local address. Tap [Turn on same Wi-Fi mode] below (one of you). If it still fails, the router blocks devices from talking to each other (guest Wi-Fi / AP isolation): have one player join on mobile data."
            )
          : lan === 'on'
            ? L(
                '같은 와이파이 연결이 켜져 있는데도 안 이어져요. 공유기가 기기끼리 연결을 막는 것 (손님 와이파이·AP 격리)일 수 있어요. 한 사람만 데이터 (LTE)로 들어와 주세요.',
                'Same Wi-Fi mode is on but it still failed. The router may block devices from talking to each other (guest Wi-Fi / AP isolation). Have one player join on mobile data.'
              )
            : L(
                '같은 와이파이라 내부 주소로 이어야 해요. 한 사람만 데이터 (LTE)로 들어와 주세요.',
                "You're on the same Wi-Fi, so you need to connect by local address. Have one player join on mobile data."
              )
        : noPublic
          ? L(
              '바깥 주소를 알아내지 못했어요. 와이파이·데이터가 켜져 있는지 확인하고 다시 해 주세요.',
              "Couldn't find your public address. Check that Wi-Fi or mobile data is on and try again."
            )
          : L(
              '두 네트워크가 서로 직접 닿지 않아요. 휴대폰 데이터·회사·학교 망에서 자주 생겨요. 한쪽을 와이파이로 바꿔 다시 해 보세요.',
              "The two networks can't reach each other directly. This often happens on mobile data or work/school networks. Switch one side to Wi-Fi and try again."
            )}
      <small>
        {L(
          `나: 내부 ${hostsOf(pc?.localDescription?.sdp)} · 외부 ${mine.public} / 상대: 내부 ${hostsOf(pc?.remoteDescription?.sdp)} · 외부 ${theirs.public}${samePlace ? ' · 같은 공유기' : ''}`,
          `Me: local ${hostsOf(pc?.localDescription?.sdp)} · public ${mine.public} / Them: local ${hostsOf(pc?.remoteDescription?.sdp)} · public ${theirs.public}${samePlace ? ' · same router' : ''}`
        )}
      </small>
    </p>
  );
}

export const Notice = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  padding: 0.8em 0.9em;
  background: ${C.panel};
  ${pixelBox(C.accent, '#040a16')}
  p {
    margin: 0;
    font-size: 0.85em;
    color: ${C.text};
  }
`;

export const Wrap = styled.main`
  display: flex;
  flex-direction: column;
  gap: 1em;
  width: min(36rem, 100%);
  margin: 0 auto;
  padding: 1.6em 1em 3em;

  .via-note {
    margin: -0.4em 0 0;
    font-size: 0.75em;
    line-height: 1.5;
    color: ${C.faint};
  }

  .why {
    margin: 0;
    font-size: 0.85em;
    line-height: 1.6;
    color: ${C.sub};
    small {
      display: block;
      margin-top: 0.3em;
      color: ${C.faint};
    }
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.9em;
    margin-bottom: 0.4em;
  }
`;

export const Step = styled.section`
  display: flex;
  gap: 0.9em;
  padding: 1.1em;
  ${panel}

  > b {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.8em;
    height: 1.8em;
    border-radius: 50%;
    font-size: 0.85em;
    color: ${C.ink};
    background: ${C.ice};
  }
  > div {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.6em;
  }
  h3 {
    margin: 0.15em 0 0;
    font-size: 1em;
  }
  p {
    margin: 0;
    font-size: 0.85em;
    line-height: 1.5;
    color: ${C.sub};
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
  }
  .qr {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
    padding: 0.4em 0;
    p {
      text-align: center;
    }
  }
  &[data-done='true'] > b {
    background: ${C.accent};
  }
  &[data-off='true'] {
    opacity: 0.45;
  }

  ${PHONE} {
    padding: 0.9em;
    .row > * {
      flex: 1;
    }
  }
`;

export const Status = styled.p`
  margin: 0;
  padding: 0.8em 1em;
  font-size: 0.88em;
  line-height: 1.5;
  color: ${C.sub};
  background: ${C.panelDeep};

  &[data-tone='wait'] {
    color: ${C.ice};
  }
  &[data-tone='bad'] {
    color: ${C.red};
    ${pixelBox('rgba(239, 111, 108, 0.35)')}
  }
`;

/** 연결 방식 고르기 (P2P · 서버) */
export const ViaPick = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25em;
    min-height: 56px;
    padding: 0.55em 0.5em;
    border: 0;
    font: inherit;
    cursor: pointer;
    color: ${C.sub};
    background: ${C.panelDeep};
    ${pixelBox(C.line)}
  }
  button[aria-checked='true'] {
    color: ${C.ice};
    background: ${C.panel};
    ${pixelBox(C.ice)}
  }
  button:disabled {
    cursor: default;
  }
  b {
    font-size: 0.95em;
    font-weight: normal;
  }
  small {
    font-size: 0.72em;
    color: ${C.faint};
    text-align: center;
  }
`;

/** 서버로 연결로 가는 작은 글 단추 */
export const Fallback = styled.button`
  align-self: center;
  padding: 0.6em 0.4em;
  border: 0;
  font: inherit;
  font-size: 0.85em;
  cursor: pointer;
  color: ${C.sub};
  background: none;
  u {
    color: ${C.ice};
    text-underline-offset: 3px;
  }
  &:hover u {
    color: ${C.text};
  }
`;

export const Big = styled.div`
  padding: 0.35em 0.5em;
  font-size: 2.2em;
  letter-spacing: 0.25em;
  text-align: center;
  color: ${C.ice};
  background: ${C.panelDeep};
  ${pixelBox(C.line)}
`;

export const BigInput = styled.input`
  width: 100%;
  padding: 0.35em 0.5em;
  border: 0;
  font: inherit;
  font-size: 2em;
  letter-spacing: 0.25em;
  text-align: center;
  text-transform: uppercase;
  color: ${C.ice};
  background: ${C.panelDeep};
  ${pixelBox(C.lineStrong)}
  &::placeholder {
    color: ${C.faint};
    opacity: 0.5;
  }
  &:disabled {
    color: ${C.sub};
  }
`;
