import { api } from './client';

export type KnowledgeType = 'modul' | 'sop' | 'video' | 'best_practice' | 'inovasi' | 'artikel' | 'faq' | 'template' | 'presentasi';
export type KnowledgeStatus = 'draft' | 'review' | 'approved' | 'published' | 'rejected';

export interface KnowledgeItem {
  id: number;
  title: string;
  description: string;
  category?: string | null;
  type: KnowledgeType;
  tags: string[];
  author: string;
  authorId: number;
  authorRole?: string | null;
  status: KnowledgeStatus;
  source: 'upload' | 'url';
  fileUrl?: string | null;
  fileOriginal?: string | null;
  fileMime?: string | null;
  fileSize: number;
  thumbnail?: string | null;
  version: string;
  views: number;
  downloads: number;
  likes: number;
  rating: number;
  ratingCount: number;
  commentsCount: number;
  isBookmarked: boolean;
  isFavorite: boolean;
  isLiked?: boolean;
  reviewerId?: number | null;
  reviewNote?: string | null;
  lastEditorId?: number | null;
  lastEditNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeListParams {
  q?: string;
  type?: KnowledgeType;
  status?: KnowledgeStatus;
  category?: string;
  sort?: 'views' | 'downloads' | 'rating' | 'newest';
  limit?: number;
  offset?: number;
}

export async function apiListKnowledge(params: KnowledgeListParams = {}): Promise<{ items: KnowledgeItem[]; total: number }> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  }
  const s = q.toString();
  return api<{ ok: boolean; items: KnowledgeItem[]; total: number }>(`/knowledge${s ? `?${s}` : ''}`);
}

export async function apiGetKnowledge(id: number): Promise<KnowledgeItem> {
  const res = await api<{ ok: boolean; item: KnowledgeItem }>(`/knowledge/${id}`);
  return res.item;
}

export interface CreateKnowledgePayload {
  title: string;
  description: string;
  category: string;
  type: KnowledgeType;
  tags: string[];
  source: 'upload' | 'url';
  file?: File | null;
  fileUrl?: string;
  version?: string;
}

export async function apiCreateKnowledge(p: CreateKnowledgePayload): Promise<KnowledgeItem> {
  const fd = new FormData();
  fd.set('title', p.title);
  fd.set('description', p.description);
  fd.set('category', p.category);
  fd.set('type', p.type);
  fd.set('source', p.source);
  fd.set('version', p.version ?? '1.0');
  p.tags.forEach((t) => fd.append('tags[]', t));
  if (p.source === 'url') {
    if (!p.fileUrl) throw new Error('URL diperlukan');
    fd.set('file_url', p.fileUrl);
  } else {
    if (!p.file) throw new Error('File diperlukan');
    fd.set('file', p.file);
  }
  const res = await api<{ ok: boolean; item: KnowledgeItem }>('/knowledge', {
    method: 'POST',
    body: fd,
    isMultipart: true,
  });
  return res.item;
}

export async function apiUpdateKnowledge(id: number, patch: Partial<Pick<KnowledgeItem, 'title' | 'description' | 'category' | 'tags' | 'version'>> & { note?: string }): Promise<void> {
  await api(`/knowledge/${id}`, { method: 'PATCH', body: patch });
}

export async function apiDeleteKnowledge(id: number): Promise<void> {
  await api(`/knowledge/${id}`, { method: 'DELETE' });
}

export async function apiToggleLike(id: number): Promise<boolean> {
  const res = await api<{ ok: boolean; liked: boolean }>(`/knowledge/${id}/like`, { method: 'POST' });
  return res.liked;
}

export async function apiToggleBookmark(id: number): Promise<boolean> {
  const res = await api<{ ok: boolean; bookmarked: boolean }>(`/knowledge/${id}/bookmark`, { method: 'POST' });
  return res.bookmarked;
}

export async function apiToggleFavorite(id: number): Promise<boolean> {
  const res = await api<{ ok: boolean; favorite: boolean }>(`/knowledge/${id}/favorite`, { method: 'POST' });
  return res.favorite;
}

export async function apiRegisterDownload(id: number): Promise<void> {
  await api(`/knowledge/${id}/download`, { method: 'POST' });
}

export async function apiRateKnowledge(id: number, rating: number): Promise<void> {
  await api(`/knowledge/${id}/rate`, { method: 'POST', body: { rating } });
}

export async function apiPublishKnowledge(id: number): Promise<void> {
  await api(`/knowledge/${id}/publish`, { method: 'POST' });
}

export async function apiRejectKnowledge(id: number, note: string): Promise<void> {
  await api(`/knowledge/${id}/reject`, { method: 'POST', body: { note } });
}

/* ─────────── Pending approval queue ─────────── */
export async function apiListPendingKnowledge(): Promise<KnowledgeItem[]> {
  const r = await api<{ ok: boolean; items: KnowledgeItem[]; total: number }>(`/knowledge/pending`);
  return r.items;
}

/* ─────────── Knowledge revisions (changelog) ─────────── */
export interface KnowledgeRevision {
  id: number;
  action: 'create' | 'update' | 'publish' | 'reject' | 'delete' | 'file_replace';
  diff: Record<string, { from: unknown; to: unknown }> | null;
  note: string | null;
  ip: string | null;
  editorId: number;
  editorName: string | null;
  editorRole: string | null;
  createdAt: string;
}

export async function apiListKnowledgeRevisions(id: number): Promise<KnowledgeRevision[]> {
  const r = await api<{ ok: boolean; revisions: KnowledgeRevision[] }>(`/knowledge/${id}/revisions`);
  return r.revisions;
}

/* ─────────── Knowledge comments ─────────── */
export interface KnowledgeComment {
  id: number;
  knowledgeId: number;
  authorId: number;
  parentId: number | null;
  author: string;
  authorRole: string | null;
  content: string;
  isDeleted: boolean;
  likes: number;
  isLiked: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function apiListKnowledgeComments(knowledgeId: number, since = 0): Promise<{ comments: KnowledgeComment[]; cursor: number }> {
  const q = since > 0 ? `?since=${since}` : '';
  return api<{ ok: boolean; comments: KnowledgeComment[]; cursor: number }>(`/knowledge/${knowledgeId}/comments${q}`);
}

export async function apiCreateKnowledgeComment(knowledgeId: number, content: string, parentId: number | null = null): Promise<KnowledgeComment> {
  const r = await api<{ ok: boolean; comment: KnowledgeComment }>(`/knowledge/${knowledgeId}/comments`, {
    method: 'POST',
    body: { content, parentId },
  });
  return r.comment;
}

export async function apiDeleteKnowledgeComment(commentId: number): Promise<void> {
  await api(`/knowledge/comments/${commentId}`, { method: 'DELETE' });
}

export async function apiToggleKnowledgeCommentLike(commentId: number): Promise<boolean> {
  const r = await api<{ ok: boolean; liked: boolean }>(`/knowledge/comments/${commentId}/like`, { method: 'POST' });
  return r.liked;
}
