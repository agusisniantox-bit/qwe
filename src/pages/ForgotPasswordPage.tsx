import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, AlertCircle, Loader2, CheckCircle, ArrowLeft, Copy } from 'lucide-react';
import { useStore } from '../store/useStore';
import { apiForgotPassword } from '../api/auth';
import { ApiError } from '../api/client';

interface Props {
  onBack: () => void;
}

export const ForgotPasswordPage: React.FC<Props> = ({ onBack }) => {
  const { darkMode, addToast } = useStore();
  const [email, setEmail]   = useState('');
  const [busy, setBusy]     = useState(false);
  const [done, setDone]     = useState(false);
  const [resetLink, setResetLink] = useState<string | null>(null);
  const [note, setNote]     = useState<string | null>(null);
  const [error, setError]   = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await apiForgotPassword(email.trim());
      setDone(true);
      setResetLink(r.reset_link ?? null);
      setNote(r.note ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mengirim permintaan');
    } finally {
      setBusy(false);
    }
  };

  const cardBg = darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200';
  const inputCls = darkMode
    ? 'bg-slate-900/60 border-slate-700 text-slate-200 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const lbl = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 ${darkMode ? 'bg-[#0a0f1e]' : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-cyan-50'}`}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className={`w-full max-w-md rounded-2xl border shadow-xl p-7 ${cardBg}`}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg mb-3">
            <BookOpen size={22} className="text-white" strokeWidth={2.5} />
          </div>
          <h1 className={`text-lg font-extrabold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Lupa Password</h1>
          <p className={`text-xs mt-1 ${lbl}`}>
            Masukkan email Anda — kami akan kirim instruksi reset password.
          </p>
        </div>

        {!done ? (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className={`text-[11px] font-semibold uppercase tracking-wider ${lbl}`}>Email</label>
              <input
                type="email" required autoComplete="email"
                value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@bpsdmd.go.id"
                className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`}
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
                <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
              </div>
            )}

            <button
              type="submit" disabled={busy}
              className="w-full h-10 mt-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : null}
              {busy ? 'Memproses...' : 'Kirim Permintaan Reset'}
            </button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col items-center text-center py-2">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-3">
                <CheckCircle size={22} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className={`text-sm font-semibold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Permintaan Terkirim</p>
              <p className={`text-xs mt-1 leading-relaxed ${lbl}`}>
                Jika email terdaftar dan aktif, instruksi reset password akan dikirim. Token berlaku 60 menit.
              </p>
            </div>

            {resetLink && (
              <div className={`rounded-lg border p-3 ${darkMode ? 'border-amber-700 bg-amber-900/15' : 'border-amber-200 bg-amber-50'}`}>
                <p className={`text-xs font-semibold mb-1.5 flex items-center gap-1.5 ${darkMode ? 'text-amber-300' : 'text-amber-800'}`}>
                  <AlertCircle size={12} /> Link Reset (mode lokal)
                </p>
                {note && <p className={`text-[11px] mb-2 ${darkMode ? 'text-amber-300/80' : 'text-amber-700'}`}>{note}</p>}
                <div className="flex items-center gap-2 bg-white/60 dark:bg-slate-900/40 rounded p-2">
                  <code className={`text-[10px] flex-1 truncate ${darkMode ? 'text-amber-300' : 'text-amber-900'}`}>{resetLink}</code>
                  <button onClick={() => { void navigator.clipboard.writeText(resetLink); addToast({ type: 'success', message: 'Link disalin' }); }}
                    className={`shrink-0 p-1 rounded ${darkMode ? 'hover:bg-amber-900/30 text-amber-300' : 'hover:bg-amber-100 text-amber-700'}`}>
                    <Copy size={12} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className={`text-center mt-5 pt-4 border-t ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <button onClick={onBack} className={`text-xs flex items-center gap-1 mx-auto ${darkMode ? 'text-slate-400' : 'text-slate-500'} hover:underline`}>
            <ArrowLeft size={12} /> Kembali ke Login
          </button>
        </div>
      </motion.div>
    </div>
  );
};
