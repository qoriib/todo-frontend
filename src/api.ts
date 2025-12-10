export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
export const API_HOST = API_BASE.replace(/\/api$/, '');

let accessToken = localStorage.getItem('accessToken');
let refreshToken = localStorage.getItem('refreshToken');

export function setTokens(access: string | null, refresh: string | null) {
  accessToken = access || '';
  refreshToken = refresh || '';
  if (access) {
    localStorage.setItem('accessToken', access);
  } else {
    localStorage.removeItem('accessToken');
  }
  if (refresh) {
    localStorage.setItem('refreshToken', refresh);
  } else {
    localStorage.removeItem('refreshToken');
  }
}

async function refreshAccessToken() {
  if (!refreshToken) return null;
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    setTokens(null, null);
    return null;
  }
  const data = await res.json();
  setTokens(data.accessToken, data.refreshToken);
  return data.accessToken as string;
}

export async function apiRequest(
  path: string,
  options: RequestInit = {},
  retry = true,
) {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && retry) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return apiRequest(path, options, false);
    }
  }

  if (!res.ok) {
    let message: string | undefined;
    try {
      const maybeJson = await res.clone().json();
      message =
        (Array.isArray(maybeJson?.message)
          ? maybeJson.message.join(', ')
          : maybeJson?.message) || maybeJson?.error;
    } catch {
      message = await res.text();
    }
    const statusInfo = `${res.status} ${res.statusText}`.trim();
    throw new Error(message || statusInfo || 'Request failed');
  }
  const contentType = res.headers.get('content-type');
  if (contentType?.includes('application/json')) {
    return res.json();
  }
  return res.text();
}

export function getTokens() {
  return { accessToken, refreshToken };
}
