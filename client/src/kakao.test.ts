import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

const sdkScript = () => document.querySelector<HTMLScriptElement>('script[src*="kakao"]');

describe('loadKakao', () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => {
    sdkScript()?.remove();
    delete (window as any).Kakao;
  });

  it('여러 번 호출해도 SDK를 한 번만 불러와 초기화해야 한다', async () => {
    const { loadKakao } = await import('./kakao');
    const init = vi.fn();
    const both = Promise.all([loadKakao(), loadKakao()]);
    expect(document.querySelectorAll('script[src*="kakao"]')).toHaveLength(1);
    expect(sdkScript()!.integrity).toMatch(/^sha384-/);

    (window as any).Kakao = { isInitialized: () => false, init };
    sdkScript()!.onload!(new Event('load'));
    await both;
    expect(init).toHaveBeenCalledOnce();
  });

  it('불러오기에 실패하면 다음 호출에서 다시 시도해야 한다', async () => {
    const { loadKakao } = await import('./kakao');
    const first = loadKakao();
    sdkScript()!.onerror!(new Event('error'));
    await expect(first).rejects.toThrow();
    expect(sdkScript()).toBeNull();

    const second = loadKakao();
    (window as any).Kakao = { isInitialized: () => true };
    sdkScript()!.onload!(new Event('load'));
    await expect(second).resolves.toBeDefined();
  });
});
