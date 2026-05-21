import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell,
} from 'recharts';
import { studentApi, RISK_CONFIG, getBranchColor, CHART_THEME, getTrendInfo } from '../utils/api';
import {
  RiskBadge, RiskRing, StatCard, LoadingSpinner, ErrorState,
  ContributionBar, SubjectStatusBadge, TrendPill,
} from '../components/SharedComponents';

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={CHART_THEME.tooltip.contentStyle} className="px-3 py-2 shadow-xl">
      <p className="text-slate-400 text-xs mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-semibold" style={{ color: p.color || '#818cf8' }}>
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}
        </p>
      ))}
    </div>
  );
};

export default function StudentDetail() {
  const { studentId } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    setLoading(true);
    setError(null);
    studentApi.student(studentId)
      .then(r => setDetail(r.data))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) return (
    <LoadingSpinner
      message="Running AI Pipeline…"
      sub="LangGraph → RAG retrieval → Groq letter generation"
    />
  );
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!detail) return null;

  const cfg = RISK_CONFIG[detail.risk_level] || RISK_CONFIG.medium;
  const trend = getTrendInfo(detail.score_slope);

  // Chart data
  const trajectoryData = [
    { week: 'Week 1', score: detail.scores?.assessment_1 },
    { week: 'Week 2', score: detail.scores?.assessment_2 },
    { week: 'Week 3', score: detail.scores?.assessment_3 },
    { week: 'Week 4', score: detail.scores?.assessment_4 },
  ];

  const subjectBarData = (detail.subject_scores || []).map(s => ({
    name: s.subject.split(' ').slice(0, 2).join(' '),
    fullName: s.subject,
    avg: s.avg,
    quiz: s.quiz_score,
    assignment: s.assignment_score,
    midterm: s.midterm_score,
    color: s.status === 'failing' ? '#f87171' : s.status === 'at_risk' ? '#fbbf24' : '#4ade80',
  }));

  const radarData = (detail.subject_scores || []).slice(0, 6).map(s => ({
    subject: s.subject.split(/[\s&]+/).slice(0, 2).join(' '),
    score: s.avg,
    fullMark: 100,
  }));

  const weakSubjects = detail.weak_subjects || [];

  return (
    <div className="space-y-5">
      {/* ── Breadcrumb ── */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Link to="/" className="hover:text-slate-300 transition-colors">Dashboard</Link>
        <span>›</span>
        <span className="text-slate-300">{detail.name}</span>
      </div>

      {/* ── Hero Card ── */}
      <div className="rounded-xl p-6"
        style={{
          background: `linear-gradient(135deg, ${cfg.bg}, var(--surface-2))`,
          border: `1px solid ${cfg.border}`,
        }}>
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6">
          {/* Avatar */}
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0"
            style={{ background: cfg.bg, border: `2px solid ${cfg.border}` }}>
            {detail.name.charAt(0)}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-1">
              <h1 className="text-2xl font-bold text-white">{detail.name}</h1>
              <RiskBadge level={detail.risk_level} size="lg" />
            </div>
            <p className="text-slate-400 text-sm flex flex-wrap items-center gap-3">
              <span className="font-mono text-slate-500">{detail.student_id}</span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ background: getBranchColor(detail.branch) }} />
                {detail.branch}
              </span>
              <span>Semester {detail.semester}</span>
            </p>
            {weakSubjects.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="text-xs text-slate-500">Weak in:</span>
                {weakSubjects.map(s => (
                  <span key={s} className="text-xs px-2 py-0.5 rounded-md"
                    style={{ background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.25)', color: '#fbbf24' }}>
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Risk Ring */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <RiskRing score={detail.risk_score} level={detail.risk_level} size={90} />
            <span className="text-xs text-slate-500">Risk Score</span>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-2 shrink-0">
            <Link to={`/letter/${studentId}`}
              className="btn btn-primary text-xs">
              ✉ Generate Letter
            </Link>
            <Link to="/interventions"
              state={{ studentId, studentName: detail.name, riskLevel: detail.risk_level }}
              className="btn btn-ghost text-xs">
              ⚡ View Interventions
            </Link>
          </div>
        </div>
      </div>

      {/* ── Key Metrics ── */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatCard label="Attendance" value={`${detail.attendance_pct?.toFixed(0)}%`}
          color={detail.attendance_pct < 60 ? '#f87171' : detail.attendance_pct < 75 ? '#fbbf24' : '#4ade80'}
          icon="📅" />
        <StatCard label="Pred. Grade" value={detail.predicted_grade?.toFixed(0)}
          color={detail.predicted_grade < 40 ? '#f87171' : detail.predicted_grade < 60 ? '#fbbf24' : '#4ade80'}
          icon="🎯" />
        <StatCard label="Recent Avg" value={detail.recent_avg?.toFixed(1)}
          color={detail.recent_avg < 50 ? '#f87171' : detail.recent_avg < 65 ? '#fbbf24' : '#4ade80'}
          icon="📊" />
        <StatCard label="Assignments" value={`${detail.assignment_score?.toFixed(0)}%`}
          color={detail.assignment_score < 50 ? '#f87171' : detail.assignment_score < 70 ? '#fbbf24' : '#4ade80'}
          icon="📝" />
        <StatCard label="Quiz Avg" value={`${detail.quiz_score?.toFixed(0)}%`}
          color={detail.quiz_score < 50 ? '#f87171' : detail.quiz_score < 65 ? '#fbbf24' : '#4ade80'}
          icon="🧩" />
      </div>

      {/* ── Score Trajectory + Trend ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl p-5"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-200">Assessment Trajectory</h2>
            <TrendPill slope={detail.score_slope} />
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={trajectoryData}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.grid} />
              <XAxis dataKey="week" stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="score" stroke={cfg.color} strokeWidth={2.5}
                dot={{ fill: cfg.color, r: 5, strokeWidth: 2, stroke: '#161b22' }}
                activeDot={{ r: 7 }} name="Score" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Risk Explanation */}
        {detail.risk_explanation && (
          <div className="rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h2 className="text-sm font-semibold text-slate-200 mb-3">Why At Risk?</h2>
            <p className="text-xs text-slate-400 mb-3 leading-relaxed" style={{ color: cfg.color }}>
              {detail.risk_explanation.primary_reason}
            </p>
            <div className="space-y-2 mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Risk Factors</p>
              {detail.risk_explanation.factors.map((f, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="text-red-400 shrink-0">✗</span>
                  <span className="text-slate-400">{f}</span>
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Positives</p>
              {detail.risk_explanation.positive_indicators.map((p, i) => (
                <div key={i} className="flex gap-2 text-xs">
                  <span className="text-green-400 shrink-0">✓</span>
                  <span className="text-slate-400">{p}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Tabs: Subjects / XAI / Intervention / Letter ── */}
      <div className="flex gap-1 border-b" style={{ borderColor: 'var(--border)' }}>
        {['subjects', 'xai', 'intervention', 'letter'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium capitalize transition-all ${
              activeTab === tab
                ? 'border-b-2 border-indigo-500 text-indigo-400'
                : 'text-slate-500 hover:text-slate-300'
            }`}>
            {tab === 'xai' ? 'Risk Factors (XAI)' : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* ── SUBJECTS TAB ── */}
      {activeTab === 'subjects' && (
        <div className="space-y-4">
          {/* Radar chart + bar chart */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {radarData.length > 0 && (
              <div className="rounded-xl p-5"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Subject Radar
                </h3>
                <ResponsiveContainer width="100%" height={220}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke={CHART_THEME.grid} />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#8b949e' }} />
                    <Radar name="Score" dataKey="score" stroke={cfg.color}
                      fill={cfg.color} fillOpacity={0.2} strokeWidth={2} />
                    <Tooltip content={<ChartTooltip />} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="rounded-xl p-5"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                Subject Avg Scores
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={subjectBarData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.grid} horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} stroke={CHART_THEME.axis} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" stroke={CHART_THEME.axis}
                    tick={{ fontSize: 10 }} width={90} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="avg" radius={[0, 6, 6, 0]} name="Avg Score">
                    {subjectBarData.map((e, i) => <Cell key={i} fill={e.color} opacity={0.85} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Subject detail cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {(detail.subject_scores || []).map(s => (
              <div key={s.subject} className="rounded-xl p-4"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-200">{s.subject}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <SubjectStatusBadge status={s.status} />
                      <TrendPill slope={
                        ((s.week3 + s.week4) / 2) - ((s.week1 + s.week2) / 2)
                      } />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold"
                      style={{ color: s.status === 'failing' ? '#f87171' : s.status === 'at_risk' ? '#fbbf24' : '#4ade80' }}>
                      {s.avg.toFixed(1)}
                    </div>
                    <div className="text-xs text-slate-500">avg</div>
                  </div>
                </div>

                {/* Mini week chart */}
                <div className="grid grid-cols-4 gap-1.5 mb-3">
                  {['week1', 'week2', 'week3', 'week4'].map((wk, i) => (
                    <div key={wk} className="text-center">
                      <div className="h-12 flex items-end justify-center">
                        <div className="w-full rounded-t-sm transition-all"
                          style={{
                            height: `${Math.max(4, (s[wk] / 100) * 48)}px`,
                            background: s[wk] < 40 ? '#f87171' : s[wk] < 55 ? '#fbbf24' : '#6366f1',
                            opacity: 0.8,
                          }} />
                      </div>
                      <div className="text-xs text-slate-600 mt-1">W{i+1}</div>
                      <div className="text-xs font-mono text-slate-400">{s[wk]?.toFixed(0)}</div>
                    </div>
                  ))}
                </div>

                {/* Metrics row */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Quiz', val: s.quiz_score },
                    { label: 'Assign', val: s.assignment_score },
                    { label: 'Midterm', val: s.midterm_score },
                  ].map(({ label, val }) => (
                    <div key={label} className="text-center p-2 rounded-lg"
                      style={{ background: 'var(--surface-3)' }}>
                      <div className="text-sm font-semibold text-slate-300">{val?.toFixed(0)}</div>
                      <div className="text-xs text-slate-600">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── XAI TAB ── */}
      {activeTab === 'xai' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl p-5 space-y-4"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              SHAP-Style Feature Contributions
            </h3>
            {(detail.feature_contributions || []).map(fc => (
              <ContributionBar key={fc.feature}
                feature={fc.feature}
                value={fc.value}
                pct={fc.contribution_pct}
                label={`${fc.value}`}
              />
            ))}
            <p className="text-xs text-slate-600 mt-2">
              Each bar shows how much that feature contributes to the overall risk score.
              Red = high risk contribution.
            </p>
          </div>

          <div className="rounded-xl p-5 space-y-4"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Feature Values Summary
            </h3>
            <div className="space-y-3">
              {[
                { label: 'Attendance', val: `${detail.attendance_pct?.toFixed(1)}%`, threshold: '75% min', warn: detail.attendance_pct < 75 },
                { label: 'Recent Avg Score', val: `${detail.recent_avg?.toFixed(1)}/100`, threshold: '55 pass mark', warn: detail.recent_avg < 55 },
                { label: 'Score Trend (slope)', val: `${detail.score_slope?.toFixed(2)} pts/wk`, threshold: '≥ 0 = stable', warn: detail.score_slope < 0 },
                { label: 'Assignment Score', val: `${detail.assignment_score?.toFixed(1)}%`, threshold: '65% expected', warn: detail.assignment_score < 65 },
                { label: 'Quiz Performance', val: `${detail.quiz_score?.toFixed(1)}%`, threshold: '60% expected', warn: detail.quiz_score < 60 },
              ].map(({ label, val, threshold, warn }) => (
                <div key={label} className="flex items-center justify-between p-3 rounded-lg"
                  style={{ background: warn ? 'rgba(239,68,68,0.06)' : 'var(--surface-3)', border: `1px solid ${warn ? 'rgba(239,68,68,0.2)' : 'transparent'}` }}>
                  <div>
                    <div className="text-sm text-slate-200">{label}</div>
                    <div className="text-xs text-slate-500">{threshold}</div>
                  </div>
                  <div className="font-mono text-sm font-semibold" style={{ color: warn ? '#f87171' : '#4ade80' }}>
                    {val}
                  </div>
                </div>
              ))}
            </div>

            {detail.faculty_note && (
              <div className="p-3 rounded-lg"
                style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.2)' }}>
                <p className="text-xs font-semibold text-indigo-400 mb-1">📋 Faculty Note</p>
                <p className="text-xs text-slate-400 italic leading-relaxed">{detail.faculty_note}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── INTERVENTION TAB ── */}
      {activeTab === 'intervention' && detail.intervention && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Action List */}
          <div className="lg:col-span-2 rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <div className="flex items-center gap-3 mb-4">
              <h3 className="text-sm font-semibold text-slate-200">Recommended Actions</h3>
              <span className="text-xs px-2 py-0.5 rounded-full font-semibold uppercase"
                style={{
                  background: cfg.bg,
                  color: cfg.color,
                  border: `1px solid ${cfg.border}`,
                }}>
                {detail.intervention.urgency} urgency
              </span>
            </div>
            <div className="space-y-2.5">
              {(detail.intervention.actions || []).map((action, i) => (
                <div key={i} className="flex gap-3 items-start p-3 rounded-lg"
                  style={{ background: 'var(--surface-3)' }}>
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ background: cfg.bg, color: cfg.color }}>
                    {i + 1}
                  </span>
                  <span className="text-sm text-slate-300 leading-relaxed">{action}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Meta + Timeline */}
          <div className="space-y-3">
            <div className="rounded-xl p-5"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                Flags
              </h3>
              <div className="space-y-2">
                {[
                  { label: 'Counsellor Needed', val: detail.intervention.counsellor_needed, icon: '🧠' },
                  { label: 'Parent Notification', val: detail.intervention.parent_notification, icon: '📬' },
                  { label: 'Meeting Required', val: detail.intervention.meeting_required, icon: '📅' },
                ].map(({ label, val, icon }) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <span>{icon}</span> {label}
                    </span>
                    <span className={val ? 'text-red-400 font-medium' : 'text-slate-600'}>
                      {val ? 'Yes' : 'No'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {detail.intervention.timeline && (
              <div className="rounded-xl p-5"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Timeline
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {detail.intervention.timeline}
                </p>
              </div>
            )}

            {detail.rag_context && (
              <div className="rounded-xl p-5"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  RAG Evidence
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed line-clamp-6">
                  {detail.rag_context}
                </p>
              </div>
            )}

            <Link to={`/letter/${studentId}`} className="btn btn-primary w-full justify-center text-sm">
              ✉ Generate Intervention Letter
            </Link>
          </div>
        </div>
      )}

      {/* ── LETTER TAB ── */}
      {activeTab === 'letter' && (
        <div className="rounded-xl p-5"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-200">AI-Generated Intervention Letter</h3>
            {detail.processing_time_ms && (
              <span className="text-xs text-slate-600 font-mono">
                Generated in {detail.processing_time_ms}ms
              </span>
            )}
          </div>
          <div className="p-4 rounded-lg text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-mono"
            style={{ background: 'var(--surface-3)', maxHeight: 480, overflowY: 'auto' }}>
            {detail.alert_letter}
          </div>
          <div className="mt-3 flex gap-2">
            <Link to={`/letter/${studentId}`} className="btn btn-primary text-xs">
              ✏ Edit & Customize Letter
            </Link>
            <button
              onClick={() => navigator.clipboard.writeText(detail.alert_letter)}
              className="btn btn-ghost text-xs">
              📋 Copy to Clipboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
