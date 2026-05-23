import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from './store/useStore';
import { Sidebar }             from './components/Layout/Sidebar';
import { Header }              from './components/Layout/Header';
import { AIChat }              from './components/AIChat';
import { ToastContainer }      from './components/Toast';
import { LoginRequiredModal }  from './components/LoginRequiredModal';
import { Dashboard }           from './pages/Dashboard';
import { KnowledgeRepository } from './pages/KnowledgeRepository';
import { KnowledgeDetail }     from './pages/KnowledgeDetail';
import { KnowledgeApproval }   from './pages/KnowledgeApproval';
import { Forum }               from './pages/Forum';
import { Analytics }           from './pages/Analytics';
import { UserManagement }      from './pages/UserManagement';
import { Settings }            from './pages/Settings';
import { ActivityLog }         from './pages/ActivityLog';
import { LoginPage }           from './pages/LoginPage';
import { RegisterPage }        from './pages/RegisterPage';
import { ForgotPasswordPage }  from './pages/ForgotPasswordPage';
import { ResetPasswordPage }   from './pages/ResetPasswordPage';
import { AIAssistantPage }     from './pages/AIAssistantPage';

/* ─────────────────────────────────────────
   Page router
───────────────────────────────────────── */
const KNOWLEDGE_LIST_PAGES = [
  'knowledge', 'knowledge-all', 'knowledge-modul',
  'knowledge-sop', 'knowledge-video', 'knowledge-inovasi', 'knowledge-best-practice',
];

const PageContent: React.FC<{ page: string }> = ({ page }) => {
  const { isAuthenticated, currentUser } = useStore();
  const role = currentUser?.role;

  if (page === 'dashboard' && isAuthenticated)         return <Dashboard />;
  if (KNOWLEDGE_LIST_PAGES.includes(page))             return <KnowledgeRepository />;
  if (page === 'knowledge-detail')                     return <KnowledgeDetail />;
  if (page === 'forum')                                return <Forum />;
  if (page === 'analytics' && isAuthenticated)         return <Analytics />;
  if (page === 'ai-assistant')                         return <AIAssistantPage />;
  if (page === 'users' && role === 'super_admin')      return <UserManagement />;
  if (page === 'knowledge-approval' &&
       (role === 'admin' || role === 'super_admin' || role === 'reviewer'))
                                                        return <KnowledgeApproval />;
  if (page === 'settings' && isAuthenticated)          return <Settings />;
  if (page === 'activity' && isAuthenticated)          return <ActivityLog />;

  // Fallback: route guests trying to access protected pages back to knowledge
  if (!isAuthenticated) return <KnowledgeRepository />;

  return (
    <div className="flex flex-col items-center justify-center py-24">
      <p className="text-5xl mb-4">🚧</p>
      <p className="text-base font-bold text-slate-700 dark:text-slate-300">Halaman dalam Pengembangan</p>
      <p className="text-sm mt-1 text-slate-400 dark:text-slate-500">Fitur ini akan segera tersedia</p>
    </div>
  );
};

/* ─────────────────────────────────────────
   Root App
───────────────────────────────────────── */
export default function App() {
  const {
    darkMode, activePage, sidebarOpen, bootstrapped,
    toggleSidebar, bootstrap, setActivePage,
  } = useStore();

  /* Bootstrap auth on first mount */
  useEffect(() => { void bootstrap(); }, [bootstrap]);

  /* Sync dark mode with <html> */
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      document.body.style.background = '#0a0f1e';
    } else {
      root.classList.remove('dark');
      document.body.style.background = '#f1f5f9';
    }
  }, [darkMode]);

  /* Handle ?reset_token=... URL — open ResetPasswordPage automatically */
  useEffect(() => {
    if (!bootstrapped) return;
    try {
      const url = new URL(window.location.href);
      const token = url.searchParams.get('reset_token');
      if (token && activePage !== 'reset-password') {
        setActivePage('reset-password');
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootstrapped]);

  if (!bootstrapped) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${darkMode ? 'bg-[#0a0f1e] text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
        <div className="animate-pulse text-sm">Memuat KMS...</div>
      </div>
    );
  }

  /* Standalone (full-screen, no shell) pages */
  if (activePage === 'login') {
    return (
      <>
        <LoginPage
          onSwitchToRegister={() => setActivePage('register')}
          onBackToLanding={() => setActivePage('knowledge-all')}
        />
        <ToastContainer />
      </>
    );
  }
  if (activePage === 'register') {
    return (
      <>
        <RegisterPage
          onSwitchToLogin={() => setActivePage('login')}
          onBackToLanding={() => setActivePage('knowledge-all')}
        />
        <ToastContainer />
      </>
    );
  }
  if (activePage === 'forgot-password') {
    return (
      <>
        <ForgotPasswordPage
          onBack={() => setActivePage('login')}
        />
        <ToastContainer />
      </>
    );
  }
  if (activePage === 'reset-password') {
    return (
      <>
        <ResetPasswordPage
          onDone={() => setActivePage('login')}
        />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-[#0a0f1e]' : 'bg-slate-100'}`}>

      {/* Fixed sidebar */}
      <Sidebar />

      {/* Mobile overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
            onClick={toggleSidebar}
          />
        )}
      </AnimatePresence>

      {/* Content area — shifts right when sidebar is open (desktop only; on mobile sidebar is overlay) */}
      <div
        className={`transition-[margin] duration-300 ease-out min-h-screen flex flex-col ${sidebarOpen ? 'md:ml-64' : 'md:ml-0'}`}
      >
        <Header />

        <main className="flex-1 pt-[60px]">
          <div className="p-5 max-w-[1400px] mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0  }}
                exit={{   opacity: 0, y: -6  }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <PageContent page={activePage} />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <AIChat />
      <ToastContainer />
      <GlobalLoginPrompt />
    </div>
  );
}

/* Connect store loginPrompt state to LoginRequiredModal */
const GlobalLoginPrompt: React.FC = () => {
  const { loginPromptOpen, loginPromptAction, hideLoginPrompt } = useStore();
  return <LoginRequiredModal open={loginPromptOpen} onClose={hideLoginPrompt} action={loginPromptAction ?? undefined} />;
};
