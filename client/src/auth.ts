const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// iOS PWA에서 쿠키가 Safari 컨텍스트에 격리되는 문제를 localStorage fallback으로 보완해요
const LS_RT_KEY = 'rt_v1';

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function resetAuth(): void {
  accessToken = null;
}

function syncTokenToTauri(token: string): void {
  if ('__TAURI__' in window) {
    (window as any).__TAURI__.core.invoke('set_token', { token }).catch(() => {});
  }
}

function saveRefreshToken(rt: string): void {
  try { localStorage.setItem(LS_RT_KEY, rt); } catch { /* ignore */ }
}

function loadRefreshToken(): string | null {
  try { return localStorage.getItem(LS_RT_KEY); } catch { return null; }
}

function clearRefreshToken(): void {
  try { localStorage.removeItem(LS_RT_KEY); } catch { /* ignore */ }
}

type Tokens = { accessToken: string; refreshToken: string };

let refreshing: Promise<Tokens | null> | null = null;

/** 여러 요청이 동시에 401을 받아도 갱신은 한 번만 해요 */
function tryRefresh(): Promise<Tokens | null> {
  refreshing ??= requestRefresh().finally(() => { refreshing = null; });
  return refreshing;
}

/** 쿠키 우선, 실패 시 localStorage의 refreshToken으로 재시도해요 */
async function requestRefresh(): Promise<Tokens | null> {
  // 1차: 쿠키 기반 (일반 브라우저, Android PWA)
  let res = await fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });

  // 2차: localStorage 기반 (iOS PWA 쿠키 격리 대응)
  if (!res.ok) {
    const rt = loadRefreshToken();
    if (!rt) return null;
    res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });
  }

  if (!res.ok) {
    clearRefreshToken();
    return null;
  }

  const data = await res.json();
  if (data.refreshToken) saveRefreshToken(data.refreshToken);
  return data;
}

export async function initAuth(): Promise<boolean> {
  const hash = window.location.hash;
  if (hash) {
    const params = new URLSearchParams(hash.slice(1));
    const at = params.get('at');
    const rt = params.get('rt');
    if (at) {
      accessToken = at;
      if (rt) saveRefreshToken(rt);
      history.replaceState(null, '', window.location.pathname + window.location.search);
      syncTokenToTauri(at);
      return true;
    }
  }

  const data = await tryRefresh();
  if (!data) return false;

  accessToken = data.accessToken;
  syncTokenToTauri(data.accessToken);
  return true;
}

export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const res = await fetch(url, { ...options, credentials: 'include', headers });

  if (res.status !== 401) {
    return res;
  }

  const data = await tryRefresh();
  if (!data) {
    accessToken = null;
    throw new Error('세션이 만료되었어요. 다시 로그인해 주세요.');
  }

  accessToken = data.accessToken;
  syncTokenToTauri(data.accessToken);

  const retryHeaders: Record<string, string> = {
    ...((options.headers as Record<string, string>) ?? {}),
    Authorization: `Bearer ${accessToken}`,
  };
  return fetch(url, { ...options, credentials: 'include', headers: retryHeaders });
}

export async function logout(): Promise<void> {
  const rt = loadRefreshToken();
  await authFetch(`${BASE_URL}/auth/logout`, {
    method: 'POST',
    ...(rt ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) } : {}),
  });
  accessToken = null;
  clearRefreshToken();
}

export interface DeviceInfo {
  id: number;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  lastUsedAt: string;
}

export async function getDevices(): Promise<DeviceInfo[]> {
  const res = await authFetch(`${BASE_URL}/auth/devices`);
  if (!res.ok) return [];
  return res.json();
}

export async function revokeDevice(id: number): Promise<void> {
  await authFetch(`${BASE_URL}/auth/devices/${id}`, { method: 'DELETE' });
}

export interface UserProfile {
  id: number;
  nickname: string;
  profileImage: string;
}

export async function getMe(): Promise<UserProfile | null> {
  const res = await authFetch(`${BASE_URL}/auth/me`);
  if (!res.ok) return null;
  return res.json();
}
