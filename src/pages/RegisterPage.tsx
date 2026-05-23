import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen, AlertCircle, Loader2, CheckCircle } from 'lucide-react';
import { useStore } from '../store/useStore';
import { apiRegister } from '../api/auth';
import { ApiError } from '../api/client';

interface Props {
  onSwitchToLogin: () => void;
  onBackToLanding: () => void;
}

export const RegisterPage: React.FC<Props> = ({ onSwitchToLogin, onBackToLanding }) => {
  const { darkMode } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('');
  const [position, setPosition] = useState('');
  const [nip, setNip] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiRegister({
        name: name.trim(),
        email: email.trim(),
        password,
        department: department.trim(),
        position: position.trim(),
        nip: nip.trim(),
        phone: phone.trim(),
      });
      setDone(true);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Pendaftaran gagal';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const cardBg = darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-200';
  const inputCls = darkMode
    ? 'bg-slate-900/60 border-slate-700 text-slate-200 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const lbl = `text-[11px] font-semibold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`;

  if (done) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-4 ${darkMode ? 'bg-[#0a0f1e]' : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-cyan-50'}`}>
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`w-full max-w-md rounded-2xl border shadow-xl p-8 text-center ${cardBg}`}
        >
          <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={28} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <h2 className={`text-base font-extrabold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Pendaftaran Terkirim</h2>
          <p className={`text-sm mt-2 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
            Akun Anda sudah masuk antrian dan menunggu persetujuan admin BPSDMD SULUT. Anda akan dapat login setelah disetujui.
          </p>
          <button
            onClick={onSwitchToLogin}
            className="mt-5 h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            Kembali ke Login
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 ${darkMode ? 'bg-[#0a0f1e]' : 'bg-gradient-to-br from-slate-100 via-indigo-50 to-cyan-50'}`}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className={`w-full max-w-xl rounded-2xl border shadow-xl p-7 ${cardBg}`}
      >
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg mb-3">
            <BookOpen size={22} className="text-white" strokeWidth={2.5} />
          </div>
          <h1 className={`text-lg font-extrabold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Registrasi Akun KMS</h1>
          <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Akun akan diaktifkan setelah disetujui oleh admin
          </p>
        </div>

        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className={lbl}>Nama Lengkap (sesuai SK)</label>
            <input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Nama Lengkap"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>
          <div>
            <label className={lbl}>Email</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@bpsdmd.go.id"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>
          <div>
            <label className={lbl}>Password (min 8 + huruf + angka)</label>
            <input required type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>
          <div>
            <label className={lbl}>Bidang / Bagian</label>
            <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Bidang Pengembangan Kompetensi"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>
          <div>
            <label className={lbl}>Jabatan</label>
            <input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Widyaiswara Madya"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>
          <div>
            <label className={lbl}>NIP</label>
            <input value={nip} onChange={(e) => setNip(e.target.value)} placeholder="opsional"
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>
          <div>
            <label className={lbl}>Telepon</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xx..."
              className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none focus:border-indigo-500 ${inputCls}`} />
          </div>

          {error && (
            <div className="sm:col-span-2 flex items-start gap-2 p-2.5 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
              <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
              <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="sm:col-span-2 w-full h-10 mt-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : null}
            {busy ? 'Mengirim...' : 'Kirim Pendaftaran'}
          </button>
        </form>

        <div className={`text-center mt-5 pt-4 border-t ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Sudah punya akun?{' '}
            <button onClick={onSwitchToLogin} className="text-indigo-600 hover:underline font-semibold">
              Masuk di sini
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
