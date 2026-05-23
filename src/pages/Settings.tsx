import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  User as UserIcon, Bell, Cpu, Shield, Loader2, Save, Eye, EyeOff,
  AlertCircle, KeyRound, Activity as ActivityIcon, ChevronRight,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { apiUpdateMe, apiChangePassword } from '../api/auth';
import { apiGetSettings, apiUpdateSettings, type UserSettings } from '../api/settings';
import { ApiError } from '../api/client';

type TabId = 'profile' | 'notifications' | 'ai' | 'security';

const TABS: { id: TabId; label: string; icon: React.ElementType; color: string }[] = [
  { id: 'profile',       label: 'Profil & Akun',     icon: UserIcon, color: 'from-indigo-500 to-indigo-600'   },
  { id: 'notifications', label: 'Notifikasi',         icon: Bell,     color: 'from-amber-500 to-amber-600'     },
  { id: 'ai',            label: 'AI & Rekomendasi',   icon: Cpu,      color: 'from-purple-500 to-purple-600'   },
  { id: 'security',      label: 'Keamanan',           icon: Shield,   color: 'from-emerald-500 to-emerald-600' },
];

export const Settings: React.FC = () => {
  const { darkMode, currentUser, refreshMe, addToast, setActivePage } = useStore();
  const [tab, setTab] = useState<TabId>('profile');
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGetSettings()
      .then(setSettings)
      .catch((err) => addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat pengaturan' }))
      .finally(() => setLoading(false));
  }, [addToast]);

  const updateSettings = async (patch: Partial<UserSettings>) => {
    try {
      const updated = await apiUpdateSettings(patch);
      setSettings(updated);
      addToast({ type: 'success', message: 'Pengaturan disimpan' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menyimpan pengaturan' });
    }
  };

  const head  = darkMode ? 'text-white' : 'text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

  return (
    <div className="space-y-5">
      <div>
        <h1 className={`text-lg font-bold ${head}`}>Pengaturan</h1>
        <p className={`text-xs mt-0.5 ${muted}`}>Kelola profil, notifikasi, AI & rekomendasi, serta keamanan akun Anda</p>
      </div>

      {/* tabs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
                active
                  ? `bg-gradient-to-br ${t.color} border-transparent text-white shadow-md`
                  : darkMode ? 'border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${active ? 'bg-white/20' : darkMode ? 'bg-slate-700' : 'bg-slate-100'}`}>
                <Icon size={16} className={active ? 'text-white' : darkMode ? 'text-slate-300' : 'text-slate-600'} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold">{t.label}</p>
              </div>
            </button>
          );
        })}
      </div>

      {loading || !settings ? (
        <div className={`flex items-center justify-center py-16 rounded-xl border ${card}`}>
          <Loader2 size={22} className="animate-spin text-indigo-500" />
        </div>
      ) : (
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {tab === 'profile' && <TabProfile onSaved={() => refreshMe()} />}
          {tab === 'notifications' && <TabNotifications settings={settings} onChange={updateSettings} />}
          {tab === 'ai' && <TabAI settings={settings} onChange={updateSettings} />}
          {tab === 'security' && (
            <TabSecurity
              settings={settings}
              onChange={updateSettings}
              onOpenActivity={() => setActivePage('activity')}
            />
          )}
        </motion.div>
      )}

      {currentUser && (
        <div className={`text-[11px] ${muted} text-center`}>Login sebagai <strong>{currentUser.email}</strong></div>
      )}
    </div>
  );
};

/* ───────────────────────── Sub-tabs ───────────────────────── */

const fieldLabel = (dark: boolean) =>
  `text-[11px] font-semibold uppercase tracking-wider ${dark ? 'text-slate-400' : 'text-slate-500'}`;

const TabProfile: React.FC<{ onSaved: () => void }> = ({ onSaved }) => {
  const { darkMode, currentUser, addToast } = useStore();
  const [name, setName]             = useState(currentUser?.name ?? '');
  const [department, setDepartment] = useState(currentUser?.department ?? '');
  const [position, setPosition]     = useState(currentUser?.position ?? '');
  const [nip, setNip]               = useState(currentUser?.nip ?? '');
  const [phone, setPhone]           = useState(currentUser?.phone ?? '');
  const [busy, setBusy]             = useState(false);

  const inp  = darkMode ? 'bg-slate-900/60 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';
  const card = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';

  const save = async () => {
    setBusy(true);
    try {
      await apiUpdateMe({ name, department, position, nip, phone });
      addToast({ type: 'success', message: 'Profil berhasil diperbarui' });
      onSaved();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menyimpan profil' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-xl border p-5 space-y-4 ${card}`}>
      <p className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Profil & Akun</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className={fieldLabel(darkMode)}>Nama Lengkap</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`} />
        </div>
        <div>
          <label className={fieldLabel(darkMode)}>Email</label>
          <input value={currentUser?.email ?? ''} disabled className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none opacity-60 cursor-not-allowed ${inp}`} />
        </div>
        <div>
          <label className={fieldLabel(darkMode)}>NIP</label>
          <input value={nip} onChange={(e) => setNip(e.target.value)} className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`} />
        </div>
        <div>
          <label className={fieldLabel(darkMode)}>Telepon</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`} />
        </div>
        <div>
          <label className={fieldLabel(darkMode)}>Bidang</label>
          <input value={department} onChange={(e) => setDepartment(e.target.value)} className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`} />
        </div>
        <div>
          <label className={fieldLabel(darkMode)}>Jabatan</label>
          <input value={position} onChange={(e) => setPosition(e.target.value)} className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`} />
        </div>
      </div>
      <div className="flex justify-end pt-2">
        <button onClick={save} disabled={busy}
          className="h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Simpan Profil
        </button>
      </div>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string; desc?: string; checked: boolean;
  onChange: (v: boolean) => void; darkMode: boolean;
}> = ({ label, desc, checked, onChange, darkMode }) => (
  <div className="flex items-start justify-between gap-3 py-2.5">
    <div className="min-w-0">
      <p className={`text-sm font-medium ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{label}</p>
      {desc && <p className={`text-[11px] mt-0.5 leading-relaxed ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{desc}</p>}
    </div>
    <button
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      className={`relative inline-flex shrink-0 h-5 w-9 rounded-full transition-colors duration-200 ${checked ? 'bg-indigo-600' : darkMode ? 'bg-slate-700' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 ${checked ? 'left-[18px]' : 'left-0.5'} w-4 h-4 rounded-full bg-white shadow transition-all`} />
    </button>
  </div>
);

const TabNotifications: React.FC<{ settings: UserSettings; onChange: (p: Partial<UserSettings>) => void }> = ({ settings, onChange }) => {
  const { darkMode } = useStore();
  const card = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const sep  = darkMode ? 'border-slate-700' : 'border-slate-100';

  const items: { key: keyof UserSettings; label: string; desc: string }[] = [
    { key: 'notif_email',         label: 'Email',                desc: 'Kirim notifikasi penting ke email Anda' },
    { key: 'notif_push',          label: 'Notifikasi Browser',   desc: 'Tampilkan notifikasi di browser/app' },
    { key: 'notif_approval',      label: 'Approval Knowledge',   desc: 'Saat knowledge Anda dipublish atau ditolak' },
    { key: 'notif_comment',       label: 'Komentar di Knowledge', desc: 'Saat seseorang berkomentar di knowledge yang Anda upload' },
    { key: 'notif_forum_reply',   label: 'Balasan Forum',         desc: 'Saat ada balasan untuk post forum Anda' },
    { key: 'notif_mention',       label: 'Mention',               desc: 'Saat seseorang menyebut nama Anda dengan @nama' },
    { key: 'notif_knowledge_new', label: 'Knowledge Baru',        desc: 'Notifikasi saat knowledge baru dipublikasikan' },
  ];

  return (
    <div className={`rounded-xl border p-5 ${card}`}>
      <p className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Preferensi Notifikasi</p>
      <p className={`text-xs mb-3 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Pilih jenis notifikasi yang ingin Anda terima.</p>
      <div className={`divide-y ${sep}`}>
        {items.map((item) => (
          <ToggleRow
            key={item.key}
            label={item.label}
            desc={item.desc}
            checked={(settings as any)[item.key] as boolean}
            onChange={(v) => onChange({ [item.key]: v } as Partial<UserSettings>)}
            darkMode={darkMode}
          />
        ))}
      </div>
    </div>
  );
};

const TabAI: React.FC<{ settings: UserSettings; onChange: (p: Partial<UserSettings>) => void }> = ({ settings, onChange }) => {
  const { darkMode } = useStore();
  const card = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const sep  = darkMode ? 'border-slate-700' : 'border-slate-100';
  const inp  = darkMode ? 'bg-slate-900/60 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';
  return (
    <div className={`rounded-xl border p-5 space-y-4 ${card}`}>
      <p className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-slate-900'}`}>AI & Rekomendasi</p>
      <div className={`divide-y ${sep}`}>
        <ToggleRow label="Aktifkan AI Assistant" desc="Tampilkan tombol & widget AI Assistant" checked={settings.ai_enable}      onChange={(v) => onChange({ ai_enable: v })}      darkMode={darkMode} />
        <ToggleRow label="Personalisasi AI"      desc="Sesuaikan rekomendasi berdasarkan riwayat aktivitas Anda" checked={settings.ai_personalize} onChange={(v) => onChange({ ai_personalize: v })} darkMode={darkMode} />
        <ToggleRow label="Simpan Riwayat Chat"   desc="Simpan riwayat percakapan AI agar dapat dilanjutkan" checked={settings.ai_save_history} onChange={(v) => onChange({ ai_save_history: v })} darkMode={darkMode} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        <div>
          <label className={fieldLabel(darkMode)}>Frekuensi Rekomendasi</label>
          <select value={settings.ai_recommendation} onChange={(e) => onChange({ ai_recommendation: e.target.value as UserSettings['ai_recommendation'] })}
            className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`}>
            <option value="off">Mati</option>
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
          </select>
        </div>
        <div>
          <label className={fieldLabel(darkMode)}>Bahasa AI</label>
          <select value={settings.ai_language} onChange={(e) => onChange({ ai_language: e.target.value as UserSettings['ai_language'] })}
            className={`mt-1 w-full h-10 px-3 rounded-lg border text-sm outline-none ${inp}`}>
            <option value="id">Bahasa Indonesia</option>
            <option value="en">English</option>
          </select>
        </div>
      </div>
    </div>
  );
};

const TabSecurity: React.FC<{ settings: UserSettings; onChange: (p: Partial<UserSettings>) => void; onOpenActivity: () => void }> = ({ settings, onChange, onOpenActivity }) => {
  const { darkMode, addToast } = useStore();
  const card = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const sep  = darkMode ? 'border-slate-700' : 'border-slate-100';
  const inp  = darkMode ? 'bg-slate-900/60 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';

  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (newPwd.length < 8) {
      addToast({ type: 'error', message: 'Password baru minimal 8 karakter' });
      return;
    }
    setBusy(true);
    try {
      await apiChangePassword(oldPwd, newPwd);
      addToast({ type: 'success', message: 'Password berhasil diubah' });
      setOldPwd(''); setNewPwd('');
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal mengubah password' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Change password */}
      <div className={`rounded-xl border p-5 space-y-3 ${card}`}>
        <p className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-slate-900'}`}>Ubah Password</p>
        <p className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Password baru harus minimal 8 karakter dan mengandung huruf + angka.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={fieldLabel(darkMode)}>Password Saat Ini</label>
            <div className="relative mt-1">
              <input type={showOld ? 'text' : 'password'} value={oldPwd} onChange={(e) => setOldPwd(e.target.value)}
                className={`w-full h-10 px-3 pr-9 rounded-lg border text-sm outline-none ${inp}`} />
              <button type="button" onClick={() => setShowOld((v) => !v)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {showOld ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <label className={fieldLabel(darkMode)}>Password Baru</label>
            <div className="relative mt-1">
              <input type={showNew ? 'text' : 'password'} value={newPwd} onChange={(e) => setNewPwd(e.target.value)}
                className={`w-full h-10 px-3 pr-9 rounded-lg border text-sm outline-none ${inp}`} />
              <button type="button" onClick={() => setShowNew((v) => !v)}
                className={`absolute right-2 top-1/2 -translate-y-1/2 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
        </div>
        <div className="flex justify-end pt-1">
          <button onClick={submit} disabled={busy || !oldPwd || !newPwd}
            className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-60">
            {busy ? <Loader2 size={12} className="animate-spin" /> : <KeyRound size={12} />}
            Ubah Password
          </button>
        </div>
      </div>

      {/* Security toggles */}
      <div className={`rounded-xl border p-5 ${card}`}>
        <p className={`text-sm font-bold mb-1 ${darkMode ? 'text-white' : 'text-slate-900'}`}>Pengaturan Keamanan</p>
        <p className={`text-xs mb-3 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>Atur kontrol keamanan akun Anda.</p>
        <div className={`divide-y ${sep}`}>
          <ToggleRow label="Notifikasi Login Baru" desc="Kirim email saat ada login dari perangkat baru" checked={settings.login_alert} onChange={(v) => onChange({ login_alert: v })} darkMode={darkMode} />
          <ToggleRow label="Two-Factor Authentication (2FA)" desc="Lapis keamanan ekstra dengan kode dari aplikasi authenticator (segera hadir)" checked={settings.two_factor_enabled} onChange={(v) => onChange({ two_factor_enabled: v })} darkMode={darkMode} />
        </div>
        <div className="mt-3">
          <label className={fieldLabel(darkMode)}>Timeout Sesi (menit)</label>
          <input type="number" min={5} max={1440} value={settings.session_timeout_min} onChange={(e) => onChange({ session_timeout_min: Number(e.target.value) || 60 })}
            className={`mt-1 w-full sm:w-40 h-10 px-3 rounded-lg border text-sm outline-none ${inp}`} />
        </div>
      </div>

      {/* Quick link to activity log */}
      <button onClick={onOpenActivity}
        className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-all ${card} hover:border-indigo-300 dark:hover:border-indigo-600/50`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center">
            <ActivityIcon size={16} className="text-indigo-600 dark:text-indigo-400" />
          </div>
          <div>
            <p className={`text-sm font-semibold ${darkMode ? 'text-slate-100' : 'text-slate-800'}`}>Log Aktivitas Akun</p>
            <p className={`text-[11px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>Lihat riwayat login, IP, perangkat, dan aktivitas akun</p>
          </div>
        </div>
        <ChevronRight size={16} className={darkMode ? 'text-slate-500' : 'text-slate-400'} />
      </button>

      <div className={`flex items-start gap-2 p-3 rounded-lg text-xs ${darkMode ? 'bg-amber-900/15 text-amber-400' : 'bg-amber-50 text-amber-700'}`}>
        <AlertCircle size={14} className="shrink-0 mt-0.5" />
        <p>Jika Anda lupa password, gunakan menu <strong>"Lupa Password"</strong> di halaman login.</p>
      </div>
    </div>
  );
};
