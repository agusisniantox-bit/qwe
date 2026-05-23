import { api, setToken } from './client';

export type UserRole = 'super_admin' | 'admin' | 'widyaiswara' | 'pegawai' | 'reviewer' | 'pimpinan' | 'guest';
export type UserStatus = 'pending' | 'active' | 'inactive' | 'rejected';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  department?: string | null;
  position?: string | null;
  nip?: string | null;
  phone?: string | null;
  avatar?: string | null;
  points: number;
  badges: string[];
  status: UserStatus;
  joinedAt: string;
  lastLogin?: string | null;
  docsCount?: number;
}

export async function apiLogin(email: string, password: string): Promise<{ token: string; user: User }> {
  const res = await api<{ ok: boolean; token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  setToken(res.token);
  return res;
}

export async function apiRegister(payload: {
  name: string;
  email: string;
  password: string;
  department?: string;
  position?: string;
  nip?: string;
  phone?: string;
  role?: string;
}): Promise<{ message: string }> {
  const res = await api<{ ok: boolean; message: string }>('/auth/register', {
    method: 'POST',
    body: payload,
  });
  return res;
}

export async function apiLogout(): Promise<void> {
  try {
    await api('/auth/logout', { method: 'POST' });
  } finally {
    setToken(null);
  }
}

export async function apiMe(): Promise<User | null> {
  try {
    const res = await api<{ ok: boolean; user: User }>('/auth/me');
    return res.user;
  } catch {
    return null;
  }
}

export async function apiUpdateMe(payload: Partial<Pick<User, 'name' | 'department' | 'position' | 'nip' | 'phone'>>): Promise<User> {
  const res = await api<{ ok: boolean; user: User }>('/auth/me', { method: 'PATCH', body: payload });
  return res.user;
}

export async function apiChangePassword(current: string, next: string): Promise<void> {
  await api('/auth/change-password', { method: 'POST', body: { current, new: next } });
}

export async function apiForgotPassword(email: string): Promise<{ message: string; reset_link?: string; note?: string }> {
  const r = await api<{ ok: boolean; message: string; reset_link?: string; note?: string }>('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
  return { message: r.message, reset_link: r.reset_link, note: r.note };
}

export async function apiResetPassword(token: string, password: string): Promise<{ message: string }> {
  const r = await api<{ ok: boolean; message: string }>('/auth/reset-password', {
    method: 'POST',
    body: { token, password },
  });
  return { message: r.message };
}
