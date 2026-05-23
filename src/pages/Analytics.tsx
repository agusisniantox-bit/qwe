import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Users, Download, Eye, Star, ArrowUp, ArrowDown } from 'lucide-react';
import { useStore } from '../store/useStore';
import { apiAnalytics, apiDashboardSummary, type AnalyticsData, type DashboardSummary } from '../api';
import { apiListKnowledge, type KnowledgeItem } from '../api/knowledge';

const DEPT_PALETTE = ['#4f46e5', '#06b6d4', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#0ea5e9'];

const Tip = ({ active, payload, label }: any) => {
  const { darkMode } = useStore();
  if (!active || !payload?.length) return null;
  return (
    <div className={`border rounded-lg p-2.5 text-xs shadow-lg ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'}`}>
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p: any) => <p key={p.name} style={{ color: p.color }}>{p.name}: {p.value}</p>)}
    </div>
  );
};

export const Analytics: React.FC = () => {
  const { darkMode } = useStore();
  const [range, setRange] = useState('7months');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [top, setTop] = useState<KnowledgeItem[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [a, s, t] = await Promise.all([
          apiAnalytics(),
          apiDashboardSummary(),
          apiListKnowledge({ status: 'published', sort: 'views', limit: 5 }),
        ]);
        if (!mounted) return;
        setData(a); setSummary(s); setTop(t.items);
      } catch { /* ignore */ }
    })();
    return () => { mounted = false; };
  }, []);

  const MONTHLY = data?.monthly ?? [];
  const DEPT_DATA = (data?.department ?? []).map((d, i) => ({ name: d.name, value: d.value, color: DEPT_PALETTE[i % DEPT_PALETTE.length] }));

  const card  = darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const head  = darkMode ? 'text-white'     : 'text-slate-900';
  const sub   = darkMode ? 'text-slate-500' : 'text-slate-400';

  const avg = summary?.totals.avgRating ?? 0;
  const kpis = [
    { label: 'Total Knowledge',  val: (summary?.totals.knowledge ?? 0).toLocaleString('id-ID'), change: 0, up: true,  icon: Eye,        accent: 'text-indigo-500', bg: 'bg-indigo-50 dark:bg-indigo-500/10' },
    { label: 'Total Pengguna',   val: (summary?.totals.users ?? 0).toLocaleString('id-ID'),     change: 0, up: true,  icon: Users,      accent: 'text-cyan-500',   bg: 'bg-cyan-50 dark:bg-cyan-500/10'   },
    { label: 'Total Downloads',  val: (summary?.totals.downloads ?? 0).toLocaleString('id-ID'), change: 0, up: true,  icon: Download,   accent: 'text-purple-500', bg: 'bg-purple-50 dark:bg-purple-500/10' },
    { label: 'Avg Rating',       val: avg ? `${avg.toFixed(1)}/5` : '—',                         change: 0, up: true,  icon: Star,       accent: 'text-amber-500',  bg: 'bg-amber-50 dark:bg-amber-500/10' },
  ];

  return (
    <div className="space-y-5">
      {/* header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-lg font-bold ${head}`}>Analytics & Reporting</h1>
          <p className={`text-xs mt-0.5 ${muted}`}>Insight mendalam tentang performa knowledge dan aktivitas pengguna</p>
        </div>
        <div className="flex items-center gap-2">
          <select value={range} onChange={e => setRange(e.target.value)}
            className={`h-9 px-2.5 rounded-lg border text-xs outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-white border-slate-200 text-slate-600'}`}>
            <option value="7months">7 Bulan Terakhir</option>
            <option value="12months">12 Bulan</option>
          </select>
          <button className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-2 transition-all">
            <Download size={13} />Export
          </button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => {
          const Icon = k.icon;
          return (
            <motion.div key={k.label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              className={`rounded-xl border p-4 ${card}`}>
              <div className="flex items-start justify-between mb-3">
                <p className={`text-[11px] font-medium leading-snug ${muted}`}>{k.label}</p>
                <div className={`w-8 h-8 rounded-lg ${k.bg} flex items-center justify-center shrink-0`}>
                  <Icon size={15} className={k.accent} />
                </div>
              </div>
              <p className={`text-2xl font-bold ${head}`}>{k.val}</p>
              <div className={`flex items-center gap-1 mt-1 text-xs font-medium ${k.up ? 'text-emerald-500' : 'text-red-500'}`}>
                {k.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                {k.change}% vs bulan lalu
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className={`xl:col-span-2 rounded-xl border p-5 ${card}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className={`text-sm font-semibold ${head}`}>Tren Aktivitas Platform</p>
              <p className={`text-xs mt-0.5 ${sub}`}>Knowledge, Pengguna, dan Downloads</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <AreaChart data={MONTHLY} margin={{ top: 0, right: 4, left: -20, bottom: 0 }}>
              <defs>
                {[{id:'ak',c:'#4f46e5'},{id:'au',c:'#06b6d4'},{id:'ad',c:'#8b5cf6'}].map(({id: gid, c}) => (
                  <linearGradient key={gid} id={gid} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={c} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={c} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#f1f5f9'} />
              <XAxis dataKey="m" tick={{ fontSize: 10, fill: darkMode ? '#64748b' : '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis             tick={{ fontSize: 10, fill: darkMode ? '#64748b' : '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip content={<Tip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area type="monotone" dataKey="knowledge" stroke="#4f46e5" strokeWidth={1.5} fill="url(#ak)" name="Knowledge" />
              <Area type="monotone" dataKey="users"     stroke="#06b6d4" strokeWidth={1.5} fill="url(#au)" name="Pengguna"  />
              <Area type="monotone" dataKey="downloads" stroke="#8b5cf6" strokeWidth={1.5} fill="url(#ad)" name="Downloads" />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
          className={`rounded-xl border p-5 ${card}`}>
          <p className={`text-sm font-semibold mb-0.5 ${head}`}>Knowledge per Bidang</p>
          <p className={`text-xs mb-3 ${sub}`}>Distribusi kontribusi</p>
          <ResponsiveContainer width="100%" height={155}>
            <PieChart>
              <Pie data={DEPT_DATA} cx="50%" cy="50%" innerRadius={44} outerRadius={62} paddingAngle={2} dataKey="value">
                {DEPT_DATA.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip formatter={v => [`${v} dok`, '']} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {DEPT_DATA.map(d => (
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
                  <span className={`text-[11px] ${muted}`}>{d.name}</span>
                </div>
                <span className={`text-[11px] font-semibold ${head}`}>{d.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Row 2: Type distribution */}
      <div className={`rounded-xl border p-5 ${card}`}>
        <p className={`text-sm font-semibold mb-0.5 ${head}`}>Distribusi Jenis Knowledge</p>
        <p className={`text-xs mb-4 ${sub}`}>Jumlah dokumen per jenis</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data?.typeDist ?? []} barCategoryGap="35%" margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#f1f5f9'} />
            <XAxis dataKey="type" tick={{ fontSize: 10, fill: darkMode ? '#64748b' : '#94a3b8' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: darkMode ? '#64748b' : '#94a3b8' }} axisLine={false} tickLine={false} />
            <Tooltip content={<Tip />} />
            <Bar dataKey="c" name="Jumlah" fill="#4f46e5" radius={[4,4,0,0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Table */}
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
        className={`rounded-xl border overflow-hidden ${card}`}>
        <div className={`flex items-center justify-between px-5 py-3.5 border-b ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
          <div>
            <p className={`text-sm font-semibold ${head}`}>Top Knowledge Performer</p>
            <p className={`text-xs mt-0.5 ${sub}`}>Knowledge dengan performa terbaik</p>
          </div>

        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className={`${darkMode ? 'bg-slate-700/40 text-slate-500' : 'bg-slate-50 text-slate-400'}`}>
                {['#','Knowledge','Kategori','Views','Downloads','Rating','Engagement'].map(h => (
                  <th key={h} className={`px-4 py-2.5 text-left font-semibold uppercase tracking-wider text-[10px] ${h==='Views'||h==='Downloads'||h==='Rating'||h==='Engagement' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y ${darkMode ? 'divide-slate-700/50' : 'divide-slate-50'}`}>
              {top.length === 0 && (
                <tr><td colSpan={7} className={`px-4 py-6 text-center ${muted}`}>Belum ada data.</td></tr>
              )}
              {top.map((item, i) => {
                const eng = item.views > 0 ? Math.round((item.downloads / item.views) * 100) : 0;
                return (
                  <tr key={item.id} className={`transition-all ${darkMode ? 'hover:bg-slate-700/30' : 'hover:bg-slate-50'}`}>
                    <td className="px-4 py-3">
                      <span className={`font-bold text-sm ${i===0?'text-amber-500':i===1?'text-slate-400':i===2?'text-amber-700':darkMode?'text-slate-600':'text-slate-300'}`}>{i+1}</span>
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <p className={`font-semibold truncate ${head}`}>{item.title}</p>
                      <p className={sub}>{(item.author ?? '').split(',')[0]}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${darkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-600'}`}>{item.category ?? '-'}</span>
                    </td>
                    <td className={`px-4 py-3 text-right font-semibold ${head}`}>{item.views.toLocaleString('id-ID')}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${head}`}>{item.downloads.toLocaleString('id-ID')}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="flex items-center justify-end gap-0.5">
                        <Star size={11} className="text-amber-400 fill-amber-400" />
                        <span className={`font-semibold ${head}`}>{item.rating ? item.rating.toFixed(1) : '—'}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className={`h-1.5 w-16 rounded-full ${darkMode ? 'bg-slate-700' : 'bg-slate-100'}`}>
                          <div className="h-1.5 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500"
                            style={{ width: `${Math.min(100, eng * 3)}%` }} />
                        </div>
                        <span className={sub}>{eng}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
};
