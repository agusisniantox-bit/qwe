import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare, Eye, Search, Plus, Pin, Clock, ArrowUp, X, Send,
  Loader2, Reply, Heart, Trash2, CornerDownRight, RefreshCw,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import {
  apiListPosts, apiCreatePost, apiTogglePostLike,
  apiListComments, apiCreateComment, apiToggleCommentLike, apiDeleteComment,
  type ForumPost, type ForumComment,
} from '../api/forum';
import { apiListCategories, type Category } from '../api';
import { ApiError } from '../api/client';

const CAT_COLOR_LIST = ['bg-indigo-500', 'bg-cyan-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500', 'bg-pink-500', 'bg-orange-500'];
const catColor = (name: string | null | undefined) => {
  if (!name) return 'bg-slate-500';
  let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return CAT_COLOR_LIST[h % CAT_COLOR_LIST.length];
};

/* ─────────────────────────────────────────
   Post Card
───────────────────────────────────────── */
const PostCard: React.FC<{
  post: ForumPost;
  onLike: () => void;
  onClick: () => void;
}> = ({ post, onLike, onClick }) => {
  const { darkMode } = useStore();
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4 transition-all cursor-pointer hover:shadow-sm hover:border-indigo-300 dark:hover:border-indigo-600/50 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}
    >
      <div className="flex gap-3">
        <div className="flex flex-col items-center gap-1 pt-0.5 shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); onLike(); }}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
              post.isLiked
                ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
                : darkMode ? 'text-slate-500 hover:bg-slate-700 hover:text-slate-300' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
            }`}
          >
            <ArrowUp size={13} strokeWidth={2.5} />
          </button>
          <span className={`text-[11px] font-bold ${post.isLiked ? 'text-indigo-500' : darkMode ? 'text-slate-400' : 'text-slate-600'}`}>{post.likes}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            {post.isPinned && (
              <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-semibold">
                <Pin size={9} />Pinned
              </span>
            )}
            {post.category && (
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold text-white ${catColor(post.category)}`}>{post.category}</span>
            )}
          </div>
          <p className={`text-sm font-bold leading-snug mb-1.5 ${darkMode ? 'text-slate-100' : 'text-slate-800'}`}>{post.title}</p>
          <p className={`text-xs line-clamp-2 leading-relaxed mb-2.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>{post.content}</p>
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {post.tags.map((t) => (
                <span key={t} className={`text-[10px] px-1.5 py-0.5 rounded ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>#{t}</span>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-cyan-400 flex items-center justify-center text-white text-[9px] font-bold">{post.author.charAt(0)}</div>
              <span className={`text-[11px] font-medium ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>{post.author.split(' ').slice(0, 2).join(' ')}</span>
              <span className={`text-[10px] ${darkMode ? 'text-slate-600' : 'text-slate-400'}`}>·</span>
              <span className={`text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{post.authorRole}</span>
            </div>
            <div className={`flex items-center gap-3 text-[11px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
              <span className="flex items-center gap-1"><MessageSquare size={10} />{post.commentsCount}</span>
              <span className="flex items-center gap-1"><Eye size={10} />{post.views.toLocaleString('id-ID')}</span>
              <span className="flex items-center gap-1"><Clock size={10} />{format(new Date(post.lastActivity), 'dd MMM', { locale: id })}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────
   New Post Modal
───────────────────────────────────────── */
const NewPostModal: React.FC<{
  onClose: () => void;
  onCreated: (p: ForumPost) => void;
  categories: Category[];
}> = ({ onClose, onCreated, categories }) => {
  const { darkMode, addToast } = useStore();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState(categories[0]?.name ?? '');
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (title.trim().length < 5) { addToast({ type: 'error', message: 'Judul minimal 5 karakter' }); return; }
    if (content.trim().length < 10) { addToast({ type: 'error', message: 'Konten minimal 10 karakter' }); return; }
    setBusy(true);
    try {
      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const p = await apiCreatePost({ title: title.trim(), content: content.trim(), category: category || undefined, tags: tagList });
      onCreated(p);
      addToast({ type: 'success', message: 'Diskusi berhasil dibuat (+3 poin)' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal membuat diskusi' });
    } finally {
      setBusy(false);
    }
  };

  const card  = darkMode ? 'bg-slate-900 border-slate-700'  : 'bg-white border-slate-200';
  const inp   = darkMode ? 'bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const lbl   = darkMode ? 'text-slate-400' : 'text-slate-600';
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border shadow-2xl ${card}`}>
        <div className={`flex items-center justify-between p-5 border-b ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <p className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-900'}`}>Buat Diskusi Baru</p>
          <button onClick={onClose} className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={15} /></button>
        </div>
        <div className="p-5 space-y-3.5">
          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Judul Diskusi *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Apa yang ingin Anda diskusikan?" className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Kategori</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                <option value="">Tanpa kategori</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Tags (pisah dengan koma)</label>
              <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="ASN, Inovasi, ..." className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
            </div>
          </div>
          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Konten *</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={5} placeholder="Tuliskan diskusi Anda secara detail..." className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-none ${inp}`} />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className={`flex-1 h-9 rounded-lg text-xs font-semibold border ${darkMode ? 'border-slate-700 text-slate-400 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>Batal</button>
            <button onClick={submit} disabled={busy} className="flex-1 h-9 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white flex items-center justify-center gap-1.5">
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
              {busy ? 'Mengirim...' : 'Posting Diskusi'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* ─────────────────────────────────────────
   Discussion Detail Modal (realtime + reply threading)
───────────────────────────────────────── */
interface CommentNode extends ForumComment { children: CommentNode[] }

const buildTree = (flat: ForumComment[]): CommentNode[] => {
  const map = new Map<number, CommentNode>();
  flat.forEach((c) => map.set(c.id, { ...c, children: [] }));
  const roots: CommentNode[] = [];
  map.forEach((node) => {
    if (node.parentId && map.has(node.parentId)) map.get(node.parentId)!.children.push(node);
    else roots.push(node);
  });
  return roots;
};

const CommentTree: React.FC<{
  node: CommentNode; depth: number; onReply: (c: ForumComment) => void;
  onLike: (id: number) => void; onDelete: (id: number) => void;
  currentUserId: number;
}> = ({ node, depth, onReply, onLike, onDelete, currentUserId }) => {
  const { darkMode } = useStore();
  const own = node.authorId === currentUserId;
  return (
    <div className={`relative ${depth > 0 ? 'pl-3 ml-1 border-l border-dashed ' + (darkMode ? 'border-slate-700' : 'border-slate-200') : ''}`}>
      <div className={`p-3 rounded-lg ${depth > 0 ? darkMode ? 'bg-slate-800/50' : 'bg-slate-50' : darkMode ? 'bg-slate-700/30' : 'bg-white border border-slate-100'}`}>
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-cyan-400 flex items-center justify-center text-white text-[10px] font-bold shrink-0">{node.author.charAt(0)}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className={`text-xs font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{node.author}</p>
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>{node.authorRole}</span>
              <span className={`text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>· {format(new Date(node.createdAt), 'dd MMM HH:mm', { locale: id })}</span>
            </div>
            {node.isDeleted ? (
              <p className={`text-xs italic mt-1 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>[Komentar telah dihapus]</p>
            ) : (
              <p className={`text-xs whitespace-pre-wrap mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{node.content}</p>
            )}
            {!node.isDeleted && (
              <div className="flex items-center gap-3 mt-2">
                <button onClick={() => onLike(node.id)} className={`flex items-center gap-1 text-[10px] ${node.isLiked ? 'text-pink-500' : darkMode ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600'}`}>
                  <Heart size={10} className={node.isLiked ? 'fill-pink-500' : ''} />
                  {node.likes > 0 ? node.likes : 'Suka'}
                </button>
                <button onClick={() => onReply(node)} className={`flex items-center gap-1 text-[10px] ${darkMode ? 'text-slate-500 hover:text-indigo-400' : 'text-slate-400 hover:text-indigo-600'}`}>
                  <Reply size={10} />Balas
                </button>
                {own && (
                  <button onClick={() => onDelete(node.id)} className={`flex items-center gap-1 text-[10px] ${darkMode ? 'text-slate-500 hover:text-red-400' : 'text-slate-400 hover:text-red-600'}`}>
                    <Trash2 size={10} />Hapus
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {node.children.length > 0 && (
        <div className="space-y-2 mt-2">
          {node.children.map((c) => (
            <CommentTree key={c.id} node={c} depth={depth + 1} onReply={onReply} onLike={onLike} onDelete={onDelete} currentUserId={currentUserId} />
          ))}
        </div>
      )}
    </div>
  );
};

const DetailModal: React.FC<{
  post: ForumPost;
  onClose: () => void;
  onPostChange: (p: ForumPost) => void;
}> = ({ post, onClose, onPostChange }) => {
  const { darkMode, currentUser, addToast } = useStore();
  const [comments, setComments] = useState<ForumComment[]>([]);
  const [cursor, setCursor] = useState(0);
  const [reply, setReply] = useState('');
  const [replyTo, setReplyTo] = useState<ForumComment | null>(null);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async (initial = false) => {
    try {
      const r = await apiListComments(post.id, initial ? 0 : cursor);
      if (r.comments.length === 0 && !initial) return;
      setComments((prev) => {
        if (initial) return r.comments;
        const seen = new Set(prev.map((c) => c.id));
        const newOnes = r.comments.filter((c) => !seen.has(c.id));
        // Also merge any updates (e.g. like changes) for existing ones
        const updated = prev.map((c) => {
          const fresh = r.comments.find((x) => x.id === c.id);
          return fresh ? fresh : c;
        });
        return [...updated, ...newOnes];
      });
      setCursor(r.cursor);
    } catch {
      /* polling errors are silent */
    } finally {
      if (initial) setLoading(false);
    }
  }, [post.id, cursor]);

  useEffect(() => {
    void refresh(true);
    // Realtime polling every 3s
    intervalRef.current = window.setInterval(() => void refresh(false), 3000);
    return () => { if (intervalRef.current) window.clearInterval(intervalRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id]);

  const send = async () => {
    if (!reply.trim() || posting) return;
    setPosting(true);
    try {
      const c = await apiCreateComment(post.id, reply.trim(), replyTo?.id ?? null);
      setComments((prev) => [...prev, c]);
      setCursor((cur) => Math.max(cur, c.id));
      setReply('');
      setReplyTo(null);
      onPostChange({ ...post, commentsCount: post.commentsCount + 1, lastActivity: c.createdAt });
      setTimeout(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }), 60);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal mengirim balasan' });
    } finally {
      setPosting(false);
    }
  };

  const onLikeComment = async (id: number) => {
    try {
      const liked = await apiToggleCommentLike(id);
      setComments((prev) => prev.map((c) => c.id === id ? { ...c, isLiked: liked, likes: c.likes + (liked ? 1 : -1) } : c));
    } catch { /* ignore */ }
  };

  const onDeleteComment = async (id: number) => {
    if (!confirm('Hapus komentar ini?')) return;
    try {
      await apiDeleteComment(id);
      setComments((prev) => prev.map((c) => c.id === id ? { ...c, isDeleted: true, content: '' } : c));
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menghapus' });
    }
  };

  const tree = useMemo(() => buildTree(comments), [comments]);
  const head = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
        {/* header */}
        <div className={`flex items-center justify-between p-4 border-b shrink-0 ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {post.category && (
              <span className={`text-[10px] px-2.5 py-1 rounded-full text-white font-semibold shrink-0 ${catColor(post.category)}`}>{post.category}</span>
            )}
            <p className={`text-sm font-bold truncate ${head}`}>{post.title}</p>
          </div>
          <button onClick={() => void refresh(false)} title="Refresh"
            className={`w-7 h-7 rounded-lg flex items-center justify-center mr-1 ${darkMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
            <RefreshCw size={13} />
          </button>
          <button onClick={onClose} className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={15} /></button>
        </div>

        {/* body (scrollable) */}
        <div ref={scrollRef} className="overflow-y-auto p-4 flex-1 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-cyan-400 flex items-center justify-center text-white text-xs font-bold">{post.author.charAt(0)}</div>
            <div className="min-w-0">
              <p className={`text-xs font-semibold ${head}`}>{post.author}</p>
              <p className={`text-[10px] ${muted}`}>{post.authorRole} · {format(new Date(post.createdAt), 'dd MMMM yyyy HH:mm', { locale: id })}</p>
            </div>
          </div>
          <p className={`text-sm leading-relaxed whitespace-pre-wrap ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{post.content}</p>
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map((t) => <span key={t} className={`text-[11px] px-2 py-0.5 rounded ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>#{t}</span>)}
            </div>
          )}
          <div className={`pt-3 mt-2 border-t ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
            <p className={`text-xs font-semibold flex items-center gap-1.5 ${head}`}>
              <MessageSquare size={12} />
              {comments.length} komentar
              <span className="inline-flex items-center gap-1 text-[10px] font-normal text-emerald-500 ml-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                realtime
              </span>
            </p>
            <div className="space-y-2.5 mt-3">
              {loading && <p className={`text-xs ${muted} text-center py-3`}>Memuat komentar...</p>}
              {!loading && tree.length === 0 && (
                <p className={`text-xs ${muted} text-center py-6`}>Belum ada komentar. Jadilah yang pertama berdiskusi.</p>
              )}
              {tree.map((c) => (
                <CommentTree
                  key={c.id} node={c} depth={0}
                  onReply={(comment) => setReplyTo(comment)}
                  onLike={onLikeComment}
                  onDelete={onDeleteComment}
                  currentUserId={currentUser?.id ?? -1}
                />
              ))}
            </div>
          </div>
        </div>

        {/* reply box */}
        <div className={`p-3 border-t shrink-0 ${darkMode ? 'border-slate-700 bg-slate-800/50' : 'border-slate-200 bg-slate-50'}`}>
          {replyTo && (
            <div className={`flex items-center justify-between text-[11px] px-3 py-1.5 mb-2 rounded ${darkMode ? 'bg-slate-700/50 text-slate-400' : 'bg-indigo-50 text-indigo-700'}`}>
              <span className="flex items-center gap-1.5 truncate">
                <CornerDownRight size={12} />
                Membalas <strong className="ml-1">{replyTo.author}</strong>:
                <em className="ml-1 truncate">"{replyTo.content.slice(0, 60)}{replyTo.content.length > 60 ? '...' : ''}"</em>
              </span>
              <button onClick={() => setReplyTo(null)} className="shrink-0">
                <X size={12} />
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <textarea
              rows={2}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } }}
              placeholder={replyTo ? `Balas ke ${replyTo.author}... (Ctrl+Enter untuk kirim)` : 'Tulis komentar...'}
              className={`flex-1 px-3 py-2 rounded-lg border text-xs outline-none resize-none ${darkMode ? 'bg-slate-900/60 border-slate-700 text-slate-200 placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-700 placeholder:text-slate-400'}`}
            />
            <button onClick={() => void send()} disabled={!reply.trim() || posting}
              className="h-auto px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0">
              {posting ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
              {posting ? '' : 'Kirim'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* ─────────────────────────────────────────
   Main Forum Page
───────────────────────────────────────── */
export const Forum: React.FC = () => {
  const { darkMode, addToast } = useStore();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string>('all');
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newPostOpen, setNewPostOpen] = useState(false);
  const [selected, setSelected] = useState<ForumPost | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiListPosts({ q: query || undefined, category: cat !== 'all' ? cat : undefined, limit: 50 });
      setPosts(r.posts);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat diskusi' });
    } finally {
      setLoading(false);
    }
  }, [query, cat, addToast]);

  useEffect(() => {
    void apiListCategories('forum').then(setCategories).catch(() => { /* ignore */ });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleLike = async (post: ForumPost) => {
    try {
      const liked = await apiTogglePostLike(post.id);
      setPosts((prev) => prev.map((p) => p.id === post.id ? { ...p, isLiked: liked, likes: p.likes + (liked ? 1 : -1) } : p));
    } catch { /* ignore */ }
  };

  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const inp   = darkMode ? 'bg-slate-700/60 border-slate-600 text-slate-200 placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const head  = darkMode ? 'text-white'     : 'text-slate-900';

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-lg font-bold ${head}`}>Forum & Kolaborasi</h1>
          <p className={`text-xs mt-0.5 ${muted}`}>Berbagi pengetahuan dan berdiskusi dengan sesama ASN — komentar realtime dengan reply ke komentar tertentu</p>
        </div>
        <button onClick={() => setNewPostOpen(true)}
          className="flex items-center gap-2 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all shrink-0">
          <Plus size={13} />Buat Diskusi
        </button>
      </div>

      <div className={`border rounded-xl p-3 space-y-2.5 ${card}`}>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className={`flex-1 flex items-center gap-2 h-9 px-3 rounded-lg border text-xs ${inp}`}>
            <Search size={13} className={muted} />
            <input className="flex-1 bg-transparent outline-none" placeholder="Cari diskusi..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setCat('all')} className={`text-[11px] px-2.5 py-1 rounded-lg font-semibold transition-all ${cat === 'all' ? 'bg-indigo-600 text-white' : darkMode ? 'bg-slate-700 text-slate-400 hover:bg-slate-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            🌐 Semua
          </button>
          {categories.map((c) => (
            <button key={c.id} onClick={() => setCat(c.name)}
              className={`text-[11px] px-2.5 py-1 rounded-lg font-semibold transition-all ${cat === c.name ? 'bg-indigo-600 text-white' : darkMode ? 'bg-slate-700 text-slate-400 hover:bg-slate-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {loading && (
          <div className={`flex items-center justify-center py-16 rounded-xl border ${card}`}>
            <Loader2 size={20} className="animate-spin text-indigo-500" />
          </div>
        )}
        {!loading && posts.map((p) => (
          <PostCard key={p.id} post={p} onLike={() => void toggleLike(p)} onClick={() => setSelected(p)} />
        ))}
        {!loading && posts.length === 0 && (
          <div className={`flex flex-col items-center py-16 rounded-xl border ${card}`}>
            <MessageSquare size={40} className={muted} />
            <p className={`text-sm mt-3 ${muted}`}>Belum ada diskusi</p>
            <button onClick={() => setNewPostOpen(true)} className="mt-3 text-xs font-semibold text-indigo-600 hover:underline">
              Buat diskusi pertama
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {selected && (
          <DetailModal
            post={selected}
            onClose={() => { setSelected(null); void load(); }}
            onPostChange={(p) => { setSelected(p); setPosts((prev) => prev.map((x) => x.id === p.id ? p : x)); }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {newPostOpen && (
          <NewPostModal
            onClose={() => setNewPostOpen(false)}
            categories={categories}
            onCreated={(p) => { setNewPostOpen(false); setPosts((prev) => [p, ...prev]); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
