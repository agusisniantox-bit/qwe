import { create } from 'zustand';
import { apiLogin, apiLogout, apiMe } from '../api/auth';
import type { User } from '../api/auth';
import { apiListNotifications, apiMarkRead, apiMarkAllRead, type Notification } from '../api';
import { apiToggleBookmark, apiToggleFavorite, apiToggleLike } from '../api/knowledge';
import { setToken } from '../api/client';

export type { User, UserRole, UserStatus } from '../api/auth';
export type { KnowledgeItem, KnowledgeStatus, KnowledgeType } from '../api/knowledge';
export type { ForumPost, ForumComment } from '../api/forum';
export type { Notification } from '../api';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface AppState {
  // ─── Auth ────────────────────────────────────────────────────────────────
  bootstrapped: boolean;
  isAuthenticated: boolean;
  currentUser: User | null;

  // ─── UI ─────────────────────────────────────────────────────────────────
  darkMode: boolean;
  sidebarOpen: boolean;
  activePage: string;
  activeTab: string;
  searchQuery: string;

  // ─── AI chat sidebar ────────────────────────────────────────────────────
  aiChatOpen: boolean;
  aiMessages: AiMessage[];
  aiBusy: boolean;

  // ─── Notifications cache ───────────────────────────────────────────────
  notifications: Notification[];
  unreadCount: number;

  // ─── Toasts ─────────────────────────────────────────────────────────────
  toasts: Toast[];

  // ─── Login-required modal (used in guest mode) ─────────────────────────
  loginPromptOpen: boolean;
  loginPromptAction: string | null;
  showLoginPrompt: (action?: string) => void;
  hideLoginPrompt: () => void;
  /** Returns true if user is authenticated; otherwise opens prompt and returns false */
  requireAuth: (action?: string) => boolean;

  // ─── Knowledge detail navigation ───────────────────────────────────────
  selectedKnowledgeId: number | null;
  openKnowledgeDetail: (id: number) => void;
  closeKnowledgeDetail: () => void;

  // ─── Actions ────────────────────────────────────────────────────────────
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<User | null>;

  toggleDarkMode: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setActivePage: (page: string) => void;
  setActiveTab: (tab: string) => void;
  setSearchQuery: (q: string) => void;

  toggleAiChat: () => void;
  pushAiMessage: (msg: AiMessage) => void;
  setAiBusy: (busy: boolean) => void;

  loadNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  toggleBookmark: (id: number) => Promise<boolean | null>;
  toggleFavorite: (id: number) => Promise<boolean | null>;
  toggleLike: (id: number) => Promise<boolean | null>;

  addToast: (toast: { type: Toast['type']; message: string }) => void;
  removeToast: (id: string) => void;
}

const persistKey = (k: string) => `kms:ui:${k}`;
const loadBool = (k: string, def: boolean): boolean => {
  try {
    const v = localStorage.getItem(persistKey(k));
    return v === null ? def : v === 'true';
  } catch {
    return def;
  }
};
const saveBool = (k: string, v: boolean) => {
  try { localStorage.setItem(persistKey(k), String(v)); } catch { /* ignore */ }
};

export const useStore = create<AppState>((set, get) => ({
  bootstrapped: false,
  isAuthenticated: false,
  currentUser: null,

  darkMode: loadBool('darkMode', false),
  sidebarOpen: loadBool('sidebarOpen', true),
  activePage: 'knowledge-all',
  activeTab: 'all',
  searchQuery: '',

  aiChatOpen: false,
  aiMessages: [
    {
      role: 'assistant',
      content:
        'Halo! Saya AI Knowledge Assistant KMS BPSDMD Sulawesi Utara. Tanyakan apa pun tentang knowledge yang ada di sistem (modul, SOP, video, best practice, inovasi, dll.), atau tentang cara menggunakan fitur KMS.',
      timestamp: new Date().toISOString(),
    },
  ],
  aiBusy: false,

  notifications: [],
  unreadCount: 0,

  toasts: [],

  loginPromptOpen: false,
  loginPromptAction: null,
  selectedKnowledgeId: null,

  showLoginPrompt: (action) => set({ loginPromptOpen: true, loginPromptAction: action ?? null }),
  hideLoginPrompt: () => set({ loginPromptOpen: false, loginPromptAction: null }),
  requireAuth: (action) => {
    const s = get();
    if (s.isAuthenticated) return true;
    set({ loginPromptOpen: true, loginPromptAction: action ?? null });
    return false;
  },

  openKnowledgeDetail: (id) => set({ selectedKnowledgeId: id, activePage: 'knowledge-detail' }),
  closeKnowledgeDetail: () => set({ selectedKnowledgeId: null, activePage: 'knowledge-all' }),

  bootstrap: async () => {
    try {
      const user = await apiMe();
      if (user) {
        set({ isAuthenticated: true, currentUser: user, bootstrapped: true });
        // If still on the (legacy) login/register page, send them to dashboard.
        const cur = get().activePage;
        if (cur === 'login' || cur === 'register' || cur === 'landing') {
          set({ activePage: 'dashboard' });
        }
        // Load notifications opportunistically
        try { await get().loadNotifications(); } catch { /* ignore */ }
      } else {
        // Guest mode — keep activePage at default (knowledge-all)
        set({ isAuthenticated: false, currentUser: null, bootstrapped: true });
      }
    } catch {
      set({ isAuthenticated: false, currentUser: null, bootstrapped: true });
    }
  },

  login: async (email, password) => {
    const { user } = await apiLogin(email, password);
    set({ isAuthenticated: true, currentUser: user, activePage: 'dashboard', loginPromptOpen: false, loginPromptAction: null });
    try { await get().loadNotifications(); } catch { /* ignore */ }
  },

  logout: async () => {
    try { await apiLogout(); } catch { /* ignore */ }
    setToken(null);
    set({
      isAuthenticated: false,
      currentUser: null,
      activePage: 'knowledge-all',
      notifications: [],
      unreadCount: 0,
    });
  },

  refreshMe: async () => {
    const user = await apiMe();
    if (user) set({ currentUser: user, isAuthenticated: true });
    return user;
  },

  toggleDarkMode: () => set((s) => {
    const v = !s.darkMode; saveBool('darkMode', v); return { darkMode: v };
  }),
  toggleSidebar: () => set((s) => {
    const v = !s.sidebarOpen; saveBool('sidebarOpen', v); return { sidebarOpen: v };
  }),
  setSidebarOpen: (open) => {
    saveBool('sidebarOpen', open);
    set({ sidebarOpen: open });
  },
  setActivePage: (page) => set({ activePage: page }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSearchQuery: (q) => set({ searchQuery: q }),

  toggleAiChat: () => set((s) => ({ aiChatOpen: !s.aiChatOpen })),
  pushAiMessage: (msg) => set((s) => ({ aiMessages: [...s.aiMessages, msg] })),
  setAiBusy: (busy) => set({ aiBusy: busy }),

  loadNotifications: async () => {
    try {
      const r = await apiListNotifications();
      set({ notifications: r.notifications, unreadCount: r.unread });
    } catch {
      /* not authenticated */
    }
  },
  markNotificationRead: async (id) => {
    await apiMarkRead(id);
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      unreadCount: Math.max(0, s.unreadCount - 1),
    }));
  },
  markAllNotificationsRead: async () => {
    await apiMarkAllRead();
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    }));
  },

  toggleBookmark: async (id) => {
    try { return await apiToggleBookmark(id); } catch { return null; }
  },
  toggleFavorite: async (id) => {
    try { return await apiToggleFavorite(id); } catch { return null; }
  },
  toggleLike: async (id) => {
    try { return await apiToggleLike(id); } catch { return null; }
  },

  addToast: (t) => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2);
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    setTimeout(() => get().removeToast(id), 3500);
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
