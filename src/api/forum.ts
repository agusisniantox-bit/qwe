import { api } from './client';

export interface ForumPost {
  id: number;
  title: string;
  content: string;
  category?: string | null;
  tags: string[];
  author: string;
  authorId: number;
  authorRole?: string | null;
  isPinned: boolean;
  isLocked: boolean;
  views: number;
  likes: number;
  isLiked: boolean;
  commentsCount: number;
  lastActivity: string;
  createdAt: string;
}

export interface ForumComment {
  id: number;
  postId: number;
  parentId: number | null;
  authorId: number;
  author: string;
  authorRole?: string | null;
  content: string;
  isDeleted: boolean;
  likes: number;
  isLiked: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function apiListPosts(params: { q?: string; category?: string; limit?: number; offset?: number } = {}): Promise<{ posts: ForumPost[]; total: number }> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return api<{ ok: boolean; posts: ForumPost[]; total: number }>(`/forum/posts${s ? `?${s}` : ''}`);
}

export async function apiGetPost(id: number): Promise<ForumPost> {
  const res = await api<{ ok: boolean; post: ForumPost }>(`/forum/posts/${id}`);
  return res.post;
}

export async function apiCreatePost(payload: { title: string; content: string; category?: string; tags: string[] }): Promise<ForumPost> {
  const res = await api<{ ok: boolean; post: ForumPost }>('/forum/posts', { method: 'POST', body: payload });
  return res.post;
}

export async function apiTogglePostLike(id: number): Promise<boolean> {
  const res = await api<{ ok: boolean; liked: boolean }>(`/forum/posts/${id}/like`, { method: 'POST' });
  return res.liked;
}

export async function apiListComments(postId: number, since = 0): Promise<{ comments: ForumComment[]; cursor: number }> {
  const q = since > 0 ? `?since=${since}` : '';
  return api<{ ok: boolean; comments: ForumComment[]; cursor: number }>(`/forum/posts/${postId}/comments${q}`);
}

export async function apiCreateComment(postId: number, content: string, parentId: number | null = null): Promise<ForumComment> {
  const res = await api<{ ok: boolean; comment: ForumComment }>(`/forum/posts/${postId}/comments`, {
    method: 'POST',
    body: { content, parentId },
  });
  return res.comment;
}

export async function apiUpdateComment(commentId: number, content: string): Promise<void> {
  await api(`/forum/comments/${commentId}`, { method: 'PATCH', body: { content } });
}

export async function apiDeleteComment(commentId: number): Promise<void> {
  await api(`/forum/comments/${commentId}`, { method: 'DELETE' });
}

export async function apiToggleCommentLike(commentId: number): Promise<boolean> {
  const res = await api<{ ok: boolean; liked: boolean }>(`/forum/comments/${commentId}/like`, { method: 'POST' });
  return res.liked;
}
