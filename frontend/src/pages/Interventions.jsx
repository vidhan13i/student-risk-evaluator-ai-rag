import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { studentApi, RISK_CONFIG, getBranchColor, CHART_THEME } from '../utils/api';
import { RiskBadge, LoadingSpinner, ErrorState, StatCard } from '../components/SharedComponents';

const ACTIONS_MAP = {
  high: [
    { step: 1, title: 'Immediate Counsellor Session', desc: 'Book within 24–48 hours', icon: '🧠', urgency: 'critical' },
    { step: 2, title: 'Assign Faculty Mentor', desc: 'Weekly 1-on-1 meetings for 4 weeks', icon: '👨‍🏫', urgency: 'high' },
    { step: 3, title: 'Parent / Guardian Letter', desc: 'Formal notification this week', icon: '📬', urgency: 'high' },
    { step: 4, title: 'Welfare Office Referral', desc: 'Flag within 24 hours', icon: '🏛', urgency: 'high' },
    { step: 5, title: 'Peer Tutoring', desc: 'Bottom 2 subjects immediately', icon: '👥', urgency: 'medium' },
    { step: 6, title: 'Academic Recovery Plan', desc: 'Draft within 5 days', icon: '📋', urgency: 'medium' },
  ],
  medium: [
    { step: 1, title: 'Faculty Check-In Email', desc: 'Within 48 hours', icon: '📧', urgency: 'high' },
    { step: 2, title: 'Study Skills Workshop', desc: 'Enrol in next cohort', icon: '📚', urgency: 'medium' },
    { step: 3, title: 'Peer Study Group', desc: '2 weakest subjects', icon: '👥', urgency: 'medium' },
    { step: 4, title: 'Advisor Meeting', desc: 'Within 1 week', icon: '🤝', urgency: 'medium' },
    { step: 5, title: 'Progress Dashboard', desc: 'Enable student view', icon: '📊', urgency: 'low' },
  ],
  low: [
    { step: 1, title: 'Automated Resources Email', desc: 'Send study link bundle', icon: '📩', urgency: 'low' },
    { step: 2, title: 'Peer Mentoring Invite', desc: 'Optional sign-up', icon: '👤', urgency: 'low' },
    { step: 3, title: 'Monitor 2 Weeks', desc: 'Reassess if no change', icon: '👁', urgency: 'low' },
  ],
};

const URGENCY_STYLE = {
  critical: 'text-red-400 bg-red-500/10 border-red-500/25',
  high:     'text-orange-400 bg-orange-500/10 border-orange-500/25',
  medium:   'text-amber-400 bg-amber-500/10 border-amber-500/25',
  low:      'text-green-400 bg-green-500/10 border-green-500/25',
};

export default function Interventions() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefillStudent = location.state;

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedRisk, setSelectedRisk] = useState(prefillStudent?.riskLevel || 'high');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentDetail, setStudentDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    studentApi.dashboard()
      .then(r => {
        setStudents(r.data.students || []);
        // Auto-select prefill student if navigated from detail
        if (prefillStudent?.studentId) {
          const found = r.data.students.find(s => s.student_id === prefillStudent.studentId);
          if (found) setSelectedStudent(found);
        }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selectedStudent) {
      setDetailLoading(true);
      studentApi.student(selectedStudent.student_id)
        .then(r => setStudentDetail(r.data))
        .catch(() => setStudentDetail(null))
        .finally(() => setDetailLoading(false));
    }
  }, [selectedStudent]);

  if (loading) return <LoadingSpinner message="Loading intervention data…" />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  const byRisk = {
    high:   students.filter(s => s.risk_level === 'high'),
    medium: students.filter(s => s.risk_level === 'medium'),
    low:    students.filter(s => s.risk_level === 'low'),
  };

  const riskStudents = byRisk[selectedRisk] || [];
  const filtered = searchQuery
    ? riskStudents.filter(s =>
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.student_id.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : riskStudents;

  // Stats for the selected risk level
  const avgAttend = riskStudents.length
    ? (riskStudents.reduce((a, s) => a + s.attendance_pct, 0) / riskStudents.length).toFixed(1)
    : '--';
  const avgScore = riskStudents.length
    ? (riskStudents.reduce((a, s) => a + s.recent_avg, 0) / riskStudents.length).toFixed(1)
    : '--';
  const avgPredicted = riskStudents.length
    ? (riskStudents.reduce((a, s) => a + s.predicted_grade, 0) / riskStudents.length).toFixed(1)
    : '--';

  const branchBreakdown = riskStudents.reduce((acc, s) => {
    const b = s.branch?.split(' ')[0] || 'Other';
    acc[b] = (acc[b] || 0) + 1;
    return acc;
  }, {});
  const branchData = Object.entries(branchBreakdown).map(([name, count]) => ({
    name, count, color: getBranchColor(name),
  }));

  const cfg = RISK_CONFIG[selectedRisk] || RISK_CONFIG.medium;
  const actions = ACTIONS_MAP[selectedRisk] || [];

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Intervention Centre</h1>
          <p className="text-slate-500 text-sm mt-1">
            AI-recommended actions for at-risk students · Grounded in historical intervention evidence
          </p>
        </div>
        <div className="flex gap-2">
          {['high', 'medium', 'low'].map(lvl => {
            const c = RISK_CONFIG[lvl];
            return (
              <button key={lvl} onClick={() => { setSelectedRisk(lvl); setSelectedStudent(null); }}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  selectedRisk === lvl
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                style={{
                  background: selectedRisk === lvl ? c.color : 'var(--surface-2)',
                  border: `1px solid ${selectedRisk === lvl ? c.color : 'var(--border)'}`,
                }}>
                {c.icon} {lvl.charAt(0).toUpperCase() + lvl.slice(1)} ({byRisk[lvl]?.length || 0})
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Level Stats ── */}
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Students" value={riskStudents.length} icon={cfg.icon} color={cfg.color} />
        <StatCard label="Avg Attend" value={`${avgAttend}%`} icon="📅"
          color={parseFloat(avgAttend) < 70 ? '#f87171' : '#4ade80'} />
        <StatCard label="Avg Score" value={avgScore} icon="📊"
          color={parseFloat(avgScore) < 55 ? '#f87171' : '#4ade80'} />
        <StatCard label="Avg Pred. Grade" value={avgPredicted} icon="🎯"
          color={parseFloat(avgPredicted) < 50 ? '#f87171' : '#fbbf24'} />
        <div className="col-span-2 rounded-xl p-4" style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Branch Breakdown</p>
          <ResponsiveContainer width="100%" height={60}>
            <BarChart data={branchData} barSize={18}>
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#8b949e' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={CHART_THEME.tooltip.contentStyle}
                formatter={v => [`${v} students`]}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {branchData.map((e, i) => <Cell key={i} fill={e.color} opacity={0.85} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Main Content: Students + Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Student List */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-300">
              {selectedRisk.toUpperCase()} Risk Students
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
              {riskStudents.length}
            </span>
          </div>
          <input
            type="text"
            placeholder="Search…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full px-3 py-2 rounded-lg text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}
          />
          <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {filtered.map(s => (
              <button key={s.student_id}
                onClick={() => setSelectedStudent(s)}
                className="w-full text-left p-3 rounded-xl transition-all"
                style={{
                  background: selectedStudent?.student_id === s.student_id
                    ? `${cfg.bg}`
                    : 'var(--surface-2)',
                  border: `1px solid ${selectedStudent?.student_id === s.student_id ? cfg.border : 'var(--border)'}`,
                }}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-200 truncate">{s.name}</div>
                    <div className="text-xs text-slate-600 font-mono">{s.student_id}</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: getBranchColor(s.branch) }} />
                      <span className="text-xs text-slate-500">{s.branch?.split(' ')[0]}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <div className="text-lg font-bold" style={{ color: cfg.color }}>
                      {s.risk_score?.toFixed(0)}
                    </div>
                    <div className="text-xs text-slate-600">score</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 mt-2">
                  <div className="text-xs"
                    style={{ color: s.attendance_pct < 75 ? '#f87171' : '#8b949e' }}>
                    📅 {s.attendance_pct?.toFixed(0)}%
                  </div>
                  <div className="text-xs text-slate-500">
                    📊 {s.recent_avg?.toFixed(0)}/100
                  </div>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-8 text-slate-600 text-sm">
                No students match your search
              </div>
            )}
          </div>
        </div>

        {/* Action Plan Panel */}
        <div className="lg:col-span-2 space-y-4">
          {/* Action Plan */}
          <div className="rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-3 mb-5">
              <h2 className="text-base font-semibold text-slate-200">
                {selectedRisk.toUpperCase()} Risk — Intervention Protocol
              </h2>
              <span className="text-xs px-2 py-0.5 rounded-full"
                style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}>
                {actions.length} actions
              </span>
            </div>
            <div className="space-y-3">
              {actions.map(a => (
                <div key={a.step} className="flex gap-4 items-start p-4 rounded-xl"
                  style={{ background: 'var(--surface-3)' }}>
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center text-lg shrink-0"
                    style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                    {a.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-200">{a.title}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${URGENCY_STYLE[a.urgency]}`}>
                        {a.urgency}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{a.desc}</p>
                  </div>
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ background: cfg.bg, color: cfg.color }}>
                    {a.step}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Selected Student Detail */}
          {selectedStudent && (
            <div className="rounded-xl p-5"
              style={{ background: 'var(--surface-2)', border: `1px solid ${cfg.border}` }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-200">
                  📌 {selectedStudent.name} — Personalized Plan
                </h3>
                <button
                  onClick={() => navigate(`/student/${selectedStudent.student_id}`)}
                  className="btn btn-ghost text-xs">
                  Full Profile →
                </button>
              </div>
              {detailLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-4">
                  <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  Running AI pipeline…
                </div>
              ) : studentDetail ? (
                <div className="space-y-4">
                  {/* Mini metrics */}
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { l: 'Attend', v: `${studentDetail.attendance_pct?.toFixed(0)}%`, warn: studentDetail.attendance_pct < 75 },
                      { l: 'Score', v: studentDetail.recent_avg?.toFixed(0), warn: studentDetail.recent_avg < 55 },
                      { l: 'Assign', v: `${studentDetail.assignment_score?.toFixed(0)}%`, warn: studentDetail.assignment_score < 65 },
                      { l: 'Pred.', v: studentDetail.predicted_grade?.toFixed(0), warn: studentDetail.predicted_grade < 50 },
                    ].map(({ l, v, warn }) => (
                      <div key={l} className="text-center p-2 rounded-lg" style={{ background: 'var(--surface-3)' }}>
                        <div className="text-base font-bold" style={{ color: warn ? '#f87171' : '#4ade80' }}>{v}</div>
                        <div className="text-xs text-slate-600">{l}</div>
                      </div>
                    ))}
                  </div>

                  {/* AI Actions */}
                  {studentDetail.intervention?.actions && (
                    <div>
                      <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">AI Recommended Actions</p>
                      <div className="space-y-1.5">
                        {studentDetail.intervention.actions.map((a, i) => (
                          <div key={i} className="flex gap-2 text-xs">
                            <span style={{ color: cfg.color }}>→</span>
                            <span className="text-slate-400">{a}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* RAG-based strategy */}
                  {studentDetail.intervention?.rag_based_strategy && (
                    <div className="p-3 rounded-lg"
                      style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}>
                      <p className="text-xs text-indigo-400 font-semibold mb-1">🔍 Evidence-Based Strategy</p>
                      <p className="text-xs text-slate-400">{studentDetail.intervention.rag_based_strategy}</p>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={() => navigate(`/letter/${selectedStudent.student_id}`)}
                      className="btn btn-primary text-xs flex-1 justify-center">
                      ✉ Generate Letter
                    </button>
                    <button
                      onClick={() => navigate(`/student/${selectedStudent.student_id}`)}
                      className="btn btn-ghost text-xs">
                      Full Detail
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600 py-4">Unable to load student detail.</p>
              )}
            </div>
          )}

          {!selectedStudent && (
            <div className="rounded-xl p-8 text-center"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <div className="text-4xl mb-3">👈</div>
              <p className="text-slate-400 text-sm">Select a student from the list to see their personalized intervention plan</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
