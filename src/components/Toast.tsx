import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useStore } from '../store/useStore';

const CFG = {
  success: { icon: CheckCircle,   bar: 'bg-emerald-500', bg: 'bg-white dark:bg-slate-800', border: 'border-emerald-200 dark:border-emerald-800', icon_c: 'text-emerald-500', text: 'text-slate-700 dark:text-slate-200' },
  error:   { icon: XCircle,       bar: 'bg-red-500',     bg: 'bg-white dark:bg-slate-800', border: 'border-red-200   dark:border-red-800',     icon_c: 'text-red-500',     text: 'text-slate-700 dark:text-slate-200' },
  info:    { icon: Info,          bar: 'bg-blue-500',    bg: 'bg-white dark:bg-slate-800', border: 'border-blue-200  dark:border-blue-800',    icon_c: 'text-blue-500',    text: 'text-slate-700 dark:text-slate-200' },
  warning: { icon: AlertTriangle, bar: 'bg-amber-500',   bg: 'bg-white dark:bg-slate-800', border: 'border-amber-200 dark:border-amber-800',   icon_c: 'text-amber-500',   text: 'text-slate-700 dark:text-slate-200' },
};

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useStore();
  return (
    <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map(t => {
          const c    = CFG[t.type];
          const Icon = c.icon;
          return (
            <motion.div key={t.id}
              initial={{ opacity: 0, x: 80, scale: 0.95 }}
              animate={{ opacity: 1, x: 0,  scale: 1    }}
              exit={{    opacity: 0, x: 80, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className={`relative flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg max-w-sm pointer-events-auto overflow-hidden ${c.bg} ${c.border}`}
            >
              <div className={`absolute left-0 top-0 bottom-0 w-1 ${c.bar} rounded-l-xl`} />
              <Icon size={16} className={`${c.icon_c} shrink-0`} />
              <p className={`text-xs font-medium flex-1 ${c.text}`}>{t.message}</p>
              <button onClick={() => removeToast(t.id)} className={`${c.text} opacity-50 hover:opacity-100 transition-opacity shrink-0`}>
                <X size={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
