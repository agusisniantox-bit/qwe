import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Filter, Grid, List, Upload, Download, Eye,
  Bookmark, Star, BookOpen, FileText, Video, Lightbulb, Award,
  X, Tag, User, MessageSquare, Heart, Loader2, Link as LinkIcon,
} from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { useStore } from '../store/useStore';
import {
  apiListKnowledge, apiCreateKnowledge,
  type KnowledgeItem, type KnowledgeStatus, type KnowledgeType,
} from '../api/knowledge';
import { apiListCategories, type Category } from '../api';
import { ApiError } from '../api/client';

/* ─── config maps ─── */
const TYPE_CFG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string; grad: string }> = {
  modul:        { label: 'Modul',         icon: BookOpen,  color: 'text-indigo-600', bg: 'bg-indigo-100 dark:bg-indigo-500/15', grad: 'from-indigo-500 to-indigo-700' },
  sop:          { label: 'SOP',           icon: FileText,  color: 'text-cyan-600',   bg: 'bg-cyan-100 dark:bg-cyan-500/15',     grad: 'from-cyan-500 to-cyan-700'     },
  video:        { label: 'Video',         icon: Video,     color: 'text-purple-600', bg: 'bg-purple-100 dark:bg-purple-500/15', grad: 'from-purple-500 to-purple-700' },
  best_practice:{ label: 'Best Practice', icon: Star,      color: 'text-amber-600',  bg: 'bg-amber-100 dark:bg-amber-500/15',   grad: 'from-amber-500 to-amber-700'   },
  inovasi:      { label: 'Inovasi',       icon: Lightbulb, color: 'text-emerald-600',bg: 'bg-emerald-100 dark:bg-emerald-500/15',grad:'from-emerald-500 to-emerald-700'},
  artikel:      { label: 'Artikel',       icon: FileText,  color: 'text-blue-600',   bg: 'bg-blue-100 dark:bg-blue-500/15',     grad: 'from-blue-500 to-blue-700'     },
  faq:          { label: 'FAQ',           icon: MessageSquare,color:'text-rose-600', bg: 'bg-rose-100 dark:bg-rose-500/15',     grad: 'from-rose-500 to-rose-700'     },
  template:     { label: 'Template',      icon: FileText,  color: 'text-teal-600',   bg: 'bg-teal-100 dark:bg-teal-500/15',     grad: 'from-teal-500 to-teal-700'     },
  presentasi:   { label: 'Presentasi',    icon: Award,     color: 'text-violet-600', bg: 'bg-violet-100 dark:bg-violet-500/15', grad: 'from-violet-500 to-violet-700' },
};

const STATUS_CFG: Record<string, { label: string; color: string; bg: string }> = {
  draft:     { label: 'Draft',     color: 'text-slate-600',   bg: 'bg-slate-100  dark:bg-slate-700  dark:text-slate-400' },
  review:    { label: 'Review',    color: 'text-amber-700',   bg: 'bg-amber-100  dark:bg-amber-900/40 dark:text-amber-400' },
  approved:  { label: 'Approved',  color: 'text-blue-700',    bg: 'bg-blue-100   dark:bg-blue-900/40  dark:text-blue-400' },
  published: { label: 'Published', color: 'text-emerald-700', bg: 'bg-emerald-100 dark:bg-emerald-900/40 dark:text-emerald-400' },
  rejected:  { label: 'Rejected',  color: 'text-red-700',     bg: 'bg-red-100    dark:bg-red-900/40   dark:text-red-400' },
};

const PAGE_TITLE: Record<string, string> = {
  knowledge: 'Knowledge Repository', 'knowledge-all': 'Semua Knowledge',
  'knowledge-modul': 'Modul Pelatihan', 'knowledge-sop': 'SOP & Prosedur',
  'knowledge-video': 'Video Learning', 'knowledge-inovasi': 'Inovasi Daerah',
  'knowledge-best-practice': 'Best Practice',
};

const PAGE_TYPE: Record<string, string> = {
  'knowledge-modul': 'modul', 'knowledge-sop': 'sop', 'knowledge-video': 'video',
  'knowledge-inovasi': 'inovasi', 'knowledge-best-practice': 'best_practice',
};

/* ─── Grid card ─── */
const GridCard: React.FC<{ item: KnowledgeItem; onClick: () => void; onBookmark: () => void; onFavorite: () => void; onDownload: () => void }> = ({
  item, onClick, onBookmark, onFavorite, onDownload,
}) => {
  const t = TYPE_CFG[item.type] ?? TYPE_CFG.modul;
  const s = STATUS_CFG[item.status] ?? STATUS_CFG.draft;
  const Icon = t.icon;
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      onClick={onClick}
      className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden hover:border-indigo-300 dark:hover:border-indigo-600/50 hover:shadow-md transition-all cursor-pointer"
    >
      {/* thumbnail */}
      <div className={`relative h-28 bg-gradient-to-br ${t.grad} flex items-center justify-center`}>
        <Icon size={44} className="text-white/20" />
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold bg-white/20 text-white backdrop-blur-sm`}>{t.label}</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${s.bg} ${s.color}`}>{s.label}</span>
        </div>
        <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={e => { e.stopPropagation(); onFavorite(); }}
            className={`w-6 h-6 rounded-md backdrop-blur-sm flex items-center justify-center transition-all ${item.isFavorite ? 'bg-red-500 text-white' : 'bg-black/30 text-white hover:bg-red-500'}`}>
            <Heart size={11} fill={item.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button onClick={e => { e.stopPropagation(); onBookmark(); }}
            className={`w-6 h-6 rounded-md backdrop-blur-sm flex items-center justify-center transition-all ${item.isBookmarked ? 'bg-indigo-500 text-white' : 'bg-black/30 text-white hover:bg-indigo-500'}`}>
            <Bookmark size={11} fill={item.isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <span className="absolute bottom-2 right-2 text-[10px] bg-black/30 text-white px-1.5 py-0.5 rounded backdrop-blur-sm">v{item.version}</span>
      </div>

      {/* body */}
      <div className="p-3.5">
        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug mb-1.5">{item.title}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mb-2.5">{item.description}</p>

        {/* tags */}
        <div className="flex gap-1 mb-2.5">
          {item.tags.slice(0, 3).map(tag => (
            <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">#{tag}</span>
          ))}
        </div>

        {/* meta */}
        <div className="flex items-center gap-3 text-[11px] text-slate-400 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-700">
          <span className="flex items-center gap-1"><Eye size={10} />{item.views.toLocaleString()}</span>
          <span className="flex items-center gap-1"><Download size={10} />{item.downloads.toLocaleString()}</span>
          <span className="flex items-center gap-1"><MessageSquare size={10} />{item.commentsCount}</span>
          <span className="flex items-center gap-0.5 ml-auto">
            <Star size={10} className="text-amber-400 fill-amber-400" />
            <span className="text-slate-600 dark:text-slate-300 font-medium">{item.rating}</span>
          </span>
        </div>

        {/* footer */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300">{item.author.split(',')[0]}</p>
            <p className="text-[10px] text-slate-400">{format(new Date(item.updatedAt), 'dd MMM yyyy', { locale: id })}</p>
          </div>
          <button onClick={e => { e.stopPropagation(); onDownload(); }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold transition-all">
            <Download size={10} />Unduh
          </button>
        </div>
      </div>
    </motion.div>
  );
};

/* ─── List row ─── */
const ListRow: React.FC<{ item: KnowledgeItem; onClick: () => void; onBookmark: () => void; onDownload: () => void }> = ({
  item, onClick, onBookmark, onDownload,
}) => {
  const t = TYPE_CFG[item.type] ?? TYPE_CFG.modul;
  const s = STATUS_CFG[item.status] ?? STATUS_CFG.draft;
  const Icon = t.icon;
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:border-indigo-300 dark:hover:border-indigo-600/50 hover:shadow-sm transition-all cursor-pointer"
    >
      <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${t.grad} flex items-center justify-center text-white shrink-0`}>
        <Icon size={16} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{item.title}</p>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 ${s.bg} ${s.color}`}>{s.label}</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-400">
          <span className="flex items-center gap-1"><User size={9} />{item.author.split(',')[0]}</span>
          <span className="flex items-center gap-1"><Eye size={9} />{item.views.toLocaleString()}</span>
          <span className="flex items-center gap-1"><Download size={9} />{item.downloads.toLocaleString()}</span>
          <span className="flex items-center gap-0.5"><Star size={9} className="text-amber-400 fill-amber-400" />{item.rating}</span>
        </div>
      </div>
      <div className="hidden md:flex gap-1 shrink-0">
        {item.tags.slice(0, 2).map(tag => (
          <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">#{tag}</span>
        ))}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button onClick={(e) => { e.stopPropagation(); onBookmark(); }}
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${item.isBookmarked ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
          <Bookmark size={13} fill={item.isBookmarked ? 'currentColor' : 'none'} />
        </button>
        <button onClick={(e) => { e.stopPropagation(); onDownload(); }}
          className="w-7 h-7 rounded-lg flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white transition-all">
          <Download size={13} />
        </button>
      </div>
    </motion.div>
  );
};

/* ─── Upload modal ─── */
const UploadModal: React.FC<{
  onClose: () => void;
  onUploaded: (k: KnowledgeItem) => void;
  defaultType: KnowledgeType;
  categories: Category[];
}> = ({ onClose, onUploaded, defaultType, categories }) => {
  const { darkMode, addToast } = useStore();
  const card  = darkMode ? 'bg-slate-900 border-slate-700'  : 'bg-white border-slate-200';
  const inp   = darkMode ? 'bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const lbl   = darkMode ? 'text-slate-400' : 'text-slate-600';

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<KnowledgeType>(defaultType);
  const [category, setCategory] = useState(categories[0]?.name ?? '');
  const [tags, setTags] = useState('');
  const [source, setSource] = useState<'upload' | 'url'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState('');
  const [busy, setBusy] = useState(false);

  // Default category when categories loaded later
  useEffect(() => { if (!category && categories.length > 0) setCategory(categories[0].name); }, [categories, category]);

  // Video can choose between upload OR url; everything else: upload only.
  const canChooseSource = type === 'video';
  useEffect(() => { if (!canChooseSource) setSource('upload'); }, [canChooseSource]);

  const submit = async () => {
    if (title.trim().length < 5) { addToast({ type: 'error', message: 'Judul minimal 5 karakter' }); return; }
    if (description.trim().length < 10) { addToast({ type: 'error', message: 'Deskripsi minimal 10 karakter' }); return; }
    if (!category) { addToast({ type: 'error', message: 'Pilih kategori' }); return; }
    if (source === 'upload' && !file) { addToast({ type: 'error', message: 'Pilih file untuk diunggah' }); return; }
    if (source === 'url' && !/^https?:\/\//i.test(fileUrl.trim())) { addToast({ type: 'error', message: 'URL tidak valid' }); return; }

    setBusy(true);
    try {
      const k = await apiCreateKnowledge({
        title: title.trim(),
        description: description.trim(),
        category,
        type,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        source,
        file: source === 'upload' ? file : null,
        fileUrl: source === 'url' ? fileUrl.trim() : undefined,
      });
      onUploaded(k);
      addToast({ type: 'success', message: 'Knowledge diajukan untuk review (+5 poin)' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal mengunggah' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div initial={{ scale: 0.95, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border shadow-2xl ${card}`}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-700">
          <div>
            <p className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-900'}`}>Upload Knowledge Baru</p>
            <p className={`text-xs mt-0.5 ${lbl}`}>Bagikan pengetahuan Anda. File akan diproses untuk pencarian AI.</p>
          </div>
          <button onClick={onClose} className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}>
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Judul Knowledge *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Masukkan judul knowledge..." className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Jenis</label>
              <select value={type} onChange={(e) => setType(e.target.value as KnowledgeType)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                {Object.entries(TYPE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Kategori *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                <option value="">-- pilih --</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Tags (pisah dengan koma)</label>
            <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="contoh: SOP, Digital, Arsip" className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
          </div>

          <div>
            <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Deskripsi *</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Deskripsi singkat..." className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-none ${inp}`} />
          </div>

          {canChooseSource && (
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>Sumber Video</label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSource('upload')}
                  className={`flex-1 h-9 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${source === 'upload' ? 'bg-indigo-600 border-indigo-600 text-white' : darkMode ? 'border-slate-700 text-slate-400 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                  <Upload size={12} />Upload File
                </button>
                <button type="button" onClick={() => setSource('url')}
                  className={`flex-1 h-9 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${source === 'url' ? 'bg-indigo-600 border-indigo-600 text-white' : darkMode ? 'border-slate-700 text-slate-400 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
                  <LinkIcon size={12} />URL (YouTube/Vimeo/dll)
                </button>
              </div>
            </div>
          )}

          {source === 'url' ? (
            <div>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>URL Video *</label>
              <input value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
            </div>
          ) : (
            <label className={`block border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-all hover:border-indigo-400 ${darkMode ? 'border-slate-700 hover:bg-slate-800/50' : 'border-slate-300 hover:bg-indigo-50/30'}`}>
              <input type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              {file ? (
                <>
                  <FileText size={22} className={`mx-auto mb-2 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />
                  <p className={`text-xs font-medium ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{file.name}</p>
                  <p className={`text-[11px] mt-0.5 ${lbl}`}>{(file.size / 1024 / 1024).toFixed(2)} MB — klik untuk ganti</p>
                </>
              ) : (
                <>
                  <Upload size={22} className={`mx-auto mb-2 ${lbl}`} />
                  <p className={`text-xs font-medium ${lbl}`}>Klik untuk pilih file</p>
                  <p className={`text-[11px] mt-0.5 ${darkMode ? 'text-slate-600' : 'text-slate-400'}`}>PDF, DOCX, PPT, MP4, dll (maks. 200 MB)</p>
                </>
              )}
            </label>
          )}

          <div className="flex gap-2 pt-1">
            <button onClick={onClose} disabled={busy} className={`flex-1 h-9 rounded-lg text-xs font-semibold border ${darkMode ? 'border-slate-700 text-slate-400 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
              Batal
            </button>
            <button onClick={submit} disabled={busy} className="flex-1 h-9 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white flex items-center justify-center gap-1.5">
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              {busy ? 'Mengunggah...' : 'Upload & Ajukan Review'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

/* ─── Main page ─── */
export const KnowledgeRepository: React.FC = () => {
  const { darkMode, toggleBookmark, toggleFavorite, addToast, activePage,
          isAuthenticated, requireAuth, openKnowledgeDetail } = useStore();

  const [view,       setView]       = useState<'grid'|'list'>('grid');
  const [query,      setQuery]      = useState('');
  const [typeFlt,    setTypeFlt]    = useState<string>('all');
  const [statusFlt,  setStatusFlt]  = useState<string>('all');
  const [sortBy,     setSortBy]     = useState<'views'|'downloads'|'rating'|'newest'>('views');
  const [showFilter, setShowFilter] = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);

  const pageType = PAGE_TYPE[activePage] as KnowledgeType | undefined;

  useEffect(() => {
    void apiListCategories('knowledge').then(setCategories).catch(() => { /* ignore */ });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const effectiveType = (pageType ?? (typeFlt !== 'all' ? typeFlt as KnowledgeType : undefined));
      const r = await apiListKnowledge({
        q: query || undefined,
        type: effectiveType,
        status: statusFlt !== 'all' ? statusFlt as KnowledgeStatus : undefined,
        sort: sortBy,
        limit: 60,
      });
      setItems(r.items);
      // counts per type (independent of current type filter)
      const all = pageType
        ? r.items
        : await apiListKnowledge({ q: query || undefined, status: statusFlt !== 'all' ? statusFlt as KnowledgeStatus : undefined, limit: 500 }).then((x) => x.items).catch(() => r.items);
      const c: Record<string, number> = {};
      all.forEach((i) => { c[i.type] = (c[i.type] ?? 0) + 1; });
      setCounts(c);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat knowledge' });
    } finally {
      setLoading(false);
    }
  }, [pageType, query, typeFlt, statusFlt, sortBy, addToast]);

  useEffect(() => { void load(); }, [load]);

  const handleDownload = async (item: KnowledgeItem) => {
    if (!requireAuth('mengunduh file ini')) return;
    // Open detail page so user sees download progress UI
    openKnowledgeDetail(item.id);
  };

  const handleBookmark = async (item: KnowledgeItem) => {
    if (!requireAuth('menyimpan ke bookmark')) return;
    const newVal = await toggleBookmark(item.id);
    if (newVal !== null) {
      setItems((prev) => prev.map((p) => p.id === item.id ? { ...p, isBookmarked: newVal } : p));
    }
  };

  const handleFavorite = async (item: KnowledgeItem) => {
    if (!requireAuth('menambah ke favorit')) return;
    const newVal = await toggleFavorite(item.id);
    if (newVal !== null) {
      setItems((prev) => prev.map((p) => p.id === item.id ? { ...p, isFavorite: newVal } : p));
    }
  };

  const handleOpenDetail = (item: KnowledgeItem) => {
    openKnowledgeDetail(item.id);
  };

  const handleUploadClick = () => {
    if (!requireAuth('mengunggah knowledge')) return;
    setShowUpload(true);
  };

  const title = PAGE_TITLE[activePage] ?? 'Knowledge Repository';

  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const input = darkMode ? 'bg-slate-700/60 border-slate-600 text-slate-200 placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="space-y-4">

      {/* ── Guest banner ── */}
      {!isAuthenticated && (
        <div className={`flex items-start gap-3 rounded-xl px-4 py-3 ${darkMode ? 'bg-gradient-to-r from-indigo-900/30 to-cyan-900/30 border border-indigo-700/40 text-slate-200' : 'bg-gradient-to-r from-indigo-50 to-cyan-50 border border-indigo-100 text-slate-700'}`}>
          <BookOpen size={16} className="text-indigo-500 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold">Mode Tamu — telusuri knowledge tanpa login</p>
            <p className="text-[11px] mt-0.5 opacity-80">Untuk mengunduh, berkomentar, atau berdiskusi, silakan masuk atau daftar. Klik kartu untuk melihat detail.</p>
          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-lg font-bold ${darkMode ? 'text-white' : 'text-slate-900'}`}>{title}</h1>
          <p className={`text-xs mt-0.5 ${muted}`}>{items.length} knowledge tersedia</p>
        </div>
        <button onClick={handleUploadClick}
          className="flex items-center gap-2 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all shrink-0">
          <Upload size={13} />Upload Knowledge
        </button>
      </div>

      {/* ── Search & filter bar ── */}
      <div className={`border rounded-xl p-3 space-y-2.5 ${card}`}>
        <div className="flex flex-col sm:flex-row gap-2">
          {/* search */}
          <div className={`flex-1 flex items-center gap-2 h-9 px-3 rounded-lg border text-xs ${input}`}>
            <Search size={13} className={muted} />
            <input className="flex-1 bg-transparent outline-none" placeholder="Cari knowledge..." value={query} onChange={e => setQuery(e.target.value)} />
            {query && <button onClick={() => setQuery('')}><X size={12} className={muted} /></button>}
          </div>

          {/* sort */}
          <select value={sortBy} onChange={e => setSortBy(e.target.value as 'views' | 'downloads' | 'rating' | 'newest')}
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${input}`}>
            <option value="views">Paling Dilihat</option>
            <option value="downloads">Paling Diunduh</option>
            <option value="rating">Rating Tertinggi</option>
            <option value="newest">Terbaru</option>
          </select>

          {/* view toggle */}
          <div className={`flex rounded-lg border overflow-hidden ${darkMode ? 'border-slate-600' : 'border-slate-200'}`}>
            {(['grid','list'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={`w-9 h-9 flex items-center justify-center transition-all ${view === v ? 'bg-indigo-600 text-white' : darkMode ? 'bg-slate-700 text-slate-400 hover:text-slate-200' : 'bg-white text-slate-400 hover:text-slate-600'}`}>
                {v === 'grid' ? <Grid size={14} /> : <List size={14} />}
              </button>
            ))}
          </div>

          {/* filter toggle */}
          <button onClick={() => setShowFilter(!showFilter)}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all ${showFilter ? 'bg-indigo-600 border-indigo-600 text-white' : darkMode ? 'border-slate-600 text-slate-400 bg-slate-700 hover:bg-slate-600' : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'}`}>
            <Filter size={13} />Filter
          </button>
        </div>

        {/* advanced filters */}
        <AnimatePresence>
          {showFilter && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className={`pt-2.5 border-t ${darkMode ? 'border-slate-700' : 'border-slate-100'} grid grid-cols-1 sm:grid-cols-2 gap-3`}>
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-wider mb-1.5 ${muted}`}>Jenis Dokumen</p>
                  <div className="flex flex-wrap gap-1.5">
                    {['all', ...Object.keys(TYPE_CFG)].map(k => (
                      <button key={k} onClick={() => setTypeFlt(k)}
                        className={`text-[11px] px-2 py-1 rounded-md font-medium transition-all ${typeFlt === k ? 'bg-indigo-600 text-white' : darkMode ? 'bg-slate-700 text-slate-400 hover:bg-slate-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                        {k === 'all' ? 'Semua' : TYPE_CFG[k].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-wider mb-1.5 ${muted}`}>Status</p>
                  <div className="flex flex-wrap gap-1.5">
                    {['all', 'published', 'review', 'draft', 'approved'].map(s => (
                      <button key={s} onClick={() => setStatusFlt(s)}
                        className={`text-[11px] px-2 py-1 rounded-md font-medium transition-all ${statusFlt === s ? 'bg-indigo-600 text-white' : darkMode ? 'bg-slate-700 text-slate-400 hover:bg-slate-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                        {s === 'all' ? 'Semua' : STATUS_CFG[s]?.label ?? s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Type pills ── */}
      {!pageType && (
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          <Tag size={13} className={`shrink-0 mt-1 ${muted}`} />
          {Object.entries(TYPE_CFG).map(([k, v]) => {
            const Icon = v.icon;
            const cnt = counts[k] ?? 0;
            return (
              <button key={k} onClick={() => setTypeFlt(typeFlt === k ? 'all' : k)}
                className={`flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-all shrink-0 ${typeFlt === k ? `${v.bg} ${v.color} border-current` : darkMode ? 'border-slate-700 text-slate-400 hover:border-slate-500' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                <Icon size={10} />{v.label}
                <span className={`text-[10px] px-1 rounded ${typeFlt === k ? 'bg-current/10' : darkMode ? 'bg-slate-700' : 'bg-slate-100'}`}>{cnt}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Results ── */}
      {loading ? (
        <div className={`flex items-center justify-center py-20 rounded-xl border ${card}`}>
          <Loader2 size={22} className="animate-spin text-indigo-500" />
        </div>
      ) : items.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-20 rounded-xl border ${card}`}>
          <BookOpen size={40} className={muted} />
          <p className={`text-sm font-semibold mt-3 ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Tidak ada knowledge ditemukan</p>
          <p className={`text-xs mt-1 ${muted}`}>Coba ubah filter atau kata kunci pencarian</p>
          <button onClick={() => { setQuery(''); setTypeFlt('all'); setStatusFlt('all'); }}
            className="mt-4 h-8 px-4 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
            Reset Filter
          </button>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {view === 'grid' ? (
            <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {items.map((item) => (
                <GridCard key={item.id} item={item}
                  onClick={() => handleOpenDetail(item)}
                  onBookmark={() => void handleBookmark(item)}
                  onFavorite={() => void handleFavorite(item)}
                  onDownload={() => void handleDownload(item)} />
              ))}
            </motion.div>
          ) : (
            <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
              {items.map((item) => (
                <ListRow key={item.id} item={item}
                  onClick={() => handleOpenDetail(item)}
                  onBookmark={() => void handleBookmark(item)}
                  onDownload={() => void handleDownload(item)} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* ── Upload modal ── */}
      <AnimatePresence>
        {showUpload && (
          <UploadModal
            onClose={() => setShowUpload(false)}
            defaultType={(pageType ?? 'modul') as KnowledgeType}
            categories={categories}
            onUploaded={(k) => { setShowUpload(false); setItems((prev) => [k, ...prev]); }} />
        )}
      </AnimatePresence>

    </div>
  );
};
