import { api } from './client';

export interface Notification {
  id: number;
  type: 'approval' | 'comment' | 'mention' | 'training' | 'system' | 'achievement' | 'registration';
  title: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export async function apiListNotifications(): Promise<{ notifications: Notification[]; unread: number }> {
  return api<{ ok: boolean; notifications: Notification[]; unread: number }>('/notifications');
}

export async function apiMarkRead(id: number): Promise<void> {
  await api(`/notifications/${id}/read`, { method: 'POST' });
}

export async function apiMarkAllRead(): Promise<void> {
  await api('/notifications/read-all', { method: 'POST' });
}

// ─── AI ───────────────────────────────────────────────────────────────────
export interface AiResponse {
  response: string;
  contextIds: number[];
}

export async function apiAiChat(message: string): Promise<AiResponse> {
  const r = await api<{ ok: boolean; response: string; contextIds: number[] }>('/ai/chat', {
    method: 'POST',
    body: { message },
  });
  return { response: r.response, contextIds: r.contextIds };
}

// ─── Dashboard ────────────────────────────────────────────────────────────
export interface DashboardSummary {
  totals: { knowledge: number; users: number; downloads: number; avgRating: number };
  typeCounts: Record<string, number>;
  activity: { m: string; upload: number; download: number; views: number }[];
  recent: { user: string; action: string; item: string; time: string }[];
}

export async function apiDashboardSummary(): Promise<DashboardSummary> {
  return api<DashboardSummary & { ok: boolean }>('/dashboard/summary');
}

export interface AnalyticsData {
  department: { name: string; value: number }[];
  typeDist: { type: string; c: number }[];
  monthly: { m: string; knowledge: number; users: number; downloads: number }[];
}

export async function apiAnalytics(): Promise<AnalyticsData> {
  return api<AnalyticsData & { ok: boolean }>('/analytics');
}

// ─── Categories ───────────────────────────────────────────────────────────
export interface Category {
  id: number;
  name: string;
  scope: 'knowledge' | 'forum';
  color: string | null;
}

export async function apiListCategories(scope?: 'knowledge' | 'forum'): Promise<Category[]> {
  const q = scope ? `?scope=${scope}` : '';
  const r = await api<{ ok: boolean; categories: Category[] }>(`/categories${q}`);
  return r.categories;
}
