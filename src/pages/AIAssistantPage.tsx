import React from 'react';
import { Cpu, Sparkles, Search, BookOpen } from 'lucide-react';
import { useStore } from '../store/useStore';

/**
 * AI Assistant landing page (entry point). The actual chat UI is rendered as
 * a fixed sidebar by <AIChat /> (in App.tsx) and toggled via toggleAiChat().
 *
 * In guest mode, opening the chat will trigger the LoginRequiredModal because
 * the /api/ai/chat endpoint requires auth.
 */
export const AIAssistantPage: React.FC = () => {
  const { darkMode, toggleAiChat, requireAuth, isAuthenticated } = useStore();

  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const head  = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  const features = [
    { e: '🔍', icon: Search,    title: 'Smart Search',           desc: 'Pencarian semantik berbasis AI dengan pemahaman konteks dan intent pengguna.',   action: 'Mulai Pencarian'    },
    { e: '✨', icon: Sparkles,  title: 'Knowledge Recommender',   desc: 'Rekomendasi knowledge personalized berdasarkan profil dan riwayat aktivitas.', action: 'Lihat Rekomendasi'  },
    { e: '🤖', icon: Cpu,       title: 'AI Assistant',           desc: 'Chatbot AI untuk menjawab pertanyaan dan membantu navigasi knowledge base.',    action: 'Buka Assistant'     },
    { e: '📝', icon: BookOpen,  title: 'Auto-Summary',           desc: 'Ringkasan otomatis dokumen panjang menggunakan teknologi NLP terkini.',         action: 'Generate Summary'   },
  ];

  const handleOpenChat = () => {
    if (!requireAuth('membuka AI Assistant')) return;
    toggleAiChat();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className={`text-lg font-bold ${head}`}>AI Knowledge Assistant</h1>
        <p className={`text-xs mt-0.5 ${muted}`}>Fitur kecerdasan buatan untuk manajemen pengetahuan BPSDMD SULUT</p>
        {!isAuthenticated && (
          <p className={`text-xs mt-2 px-3 py-2 rounded-lg ${darkMode ? 'bg-amber-900/20 text-amber-400' : 'bg-amber-50 text-amber-700'}`}>
            🔒 Silakan login untuk mulai berinteraksi dengan AI Assistant.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div key={f.title} className={`flex flex-col p-5 rounded-xl border hover:shadow-sm transition-all ${card}`}>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl">{f.e}</span>
                <Icon size={18} className={darkMode ? 'text-indigo-400' : 'text-indigo-600'} />
              </div>
              <p className={`text-sm font-bold mb-1.5 ${head}`}>{f.title}</p>
              <p className={`text-xs leading-relaxed mb-4 flex-1 ${muted}`}>{f.desc}</p>
              <button
                onClick={handleOpenChat}
                className="w-full h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all"
              >
                {f.action}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
