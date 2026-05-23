import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardCheck, Loader2, CheckCircle, XCircle, Eye, FileText, Tag,
  User as UserIcon, Calendar, Search,
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useStore } from '../store/useStore';
import {
  apiListKnowledge, apiListPendingKnowledge, apiPublishKnowledge, apiRejectKnowledge,
  type KnowledgeItem, type KnowledgeStatus,
} from '../api/knowledge';
import { ApiError } from '../api/client';

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  draft:     { label: 'Draft',     cls: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400' },
  review:    { label: 'Pending',   cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  approved:  { label: 'Approved',  cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  published: { label: 'Published', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
  rejected:  { label: 'Rejected',  cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
};

const TYPE_LABEL: Record<string, string> = {
  modul: 'Modul', sop: 'SOP', video: 'Video', best_practice: 'Best Practice',
  inovasi: 'Inovasi', artikel: 'Artikel', faq: 'FAQ', template: 'Template', presentasi: 'Presentasi',
};

export const KnowledgeApproval: React.FC = () => {
  const { darkMode, addToast, openKnowledgeDetail } = useStore();
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const [pending, setPending] = useState<KnowledgeItem[]>([]);
  const [all, setAll] = useState<KnowledgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statFlt, setStatFlt] = useState<string>('all');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, a] = await Promise.all([
        apiListPendingKnowledge().catch(() => []),
        apiListKnowledge({
          q: query || undefined,
          status: statFlt !== 'all' ? statFlt as KnowledgeStatus : undefined,
          sort: 'newest',
          limit: 200,
        }).then((r) => r.items),
      ]);
      setPending(p);
      setAll(a);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat daftar knowledge' });
    } finally {
      setLoading(false);
    }
  }, [query, statFlt, addToast]);

  useEffect(() => { void load(); }, [load]);

  const approve = async (k: KnowledgeItem) => {
    setBusyId(k.id);
    try {
      await apiPublishKnowledge(k.id);
      addToast({ type: 'success', message: `"${k.title.slice(0, 40)}..." dipublikasikan` });
      void load();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal mempublikasikan' });
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (k: KnowledgeItem) => {
    const note = prompt(`Alasan menolak "${k.title}":`);
    if (!note) return;
    setBusyId(k.id);
    try {
      await apiRejectKnowledge(k.id, note);
      addToast({ type: 'info', message: 'Knowledge ditolak' });
      void load();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menolak' });
    } finally {
      setBusyId(null);
    }
  };

  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const head  = darkMode ? 'text-white'     : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const inp   = darkMode ? 'bg-slate-700/60 border-slate-600 text-slate-200 placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';

  const list = tab === 'pending' ? pending : all;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-lg font-bold ${head}`}>Approval Knowledge</h1>
          <p className={`text-xs mt-0.5 ${muted}`}>Tinjau & publikasikan knowledge yang dikirimkan oleh kontributor</p>
        </div>
      </div>

      {/* Tabs */}
      <div className={`inline-flex rounded-lg border p-1 ${card}`}>
        <button onClick={() => setTab('pending')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${tab === 'pending' ? 'bg-amber-600 text-white' : muted}`}>
          <ClipboardCheck size={12} />Pending Approval
          {pending.length > 0 && (
            <span className={`text-[10px] px-1.5 rounded-full ${tab === 'pending' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>{pending.length}</span>
          )}
        </button>
        <button onClick={() => setTab('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${tab === 'all' ? 'bg-indigo-600 text-white' : muted}`}>
          <FileText size={12} />Semua Knowledge ({all.length})
        </button>
      </div>

      {/* Search & filter (only on "all" tab) */}
      {tab === 'all' && (
        <div className={`flex flex-col sm:flex-row gap-2 p-3 rounded-xl border ${card}`}>
          <div className={`flex-1 flex items-center gap-2 h-9 px-3 rounded-lg border text-xs ${inp}`}>
            <Search size={13} className={muted} />
            <input className="flex-1 bg-transparent outline-none" placeholder="Cari knowledge..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select value={statFlt} onChange={(e) => setStatFlt(e.target.value)}
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${inp}`}>
            <option value="all">Semua Status</option>
            <option value="published">Published</option>
            <option value="review">Pending Review</option>
            <option value="rejected">Rejected</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      )}

      {/* Table */}
      <div className={`rounded-xl border overflow-hidden ${card}`}>
        {loading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 size={22} className="animate-spin text-indigo-500" />
          </div>
        ) : list.length === 0 ? (
          <div className={`flex flex-col items-center py-14 ${muted}`}>
            <ClipboardCheck size={36} className="mb-3" />
            <p className="text-sm">{tab === 'pending' ? 'Tidak ada knowledge yang menunggu approval 🎉' : 'Tidak ada knowledge ditemukan'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={darkMode ? 'bg-slate-700/40 text-slate-500' : 'bg-slate-50 text-slate-400'}>
                <tr>
                  {['Knowledge', 'Tipe', 'Pengusul', 'Status', 'Diajukan', 'Aksi'].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-[10px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? 'divide-slate-700/50' : 'divide-slate-50'}`}>
                {list.map((k, i) => {
                  const s = STATUS_CFG[k.status] ?? STATUS_CFG.draft;
                  return (
                    <motion.tr key={k.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
                      className={`transition-all ${darkMode ? 'hover:bg-slate-700/30' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3">
                        <button onClick={() => openKnowledgeDetail(k.id)} className="text-left">
                          <p className={`font-semibold truncate max-w-md ${head}`}>{k.title}</p>
                          <p className={`text-[11px] mt-0.5 line-clamp-1 ${muted}`}>{k.description}</p>
                          {k.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {k.tags.slice(0, 4).map((t) => (
                                <span key={t} className={`text-[10px] px-1.5 py-0.5 rounded ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
                                  <Tag size={8} className="inline mr-0.5" />{t}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400`}>
                          {TYPE_LABEL[k.type] ?? k.type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <p className={`flex items-center gap-1 ${head}`}><UserIcon size={10} />{k.author.split(',')[0]}</p>
                        <p className={muted}>{k.authorRole}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${s.cls}`}>{s.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className={`flex items-center gap-1 ${muted}`}>
                          <Calendar size={10} />{format(new Date(k.createdAt), 'dd MMM yyyy', { locale: idLocale })}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openKnowledgeDetail(k.id)} title="Lihat detail"
                            className={`w-7 h-7 rounded-md flex items-center justify-center ${darkMode ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-500 hover:bg-slate-100'}`}>
                            <Eye size={12} />
                          </button>
                          {(k.status === 'review' || k.status === 'draft' || k.status === 'rejected') && (
                            <>
                              <button onClick={() => void approve(k)} disabled={busyId === k.id}
                                className="h-7 px-2.5 rounded-md text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 disabled:opacity-60">
                                {busyId === k.id ? <Loader2 size={10} className="animate-spin" /> : <CheckCircle size={10} />}
                                Publish
                              </button>
                              <button onClick={() => void reject(k)} disabled={busyId === k.id}
                                className="h-7 px-2.5 rounded-md text-[11px] font-semibold border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-1 disabled:opacity-60">
                                <XCircle size={10} />Tolak
                              </button>
                            </>
                          )}
                          {k.status === 'published' && (
                            <span className={`text-[10px] ${muted} flex items-center gap-1`}>
                              <CheckCircle size={10} className="text-emerald-500" /> Sudah dipublikasikan
                            </span>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
