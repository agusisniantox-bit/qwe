import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen, Users, Download, Star, ArrowUp, ArrowDown,
  FileText, Video, Lightbulb, Activity, ChevronRight,
  Bell, Cpu,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useStore } from '../store/useStore';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { apiDashboardSummary, type DashboardSummary } from '../api';
import { apiTopContributors, type Contributor } from '../api/users';
import { apiListKnowledge, type KnowledgeItem } from '../api/knowledge';

const TYPE_LABEL: Record<string, { name: string; color: string }> = {
  modul:         { name: 'Modul',         color: '#4f46e5' },
  sop:           { name: 'SOP',           color: '#06b6d4' },
  video:         { name: 'Video',         color: '#8b5cf6' },
  best_practice: { name: 'Best Practice', color: '#f59e0b' },
  inovasi:       { name: 'Inovasi',       color: '#10b981' },
  artikel:       { name: 'Artikel',       color: '#ef4444' },
  faq:           { name: 'FAQ',           color: '#0ea5e9' },
  template:      { name: 'Template',      color: '#a855f7' },
  presentasi:    { name: 'Presentasi',    color: '#14b8a6' },
};

/* ─── Animated counter ─── */
function useCounter(target: number, ms = 1200) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf: number;
    const start = performance.now();
    const tick  = (now: number) => {
      const t = Math.min((now - start) / ms, 1);
      setVal(Math.floor(t * target));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return val;
}

/* ─── Stat card ─── */
const StatCard: React.FC<{
  title: string; value: number; suffix?: string;
  change: number; icon: React.ElementType;
  iconBg: string; iconColor: string; accent: string;
  delay: number;
}> = ({ title, value, suffix = '', change, icon: Icon, iconBg, iconColor, accent, delay }) => {
  const count = useCounter(value);
  const up    = change >= 0;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35 }}
      className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 flex flex-col gap-3"
    >
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center shrink-0`}>
          <Icon size={17} className={iconColor} strokeWidth={2} />
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 dark:text-white">
          {count.toLocaleString()}{suffix}
        </p>
        <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${up ? 'text-emerald-600' : 'text-red-500'}`}>
          {up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
          {Math.abs(change)}% vs bulan lalu
        </div>
      </div>
      <div className={`h-0.5 rounded-full ${accent}`} />
    </motion.div>
  );
};

/* ─── Chart tooltip ─── */
const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-xs shadow-lg">
      <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {p.value.toLocaleString()}
        </p>
      ))}
    </div>
  );
};

/* ─── Page ─── */
export const Dashboard: React.FC = () => {
  const { darkMode, currentUser, unreadCount, setActivePage, toggleAiChat } = useStore();
  const unread = unreadCount;

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [trending, setTrending] = useState<KnowledgeItem[]>([]);
  const [contributors, setContributors] = useState<Contributor[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [s, t, c] = await Promise.all([
          apiDashboardSummary(),
          apiListKnowledge({ status: 'published', sort: 'views', limit: 5 }),
          apiTopContributors(),
        ]);
        if (!mounted) return;
        setSummary(s);
        setTrending(t.items);
        setContributors(c);
      } catch {
        /* ignore - empty UI fallback */
      }
    })();
    return () => { mounted = false; };
  }, []);

  const activityData = summary?.activity ?? [];
  const categoryData = Object.entries(summary?.typeCounts ?? {}).map(([k, v]) => ({
    name: TYPE_LABEL[k]?.name ?? k,
    value: v,
    color: TYPE_LABEL[k]?.color ?? '#94a3b8',
  }));

  const TYPE_ICON: Record<string, React.ElementType> = {
    modul: BookOpen, sop: FileText, video: Video,
    best_practice: Star, inovasi: Lightbulb,
    artikel: FileText, faq: Activity, template: FileText,
  };

  const TYPE_COLOR: Record<string, string> = {
    modul:         'from-indigo-500 to-indigo-600',
    sop:           'from-cyan-500   to-cyan-600',
    video:         'from-purple-500 to-purple-600',
    best_practice: 'from-amber-500  to-amber-600',
    inovasi:       'from-emerald-500 to-emerald-600',
  };

  const recent = (summary?.recent ?? []).map((r) => ({
    user: r.user, action: r.action, item: r.item, time: r.time,
    dot: 'bg-emerald-400',
  }));

  return (
    <div className="space-y-5">

      {/* ── Welcome banner ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-xl p-5"
        style={{ background: 'linear-gradient(135deg,#0f172a 0%,#1e1b4b 45%,#0c4a6e 100%)' }}
      >
        {/* Decorative blobs */}
        <div className="absolute top-0 right-0 w-48 h-48 rounded-full bg-indigo-500/10 blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-40 h-40 rounded-full bg-cyan-500/10 blur-2xl translate-y-1/2 pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-slate-400 text-xs mb-1">
              {format(new Date(), 'EEEE, dd MMMM yyyy', { locale: id })}
            </p>
            <h1 className="text-xl font-bold text-white">
              Selamat datang, {currentUser?.name?.split(',')[0]} 👋
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              KMS BPSDMD Sulawesi Utara — Dashboard Utama
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-white/10 text-white">
                📚 {(summary?.totals.knowledge ?? 0).toLocaleString('id-ID')} Knowledge Aktif
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-white/10 text-white">
                👥 {(summary?.totals.users ?? 0).toLocaleString('id-ID')} Pengguna
              </span>
              {unread > 0 && (
                <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-red-500/20 text-red-300">
                  🔔 {unread} notifikasi baru
                </span>
              )}
            </div>
          </div>

          <div className="flex gap-2 shrink-0">
            <button
              onClick={toggleAiChat}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-all"
            >
              <Cpu size={15} />AI Assistant
            </button>
            <button
              onClick={() => setActivePage('knowledge-all')}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-all border border-white/20"
            >
              <BookOpen size={15} />Knowledge
            </button>
          </div>
        </div>

        {/* Quick stats row — learning-free */}
        <div className="relative z-10 mt-4 pt-4 border-t border-white/10 grid grid-cols-4 gap-4">
          {[
            { label: 'Knowledge Aktif', value: (summary?.totals.knowledge ?? 0).toLocaleString('id-ID'), icon: FileText       },
            { label: 'Pengguna Aktif',  value: (summary?.totals.users ?? 0).toLocaleString('id-ID'),     icon: Users          },
            { label: 'Total Downloads', value: (summary?.totals.downloads ?? 0).toLocaleString('id-ID'), icon: Download       },
            { label: 'Poin Saya',       value: (currentUser?.points ?? 0).toLocaleString('id-ID'),       icon: Star           },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="text-center">
              <Icon size={13} className="text-slate-400 mx-auto mb-0.5" />
              <p className="text-base font-bold text-white">{value}</p>
              <p className="text-[10px] text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Knowledge"  value={summary?.totals.knowledge ?? 0}   change={0} icon={BookOpen}
          iconBg="bg-indigo-50 dark:bg-indigo-500/10" iconColor="text-indigo-600"
          accent="bg-gradient-to-r from-indigo-400 to-indigo-600" delay={0}
        />
        <StatCard
          title="Total Pengguna"   value={summary?.totals.users ?? 0}  change={0}  icon={Users}
          iconBg="bg-cyan-50 dark:bg-cyan-500/10"    iconColor="text-cyan-600"
          accent="bg-gradient-to-r from-cyan-400 to-cyan-600"   delay={0.08}
        />
        <StatCard
          title="Total Downloads"  value={summary?.totals.downloads ?? 0} change={0} icon={Download}
          iconBg="bg-purple-50 dark:bg-purple-500/10" iconColor="text-purple-600"
          accent="bg-gradient-to-r from-purple-400 to-purple-600" delay={0.16}
        />
        <StatCard
          title="Rating Rata-rata" value={Math.round((summary?.totals.avgRating ?? 0) * 10)}    suffix="/50"  change={0}  icon={Star}
          iconBg="bg-amber-50 dark:bg-amber-500/10"  iconColor="text-amber-600"
          accent="bg-gradient-to-r from-amber-400 to-amber-600"  delay={0.24}
        />
      </div>

      {/* ── Charts ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Area chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="xl:col-span-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-white">Aktivitas Knowledge</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Upload, download, dan views per bulan</p>
            </div>
            <select className="text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-slate-500 dark:text-slate-400 outline-none">
              <option>7 Bulan</option>
              <option>12 Bulan</option>
            </select>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={activityData} margin={{ top: 0, right: 4, left: -20, bottom: 0 }}>
              <defs>
                {[
                  { id: 'gViews',    c: '#4f46e5' },
                  { id: 'gDownload', c: '#06b6d4' },
                  { id: 'gUpload',   c: '#8b5cf6' },
                ].map(({ id: gid, c }) => (
                  <linearGradient key={gid} id={gid} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={c} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={c} stopOpacity={0}    />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#f1f5f9'} />
              <XAxis dataKey="m" tick={{ fontSize: 10, fill: darkMode ? '#64748b' : '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis                tick={{ fontSize: 10, fill: darkMode ? '#64748b' : '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="views"    stroke="#4f46e5" strokeWidth={1.5} fill="url(#gViews)"    name="Views"    />
              <Area type="monotone" dataKey="download" stroke="#06b6d4" strokeWidth={1.5} fill="url(#gDownload)" name="Download" />
              <Area type="monotone" dataKey="upload"   stroke="#8b5cf6" strokeWidth={1.5} fill="url(#gUpload)"   name="Upload"   />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Pie chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5"
        >
          <p className="text-sm font-semibold text-slate-800 dark:text-white mb-0.5">Distribusi Kategori</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mb-3">Total {(summary?.totals.knowledge ?? 0).toLocaleString('id-ID')} dokumen</p>
          <ResponsiveContainer width="100%" height={150}>
            <PieChart>
              <Pie data={categoryData} cx="50%" cy="50%" innerRadius={46} outerRadius={62} paddingAngle={2} dataKey="value">
                {categoryData.map((c, i) => <Cell key={i} fill={c.color} />)}
              </Pie>
              <Tooltip formatter={(v) => [`${v} dok`, '']} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {categoryData.slice(0, 4).map(c => (
              <div key={c.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.color }} />
                  <span className="text-xs text-slate-500 dark:text-slate-400">{c.name}</span>
                </div>
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* ── Bottom row ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Trending knowledge */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="xl:col-span-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-700">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-white">🔥 Trending Knowledge</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Paling banyak diakses minggu ini</p>
            </div>
            <button
              onClick={() => setActivePage('knowledge-all')}
              className="flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Lihat semua <ChevronRight size={13} />
            </button>
          </div>

          <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
            {trending.map((item, i) => {
              const Icon = TYPE_ICON[item.type] ?? FileText;
              const grad = TYPE_COLOR[item.type] ?? 'from-slate-400 to-slate-600';
              const ranks = ['🥇', '🥈', '🥉'];
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-all cursor-pointer"
                >
                  <span className="text-base w-5 text-center shrink-0">
                    {i < 3 ? ranks[i] : <span className="text-xs font-bold text-slate-300">{i + 1}</span>}
                  </span>
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${grad} flex items-center justify-center text-white shrink-0`}>
                    <Icon size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">{item.category}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{item.views.toLocaleString()}</p>
                    <p className="text-[10px] text-slate-400">views</p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Star size={11} className="text-amber-400 fill-amber-400" />
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{item.rating}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Right column */}
        <div className="space-y-4">

          {/* Top Contributors — replaces Learning Progress */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-800 dark:text-white">🏆 Top Kontributor</p>
              <button onClick={() => setActivePage('users')} className="text-indigo-500">
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
              {contributors.length === 0 && (
                <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-6">Belum ada kontributor.</p>
              )}
              {contributors.map((c, i) => (
                <div key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className={`text-sm font-bold w-4 shrink-0 ${
                    i === 0 ? 'text-amber-500' : i === 1 ? 'text-slate-400' : i === 2 ? 'text-amber-700' : 'text-slate-300'
                  }`}>
                    {i + 1}
                  </span>
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {c.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {c.name.split(' ').slice(0, 3).join(' ')}
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">{c.position ?? c.role}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{c.docs} dok</p>
                    <p className="text-[10px] text-slate-400">{c.points.toLocaleString('id-ID')} pts</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Recent activity */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
              <p className="text-sm font-semibold text-slate-800 dark:text-white">⚡ Aktivitas Terbaru</p>
            </div>
            <div className="p-4 space-y-3">
              {recent.length === 0 && (
                <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-4">Belum ada aktivitas.</p>
              )}
              {recent.map((r, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className={`w-2 h-2 rounded-full ${r.dot} mt-1.5 shrink-0`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <span className="font-semibold">{r.user.split(' ')[0]}</span>
                      {' '}{r.action}{' '}
                      <span className="font-medium">{r.item}</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{r.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Announcement banner ── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl px-5 py-4"
        style={{ background: 'linear-gradient(135deg,#1e1b4b,#312e81)' }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
            <Bell size={18} className="text-amber-400" />
          </div>
          <div>
            <p className="text-white font-semibold text-sm">
              📢 Pengumuman — Knowledge Sharing BPSDMD SULUT 2024
            </p>
            <p className="text-slate-400 text-xs mt-0.5">
              Unggah best practice dan inovasi daerah Anda sebelum 30 April 2024. Dapatkan poin ekstra!
            </p>
          </div>
        </div>
        <button
          onClick={() => setActivePage('knowledge-all')}
          className="shrink-0 px-4 py-2 rounded-lg bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/20 transition-all"
        >
          Upload Knowledge →
        </button>
      </motion.div>

    </div>
  );
};
