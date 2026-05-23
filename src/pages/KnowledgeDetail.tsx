import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Eye, Download, Heart, Bookmark, Star, MessageSquare, Loader2,
  Send, Reply as ReplyIcon, Trash2, History, Edit2, X, AlertCircle,
  FileText, BookOpen, Video, Lightbulb, Award,
  CornerDownRight, RefreshCw, Save, Clock,
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useStore } from '../store/useStore';
import {
  apiGetKnowledge, apiUpdateKnowledge, apiDeleteKnowledge, apiRegisterDownload,
  apiListKnowledgeComments, apiCreateKnowledgeComment, apiDeleteKnowledgeComment, apiToggleKnowledgeCommentLike,
  apiListKnowledgeRevisions,
  type KnowledgeItem, type KnowledgeComment, type KnowledgeRevision,
} from '../api/knowledge';
import { ApiError } from '../api/client';
import { downloadFileWithProgress, formatBytes, formatEta, type DownloadProgress } from '../utils/download';

const TYPE_CFG: Record<string, { label: string; icon: React.ElementType; grad: string }> = {
  modul:        { label: 'Modul',         icon: BookOpen,  grad: 'from-indigo-500 to-indigo-700' },
  sop:          { label: 'SOP',           icon: FileText,  grad: 'from-cyan-500 to-cyan-700'     },
  video:        { label: 'Video',         icon: Video,     grad: 'from-purple-500 to-purple-700' },
  best_practice:{ label: 'Best Practice', icon: Star,      grad: 'from-amber-500 to-amber-700'   },
  inovasi:      { label: 'Inovasi',       icon: Lightbulb, grad: 'from-emerald-500 to-emerald-700'},
  artikel:      { label: 'Artikel',       icon: FileText,  grad: 'from-blue-500 to-blue-700'     },
  faq:          { label: 'FAQ',           icon: MessageSquare,grad: 'from-rose-500 to-rose-700'  },
  template:     { label: 'Template',      icon: FileText,  grad: 'from-teal-500 to-teal-700'     },
  presentasi:   { label: 'Presentasi',    icon: Award,     grad: 'from-violet-500 to-violet-700' },
};

const STATUS_CLS: Record<string, string> = {
  draft:     'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400',
  review:    'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  approved:  'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  published: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  rejected:  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

const REV_ACTION_LABEL: Record<string, string> = {
  create: 'Membuat knowledge',
  update: 'Merevisi knowledge',
  publish: 'Mempublikasi knowledge',
  reject: 'Menolak knowledge',
  delete: 'Menghapus knowledge',
  file_replace: 'Mengganti file',
};

interface CommentNode extends KnowledgeComment { children: CommentNode[] }
function buildTree(flat: KnowledgeComment[]): CommentNode[] {
  const map = new Map<number, CommentNode>();
  flat.forEach((c) => map.set(c.id, { ...c, children: [] }));
  const roots: CommentNode[] = [];
  map.forEach((node) => {
    if (node.parentId && map.has(node.parentId)) map.get(node.parentId)!.children.push(node);
    else roots.push(node);
  });
  return roots;
}

export const KnowledgeDetail: React.FC = () => {
  const {
    darkMode, addToast, currentUser, isAuthenticated, requireAuth,
    selectedKnowledgeId, closeKnowledgeDetail, toggleBookmark, toggleFavorite, toggleLike,
  } = useStore();

  const [item, setItem] = useState<KnowledgeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'discussion' | 'history'>('discussion');
  const [comments, setComments] = useState<KnowledgeComment[]>([]);
  const [cursor, setCursor] = useState(0);
  const [reply, setReply] = useState('');
  const [replyTo, setReplyTo] = useState<KnowledgeComment | null>(null);
  const [postingComment, setPostingComment] = useState(false);
  const [revisions, setRevisions] = useState<KnowledgeRevision[]>([]);
  const [editing, setEditing] = useState(false);
  const [download, setDownload] = useState<DownloadProgress | null>(null);
  const downloadCtrlRef = useRef<{ cancel: () => void } | null>(null);
  const pollRef = useRef<number | null>(null);

  const head  = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

  const loadItem = useCallback(async () => {
    if (!selectedKnowledgeId) return;
    setLoading(true);
    try {
      const k = await apiGetKnowledge(selectedKnowledgeId);
      setItem(k);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat knowledge' });
      closeKnowledgeDetail();
    } finally {
      setLoading(false);
    }
  }, [selectedKnowledgeId, addToast, closeKnowledgeDetail]);

  // Initial load
  useEffect(() => { void loadItem(); }, [loadItem]);

  // Refresh comments. Initial=full reload; otherwise use since cursor.
  const refreshComments = useCallback(async (initial = false) => {
    if (!selectedKnowledgeId) return;
    try {
      const r = await apiListKnowledgeComments(selectedKnowledgeId, initial ? 0 : cursor);
      setComments((prev) => {
        if (initial) return r.comments;
        const seen = new Set(prev.map((c) => c.id));
        const merged = prev.map((p) => r.comments.find((x) => x.id === p.id) ?? p);
        const newOnes = r.comments.filter((c) => !seen.has(c.id));
        return [...merged, ...newOnes];
      });
      setCursor(r.cursor);
    } catch { /* ignore polling errors */ }
  }, [selectedKnowledgeId, cursor]);

  const loadRevisions = useCallback(async () => {
    if (!selectedKnowledgeId) return;
    try {
      const r = await apiListKnowledgeRevisions(selectedKnowledgeId);
      setRevisions(r);
    } catch { /* silent */ }
  }, [selectedKnowledgeId]);

  // Initial comments + revisions, then start polling for new comments every 5s
  useEffect(() => {
    if (!item) return;
    void refreshComments(true);
    void loadRevisions();
    pollRef.current = window.setInterval(() => { void refreshComments(false); }, 5000);
    return () => { if (pollRef.current) window.clearInterval(pollRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  /* ───────── Actions ───────── */

  const handleLike = async () => {
    if (!item) return;
    if (!requireAuth('menyukai knowledge ini')) return;
    const newVal = await toggleLike(item.id);
    if (newVal !== null) {
      setItem({ ...item, isLiked: newVal, likes: item.likes + (newVal ? 1 : -1) });
    }
  };

  const handleBookmark = async () => {
    if (!item) return;
    if (!requireAuth('menyimpan ke bookmark')) return;
    const newVal = await toggleBookmark(item.id);
    if (newVal !== null) setItem({ ...item, isBookmarked: newVal });
  };

  const handleFavorite = async () => {
    if (!item) return;
    if (!requireAuth('menambah ke favorit')) return;
    const newVal = await toggleFavorite(item.id);
    if (newVal !== null) setItem({ ...item, isFavorite: newVal });
  };

  const handleDownload = () => {
    if (!item || !item.fileUrl) return;
    if (!requireAuth('mengunduh file')) return;
    if (download) return; // already downloading
    if (item.source === 'url') {
      // External (YouTube/Vimeo/MP4 link) — just open in new tab + register
      void apiRegisterDownload(item.id).catch(() => { /* ignore */ });
      window.open(item.fileUrl, '_blank', 'noopener,noreferrer');
      addToast({ type: 'success', message: 'Dialihkan ke sumber eksternal' });
      setItem({ ...item, downloads: item.downloads + 1 });
      return;
    }
    setDownload({ loaded: 0, total: item.fileSize || 0, percent: 0, speed: 0, etaSec: Infinity });
    downloadCtrlRef.current = downloadFileWithProgress({
      url: item.fileUrl,
      filename: item.fileOriginal ?? `knowledge-${item.id}`,
      onProgress: (p) => setDownload(p),
      onDone: () => {
        setDownload(null);
        downloadCtrlRef.current = null;
        // Register the download server-side (counts + points + activity log)
        void apiRegisterDownload(item.id).catch(() => { /* ignore */ });
        setItem((cur) => cur ? { ...cur, downloads: cur.downloads + 1 } : cur);
        addToast({ type: 'success', message: 'Unduhan selesai' });
      },
      onError: (err) => {
        setDownload(null);
        downloadCtrlRef.current = null;
        addToast({ type: 'error', message: err.message || 'Unduhan gagal' });
      },
    });
  };

  const cancelDownload = () => {
    downloadCtrlRef.current?.cancel();
    downloadCtrlRef.current = null;
    setDownload(null);
  };

  /* ───────── Comments ───────── */

  const sendComment = async () => {
    if (!item) return;
    if (!requireAuth('berkomentar')) return;
    if (!reply.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const c = await apiCreateKnowledgeComment(item.id, reply.trim(), replyTo?.id ?? null);
      setComments((prev) => [...prev, c]);
      setCursor((cur) => Math.max(cur, c.id));
      setItem({ ...item, commentsCount: item.commentsCount + 1 });
      setReply(''); setReplyTo(null);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal mengirim komentar' });
    } finally {
      setPostingComment(false);
    }
  };

  const onLikeComment = async (id: number) => {
    if (!requireAuth('menyukai komentar')) return;
    try {
      const liked = await apiToggleKnowledgeCommentLike(id);
      setComments((prev) => prev.map((c) => c.id === id ? { ...c, isLiked: liked, likes: c.likes + (liked ? 1 : -1) } : c));
    } catch { /* ignore */ }
  };

  const onDeleteComment = async (id: number) => {
    if (!confirm('Hapus komentar ini?')) return;
    try {
      await apiDeleteKnowledgeComment(id);
      setComments((prev) => prev.map((c) => c.id === id ? { ...c, isDeleted: true, content: '' } : c));
      setItem((cur) => cur ? { ...cur, commentsCount: Math.max(0, cur.commentsCount - 1) } : cur);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menghapus' });
    }
  };

  const tree = useMemo(() => buildTree(comments), [comments]);

  if (loading || !item) {
    return (
      <div className={`flex items-center justify-center py-20 rounded-xl border ${card}`}>
        <Loader2 size={22} className="animate-spin text-indigo-500" />
      </div>
    );
  }

  const t = TYPE_CFG[item.type] ?? TYPE_CFG.modul;
  const TypeIcon = t.icon;
  const canEdit = !!currentUser && (currentUser.id === item.authorId || ['reviewer','admin','super_admin'].includes(currentUser.role));
  const canDelete = canEdit;
  const isPending = item.status !== 'published';

  return (
    <div className="space-y-4">
      {/* Back */}
      <button onClick={closeKnowledgeDetail}
        className={`inline-flex items-center gap-1.5 text-xs font-medium ${darkMode ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'}`}>
        <ArrowLeft size={14} /> Kembali ke Daftar Knowledge
      </button>

      {/* Header card */}
      <div className={`rounded-xl border overflow-hidden ${card}`}>
        <div className={`relative h-32 bg-gradient-to-br ${t.grad} flex items-center justify-center`}>
          <TypeIcon size={56} className="text-white/30" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white font-semibold backdrop-blur-sm">{t.label}</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${STATUS_CLS[item.status] ?? STATUS_CLS.draft}`}>
              {item.status === 'review' ? 'Menunggu Approval' : item.status[0].toUpperCase() + item.status.slice(1)}
            </span>
          </div>
          <span className="absolute bottom-3 right-3 text-[11px] bg-black/30 text-white px-2 py-0.5 rounded backdrop-blur-sm">v{item.version}</span>
        </div>

        <div className="p-5 space-y-3">
          <h1 className={`text-xl font-bold ${head}`}>{item.title}</h1>
          <p className={`text-sm leading-relaxed ${muted}`}>{item.description}</p>

          <div className="flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <span key={tag} className={`text-[11px] px-2 py-0.5 rounded ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>#{tag}</span>
            ))}
          </div>

          <div className={`flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs pt-2 border-t ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
            <span className={`flex items-center gap-1.5 ${head}`}>
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-400 to-cyan-400 flex items-center justify-center text-white text-[10px] font-bold">
                {item.author.charAt(0)}
              </div>
              <span className="font-medium">{item.author.split(',')[0]}</span>
              <span className={muted}>· {item.authorRole}</span>
            </span>
            <span className={`flex items-center gap-1 ${muted}`}><Eye size={11} />{item.views.toLocaleString()} views</span>
            <span className={`flex items-center gap-1 ${muted}`}><Download size={11} />{item.downloads.toLocaleString()} unduh</span>
            <span className={`flex items-center gap-1 ${muted}`}><Heart size={11} />{item.likes} suka</span>
            <span className={`flex items-center gap-1 ${muted}`}><Star size={11} className="text-amber-400 fill-amber-400" />{item.rating} ({item.ratingCount})</span>
            <span className={`flex items-center gap-1 ${muted}`}>
              <Clock size={11} />Diunggah {format(new Date(item.createdAt), 'dd MMM yyyy', { locale: idLocale })}
            </span>
          </div>

          {/* Pending warning */}
          {isPending && (
            <div className={`flex items-start gap-2 p-3 rounded-lg ${darkMode ? 'bg-amber-900/15 border border-amber-700/40' : 'bg-amber-50 border border-amber-200'}`}>
              <AlertCircle size={14} className={darkMode ? 'text-amber-400 mt-0.5' : 'text-amber-600 mt-0.5'} />
              <p className={`text-xs ${darkMode ? 'text-amber-300' : 'text-amber-800'}`}>
                Knowledge ini <strong>{item.status === 'rejected' ? 'ditolak' : 'belum dipublikasikan'}</strong>.
                {item.reviewNote && <> Catatan reviewer: <em>"{item.reviewNote}"</em></>}
              </p>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button onClick={handleDownload} disabled={!item.fileUrl || !!download}
              className="flex items-center gap-2 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold transition-all">
              {download ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              {download ? `Mengunduh ${download.percent.toFixed(0)}%` : item.source === 'url' ? 'Buka Sumber' : 'Unduh File'}
            </button>
            <button onClick={handleLike}
              className={`flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold transition-all ${
                item.isLiked
                  ? 'bg-pink-500 border-pink-500 text-white'
                  : darkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}>
              <Heart size={13} fill={item.isLiked ? 'currentColor' : 'none'} />
              {item.likes}
            </button>
            <button onClick={handleBookmark}
              className={`flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold ${
                item.isBookmarked
                  ? 'bg-indigo-500 border-indigo-500 text-white'
                  : darkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}>
              <Bookmark size={13} fill={item.isBookmarked ? 'currentColor' : 'none'} />Bookmark
            </button>
            <button onClick={handleFavorite}
              className={`flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold ${
                item.isFavorite
                  ? 'bg-red-500 border-red-500 text-white'
                  : darkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}>
              <Star size={13} fill={item.isFavorite ? 'currentColor' : 'none'} />Favorit
            </button>
            {canEdit && (
              <button onClick={() => setEditing(true)}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold ${darkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                <Edit2 size={13} />Revisi
              </button>
            )}
            {canDelete && (
              <button onClick={async () => {
                if (!confirm(`Hapus "${item.title}"? Aksi ini tidak dapat dibatalkan.`)) return;
                try {
                  await apiDeleteKnowledge(item.id);
                  addToast({ type: 'success', message: 'Knowledge dihapus' });
                  closeKnowledgeDetail();
                } catch (err) {
                  addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menghapus' });
                }
              }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-lg border text-xs font-semibold border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20`}>
                <Trash2 size={13} />Hapus
              </button>
            )}
          </div>

          {/* Download progress bar */}
          <AnimatePresence>
            {download && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className={`overflow-hidden rounded-lg border p-3 ${darkMode ? 'border-slate-700 bg-slate-700/30' : 'border-indigo-200 bg-indigo-50'}`}>
                <div className="flex items-center justify-between mb-1.5">
                  <p className={`text-xs font-semibold ${head}`}>Mengunduh: {item.fileOriginal ?? 'file'}</p>
                  <button onClick={cancelDownload} className={`text-[11px] ${muted} hover:underline`}>Batalkan</button>
                </div>
                <div className={`h-2 rounded-full overflow-hidden ${darkMode ? 'bg-slate-800' : 'bg-white'}`}>
                  <motion.div
                    className="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${download.percent}%` }}
                    transition={{ duration: 0.2 }}
                  />
                </div>
                <div className={`flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] ${muted}`}>
                  <span><strong className={head}>{download.percent.toFixed(1)}%</strong> · {formatBytes(download.loaded)} / {formatBytes(download.total)}</span>
                  <span>Kecepatan: <strong className={head}>{formatBytes(download.speed)}/s</strong></span>
                  <span>ETA: <strong className={head}>{formatEta(download.etaSec)}</strong></span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {item.lastEditNote && (
            <div className={`flex items-start gap-2 p-2.5 rounded-lg text-xs ${darkMode ? 'bg-blue-900/15 text-blue-300' : 'bg-blue-50 text-blue-700'}`}>
              <History size={12} className="mt-0.5 shrink-0" />
              <p>Revisi terakhir: <em>"{item.lastEditNote}"</em></p>
            </div>
          )}
        </div>
      </div>

      {/* Tabs: discussion / history */}
      <div className={`inline-flex rounded-lg border p-1 ${card}`}>
        <button onClick={() => setTab('discussion')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${tab === 'discussion' ? 'bg-indigo-600 text-white' : muted}`}>
          <MessageSquare size={12} />Diskusi ({item.commentsCount})
        </button>
        <button onClick={() => setTab('history')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${tab === 'history' ? 'bg-indigo-600 text-white' : muted}`}>
          <History size={12} />Riwayat Revisi ({revisions.length})
        </button>
      </div>

      {tab === 'discussion' ? (
        <div className={`rounded-xl border overflow-hidden ${card}`}>
          <div className={`flex items-center justify-between px-4 py-3 border-b ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
            <p className={`text-sm font-semibold flex items-center gap-1.5 ${head}`}>
              <MessageSquare size={13} />Diskusi
              <span className="inline-flex items-center gap-1 text-[10px] font-normal text-emerald-500 ml-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />realtime
              </span>
            </p>
            <button onClick={() => void refreshComments(false)}
              className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
              <RefreshCw size={13} />
            </button>
          </div>

          <div className="p-4 space-y-3 max-h-[600px] overflow-y-auto">
            {tree.length === 0 ? (
              <p className={`text-xs ${muted} text-center py-6`}>Belum ada komentar. Jadilah yang pertama berdiskusi.</p>
            ) : (
              tree.map((c) => (
                <CommentTree key={c.id} node={c} depth={0}
                  onReply={(comment) => { if (requireAuth('membalas komentar')) setReplyTo(comment); }}
                  onLike={onLikeComment}
                  onDelete={onDeleteComment}
                  currentUserId={currentUser?.id ?? -1}
                />
              ))
            )}
          </div>

          <div className={`p-3 border-t ${darkMode ? 'border-slate-700 bg-slate-800/50' : 'border-slate-200 bg-slate-50'}`}>
            {!isAuthenticated && (
              <div className={`flex items-start gap-2 mb-2 p-2.5 rounded text-xs ${darkMode ? 'bg-slate-700/40 text-slate-300' : 'bg-white text-slate-600 border border-slate-200'}`}>
                <AlertCircle size={12} className="shrink-0 mt-0.5 text-amber-500" />
                <p>Anda perlu login untuk berkomentar atau berdiskusi di knowledge ini.</p>
              </div>
            )}
            {replyTo && (
              <div className={`flex items-center justify-between text-[11px] px-3 py-1.5 mb-2 rounded ${darkMode ? 'bg-slate-700/50 text-slate-400' : 'bg-indigo-50 text-indigo-700'}`}>
                <span className="flex items-center gap-1.5 truncate">
                  <CornerDownRight size={12} />
                  Membalas <strong className="ml-1">{replyTo.author}</strong>:
                  <em className="ml-1 truncate">"{replyTo.content.slice(0, 60)}{replyTo.content.length > 60 ? '...' : ''}"</em>
                </span>
                <button onClick={() => setReplyTo(null)}><X size={12} /></button>
              </div>
            )}
            <div className="flex gap-2">
              <textarea
                rows={2}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void sendComment(); } }}
                placeholder={isAuthenticated ? 'Tulis komentar... (Ctrl+Enter untuk kirim)' : 'Login untuk berkomentar...'}
                onFocus={() => { if (!isAuthenticated) requireAuth('berkomentar'); }}
                className={`flex-1 px-3 py-2 rounded-lg border text-xs outline-none resize-none ${darkMode ? 'bg-slate-900/60 border-slate-700 text-slate-200 placeholder:text-slate-500' : 'bg-white border-slate-200 text-slate-700 placeholder:text-slate-400'}`}
              />
              <button onClick={() => void sendComment()} disabled={!reply.trim() || postingComment}
                className="h-auto px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0">
                {postingComment ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                Kirim
              </button>
            </div>
          </div>
        </div>
      ) : (
        <RevisionList revisions={revisions} darkMode={darkMode} />
      )}

      {/* Edit modal */}
      <AnimatePresence>
        {editing && item && (
          <EditModal
            item={item}
            onClose={() => setEditing(false)}
            onSaved={(updated) => { setEditing(false); setItem(updated); void loadRevisions(); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

/* ─────────── Comment Tree ─────────── */

const CommentTree: React.FC<{
  node: CommentNode; depth: number;
  onReply: (c: KnowledgeComment) => void;
  onLike: (id: number) => void;
  onDelete: (id: number) => void;
  currentUserId: number;
}> = ({ node, depth, onReply, onLike, onDelete, currentUserId }) => {
  const { darkMode, currentUser } = useStore();
  const own = node.authorId === currentUserId;
  const canDelete = own || (currentUser?.role === 'admin' || currentUser?.role === 'super_admin');
  return (
    <div className={`relative ${depth > 0 ? 'pl-3 ml-1 border-l border-dashed ' + (darkMode ? 'border-slate-700' : 'border-slate-200') : ''}`}>
      <div className={`p-3 rounded-lg ${depth > 0 ? darkMode ? 'bg-slate-800/50' : 'bg-slate-50' : darkMode ? 'bg-slate-700/30' : 'bg-white border border-slate-100'}`}>
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-cyan-400 flex items-center justify-center text-white text-[10px] font-bold shrink-0">{node.author.charAt(0)}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className={`text-xs font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{node.author}</p>
              {node.authorRole && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>{node.authorRole}</span>
              )}
              <span className={`text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>· {format(new Date(node.createdAt), 'dd MMM HH:mm', { locale: idLocale })}</span>
            </div>
            {node.isDeleted ? (
              <p className={`text-xs italic mt-1 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>[Komentar telah dihapus]</p>
            ) : (
              <p className={`text-xs whitespace-pre-wrap mt-1 leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>{node.content}</p>
            )}
            {!node.isDeleted && (
              <div className="flex items-center gap-3 mt-2">
                <button onClick={() => onLike(node.id)}
                  className={`flex items-center gap-1 text-[10px] ${node.isLiked ? 'text-pink-500' : darkMode ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600'}`}>
                  <Heart size={10} className={node.isLiked ? 'fill-pink-500' : ''} />
                  {node.likes > 0 ? node.likes : 'Suka'}
                </button>
                <button onClick={() => onReply(node)}
                  className={`flex items-center gap-1 text-[10px] ${darkMode ? 'text-slate-500 hover:text-indigo-400' : 'text-slate-400 hover:text-indigo-600'}`}>
                  <ReplyIcon size={10} />Balas
                </button>
                {canDelete && (
                  <button onClick={() => onDelete(node.id)}
                    className={`flex items-center gap-1 text-[10px] ${darkMode ? 'text-slate-500 hover:text-red-400' : 'text-slate-400 hover:text-red-600'}`}>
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

/* ─────────── Revision List ─────────── */

const RevisionList: React.FC<{ revisions: KnowledgeRevision[]; darkMode: boolean }> = ({ revisions, darkMode }) => {
  const head  = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const sep   = darkMode ? 'divide-slate-700/50' : 'divide-slate-100';

  return (
    <div className={`rounded-xl border overflow-hidden ${card}`}>
      {revisions.length === 0 ? (
        <p className={`text-xs ${muted} text-center py-10`}>Belum ada riwayat revisi.</p>
      ) : (
        <div className={`divide-y ${sep}`}>
          {revisions.map((r) => (
            <div key={r.id} className="p-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                  r.action === 'publish' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                  : r.action === 'reject' || r.action === 'delete' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                  : r.action === 'create' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                }`}>
                  {REV_ACTION_LABEL[r.action] ?? r.action}
                </span>
                <span className={`text-xs font-medium ${head}`}>{r.editorName ?? 'Sistem'}</span>
                <span className={`text-[10px] ${muted}`}>{r.editorRole}</span>
                <span className={`text-[10px] ${muted}`}>· {format(new Date(r.createdAt), 'dd MMM yyyy HH:mm', { locale: idLocale })}</span>
              </div>
              {r.note && <p className={`text-xs mt-1.5 ${muted}`}>"{r.note}"</p>}
              {r.diff && Object.keys(r.diff).length > 0 && (
                <div className={`mt-2 p-2.5 rounded text-[11px] ${darkMode ? 'bg-slate-900/40 text-slate-400' : 'bg-slate-50 text-slate-600'}`}>
                  {Object.entries(r.diff).map(([field, change]) => (
                    <div key={field} className="mb-1 last:mb-0">
                      <p className={`font-semibold ${head}`}>{field}:</p>
                      <p className="line-clamp-2"><span className="text-red-500">−</span> <em>{JSON.stringify(change.from)}</em></p>
                      <p className="line-clamp-2"><span className="text-emerald-500">+</span> <em>{JSON.stringify(change.to)}</em></p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ─────────── Edit Modal ─────────── */

const EditModal: React.FC<{
  item: KnowledgeItem;
  onClose: () => void;
  onSaved: (k: KnowledgeItem) => void;
}> = ({ item, onClose, onSaved }) => {
  const { darkMode, addToast, currentUser } = useStore();
  const [title, setTitle]             = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [tags, setTags]               = useState(item.tags.join(', '));
  const [version, setVersion]         = useState(item.version);
  const [note, setNote]               = useState('');
  const [busy, setBusy]               = useState(false);

  const card = darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200';
  const inp  = darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';
  const lbl  = darkMode ? 'text-slate-400' : 'text-slate-600';

  const submit = async () => {
    if (!note.trim()) {
      addToast({ type: 'error', message: 'Catatan revisi wajib diisi (untuk transparansi)' });
      return;
    }
    setBusy(true);
    try {
      await apiUpdateKnowledge(item.id, {
        title: title.trim(),
        description: description.trim(),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        version: version.trim(),
        note: note.trim(),
      });
      // Re-fetch the updated item
      const fresh = await apiGetKnowledge(item.id);
      addToast({ type: 'success', message: 'Revisi disimpan' });
      onSaved(fresh);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menyimpan revisi' });
    } finally {
      setBusy(false);
    }
  };

  const isAuthor = currentUser?.id === item.authorId;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border shadow-2xl ${card}`}>
        <div className={`flex items-center justify-between p-5 border-b ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <p className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-900'}`}>Revisi Knowledge</p>
          <button onClick={onClose} className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
            <X size={15} />
          </button>
        </div>
        <div className="p-5 space-y-3">
          {isAuthor && item.status === 'published' && (
            <div className={`flex items-start gap-2 p-2.5 rounded-lg text-[11px] ${darkMode ? 'bg-amber-900/20 text-amber-400' : 'bg-amber-50 text-amber-700'}`}>
              <AlertCircle size={12} className="shrink-0 mt-0.5" />
              <p>Karena Anda penulis, revisi akan mengubah status menjadi <strong>Pending Review</strong> sampai disetujui ulang oleh reviewer.</p>
            </div>
          )}
          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Judul</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
          </div>
          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Deskripsi</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-none ${inp}`} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Tags (pisah koma)</label>
              <input value={tags} onChange={(e) => setTags(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
            </div>
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Versi</label>
              <input value={version} onChange={(e) => setVersion(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
            </div>
          </div>
          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Catatan Revisi *</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Apa yang berubah? Akan tampil di log revisi."
              className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className={`flex-1 h-9 rounded-lg border text-xs font-semibold ${darkMode ? 'border-slate-700 text-slate-400' : 'border-slate-200 text-slate-600'}`}>
              Batal
            </button>
            <button onClick={submit} disabled={busy}
              className="flex-1 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5">
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
              Simpan Revisi
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
