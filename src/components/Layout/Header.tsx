import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, Search, Bell, Sun, Moon, X, Cpu, Check,
  BookOpen, FileText, Video, Star,
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { apiListKnowledge, type KnowledgeItem } from '../../api/knowledge';

const PAGE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  knowledge: 'Knowledge Repository',
  'knowledge-all': 'Semua Knowledge',
  'knowledge-modul': 'Modul Pelatihan',
  'knowledge-sop': 'SOP & Prosedur',
  'knowledge-video': 'Video Learning',
  'knowledge-inovasi': 'Inovasi Daerah',
  'knowledge-best-practice': 'Best Practice',
  forum: 'Forum & Kolaborasi',
  analytics: 'Analytics',
  'ai-assistant': 'AI Assistant',
  users: 'Manajemen User',
  settings: 'Pengaturan',
};

const TYPE_ICON: Record<string, React.ReactNode> = {
  modul:        <BookOpen size={11} />,
  sop:          <FileText size={11} />,
  video:        <Video    size={11} />,
  best_practice:<Star     size={11} />,
};

const NOTIF_GRADIENT: Record<string, string> = {
  approval:    'from-emerald-400 to-emerald-600',
  comment:     'from-blue-400    to-blue-600',
  mention:     'from-purple-400  to-purple-600',
  training:    'from-amber-400   to-amber-600',
  system:      'from-slate-400   to-slate-600',
  achievement: 'from-orange-400  to-orange-600',
};

export const Header: React.FC = () => {
  const {
    darkMode, toggleDarkMode, toggleSidebar, sidebarOpen,
    searchQuery, setSearchQuery, setActivePage,
    notifications, markNotificationRead, markAllNotificationsRead,
    activePage, toggleAiChat, isAuthenticated, requireAuth,
  } = useStore();

  const [showSearch,  setShowSearch]  = useState(false);
  const [showNotifs,  setShowNotifs]  = useState(false);
  const [searchResults, setSearchResults] = useState<KnowledgeItem[]>([]);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef  = useRef<HTMLDivElement>(null);

  const unread = notifications.filter(n => !n.read).length;

  /* Debounced global knowledge search */
  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await apiListKnowledge({ q: searchQuery, status: 'published', limit: 8 });
        setSearchResults(r.items);
      } catch { /* ignore */ }
    }, 220);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [searchQuery]);

  /* Close dropdowns on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowSearch(false);
      if (notifRef.current  && !notifRef.current.contains(e.target as Node))  setShowNotifs(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const bg     = darkMode ? 'bg-[#0f1629]/95 border-slate-800' : 'bg-white/95 border-slate-200';
  const input  = darkMode ? 'bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const card   = darkMode ? 'bg-[#1a2237] border-slate-700' : 'bg-white border-slate-200';
  const muted  = darkMode ? 'text-slate-400' : 'text-slate-500';
  const head   = darkMode ? 'text-white'     : 'text-slate-900';

  return (
    <header
      className={`
        fixed top-0 right-0 z-30 flex items-center gap-3 px-4 border-b
        backdrop-blur-md transition-all duration-300
        h-[60px] ${bg}
        left-0 ${sidebarOpen ? 'md:left-64' : 'md:left-0'}
      `}
    >
      {/* Toggle sidebar */}
      <button
        onClick={toggleSidebar}
        className={`p-1.5 rounded-lg transition-all ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}
      >
        <Menu size={18} strokeWidth={2} />
      </button>

      {/* Breadcrumb */}
      <div className="hidden md:flex items-center gap-1.5 text-xs">
        <span className={muted}>KMS BPSDMD SULUT</span>
        <span className={muted}>/</span>
        <span className={`font-semibold ${head}`}>{PAGE_LABELS[activePage] ?? activePage}</span>
      </div>

      {/* Search */}
      <div ref={searchRef} className="flex-1 max-w-md relative ml-auto md:ml-4">
        <div className={`flex items-center gap-2 h-8 px-3 rounded-lg border text-xs transition-all ${input} ${showSearch ? 'ring-2 ring-indigo-500/30' : ''}`}>
          <Search size={13} className={showSearch ? 'text-indigo-500' : muted} />
          <input
            className="flex-1 bg-transparent outline-none"
            placeholder="Cari knowledge, modul, SOP..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onFocus={() => setShowSearch(true)}
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')}>
              <X size={12} className={muted} />
            </button>
          )}
        </div>

        <AnimatePresence>
          {showSearch && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className={`absolute top-full left-0 right-0 mt-1.5 rounded-xl border shadow-xl overflow-hidden z-50 ${card}`}
            >
              {searchQuery && searchResults.length > 0 ? (
                <div className="p-2">
                  <p className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-1.5 ${muted}`}>
                    {searchResults.length} hasil ditemukan
                  </p>
                  {searchResults.slice(0, 5).map(item => (
                    <button
                      key={item.id}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-all ${darkMode ? 'hover:bg-slate-700' : 'hover:bg-slate-50'}`}
                      onClick={() => { setShowSearch(false); setActivePage('knowledge-all'); }}
                    >
                      <div className="w-6 h-6 rounded-md bg-indigo-500/15 flex items-center justify-center text-indigo-500">
                        {TYPE_ICON[item.type] ?? <Star size={11} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-medium truncate ${head}`}>{item.title}</p>
                        <p className={`text-[10px] ${muted}`}>{item.category}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : searchQuery ? (
                <div className="py-8 text-center">
                  <Search size={24} className={`mx-auto mb-2 ${muted}`} />
                  <p className={`text-xs ${muted}`}>Tidak ada hasil untuk "<strong>{searchQuery}</strong>"</p>
                </div>
              ) : (
                <div className="p-2">
                  <p className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-1.5 ${muted}`}>Pencarian populer</p>
                  {['Modul Kepemimpinan', 'SOP Pengarsipan', 'Best Practice E-Gov', 'Video LAKIP'].map(q => (
                    <button
                      key={q}
                      onClick={() => setSearchQuery(q)}
                      className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-all ${darkMode ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-600 hover:bg-slate-50'}`}
                    >
                      <Search size={11} className={muted} />
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* AI */}
        <button
          onClick={() => { if (requireAuth('membuka AI Assistant')) toggleAiChat(); }}
          className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all"
        >
          <Cpu size={13} strokeWidth={2.5} />
          <span className="hidden sm:inline">AI</span>
        </button>

        {/* Dark mode */}
        <button
          onClick={toggleDarkMode}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${darkMode ? 'bg-slate-800 text-amber-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {/* Login / Register CTAs (guest only) */}
        {!isAuthenticated && (
          <div className="hidden sm:flex items-center gap-1.5">
            <button onClick={() => setActivePage('login')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold border ${darkMode ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
              Masuk
            </button>
            <button onClick={() => setActivePage('register')}
              className="h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">
              Daftar
            </button>
          </div>
        )}

        {/* Notifications (auth only) */}
        {isAuthenticated && (
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-all ${darkMode ? 'bg-slate-800 text-slate-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            <Bell size={15} />
            {unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                {unread}
              </span>
            )}
          </button>

          <AnimatePresence>
            {showNotifs && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0,  scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className={`absolute right-0 top-full mt-1.5 w-80 rounded-xl border shadow-xl overflow-hidden z-50 ${card}`}
              >
                <div className={`flex items-center justify-between px-4 py-2.5 border-b ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-semibold ${head}`}>Notifikasi</span>
                    {unread > 0 && (
                      <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-bold">{unread}</span>
                    )}
                  </div>
                  <button
                    onClick={markAllNotificationsRead}
                    className="flex items-center gap-1 text-[11px] text-indigo-500 hover:text-indigo-700 font-medium"
                  >
                    <Check size={10} />Tandai semua
                  </button>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/50">
                  {notifications.map(n => (
                    <button
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-all ${
                        !n.read
                          ? darkMode ? 'bg-indigo-900/15 hover:bg-indigo-900/20' : 'bg-indigo-50/50 hover:bg-indigo-50'
                          : darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-full bg-gradient-to-br ${NOTIF_GRADIENT[n.type] ?? NOTIF_GRADIENT.system} flex items-center justify-center shrink-0 mt-0.5`}>
                        <Bell size={11} className="text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-semibold ${head}`}>{n.title}</p>
                        <p className={`text-[11px] mt-0.5 leading-relaxed ${muted}`}>{n.message}</p>
                        <p className={`text-[10px] mt-1 ${darkMode ? 'text-slate-600' : 'text-slate-400'}`}>
                          {format(new Date(n.createdAt), 'dd MMM, HH:mm', { locale: id })}
                        </p>
                      </div>
                      {!n.read && <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        )}
      </div>
    </header>
  );
};
