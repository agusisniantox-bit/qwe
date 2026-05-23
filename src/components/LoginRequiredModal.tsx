import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogIn, UserPlus, Lock, X } from 'lucide-react';
import { useStore } from '../store/useStore';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Aksi apa yang sedang dicoba — ditampilkan di pesan modal */
  action?: string;
}

/**
 * Popup yang muncul saat user belum login mencoba aksi yang butuh login
 * (download, comment, like, dsb.). Memberi 3 pilihan: Login, Daftar, Tutup.
 */
export const LoginRequiredModal: React.FC<Props> = ({ open, onClose, action }) => {
  const { darkMode, setActivePage } = useStore();

  const goLogin = () => { onClose(); setActivePage('login'); };
  const goRegister = () => { onClose(); setActivePage('register'); };

  const card  = darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200';
  const head  = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.92, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92, y: 12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${card}`}
          >
            <div className="relative bg-gradient-to-br from-indigo-600 to-cyan-600 p-6 text-center">
              <button
                onClick={onClose}
                className="absolute top-3 right-3 w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center text-white"
                aria-label="Tutup"
              >
                <X size={14} />
              </button>
              <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center mx-auto mb-3 backdrop-blur-sm">
                <Lock size={26} className="text-white" />
              </div>
              <h2 className="text-base font-bold text-white">Login Diperlukan</h2>
              <p className="text-xs text-white/80 mt-1.5 leading-relaxed">
                {action
                  ? `Untuk ${action}, Anda perlu login terlebih dahulu.`
                  : 'Aksi ini memerlukan akun. Silakan masuk atau daftar dulu.'}
              </p>
            </div>

            <div className="p-5 space-y-2.5">
              <button
                onClick={goLogin}
                className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-500/20"
              >
                <LogIn size={15} /> Masuk ke Akun
              </button>
              <button
                onClick={goRegister}
                className={`w-full h-11 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                  darkMode
                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <UserPlus size={15} /> Daftar Akun Baru
              </button>
              <button
                onClick={onClose}
                className={`w-full h-9 rounded-lg text-xs font-medium ${muted} hover:underline`}
              >
                Tutup
              </button>
            </div>

            <div className={`px-5 pb-4 -mt-1 text-center text-[11px] ${muted}`}>
              <p>
                Akun Anda akan diaktifkan setelah disetujui admin.
                <br />
                <span className={head}>KMS BPSDMD Sulawesi Utara</span>
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
