import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Activity, Loader2, MapPin, Monitor, RefreshCw, ChevronLeft, ChevronRight, Filter, X,
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useStore } from '../store/useStore';
import { apiMyActivity, type ActivityLogEntry, ACTION_LABEL } from '../api/activity';
import { ApiError } from '../api/client';const PAGE_SIZE = 20;

const ACTION_COLOR: Record<string, string> = {
  'login':                  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  'logout':                 'bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-400',
  'password.change':        'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  'password.reset':         'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  'knowledge.view':         'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  'knowledge.create':       'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400',
  'knowledge.update':       'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  'knowledge.delete':       'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  'knowledge.publish':      'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  'knowledge.reject':       'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  'knowledge.download':     'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  'knowledge.comment':      'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400',
  'settings.update':        'bg-slate-100 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300',
};

export const ActivityLog: React.FC = () => {
  const { darkMode, addToast } = useStore();
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [actionFilter, setActionFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiMyActivity({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, action: actionFilter || undefined });
      setLogs(r.logs);
      setTotal(r.total);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat log aktivitas' });
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, addToast]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const head  = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  // Distinct actions present in current page (for filter dropdown). Use full known set as well.
  const knownActions = Object.keys(ACTION_LABEL);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-lg font-bold ${head}`}>Log Aktivitas Akun</h1>
          <p className={`text-xs mt-0.5 ${muted}`}>Riwayat aksi dari akun Anda — login, perubahan, IP address, dan perangkat yang digunakan</p>
        </div>
        <button onClick={() => void load()}
          className={`flex items-center gap-2 h-9 px-4 rounded-lg border text-xs font-semibold ${darkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
          <RefreshCw size={13} />Refresh
        </button>
      </div>

      <div className={`flex flex-col sm:flex-row gap-2 p-3 rounded-xl border ${card}`}>
        <div className="flex-1 flex items-center gap-2 h-9 px-3 rounded-lg border text-xs ${inp}">
          <Filter size={13} className={muted} />
          <select
            value={actionFilter}
            onChange={(e) => { setPage(0); setActionFilter(e.target.value); }}
            className={`flex-1 bg-transparent outline-none text-xs h-8 ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>
            <option value="">Semua Aksi</option>
            {knownActions.map((a) => (
              <option key={a} value={a}>{ACTION_LABEL[a]}</option>
            ))}
          </select>
          {actionFilter && (
            <button onClick={() => { setActionFilter(''); setPage(0); }}>
              <X size={12} className={muted} />
            </button>
          )}
        </div>
        <p className={`text-xs ${muted} flex items-center px-2`}>
          Total: <strong className={`ml-1 ${head}`}>{total.toLocaleString('id-ID')}</strong> aktivitas
        </p>
      </div>

      <div className={`rounded-xl border overflow-hidden ${card}`}>
        {loading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 size={22} className="animate-spin text-indigo-500" />
          </div>
        ) : logs.length === 0 ? (
          <div className={`flex flex-col items-center py-14 ${muted}`}>
            <Activity size={36} className="mb-3" />
            <p className="text-sm">Belum ada aktivitas tercatat</p>
          </div>
        ) : (
          <div className={`divide-y ${darkMode ? 'divide-slate-700/50' : 'divide-slate-100'}`}>
            {logs.map((log, i) => {
              const label = ACTION_LABEL[log.action] ?? log.action;
              const colorCls = ACTION_COLOR[log.action] ?? (darkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600');
              return (
                <motion.div key={log.id} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.02 }}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-500/15 flex items-center justify-center shrink-0">
                      <Activity size={15} className="text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${colorCls}`}>{label}</span>
                        {log.entity_type && (
                          <span className={`text-[10px] ${muted}`}>{log.entity_type}{log.entity_id ? ` #${log.entity_id}` : ''}</span>
                        )}
                      </div>
                      {log.detail && (
                        <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-600'} truncate`}>{log.detail}</p>
                      )}
                      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] mt-1.5 ${muted}`}>
                        <span className="flex items-center gap-1"><MapPin size={10} />{log.ip ?? '—'}</span>
                        <span className="flex items-center gap-1"><Monitor size={10} />{log.device ?? 'Unknown'}</span>
                        <span>{format(new Date(log.created_at), 'dd MMM yyyy, HH:mm:ss', { locale: idLocale })}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}
            className={`flex items-center gap-1 h-9 px-3 rounded-lg border text-xs font-semibold disabled:opacity-50 ${darkMode ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'}`}>
            <ChevronLeft size={12} />Sebelumnya
          </button>
          <p className={`text-xs ${muted}`}>Halaman <strong className={head}>{page + 1}</strong> dari {totalPages}</p>
          <button disabled={page >= totalPages - 1} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className={`flex items-center gap-1 h-9 px-3 rounded-lg border text-xs font-semibold disabled:opacity-50 ${darkMode ? 'border-slate-700 text-slate-300' : 'border-slate-200 text-slate-700'}`}>
            Berikutnya<ChevronRight size={12} />
          </button>
        </div>
      )}
    </div>
  );
};
