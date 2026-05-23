import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Cpu, User, Sparkles, BookOpen, Search, RefreshCw } from 'lucide-react';
import { useStore } from '../store/useStore';
import { format } from 'date-fns';
import { apiAiChat } from '../api';
import { ApiError } from '../api/client';

const QUICK = [
  '📚 Rekomendasi modul terbaru',
  '🔍 Cari SOP pengarsipan',
  '💡 Best practice inovasi',
  '🎓 Program diklat aktif',
  '📊 Analytics knowledge saya',
];

export const AIChat: React.FC = () => {
  const { aiChatOpen, toggleAiChat, aiMessages, pushAiMessage, darkMode, aiBusy, setAiBusy, addToast } = useStore();
  const [input,   setInput]   = useState('');
  const endRef    = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLInputElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [aiMessages, aiBusy]);
  useEffect(() => { if (aiChatOpen) setTimeout(() => inputRef.current?.focus(), 250); }, [aiChatOpen]);

  const send = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || aiBusy) return;
    pushAiMessage({ role: 'user', content: text, timestamp: new Date().toISOString() });
    setInput('');
    setAiBusy(true);
    try {
      const r = await apiAiChat(text);
      pushAiMessage({ role: 'assistant', content: r.response, timestamp: new Date().toISOString() });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'AI Assistant gagal merespons.';
      pushAiMessage({ role: 'assistant', content: msg, timestamp: new Date().toISOString() });
      addToast({ type: 'error', message: msg });
    } finally {
      setAiBusy(false);
    }
  };

  const typing = aiBusy;

  const onKey = (e: React.KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } };

  const bg    = darkMode ? 'bg-[#0f1629]  border-slate-800' : 'bg-white     border-slate-200';
  const msgBg = darkMode ? 'bg-slate-800  border-slate-700' : 'bg-slate-50  border-slate-200';
  const muted = darkMode ? 'text-slate-500' : 'text-slate-400';

  return (
    <AnimatePresence>
      {aiChatOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]" onClick={toggleAiChat} />

          <motion.div initial={{ opacity: 0, x: 380 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 380 }}
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className={`fixed right-4 top-4 bottom-4 z-50 flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${bg}`}
            style={{ width: 360, maxWidth: 'calc(100vw - 2rem)' }}>

            {/* header */}
            <div className="bg-gradient-to-r from-indigo-600 to-cyan-600 p-4 shrink-0">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                    <Cpu size={18} className="text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">AI Knowledge Assistant</p>
                    <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-[11px] text-white/70">Online · KMS BPSDMD SULUT</span>
                    </div>
                  </div>
                </div>
                <button onClick={toggleAiChat} className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-all">
                  <X size={14} />
                </button>
              </div>
              <div className="flex gap-2">
                {[{icon: Search, l:'Smart Search'},{icon: BookOpen, l:'Knowledge'},{icon: Sparkles, l:'AI Insights'}].map(({icon:Icon, l}) => (
                  <div key={l} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10">
                    <Icon size={9} className="text-white/70" />
                    <span className="text-[10px] text-white/70">{l}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {aiMessages.map((msg, i) => (
                <div key={i} className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-1 ${msg.role === 'assistant' ? 'bg-gradient-to-br from-indigo-500 to-cyan-500' : 'bg-gradient-to-br from-slate-400 to-slate-600'}`}>
                    {msg.role === 'assistant' ? <Cpu size={11} className="text-white" /> : <User size={11} className="text-white" />}
                  </div>
                  <div className={`max-w-[80%] flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} gap-1`}>
                    <div className={`px-3 py-2 rounded-xl text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-indigo-600 to-cyan-600 text-white rounded-tr-sm'
                        : `${msgBg} border ${darkMode ? 'text-slate-200' : 'text-slate-700'} rounded-tl-sm`
                    }`}>
                      {msg.content}
                    </div>
                    <span className={`text-[10px] px-1 ${muted}`}>{format(new Date(msg.timestamp), 'HH:mm')}</span>
                  </div>
                </div>
              ))}

              <AnimatePresence>
                {typing && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shrink-0 mt-1">
                      <Cpu size={11} className="text-white" />
                    </div>
                    <div className={`px-3.5 py-2.5 rounded-xl rounded-tl-sm border ${msgBg}`}>
                      <div className="flex items-center gap-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 typing-dot" />
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 typing-dot" />
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 typing-dot" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div ref={endRef} />
            </div>

            {/* quick suggestions */}
            {aiMessages.length <= 2 && (
              <div className={`px-4 py-2.5 border-t ${darkMode ? 'border-slate-800' : 'border-slate-100'} shrink-0`}>
                <p className={`text-[10px] font-semibold uppercase tracking-wider mb-2 ${muted}`}>Pertanyaan cepat</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK.map(q => (
                    <button key={q} onClick={() => setInput(q.replace(/^[^\s]+\s/,''))}
                      className={`text-[11px] px-2 py-1 rounded-lg border transition-all ${darkMode ? 'border-slate-700 text-slate-400 hover:border-indigo-500 hover:bg-indigo-900/20 hover:text-indigo-400' : 'border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600'}`}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* input */}
            <div className={`p-3.5 border-t shrink-0 ${darkMode ? 'border-slate-800' : 'border-slate-100'}`}>
              <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all ${darkMode ? 'bg-slate-800 border-slate-700 focus-within:border-indigo-500/50' : 'bg-slate-50 border-slate-200 focus-within:border-indigo-300'}`}>
                <input ref={inputRef} type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={onKey}
                  placeholder="Tanyakan tentang knowledge..."
                  className={`flex-1 bg-transparent text-xs outline-none ${darkMode ? 'text-slate-200 placeholder:text-slate-600' : 'text-slate-700 placeholder:text-slate-400'}`} />
                <button onClick={() => void send()} disabled={!input.trim() || typing}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all shrink-0 ${input.trim() && !typing ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : darkMode ? 'bg-slate-700 text-slate-600' : 'bg-slate-200 text-slate-400'}`}>
                  {typing ? <RefreshCw size={12} className="animate-spin" /> : <Send size={12} />}
                </button>
              </div>
              <p className={`text-[10px] text-center mt-2 ${muted}`}>AI berbasis knowledge base BPSDMD SULUT</p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
