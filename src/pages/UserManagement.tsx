import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users, Search, Plus, Edit, Trash2,
  CheckCircle, XCircle, Star, X, Loader2, Clock, ShieldCheck,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import type { User, UserRole } from '../api/auth';
import {
  apiListUsers, apiListPendingUsers, apiApproveUser, apiRejectUser,
  apiCreateUser, apiUpdateUser, apiDeleteUser,
} from '../api/users';
import { ApiError } from '../api/client';

const ROLE_CFG: Record<UserRole, { label: string; color: string; bg: string; grad: string }> = {
  super_admin: { label: 'Super Admin',   color: 'text-red-700',     bg: 'bg-red-100 dark:bg-red-900/30 dark:text-red-400',       grad: 'from-red-500 to-red-600'     },
  admin:       { label: 'Administrator', color: 'text-indigo-700',  bg: 'bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400', grad: 'from-indigo-500 to-indigo-600' },
  widyaiswara: { label: 'Widyaiswara',   color: 'text-purple-700',  bg: 'bg-purple-100 dark:bg-purple-900/30 dark:text-purple-400', grad: 'from-purple-500 to-purple-600' },
  pegawai:     { label: 'Pegawai',       color: 'text-blue-700',    bg: 'bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400',     grad: 'from-blue-500 to-blue-600'   },
  reviewer:    { label: 'Reviewer',      color: 'text-amber-700',   bg: 'bg-amber-100 dark:bg-amber-900/30 dark:text-amber-400',  grad: 'from-amber-500 to-amber-600' },
  pimpinan:    { label: 'Pimpinan',      color: 'text-emerald-700', bg: 'bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400',grad:'from-emerald-500 to-emerald-600'},
  guest:       { label: 'Tamu',          color: 'text-slate-700',   bg: 'bg-slate-100 dark:bg-slate-700 dark:text-slate-400',     grad: 'from-slate-400 to-slate-600' },
};

const fmt = (s?: string | null) => s ? new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const initials = (name: string) => name.split(' ').slice(0, 2).map((n) => n.charAt(0)).join('').toUpperCase();

export const UserManagement: React.FC = () => {
  const { darkMode, addToast, currentUser } = useStore();
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

  const [tab, setTab] = useState<'all' | 'pending'>('all');
  const [users, setUsers] = useState<User[]>([]);
  const [pending, setPending] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [roleFlt, setRoleFlt] = useState<string>('all');
  const [statFlt, setStatFlt] = useState<string>('all');
  const [selected, setSelected] = useState<User | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, p] = await Promise.all([
        apiListUsers({ q: query || undefined, role: roleFlt !== 'all' ? roleFlt : undefined, status: statFlt !== 'all' ? statFlt : undefined, limit: 200 }),
        isAdmin ? apiListPendingUsers().catch(() => []) : Promise.resolve([]),
      ]);
      setUsers(a.users);
      setPending(p);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memuat pengguna' });
    } finally {
      setLoading(false);
    }
  }, [query, roleFlt, statFlt, isAdmin, addToast]);

  useEffect(() => { void load(); }, [load]);

  const approve = async (u: User) => {
    try {
      await apiApproveUser(u.id);
      addToast({ type: 'success', message: `Akun ${u.name} disetujui` });
      void load();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menyetujui akun' });
    }
  };

  const reject = async (u: User) => {
    const reason = prompt(`Alasan menolak akun ${u.name}:`);
    if (!reason) return;
    try {
      await apiRejectUser(u.id, reason);
      addToast({ type: 'info', message: `Akun ${u.name} ditolak` });
      void load();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menolak akun' });
    }
  };

  const remove = async (u: User) => {
    if (!confirm(`Hapus akun ${u.name}?`)) return;
    try {
      await apiDeleteUser(u.id);
      addToast({ type: 'success', message: 'Akun dihapus' });
      void load();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menghapus' });
    }
  };

  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const inp   = darkMode ? 'bg-slate-700/60 border-slate-600 text-slate-200 placeholder:text-slate-500' : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const head  = darkMode ? 'text-white'     : 'text-slate-900';
  const sub   = darkMode ? 'text-slate-500' : 'text-slate-400';

  const list = tab === 'pending' ? pending : users;
  const roleCounts = (Object.keys(ROLE_CFG) as UserRole[]).map((r) => ({
    role: r,
    count: users.filter((u) => u.role === r).length,
  })).filter((x) => x.count > 0);

  return (
    <div className="space-y-4">
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-lg font-bold ${head}`}>Manajemen User</h1>
          <p className={`text-xs mt-0.5 ${muted}`}>Kelola akses, role, persetujuan registrasi, dan permissions pengguna sistem</p>
        </div>
        {isAdmin && (
          <button onClick={() => setAddOpen(true)}
            className="flex items-center gap-2 h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-all">
            <Plus size={13} />Tambah User
          </button>
        )}
      </div>

      {/* tabs */}
      <div className={`inline-flex rounded-lg border p-1 ${card}`}>
        <button onClick={() => setTab('all')}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === 'all' ? 'bg-indigo-600 text-white' : muted}`}>
          <Users size={12} className="inline-block mr-1" />Semua ({users.length})
        </button>
        {isAdmin && (
          <button onClick={() => setTab('pending')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 ${tab === 'pending' ? 'bg-amber-600 text-white' : muted}`}>
            <Clock size={12} />Pending Approval
            {pending.length > 0 && (
              <span className={`text-[10px] px-1.5 rounded-full ${tab === 'pending' ? 'bg-white/20' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'}`}>{pending.length}</span>
            )}
          </button>
        )}
      </div>

      {/* role stat pills */}
      {tab === 'all' && roleCounts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {roleCounts.map(({ role, count }) => (
            <button key={role} onClick={() => setRoleFlt(roleFlt === role ? 'all' : role)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${roleFlt === role ? `bg-gradient-to-r ${ROLE_CFG[role].grad} text-white border-transparent` : darkMode ? 'border-slate-700 text-slate-400 hover:border-slate-600 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>
              <span>{ROLE_CFG[role].label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${roleFlt === role ? 'bg-white/20 text-white' : darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>{count}</span>
            </button>
          ))}
        </div>
      )}

      {/* search & filter */}
      {tab === 'all' && (
        <div className={`flex flex-col sm:flex-row gap-2 p-3 rounded-xl border ${card}`}>
          <div className={`flex-1 flex items-center gap-2 h-9 px-3 rounded-lg border text-xs ${inp}`}>
            <Search size={13} className={muted} />
            <input className="flex-1 bg-transparent outline-none" placeholder="Cari pengguna..." value={query} onChange={(e) => setQuery(e.target.value)} />
            {query && <button onClick={() => setQuery('')}><X size={12} className={muted} /></button>}
          </div>
          <select value={statFlt} onChange={(e) => setStatFlt(e.target.value)}
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${inp}`}>
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Tidak Aktif</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      )}

      {/* table */}
      <div className={`rounded-xl border overflow-hidden ${card}`}>
        {loading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 size={22} className="animate-spin text-indigo-500" />
          </div>
        ) : list.length === 0 ? (
          <div className={`flex flex-col items-center py-14 ${muted}`}>
            <Users size={36} className="mb-3" />
            <p className="text-sm">{tab === 'pending' ? 'Tidak ada akun yang menunggu persetujuan' : 'Tidak ada pengguna ditemukan'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className={`${darkMode ? 'bg-slate-700/40 text-slate-500' : 'bg-slate-50 text-slate-400'}`}>
                  {(tab === 'pending'
                    ? ['Pengguna', 'Bidang', 'Posisi', 'Daftar Pada', 'Aksi']
                    : ['Pengguna', 'Role', 'Bidang', 'Poin', 'Status', 'Login Terakhir', 'Aksi']
                  ).map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-[10px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? 'divide-slate-700/50' : 'divide-slate-50'}`}>
                {list.map((u, i) => {
                  const role = ROLE_CFG[u.role] ?? ROLE_CFG.guest;
                  return (
                    <motion.tr key={u.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}
                      onClick={() => setSelected(u)}
                      className={`cursor-pointer transition-all ${darkMode ? 'hover:bg-slate-700/30' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${role.grad} flex items-center justify-center text-white font-bold text-sm shrink-0`}>{initials(u.name)}</div>
                          <div className="min-w-0">
                            <p className={`font-semibold truncate ${head}`}>{u.name}</p>
                            <p className={sub}>{u.email}</p>
                          </div>
                        </div>
                      </td>
                      {tab === 'pending' ? (
                        <>
                          <td className="px-4 py-3"><p className={muted}>{u.department ?? '-'}</p></td>
                          <td className="px-4 py-3"><p className={muted}>{u.position ?? '-'}</p></td>
                          <td className={`px-4 py-3 ${sub}`}>{fmt(u.joinedAt)}</td>
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              <button onClick={() => void approve(u)}
                                className="h-7 px-3 rounded-md text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1">
                                <CheckCircle size={11} />Approve
                              </button>
                              <button onClick={() => void reject(u)}
                                className="h-7 px-3 rounded-md text-[11px] font-semibold border border-red-300 dark:border-red-700 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-1">
                                <XCircle size={11} />Tolak
                              </button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3">
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${role.bg} ${role.color}`}>{role.label}</span>
                          </td>
                          <td className="px-4 py-3">
                            <p className={muted}>{u.department ?? '-'}</p>
                            <p className={sub}>{u.position ?? '-'}</p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              <Star size={10} className="text-amber-400 fill-amber-400" />
                              <span className={`font-bold ${head}`}>{u.points.toLocaleString('id-ID')}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              u.status === 'active' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
                              : u.status === 'pending' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                              : u.status === 'rejected' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                              : darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {u.status === 'active' ? 'Aktif' : u.status === 'pending' ? 'Pending' : u.status === 'rejected' ? 'Rejected' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className={`px-4 py-3 ${sub}`}>{fmt(u.lastLogin)}</td>
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              {isAdmin && (
                                <>
                                  <button onClick={() => setSelected(u)} title="Edit"
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'text-slate-500 hover:bg-slate-700 hover:text-slate-300' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'}`}>
                                    <Edit size={12} />
                                  </button>
                                  <button onClick={() => void remove(u)} title="Hapus"
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'text-slate-500 hover:bg-red-900/20 hover:text-red-400' : 'text-slate-400 hover:bg-red-50 hover:text-red-500'}`}>
                                    <Trash2 size={12} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <EditModal user={selected} onClose={() => setSelected(null)} onSaved={() => { setSelected(null); void load(); }} canEdit={isAdmin} />
      )}
      {addOpen && (
        <AddModal onClose={() => setAddOpen(false)} onCreated={() => { setAddOpen(false); void load(); }} />
      )}
    </div>
  );
};

/* ───────── Modals ───────── */

const EditModal: React.FC<{ user: User; onClose: () => void; onSaved: () => void; canEdit: boolean }> = ({ user, onClose, onSaved, canEdit }) => {
  const { darkMode, addToast } = useStore();
  const [name, setName] = useState(user.name);
  const [department, setDepartment] = useState(user.department ?? '');
  const [position, setPosition] = useState(user.position ?? '');
  const [phone, setPhone] = useState(user.phone ?? '');
  const [role, setRole] = useState<UserRole>(user.role);
  const [status, setStatus] = useState(user.status);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await apiUpdateUser(user.id, { name, department, position, phone, role, status });
      addToast({ type: 'success', message: 'User diperbarui' });
      onSaved();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal memperbarui' });
    } finally {
      setBusy(false);
    }
  };

  const card = darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200';
  const inp  = darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';
  const lbl  = darkMode ? 'text-slate-400' : 'text-slate-600';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border shadow-2xl ${card}`}>
        <div className={`flex items-center justify-between p-5 border-b ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <p className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-900'}`}>Detail Pengguna</p>
          <button onClick={onClose} className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={15} /></button>
        </div>
        <div className="p-5 space-y-3">
          <div className="text-center mb-2">
            <div className={`w-14 h-14 rounded-2xl mx-auto mb-3 bg-gradient-to-br ${ROLE_CFG[user.role].grad} flex items-center justify-center text-white text-lg font-bold shadow-lg`}>{initials(user.name)}</div>
            <p className={`text-xs ${lbl}`}>{user.email}</p>
            <p className={`text-[11px] mt-0.5 ${lbl}`}>Bergabung: {fmt(user.joinedAt)} · {user.points.toLocaleString('id-ID')} poin · {user.docsCount ?? 0} dokumen</p>
          </div>
          {canEdit ? (
            <>
              <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Nama</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Role</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                    {Object.entries(ROLE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select></div>
                <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Status</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value as User['status'])} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                    <option value="active">Aktif</option>
                    <option value="inactive">Tidak Aktif</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                  </select></div>
              </div>
              <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Bidang</label>
                <input value={department} onChange={(e) => setDepartment(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} /></div>
              <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Jabatan</label>
                <input value={position} onChange={(e) => setPosition(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} /></div>
              <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Telepon</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} /></div>
              <div className="flex gap-2 pt-1">
                <button onClick={onClose} className={`flex-1 h-9 rounded-lg border text-xs font-semibold ${darkMode ? 'border-slate-700 text-slate-400' : 'border-slate-200 text-slate-600'}`}>Batal</button>
                <button onClick={submit} disabled={busy} className="flex-1 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5">
                  {busy ? <Loader2 size={12} className="animate-spin" /> : <ShieldCheck size={12} />}
                  Simpan
                </button>
              </div>
            </>
          ) : (
            <div className={`text-xs ${lbl}`}>Hanya admin yang dapat mengubah data pengguna.</div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

const AddModal: React.FC<{ onClose: () => void; onCreated: () => void }> = ({ onClose, onCreated }) => {
  const { darkMode, addToast } = useStore();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'pegawai' as UserRole, department: '', position: '', nip: '', phone: '', status: 'active' });
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!form.name || !form.email || form.password.length < 8) {
      addToast({ type: 'error', message: 'Nama, email wajib & password minimal 8 karakter' });
      return;
    }
    setBusy(true);
    try {
      await apiCreateUser(form);
      addToast({ type: 'success', message: 'User berhasil ditambahkan' });
      onCreated();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof ApiError ? err.message : 'Gagal menambahkan' });
    } finally {
      setBusy(false);
    }
  };

  const card = darkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200';
  const inp  = darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800';
  const lbl  = darkMode ? 'text-slate-400' : 'text-slate-600';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.95, y: 12 }} animate={{ scale: 1, y: 0 }} onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-2xl border shadow-2xl ${card}`}>
        <div className={`flex items-center justify-between p-5 border-b ${darkMode ? 'border-slate-700' : 'border-slate-200'}`}>
          <p className={`font-bold text-sm ${darkMode ? 'text-white' : 'text-slate-900'}`}>Tambah Pengguna Baru</p>
          <button onClick={onClose} className={`w-7 h-7 rounded-lg flex items-center justify-center ${darkMode ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'}`}><X size={15} /></button>
        </div>
        <div className="p-5 space-y-3">
          {([
            ['name', 'Nama Lengkap', 'Dr. Nama Lengkap, M.Pd', 'text'],
            ['email', 'Email', 'email@bpsdmd.go.id', 'email'],
            ['password', 'Password (min. 8)', '••••••••', 'password'],
            ['nip', 'NIP/NIK', '19901215 201003 1 002', 'text'],
            ['phone', 'Telepon', '+62 ...', 'text'],
            ['department', 'Bidang', 'Bid. Kompetensi', 'text'],
            ['position', 'Jabatan', 'Kepala Bidang', 'text'],
          ] as const).map(([k, l, p, t]) => (
            <div key={k}>
              <label className={`text-xs font-semibold block mb-1 ${lbl}`}>{l}</label>
              <input value={(form as Record<string, string>)[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                type={t} placeholder={p} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`} />
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                {Object.entries(ROLE_CFG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select></div>
            <div><label className={`text-xs font-semibold block mb-1 ${lbl}`}>Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={`w-full h-9 px-3 rounded-lg border text-xs outline-none ${inp}`}>
                <option value="active">Aktif (langsung)</option>
                <option value="pending">Pending</option>
              </select></div>
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className={`flex-1 h-9 rounded-lg border text-xs font-semibold ${darkMode ? 'border-slate-700 text-slate-400' : 'border-slate-200 text-slate-600'}`}>Batal</button>
            <button onClick={submit} disabled={busy} className="flex-1 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5">
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
              Tambah User
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
