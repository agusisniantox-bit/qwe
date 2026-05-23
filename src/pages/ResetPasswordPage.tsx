import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, AlertCircle, Loader2, CheckCircle, Eye, EyeOff } from 'lucide-react';
import { useStore } from '../store/useStore';
import { apiResetPassword } from '../api/auth';
import { ApiError } from '../api/client';

interface Props {
  onDone: () => void;
}

export const ResetPasswordPage: React.FC<Props> = ({ onDone }) => {
  const { darkMode } = useStore();
  const [token, setToken]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [done, setDone]         = useState(false);

  // Read token from URL ?reset_token=...
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const t = url.searchParams.get('reset_token');
      if (t) setToken(t);
    } catch { /* ignore */ }
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) { setError('Konfirmasi password tidak cocok'); return; }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password minimal 8 karakter dan harus mengandung huruf + angka');
      return;
    }
    setBusy(true);
    try {
      await apiResetPassword(token.trim(), password);
      setDone(true);
      // Clean URL
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('reset_token');
        window.history.replaceState({}, '', url.toString());
      } catch { /* ignore */ }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reset password gagal');
    } finally {
      setBusy(false);
    }
  };

  const cardBg = darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200';
  const inputCls = darkMode
    ? 'bg-slate-900/60 border-slate-700 text-slate-200 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const lbl = darkMode ? 'text-slate-400' : 'text-slate-500';

  if (done) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${darkMode ? 'bg-[#0a0f1e]' : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-cyan-50'}`}>
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
          className={`w-full max-w-md rounded-2xl border shadow-xl p-8 text-center ${cardBg}`}>
          <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={28} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <h2 className={`text-base font-extrabold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Password Berhasil Direset</h2>
          <p className={`text-sm mt-2 leading-relaxed ${lbl}`}>
            Silakan login menggunakan password baru Anda.
          </p>
          <button onClick={onDone}
            className="mt-5 h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
            Ke Halaman Login
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 ${darkMode ? 'bg-[#0a0f1e]' : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-cyan-50'}`}>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className={`w-full max-w-md rounded-2xl border shadow-xl p-7 ${cardBg}`}>
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg mb-3">
            <BookOpen size={22} className="text-white" strokeWidth={2.5} />
          </div>
          <h1 className={`text-lg font-extrabold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Reset Password</h1>
          <p className={`text-xs mt-1 ${lbl}`}>Masukkan password baru Anda di bawah ini.</p>
        </div>

        <form onSubmit={submit} className="space-y-3">
          {!token && (
            <div>
              <label className={`text-[11px] font-semibold uppercase tracking-wider ${lbl}`}>Token Reset</label>
              <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Tempel token dari email/link"
                className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
            </div>
          )}

          <div>
            <label className={`text-[11px] font-semibold uppercase tracking-wider ${lbl}`}>Password Baru</label>
            <div className="relative mt-1">
              <input type={showPwd ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 karakter, huruf + angka"
                className={`w-full h-10 px-3 pr-10 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
              <button type="button" onClick={() => setShowPwd((v) => !v)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 ${lbl}`} tabIndex={-1}>
                {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div>
            <label className={`text-[11px] font-semibold uppercase tracking-wider ${lbl}`}>Konfirmasi Password Baru</label>
            <input type={showPwd ? 'text' : 'password'} required value={confirm} onChange={(e) => setConfirm(e.target.value)}
              placeholder="Ulangi password baru"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>

          {error && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
              <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
              <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}

          <button type="submit" disabled={busy}
            className="w-full h-10 mt-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all">
            {busy ? <Loader2 size={15} className="animate-spin" /> : null}
            {busy ? 'Memproses...' : 'Reset Password'}
          </button>
        </form>

        <div className={`text-center mt-5 pt-4 border-t ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <button onClick={onDone} className={`text-xs ${lbl} hover:underline`}>
            ← Ke Halaman Login
          </button>
        </div>
      </motion.div>
    </div>
  );
};
