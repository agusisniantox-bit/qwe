import { api } from './client';

export type AiRecommendationFreq = 'off' | 'daily' | 'weekly';
export type AiLanguage = 'id' | 'en';

export interface UserSettings {
  // notifications
  notif_email: boolean;
  notif_push: boolean;
  notif_approval: boolean;
  notif_comment: boolean;
  notif_mention: boolean;
  notif_forum_reply: boolean;
  notif_knowledge_new: boolean;
  // ai
  ai_enable: boolean;
  ai_personalize: boolean;
  ai_save_history: boolean;
  ai_recommendation: AiRecommendationFreq;
  ai_language: AiLanguage;
  // security
  two_factor_enabled: boolean;
  login_alert: boolean;
  session_timeout_min: number;
  // profile
  show_email: boolean;
  show_phone: boolean;
}

export async function apiGetSettings(): Promise<UserSettings> {
  const r = await api<{ ok: boolean; settings: UserSettings }>('/settings');
  return r.settings;
}

export async function apiUpdateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
  const r = await api<{ ok: boolean; settings: UserSettings }>('/settings', { method: 'PATCH', body: patch });
  return r.settings;
}
