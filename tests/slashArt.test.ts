import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

function images(failInitially = false) {
  let fail = failInitially;
  let decodes = 0;
  class TestImage {
    src = '';
    naturalWidth = 0;
    complete = true;
    decode() {
      decodes++;
      if (fail) return Promise.reject(new Error('temporary image failure'));
      this.naturalWidth = 1;
      return Promise.resolve();
    }
  }
  vi.stubGlobal('Image', TestImage);
  return {
    calls: () => decodes,
    recover: () => {
      fail = false;
    },
  };
}

describe('슬래시 새 아트 준비', () => {
  it('동시 요청은 같은 준비 작업을 공유하고 적·검·배경·스킬 아이콘이 모두 준비된 뒤 완료됨', async () => {
    const state = images();
    const art = await import('../src/games/slash/worldArt');
    expect(art.worldReady()).toBe(false);
    const first = art.preloadSlashArt();
    const second = art.preloadSlashArt();
    expect(second).toBe(first);
    await first;
    expect(state.calls()).toBe(7);
    expect(art.worldReady()).toBe(true);
  });

  it('불러오기 실패를 고정하지 않고 다음 시도에서 다시 준비할 수 있음', async () => {
    const state = images(true);
    const art = await import('../src/games/slash/worldArt');
    await expect(art.preloadSlashArt()).rejects.toThrow(
      'temporary image failure'
    );
    expect(art.worldReady()).toBe(false);
    state.recover();
    await art.preloadSlashArt();
    expect(state.calls()).toBe(14);
    expect(art.worldReady()).toBe(true);
  });
});
