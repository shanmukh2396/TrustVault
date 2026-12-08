import axios from 'axios';

function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  inMemoryCsrfToken = token;
}

function readCsrfCookie(): string | null {
  const match = document.cookie.match(/(?:^|;\s*)tv_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const token = inMemoryCsrfToken || readCsrfCookie();
    if (token) {
      if (typeof config.headers?.set === 'function') {
        config.headers.set('X-CSRF-Token', token);
      } else {
        config.headers['X-CSRF-Token'] = token;
      }
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (err) => {
    if (axios.isAxiosError(err) && err.config && err.response?.status === 403) {
      const data = err.response.data as { error?: string } | undefined;
      const cfg = err.config as typeof err.config & { _csrfRetried?: boolean };
      if (data?.error === 'Invalid or missing CSRF token.' && !cfg._csrfRetried) {
        cfg._csrfRetried = true;
        try {
          const sess = await api.get<{ authenticated: boolean; csrfToken: string | null }>(
            '/auth/session'
          );
          if (sess.data.authenticated && sess.data.csrfToken) {
            setCsrfToken(sess.data.csrfToken);
            if (typeof cfg.headers?.set === 'function') {
              cfg.headers.set('X-CSRF-Token', sess.data.csrfToken);
            } else if (cfg.headers) {
              cfg.headers['X-CSRF-Token'] = sess.data.csrfToken;
            }
            return api.request(cfg);
          }
        } catch {
          // Fall through to original error
        }
      }
    }
    return Promise.reject(err);
  }
);

export function extractErrorMessage(err: unknown, fallback = 'Request failed.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: string; details?: Array<{ message: string }> } | undefined;
    if (data?.details && data.details.length > 0) {
      return data.details[0].message;
    }
    if (data?.error) {
      return data.error;
    }
  }
  return fallback;
}
