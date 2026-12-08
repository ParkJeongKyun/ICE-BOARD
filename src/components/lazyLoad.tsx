/*
 * 화면 나눠 받기 (React.lazy): 첫 화면에 없는 화면은 열 때 받되
 * - 첫 화면이 뜬 뒤 쉬는 틈에 미리 받아 둠 (온라인 대전 중 게임을 바꿔도 기다리지 않고, 그사이 새 판본이 올라와도 옛 파일을 이미 가짐)
 * - 이미 받아 둔 화면은 바로 그림 (React.lazy는 받아 둔 뒤에도 처음 한 번은 빈 화면을 거쳐 깜빡임)
 * - 받기에 실패하면 (새 판본 배포로 옛 파일이 사라짐·잠깐 끊김) 한 번 새로 고침, 그래도 안 되면 안내 화면
 */
import {
  Component,
  lazy,
  useState,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
} from 'react';
import { trackError } from '../net/telemetry';
import { L } from '../app/i18n';
import { Button, C } from '../app/theme';

const RELOADED = 'ice-board/reloaded';

/** 새로 고침은 한 번만 (10초 안에 또 실패하면 안내 화면으로: 되풀이 새로 고침 막기) */
function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOADED)) || 0;
    if (Date.now() - last < 10_000) return false;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch {
    return false;
  }
  location.reload();
  return true;
}

export function lazyLoad<T extends ComponentType<any>>(
  load: () => Promise<{ default: T }>
) {
  let got: Promise<{ default: T }> | null = null;
  let done: T | null = null;
  // 실패하면 다음에 다시 받게 (잡아 둔 실패를 그대로 돌려주지 않음)
  const get = () =>
    (got ??= load().then(
      (m) => ((done = m.default), m),
      (e) => {
        got = null;
        throw e;
      }
    ));
  const Lazy = lazy(() =>
    get().catch((e) => {
      // 새로 고침하는 동안은 끝나지 않게 기다림 (실패 화면이 번쩍이지 않게)
      if (reloadOnce()) return new Promise<never>(() => {});
      throw e;
    })
  );
  function Load(props: ComponentProps<T>) {
    // 처음 그릴 때 정해 그대로 (도중에 바꾸면 화면이 처음부터 다시 그려짐)
    const [Comp] = useState<ComponentType<any>>(() => done ?? Lazy);
    return <Comp {...props} />;
  }
  return Object.assign(Load, { preload: () => void get().catch(() => {}) });
}

/** 받는 동안 (Suspense fallback): 금방 끝나면 아무것도 안 보이고, 0.4초 넘게 걸릴 때만 글이 뜸 */
export function Loading() {
  return (
    <p
      role="status"
      style={{
        margin: 0,
        padding: '3em 1em',
        textAlign: 'center',
        color: C.faint,
        opacity: 0,
        animation: 'screen-in 0.2s 0.4s forwards',
      }}
    >
      {L('불러오는 중…', 'Loading…')}
    </p>
  );
}

/** 쉬는 틈에 미리 받기 */
export function whenIdle(fn: () => void) {
  const w = window as Window & {
    requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number;
  };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 4000 });
  else setTimeout(fn, 1500);
}

/** 받기 실패 등으로 화면을 못 그리면: 하얀 화면 대신 새로 고침 안내 */
export class LoadFail extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  // 버그 추적: 어떤 화면 오류였는지 (불러오기 실패·그리기 오류)
  componentDidCatch(e: unknown) {
    trackError('render', e);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1em',
          minHeight: '100dvh',
          padding: '1em',
          textAlign: 'center',
          color: C.text,
        }}
      >
        <p style={{ margin: 0 }}>
          {L(
            '화면을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요',
            "Couldn't load this screen. Check your connection and refresh."
          )}
        </p>
        <Button $tone="ice" onClick={() => location.reload()}>
          {L('새로고침', 'Refresh')}
        </Button>
      </div>
    );
  }
}
