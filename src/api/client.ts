/**
 * Centralized API client. Same-origin by default (frontend served from the
 * same host as the PHP API). For dev with `npm run dev`, vite.config proxies
 * `/api/*` to a local PHP server.
 */

const STORAGE_TOKEN = 'kms:token';

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_TOKEN) ?? localStorage.getItem(STORAGE_TOKEN);
  } catch {
    return null;
  }
}

export function setToken(token: string | null, remember = true): void {
  try {
    if (token === null) {
      sessionStorage.removeItem(STORAGE_TOKEN);
      localStorage.removeItem(STORAGE_TOKEN);
    } else {
      (remember ? localStorage : sessionStorage).setItem(STORAGE_TOKEN, token);
    }
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  status: number;
  payload: unknown;
  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

interface FetchOpts {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  isMultipart?: boolean;
  signal?: AbortSignal;
}

/**
 * Compute the base URL for API calls.
 *
 * Priority:
 *   1. VITE_API_BASE env var (build-time override, e.g. for separate API host)
 *   2. document.baseURI + "api"  — works when the SPA is mounted under any
 *      subdirectory (vite was built with base: './'), because <base> resolves
 *      to the directory containing index.html regardless of the current SPA
 *      route. This is the cPanel-friendly default.
 *   3. Fallback to "/api" for non-browser environments (SSR, tests).
 */
function resolveApiBase(): string {
  const envBase = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';
  if (envBase) return envBase.replace(/\/+$/, '');
  if (typeof document !== 'undefined') {
    try {
      return new URL('api', document.baseURI).toString().replace(/\/+$/, '');
    } catch {
      /* fall through */
    }
  }
  return '/api';
}

const API_BASE = resolveApiBase();

export function getApiBase(): string {
  return API_BASE;
}

export async function api<T = unknown>(path: string, opts: FetchOpts = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(opts.headers ?? {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (opts.body !== undefined && opts.body !== null) {
    if (opts.isMultipart && opts.body instanceof FormData) {
      body = opts.body;
    } else {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let resp: Response;
  try {
    resp = await fetch(`${API_BASE}${normalizedPath}`, {
      method: opts.method ?? 'GET',
      headers,
      body,
      credentials: 'include',
      signal: opts.signal,
    });
  } catch (err) {
    throw new ApiError('Tidak dapat terhubung ke server', 0, err);
  }

  let json: unknown = null;
  const ct = resp.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    try {
      json = await resp.json();
    } catch {
      json = null;
    }
  } else {
    try {
      const txt = await resp.text();
      json = { ok: false, error: txt || resp.statusText };
    } catch {
      json = { ok: false };
    }
  }

  if (!resp.ok || (json && typeof json === 'object' && (json as { ok?: unknown }).ok === false)) {
    const errMsg =
      (json && typeof json === 'object' && typeof (json as { error?: unknown }).error === 'string'
        ? (json as { error: string }).error
        : null) ?? resp.statusText ?? 'Request gagal';
    throw new ApiError(errMsg, resp.status, json);
  }

  return json as T;
}

export const API = { api };
