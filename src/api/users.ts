import { api } from './client';
import type { User } from './auth';

export interface PointsLogEntry {
  id: number;
  points: number;
  reason: string;
  ref_type: string | null;
  ref_id: number | null;
  created_at: string;
}

export interface Contributor {
  id: number;
  name: string;
  role: string;
  position: string | null;
  department: string | null;
  points: number;
  docs: number;
  avatar: string | null;
}

export async function apiListUsers(params: { q?: string; status?: string; role?: string; limit?: number; offset?: number } = {}): Promise<{ users: User[]; total: number }> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return api<{ ok: boolean; users: User[]; total: number }>(`/users${s ? `?${s}` : ''}`);
}

export async function apiListPendingUsers(): Promise<User[]> {
  const r = await api<{ ok: boolean; users: User[] }>('/users/pending');
  return r.users;
}

export async function apiTopContributors(): Promise<Contributor[]> {
  const r = await api<{ ok: boolean; contributors: Contributor[] }>('/users/contributors');
  return r.contributors;
}

export async function apiApproveUser(id: number): Promise<User> {
  const r = await api<{ ok: boolean; user: User }>(`/users/${id}/approve`, { method: 'POST' });
  return r.user;
}

export async function apiRejectUser(id: number, reason: string): Promise<void> {
  await api(`/users/${id}/reject`, { method: 'POST', body: { reason } });
}

export async function apiCreateUser(payload: {
  name: string;
  email: string;
  password: string;
  role: string;
  department?: string;
  position?: string;
  nip?: string;
  phone?: string;
  status?: string;
}): Promise<User> {
  const r = await api<{ ok: boolean; user: User }>('/users', { method: 'POST', body: payload });
  return r.user;
}

export async function apiUpdateUser(id: number, patch: Partial<{
  name: string; department: string; position: string; nip: string; phone: string;
  role: string; status: string; password: string;
}>): Promise<User> {
  const r = await api<{ ok: boolean; user: User }>(`/users/${id}`, { method: 'PATCH', body: patch });
  return r.user;
}

export async function apiDeleteUser(id: number): Promise<void> {
  await api(`/users/${id}`, { method: 'DELETE' });
}

export async function apiUserPointsLog(id: number): Promise<PointsLogEntry[]> {
  const r = await api<{ ok: boolean; log: PointsLogEntry[] }>(`/users/${id}/points`);
  return r.log;
}
