// @vitest-environment jsdom
import { vi, describe, it, expect, beforeEach } from 'vitest';

// auth 모듈을 각 테스트마다 fresh하게 import하기 위해 dynamic import 사용
// 실제 구현 경로: src/auth.ts
let auth: typeof import('./auth');

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  auth = await import('./auth');
  auth.resetAuth(); // 테스트 격리용 — 메모리 store 초기화
});

const BASE_URL = 'http://localhost:3000';

// TC-C1
describe('initAuth', () => {
  it('refresh 성공 시 access token을 메모리에 저장하고 true를 반환해야 한다', async () => {
    // given
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ accessToken: 'new_access_token' }),
    });

    // when
    const result = await auth.initAuth();

    // then
    expect(result).toBe(true);
    expect(auth.getAccessToken()).toBe('new_access_token');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  // TC-C2
  it('refresh 실패(401) 시 false를 반환하고 access token은 null이어야 한다', async () => {
    // given
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401 });

    // when
    const result = await auth.initAuth();

    // then
    expect(result).toBe(false);
    expect(auth.getAccessToken()).toBeNull();
  });
});

// TC-C3
describe('login-page', () => {
  it('카카오 로그인 버튼 클릭 시 Kakao.Auth.authorize가 호출되어야 한다', async () => {
    // given
    vi.stubEnv('DEV', false); // 개발 모드에서는 카카오 대신 dev 로그인으로 이동해요
    const mockAuthorize = vi.fn();
    (globalThis as any).Kakao = {
      isInitialized: () => true,
      Auth: { authorize: mockAuthorize },
    };
    const { fixture, html } = await import('@open-wc/testing');
    await import('./components/login-page');

    const el = await fixture(html`<login-page></login-page>`);
    await (el as any).updateComplete;

    // when
    const btn = (el as any).shadowRoot!.querySelector('button');
    btn?.click();

    // then
    await vi.waitFor(() => expect(mockAuthorize).toHaveBeenCalledOnce());
    vi.unstubAllEnvs();
    delete (globalThis as any).Kakao;
  });
});

// TC-C4
describe('authFetch', () => {
  it('401 응답 시 refresh 후 원래 요청을 1회 재시도해야 한다', async () => {
    // given
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })                                      // 최초 요청 → 401
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ accessToken: 'refreshed' }) }) // refresh
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve([]) });                   // 재시도 → 200
    globalThis.fetch = fetchMock;
    auth.setAccessToken('old_token');

    // when
    await auth.authFetch(`${BASE_URL}/todos`);

    // then
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(auth.getAccessToken()).toBe('refreshed');
  });

  // TC-C5
  it('refresh도 실패하면 access token을 초기화하고 에러를 throw해야 한다', async () => {
    // given
    globalThis.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })   // 최초 요청 → 401
      .mockResolvedValueOnce({ ok: false, status: 401 });  // refresh → 401
    auth.setAccessToken('old_token');

    // when / then
    await expect(auth.authFetch(`${BASE_URL}/todos`)).rejects.toThrow();
    expect(auth.getAccessToken()).toBeNull();
  });

  it('동시에 여러 요청이 401을 받아도 refresh는 한 번만 호출해야 한다', async () => {
    const fetchMock = vi.fn(async (url: string, options: any) => {
      if (url.endsWith('/auth/refresh')) {
        return { ok: true, status: 200, json: async () => ({ accessToken: 'refreshed' }) };
      }
      const ok = options.headers.Authorization === 'Bearer refreshed';
      return { ok, status: ok ? 200 : 401 };
    });
    globalThis.fetch = fetchMock as any;
    auth.setAccessToken('old_token');

    const results = await Promise.all([auth.authFetch(`${BASE_URL}/a`), auth.authFetch(`${BASE_URL}/b`)]);

    expect(results.every((r) => r.ok)).toBe(true);
    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  // TC-C6
  it('요청 시 credentials include와 Authorization Bearer 헤더가 포함되어야 한다', async () => {
    // given
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });
    globalThis.fetch = fetchMock;
    auth.setAccessToken('my_access_token');

    // when
    await auth.authFetch(`${BASE_URL}/todos`);

    // then
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        credentials: 'include',
        headers: expect.objectContaining({
          Authorization: 'Bearer my_access_token',
        }),
      }),
    );
  });
});

// TC-C7
describe('logout', () => {
  it('로그아웃하면 POST /auth/logout을 호출하고 access token을 초기화해야 한다', async () => {
    // given
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    globalThis.fetch = fetchMock;
    auth.setAccessToken('some_token');

    // when
    await auth.logout();

    // then
    expect(auth.getAccessToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/auth/logout'),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });
});
