import { api } from './client';

export interface ActivityLogEntry {
  id: number;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  ip: string | null;
  user_agent: string | null;
  device: string | null;
  detail: string | null;
  created_at: string;
}

export async function apiMyActivity(params: { limit?: number; offset?: number; action?: string } = {}): Promise<{ logs: ActivityLogEntry[]; total: number }> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return api<{ ok: boolean; logs: ActivityLogEntry[]; total: number }>(`/activity${s ? `?${s}` : ''}`);
}

export async function apiUserActivity(userId: number, params: { limit?: number; offset?: number; action?: string } = {}): Promise<{ logs: ActivityLogEntry[]; total: number }> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return api<{ ok: boolean; logs: ActivityLogEntry[]; total: number }>(`/users/${userId}/activity${s ? `?${s}` : ''}`);
}

/** Friendly label for activity action codes shown in UI */
export const ACTION_LABEL: Record<string, string> = {
  'login':                   'Masuk ke akun',
  'logout':                  'Keluar dari akun',
  'password.change':         'Ubah password',
  'password.reset':          'Reset password',
  'password.reset_request':  'Permintaan reset password',
  'settings.update':         'Mengubah pengaturan',
  'knowledge.view':          'Membuka knowledge',
  'knowledge.create':        'Mengunggah knowledge',
  'knowledge.update':        'Merevisi knowledge',
  'knowledge.delete':        'Menghapus knowledge',
  'knowledge.publish':       'Mempublikasi knowledge',
  'knowledge.reject':        'Menolak knowledge',
  'knowledge.download':      'Mengunduh knowledge',
  'knowledge.comment':       'Menulis komentar',
  'knowledge.comment_delete':'Menghapus komentar',
};
