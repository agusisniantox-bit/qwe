import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useStore } from '../store/useStore';
import { ApiError } from '../api/client';

interface Props {
  onSwitchToRegister: () => void;
  onBackToLanding: () => void;
}

export const LoginPage: React.FC<Props> = ({ onSwitchToRegister, onBackToLanding }) => {
  const { login, darkMode, addToast, setActivePage } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
      addToast({ type: 'success', message: 'Selamat datang di KMS BPSDMD SULUT' });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Login gagal';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const cardBg = darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200';
  const inputCls = darkMode
    ? 'bg-slate-900/60 border-slate-700 text-slate-200 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 ${
        darkMode ? 'bg-[#0a0f1e]' : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-cyan-50'
      }`}
    >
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
          <h1 className={`text-lg font-extrabold ${darkMode ? 'text-white' : 'text-slate-900'}`}>
            KMS BPSDMD Sulawesi Utara
          </h1>
          <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Masuk untuk mengakses Knowledge Management System
          </p>
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className={`text-[11px] font-semibold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@bpsdmd.go.id"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`}
            />
          </div>

          <div>
            <label className={`text-[11px] font-semibold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Password
            </label>
            <div className="relative mt-1">
              <input
                type={showPwd ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full h-10 px-3 pr-10 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`}
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}
                tabIndex={-1}
              >
                {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
              <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
              <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-10 mt-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : null}
            {busy ? 'Memproses...' : 'Masuk'}
          </button>

          <div className="text-center mt-1">
            <button
              type="button"
              onClick={() => setActivePage('forgot-password')}
              className="text-[11px] text-indigo-600 hover:underline font-medium"
            >
              Lupa password?
            </button>
          </div>
        </form>

        <div className={`text-center mt-5 pt-4 border-t ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Belum punya akun?{' '}
            <button onClick={onSwitchToRegister} className="text-indigo-600 hover:underline font-semibold">
              Daftar di sini
            </button>
          </p>
          <button
            onClick={onBackToLanding}
            className={`mt-2 text-[11px] ${darkMode ? 'text-slate-500' : 'text-slate-400'} hover:underline`}
          >
            ← Kembali ke beranda
          </button>
        </div>
      </motion.div>
    </div>
  );
};
