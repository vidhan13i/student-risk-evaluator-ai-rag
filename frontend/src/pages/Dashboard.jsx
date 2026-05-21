import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { studentApi, RISK_CONFIG, getBranchColor, CHART_THEME } from '../utils/api';
import {
  RiskBadge, Sparkline, StatCard, LoadingSpinner, ErrorState,
} from '../components/SharedComponents';

// ── Custom tooltip ────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={CHART_THEME.tooltip.contentStyle} className="px-3 py-2 shadow-xl">
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-semibold" style={{ color: p.color }}>
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}
        </p>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [riskFilter, setRiskFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('risk_score');
  const [sortDir, setSortDir] = useState('desc');
  const [activeTab, setActiveTab] = useState('overview');
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [dash, anal] = await Promise.all([
        studentApi.dashboard().then(r => r.data),
        studentApi.analytics().then(r => r.data),
      ]);
      setDashboard(dash);
      setAnalytics(anal);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await studentApi.refresh();
      await loadData();
    } catch (e) { console.error(e); }
    setRefreshing(false);
  };

  // ── Derived data ─────────────────────────────────────────────
  const branches = ['all', ...new Set(
    (dashboard?.students || []).map(s => s.branch).filter(Boolean)
  )];

  const filtered = (dashboard?.students || [])
    .filter(s => riskFilter === 'all' || s.risk_level === riskFilter)
    .filter(s => branchFilter === 'all' || s.branch === branchFilter)
    .filter(s => {
      if (!search) return true;
      const q = search.toLowerCase();
      return s.name.toLowerCase().includes(q) || s.student_id.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (typeof av === 'string') return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortDir === 'asc' ? av - bv : bv - av;
    });

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const trendData = (dashboard?.score_trend || []).map((v, i) => ({
    name: `Week ${i + 1}`, score: v,
  }));

  const riskPieData = dashboard ? [
    { name: 'High',   value: dashboard.risk_distribution.high,   color: '#f87171' },
    { name: 'Medium', value: dashboard.risk_distribution.medium, color: '#fbbf24' },
    { name: 'Low',    value: dashboard.risk_distribution.low,    color: '#4ade80' },
  ] : [];

  const branchData = analytics
    ? Object.entries(analytics.avg_score_by_branch || analytics.avg_score_by_course || {})
        .map(([branch, score]) => ({
          branch: branch.split(' ')[0],
          fullName: branch,
          score: Number(score.toFixed(1)),
          color: getBranchColor(branch),
        }))
    : [];

  const semesterData = analytics
    ? Object.entries(analytics.semester_distribution || {}).map(([sem, count]) => ({
        name: sem, count,
      }))
    : [];

  if (loading) return <LoadingSpinner message="Loading AI System…" sub="First load may take 30–60s" />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;

  const dist = dashboard?.risk_distribution || {};

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Faculty Dashboard</h1>
          <p className="text-slate-500 text-sm mt-1">
            AI-powered at-risk student detection · {dashboard?.total_students} students enrolled
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dashboard?.cached && (
            <span className="text-xs bg-slate-800 border border-slate-700 text-slate-500 px-2 py-1 rounded-lg">
              cached
            </span>
          )}
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn btn-ghost text-xs"
          >
            {refreshing ? '↺ Refreshing…' : '↺ Refresh'}
          </button>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Students" value={dashboard?.total_students} icon="👥" color="#818cf8" />
        <StatCard label="High Risk" value={dist.high}
          sub="need immediate action" icon="🚨" color="#f87171" />
        <StatCard label="Class Avg Score" value={`${dashboard?.class_avg_score}%`}
          sub="across all assessments" icon="📊" color="#4ade80" />
        <StatCard label="Avg Attendance" value={`${dashboard?.class_avg_attendance}%`}
          sub="all branches" icon="📅" color="#fbbf24" />
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 border-b" style={{ borderColor: 'var(--border)' }}>
        {['overview', 'students', 'analytics'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium capitalize transition-all ${
              activeTab === tab
                ? 'border-b-2 border-indigo-500 text-indigo-400'
                : 'text-slate-500 hover:text-slate-300'
            }`}>
            {tab}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Risk Donut */}
            <div className="rounded-xl p-5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Risk Distribution</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={55} outerRadius={82}
                    paddingAngle={3} dataKey="value">
                    {riskPieData.map((e, i) => <Cell key={i} fill={e.color} opacity={0.9} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: '#8b949e' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {riskPieData.map(r => (
                  <div key={r.name} className="text-center">
                    <div className="text-xl font-bold" style={{ color: r.color }}>{r.value}</div>
                    <div className="text-xs text-slate-500">{r.name}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Score Trend */}
            <div className="lg:col-span-2 rounded-xl p-5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Class Score Trend</h3>
              <ResponsiveContainer width="100%" height={230}>
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.grid} />
                  <XAxis dataKey="name" stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={2.5}
                    dot={{ fill: '#6366f1', r: 5, strokeWidth: 2, stroke: '#161b22' }}
                    activeDot={{ r: 7 }} name="Avg Score" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* High Risk Alert Banner */}
          {dist.high > 0 && (
            <div className="rounded-xl p-5"
              style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-red-400 font-semibold text-sm">🚨 High Risk Students — Immediate Action Required</span>
                <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30">
                  {dist.high} students
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(dashboard?.students || [])
                  .filter(s => s.risk_level === 'high')
                  .slice(0, 12)
                  .map(s => (
                    <button key={s.student_id}
                      onClick={() => navigate(`/student/${s.student_id}`)}
                      className="text-xs px-3 py-1.5 rounded-lg transition-all hover:-translate-y-0.5"
                      style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' }}>
                      {s.name} · <span className="font-mono">{s.risk_score?.toFixed(0)}</span>
                    </button>
                  ))}
                {dist.high > 12 && (
                  <span className="text-xs text-slate-500 self-center">+{dist.high - 12} more</span>
                )}
              </div>
            </div>
          )}

          {/* Branch scores + Semester dist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl p-5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Avg Score by Branch</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={branchData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.grid} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="branch" type="category" stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} width={75} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="score" radius={[0, 6, 6, 0]} name="Avg Score">
                    {branchData.map((e, i) => <Cell key={i} fill={e.color} opacity={0.85} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="rounded-xl p-5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Students by Semester</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={semesterData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.grid} />
                  <XAxis dataKey="name" stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <YAxis stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Students" opacity={0.85} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* ── STUDENTS TAB ── */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-wrap gap-2">
            <input type="text" placeholder="Search name or ID…"
              value={search} onChange={e => setSearch(e.target.value)}
              className="flex-1 min-w-48 px-3 py-2 rounded-lg text-sm text-slate-100 placeholder-slate-500
                focus:outline-none focus:ring-1 focus:ring-indigo-500"
              style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}
            />

            {/* Risk filter */}
            <div className="flex gap-1">
              {['all', 'high', 'medium', 'low'].map(lvl => (
                <button key={lvl} onClick={() => setRiskFilter(lvl)}
                  className={`px-3 py-2 text-xs rounded-lg capitalize transition-all font-medium ${
                    riskFilter === lvl
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/35'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  style={riskFilter !== lvl ? { background: 'var(--surface-3)', border: '1px solid var(--border)' } : {}}>
                  {lvl}
                </button>
              ))}
            </div>

            {/* Branch filter */}
            <select value={branchFilter} onChange={e => setBranchFilter(e.target.value)}
              className="px-3 py-2 rounded-lg text-xs text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}>
              {branches.map(b => (
                <option key={b} value={b} style={{ background: '#161b22' }}>
                  {b === 'all' ? 'All Branches' : b}
                </option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="rounded-xl overflow-hidden" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {[
                    { key: 'name', label: 'Student' },
                    { key: 'branch', label: 'Branch' },
                    { key: 'risk_level', label: 'Risk' },
                    { key: 'risk_score', label: 'Score' },
                    { key: 'attendance_pct', label: 'Attend' },
                    { key: 'predicted_grade', label: 'Pred. Grade' },
                    { key: null, label: 'Trend' },
                    { key: null, label: '' },
                  ].map(({ key, label }) => (
                    <th key={label}
                      onClick={() => key && toggleSort(key)}
                      className={`px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider
                        ${key ? 'cursor-pointer hover:text-slate-300' : ''}`}>
                      {label}
                      {sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => (
                  <tr key={s.student_id}
                    onClick={() => navigate(`/student/${s.student_id}`)}
                    className="table-row cursor-pointer"
                    style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">{s.name}</div>
                      <div className="text-slate-600 text-xs font-mono">{s.student_id}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: getBranchColor(s.branch) }} />
                        <span className="text-slate-400 text-xs">{s.branch?.split(' ')[0]}</span>
                      </div>
                      <div className="text-slate-600 text-xs mt-0.5">Sem {s.semester}</div>
                    </td>
                    <td className="px-4 py-3"><RiskBadge level={s.risk_level} /></td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold"
                        style={{ color: RISK_CONFIG[s.risk_level]?.color }}>
                        {s.risk_score?.toFixed(0)}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm"
                      style={{ color: s.attendance_pct < 60 ? '#f87171' : s.attendance_pct < 75 ? '#fbbf24' : '#4ade80' }}>
                      {s.attendance_pct?.toFixed(0)}%
                    </td>
                    <td className="px-4 py-3 font-mono text-sm text-slate-300">
                      {s.predicted_grade?.toFixed(0)}
                    </td>
                    <td className="px-4 py-3">
                      <Sparkline scores={s.scores} />
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">
                        View →
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2.5 text-xs text-slate-600"
              style={{ borderTop: '1px solid var(--border)' }}>
              Showing {filtered.length} of {dashboard?.total_students} students
            </div>
          </div>
        </div>
      )}

      {/* ── ANALYTICS TAB ── */}
      {activeTab === 'analytics' && analytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Attendance by risk */}
            <div className="rounded-xl p-5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
                Avg Attendance by Risk Level
              </h3>
              <div className="space-y-4">
                {Object.entries(analytics.avg_attendance_by_risk).map(([risk, val]) => (
                  <div key={risk}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="capitalize text-slate-300 font-medium">{risk} Risk</span>
                      <span className="font-mono" style={{ color: RISK_CONFIG[risk]?.color }}>{val}%</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-3)' }}>
                      <div className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${val}%`, background: RISK_CONFIG[risk]?.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Score trend bars */}
            <div className="rounded-xl p-5" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
                Class Score Trend (Weekly)
              </h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.grid} />
                  <XAxis dataKey="name" stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="score" fill="#6366f1" radius={[6,6,0,0]} name="Avg Score" opacity={0.85} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* High risk students list */}
          <div className="rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-red-400 uppercase tracking-wider mb-3">
              High Risk Students ({analytics.high_risk_students?.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {(analytics.high_risk_students || []).map(name => (
                <span key={name}
                  className="text-xs px-3 py-1.5 rounded-lg"
                  style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#fca5a5' }}>
                  {name}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
