import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, BookOpen, MessageSquare,
  BarChart3, Users, Settings, BookMarked, Star, FileText,
  Video, Lightbulb, Database, Cpu, ChevronDown, LogOut,
  ShieldCheck, ClipboardCheck, Activity as ActivityIcon, LogIn, UserPlus,
} from 'lucide-react';
import { useStore } from '../../store/useStore';

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: string;
  /** roles allowed to see this item; undefined = always visible (auth-only filter applied separately) */
  roles?: string[];
  /** if true, only show when user is authenticated */
  authOnly?: boolean;
  /** if true, also visible to guests (unauthenticated) */
  publicAccess?: boolean;
  sub?: { id: string; label: string; icon: React.ElementType }[];
}

/* ───────── Menu definition ───────── */
const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, authOnly: true },
  {
    id: 'knowledge', label: 'Knowledge Repository', icon: BookOpen, publicAccess: true,
    sub: [
      { id: 'knowledge-all',           label: 'Semua Knowledge',  icon: Database   },
      { id: 'knowledge-modul',         label: 'Modul Pelatihan',  icon: BookMarked },
      { id: 'knowledge-sop',           label: 'SOP & Prosedur',   icon: FileText   },
      { id: 'knowledge-video',         label: 'Video Learning',   icon: Video      },
      { id: 'knowledge-inovasi',       label: 'Inovasi Daerah',   icon: Lightbulb  },
      { id: 'knowledge-best-practice', label: 'Best Practice',    icon: Star       },
    ],
  },
  { id: 'forum',              label: 'Forum & Kolaborasi', icon: MessageSquare, publicAccess: true },
  { id: 'ai-assistant',       label: 'AI Assistant',        icon: Cpu, badge: 'AI', publicAccess: true },
  { id: 'knowledge-approval', label: 'Approval Knowledge',  icon: ClipboardCheck, roles: ['reviewer','admin','super_admin'] },
  { id: 'analytics',          label: 'Analytics',           icon: BarChart3, authOnly: true },
  { id: 'users',              label: 'Manajemen User',      icon: Users, roles: ['super_admin'] },
  { id: 'activity',           label: 'Log Aktivitas Saya',  icon: ActivityIcon, authOnly: true },
  { id: 'settings',           label: 'Pengaturan',          icon: Settings, authOnly: true },
];

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin', admin: 'Administrator',
  widyaiswara: 'Widyaiswara', pegawai: 'Pegawai',
  reviewer: 'Reviewer', pimpinan: 'Pimpinan', guest: 'Tamu',
};

/** Filter nav items based on auth state + role */
function visibleItems(isAuth: boolean, role?: string): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (!isAuth) return !!item.publicAccess;
    if (item.roles && (!role || !item.roles.includes(role))) return false;
    return true;
  });
}

export const Sidebar: React.FC = () => {
  const {
    activePage, setActivePage, currentUser, darkMode, sidebarOpen, logout, isAuthenticated,
  } = useStore();
  const [openMenu, setOpenMenu] = useState<string | null>('knowledge');

  const isActive = (id: string) =>
    activePage === id || activePage.startsWith(id + '-');

  const bg     = darkMode ? 'bg-[#0f1629]' : 'bg-white';
  const border = darkMode ? 'border-slate-800' : 'border-slate-200';

  const items = visibleItems(isAuthenticated, currentUser?.role);

  // Points & level. Each level requires 500 points. Progress within level.
  const points = currentUser?.points ?? 0;
  const levelSize = 500;
  const levelProgress = Math.min(100, Math.round((points % levelSize) / levelSize * 100));

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col w-64 border-r ${bg} ${border} transform transition-transform duration-300 ease-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      aria-hidden={!sidebarOpen}
    >

      {/* ── Logo / Brand ── */}
      <div className={`flex items-center gap-3 px-4 h-[60px] border-b ${border} shrink-0`}>
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shrink-0 shadow-md">
          <BookOpen size={15} className="text-white" strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <p className={`text-[12.5px] font-extrabold leading-none tracking-tight truncate ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            KMS BPSDMD SULUT
          </p>
          <p className={`text-[9.5px] mt-0.5 truncate font-medium ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
            Knowledge Management System
          </p>
        </div>
      </div>

      {/* ── User card / Guest CTA ── */}
      {isAuthenticated && currentUser ? (
        <div className={`mx-3 mt-3 mb-1 p-3 rounded-xl shrink-0 ${darkMode ? 'bg-slate-800/70' : 'bg-slate-50 border border-slate-100'}`}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white text-sm font-bold shrink-0 shadow">
              {currentUser.name?.charAt(0) ?? 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-xs font-semibold truncate ${darkMode ? 'text-white' : 'text-slate-800'}`}>
                {currentUser.name?.split(',')[0] ?? 'User'}
              </p>
              <div className="flex items-center gap-1">
                <p className={`text-[10px] truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {ROLE_LABEL[currentUser.role ?? 'pegawai']}
                </p>
                {currentUser.role === 'super_admin' && (
                  <ShieldCheck size={9} className="text-amber-500 shrink-0" />
                )}
              </div>
            </div>
          </div>
          <div className="mt-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className={`text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>Level Progress</span>
              <span className="text-[10px] font-semibold text-indigo-500">{points.toLocaleString('id-ID')} pts</span>
            </div>
            <div className={`h-1 rounded-full ${darkMode ? 'bg-slate-700' : 'bg-slate-200'}`}>
              <div className="h-1 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 transition-all" style={{ width: `${levelProgress}%` }} />
            </div>
          </div>
        </div>
      ) : (
        <div className={`mx-3 mt-3 mb-1 p-3 rounded-xl shrink-0 ${darkMode ? 'bg-slate-800/70 border border-slate-700' : 'bg-gradient-to-br from-indigo-50 to-cyan-50 border border-indigo-100'}`}>
          <p className={`text-xs font-semibold ${darkMode ? 'text-white' : 'text-slate-800'}`}>Selamat datang!</p>
          <p className={`text-[10px] mt-0.5 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Login untuk mengunduh, berkomentar & berkontribusi knowledge.
          </p>
          <div className="grid grid-cols-2 gap-1.5 mt-2.5">
            <button onClick={() => setActivePage('login')}
              className="h-7 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-all">
              <LogIn size={10} /> Login
            </button>
            <button onClick={() => setActivePage('register')}
              className={`h-7 rounded-md border text-[11px] font-semibold flex items-center justify-center gap-1 transition-all ${darkMode ? 'border-slate-600 text-slate-200 hover:bg-slate-700' : 'border-slate-300 text-slate-700 hover:bg-slate-100'}`}>
              <UserPlus size={10} /> Daftar
            </button>
          </div>
        </div>
      )}

      {/* ── Navigation ── */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {items.map((item) => {
          const Icon    = item.icon;
          const active  = isActive(item.id);
          const expanded = openMenu === item.id;

          return (
            <div key={item.id}>
              <button
                onClick={() => {
                  if (item.sub) {
                    setOpenMenu(expanded ? null : item.id);
                  } else {
                    setActivePage(item.id);
                  }
                }}
                className={`
                  relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left
                  transition-all duration-150 group
                  ${active
                    ? darkMode
                      ? 'bg-indigo-600/15 text-indigo-400'
                      : 'bg-indigo-50 text-indigo-700'
                    : darkMode
                      ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }
                `}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-indigo-500" />
                )}
                <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-all ${
                  active
                    ? 'bg-indigo-500/20 text-indigo-500'
                    : darkMode ? 'text-slate-500 group-hover:text-slate-300' : 'text-slate-400 group-hover:text-slate-700'
                }`}>
                  <Icon size={14} strokeWidth={2} />
                </div>
                <span className="flex-1 text-[12.5px] font-medium truncate">{item.label}</span>
                {item.badge && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 ${
                    item.badge === 'AI'
                      ? 'bg-gradient-to-r from-violet-500 to-indigo-500 text-white'
                      : active
                        ? darkMode ? 'bg-indigo-500/30 text-indigo-300' : 'bg-indigo-100 text-indigo-600'
                        : darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {item.badge}
                  </span>
                )}
                {item.sub && (
                  <ChevronDown
                    size={12}
                    strokeWidth={2.5}
                    className={`shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''} ${darkMode ? 'text-slate-600' : 'text-slate-400'}`}
                  />
                )}
              </button>

              {/* Submenu */}
              <AnimatePresence initial={false}>
                {item.sub && expanded && (
                  <motion.div
                    key="sub"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div className={`ml-3 pl-3 mt-0.5 mb-1 space-y-0.5 border-l border-dashed ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
                      {item.sub.map((s) => {
                        const SubIcon  = s.icon;
                        const subActive = activePage === s.id;
                        return (
                          <button
                            key={s.id}
                            onClick={() => setActivePage(s.id)}
                            className={`
                              w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left text-[12px]
                              transition-all duration-150
                              ${subActive
                                ? darkMode ? 'bg-indigo-600/15 text-indigo-400 font-semibold' : 'bg-indigo-50 text-indigo-700 font-semibold'
                                : darkMode ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                              }
                            `}
                          >
                            <SubIcon size={12} strokeWidth={2} className="shrink-0" />
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      <div className={`mx-3 h-px ${darkMode ? 'bg-slate-800' : 'bg-slate-100'}`} />

      <div className="px-3 py-3 shrink-0">
        {isAuthenticated ? (
          <button
            onClick={() => { void logout(); }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-medium transition-all ${
              darkMode
                ? 'text-slate-500 hover:bg-red-900/20 hover:text-red-400'
                : 'text-slate-500 hover:bg-red-50 hover:text-red-600'
            }`}
          >
            <LogOut size={14} strokeWidth={2} />
            Keluar
          </button>
        ) : (
          <p className={`text-center text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
            Mode Tamu — fitur terbatas
          </p>
        )}
        <p className={`text-center text-[9px] mt-2 ${darkMode ? 'text-slate-700' : 'text-slate-300'}`}>
          Created By Vanni Onibala
        </p>
      </div>
    </aside>
  );
};
