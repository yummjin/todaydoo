const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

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

export async function initAuth(): Promise<boolean> {
  const hash = window.location.hash;
  if (hash) {
    const params = new URLSearchParams(hash.slice(1));
    const at = params.get('at');
    if (at) {
      accessToken = at;
      history.replaceState(null, '', window.location.pathname + window.location.search);
      syncTokenToTauri(at);
      return true;
    }
  }

  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  });

  if (!res.ok) {
    return false;
  }

  const data = await res.json();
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

  const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  });

  if (!refreshRes.ok) {
    accessToken = null;
    throw new Error('세션이 만료되었어요. 다시 로그인해 주세요.');
  }

  const data = await refreshRes.json();
  accessToken = data.accessToken;

  const retryHeaders: Record<string, string> = {
    ...((options.headers as Record<string, string>) ?? {}),
    Authorization: `Bearer ${accessToken}`,
  };
  return fetch(url, { ...options, credentials: 'include', headers: retryHeaders });
}

export async function logout(): Promise<void> {
  await authFetch(`${BASE_URL}/auth/logout`, { method: 'POST' });
  accessToken = null;
}
