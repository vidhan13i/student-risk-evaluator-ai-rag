import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { studentApi, BRANCH_COLORS } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const BRANCHES = [
  'Computer Engineering',
  'Information Technology',
  'Electronics & Telecom',
  'Mechanical Engineering',
  'Civil Engineering',
];

const FIELD_NOTES = [
  'Attendance issues reported by subject teachers',
  'Missing assignments regularly',
  'Performing well despite challenges',
  'Referred from counselling team',
  'Repeat year student — needs close monitoring',
  'Strong student — flagged for enrichment',
  'Parent meeting requested',
  'Scholarship dependent on performance',
];

const DEFAULT_FORM = {
  name: '', branch: 'Computer Engineering', semester: 4,
  attendance_pct: 75, assessment_1: 60, assessment_2: 60,
  assessment_3: 60, assessment_4: 60, assignment_score: 70,
  quiz_score: 65, faculty_note: '',
};

export default function AddStudent() {
  const { teacher } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');

  const set = (field, val) => setForm(f => ({ ...f, [field]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess(null);
    try {
      const res = await studentApi.addStudent({
        ...form,
        semester: Number(form.semester),
        attendance_pct: Number(form.attendance_pct),
        assessment_1: Number(form.assessment_1),
        assessment_2: Number(form.assessment_2),
        assessment_3: Number(form.assessment_3),
        assessment_4: Number(form.assessment_4),
        assignment_score: Number(form.assignment_score),
        quiz_score: Number(form.quiz_score),
      });
      setSuccess(res.data);
      setForm(DEFAULT_FORM);
    } catch (err) {
      setError(err.message || 'Failed to add student');
    } finally {
      setSubmitting(false);
    }
  };

  // Predicted risk preview
  const attendance = Number(form.attendance_pct);
  const recentAvg = (Number(form.assessment_3) + Number(form.assessment_4)) / 2;
  const riskPrev = Math.round(
    (100 - attendance) * 0.30 +
    (100 - recentAvg) * 0.35 +
    (100 - Number(form.assignment_score)) * 0.15 +
    (100 - Number(form.quiz_score)) * 0.10
  );
  const riskLevel = riskPrev > 75 ? 'high' : riskPrev > 60 ? 'medium' : 'low';
  const riskColor = { high: '#f87171', medium: '#fbbf24', low: '#4ade80' }[riskLevel];

  const InputField = ({ label, field, type = 'number', min, max, step = '1', hint }) => (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">
        {label} {hint && <span className="text-slate-600 normal-case">{hint}</span>}
      </label>
      <input
        type={type}
        value={form[field]}
        onChange={e => set(field, e.target.value)}
        min={min} max={max} step={step}
        className="w-full px-3 py-2 rounded-lg text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}
      />
    </div>
  );

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Add New Student</h1>
          <p className="text-slate-500 text-sm mt-1">
            Entered by <span className="text-indigo-400">{teacher?.full_name}</span> ({teacher?.department})
          </p>
        </div>
        <button onClick={() => navigate('/')} className="btn btn-ghost text-xs">← Back to Dashboard</button>
      </div>

      {/* Risk Preview Banner */}
      <div className="rounded-xl p-4 flex items-center justify-between"
        style={{ background: `rgba(${riskLevel === 'high' ? '239,68,68' : riskLevel === 'medium' ? '245,158,11' : '34,197,94'},0.08)`, border: `1px solid rgba(${riskLevel === 'high' ? '239,68,68' : riskLevel === 'medium' ? '245,158,11' : '34,197,94'},0.25)` }}>
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold" style={{ color: riskColor }}>{riskPrev}</div>
          <div>
            <div className="text-sm font-semibold" style={{ color: riskColor }}>
              Predicted Risk Score — {riskLevel.toUpperCase()}
            </div>
            <div className="text-xs text-slate-500">Live preview based on current form values</div>
          </div>
        </div>
        <div className="text-3xl">{riskLevel === 'high' ? '🔴' : riskLevel === 'medium' ? '🟡' : '🟢'}</div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Identity */}
          <div className="space-y-4 rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Student Identity</h3>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">Full Name *</label>
              <input
                type="text" required value={form.name}
                onChange={e => set('name', e.target.value)}
                placeholder="e.g. Rahul Verma"
                className="w-full px-3 py-2 rounded-lg text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">Branch *</label>
              <select value={form.branch} onChange={e => set('branch', e.target.value)}
                className="w-full px-3 py-2 rounded-lg text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}>
                {BRANCHES.map(b => <option key={b} value={b} style={{ background: '#161b22' }}>{b}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">Semester</label>
              <div className="grid grid-cols-4 gap-1.5">
                {[3, 4, 5, 6].map(s => (
                  <button key={s} type="button" onClick={() => set('semester', s)}
                    className="py-2 rounded-lg text-sm font-semibold transition-all"
                    style={{
                      background: form.semester == s ? '#6366f1' : 'var(--surface-3)',
                      color: form.semester == s ? 'white' : '#8b949e',
                      border: `1px solid ${form.semester == s ? '#6366f1' : 'var(--border)'}`,
                    }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">Faculty Note</label>
              <textarea value={form.faculty_note} onChange={e => set('faculty_note', e.target.value)}
                rows={3} placeholder="Optional observation…"
                className="w-full px-3 py-2 rounded-lg text-sm text-slate-300 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }} />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {FIELD_NOTES.slice(0, 4).map(n => (
                  <button key={n} type="button" onClick={() => set('faculty_note', n)}
                    className="text-xs px-2 py-0.5 rounded-md transition-all hover:text-indigo-400"
                    style={{ background: 'var(--surface-3)', border: '1px solid var(--border)', color: '#8b949e' }}>
                    + {n.split(' ').slice(0, 3).join(' ')}…
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Middle: Attendance + Scores */}
          <div className="space-y-4 rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Academic Performance</h3>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">
                Attendance % <span className="text-slate-600 normal-case">(min 0, max 100)</span>
              </label>
              <div className="flex items-center gap-3">
                <input type="range" min="0" max="100" step="1" value={form.attendance_pct}
                  onChange={e => set('attendance_pct', e.target.value)}
                  className="flex-1 accent-indigo-500" />
                <span className="font-mono text-sm font-semibold w-10 text-right"
                  style={{ color: attendance < 60 ? '#f87171' : attendance < 75 ? '#fbbf24' : '#4ade80' }}>
                  {form.attendance_pct}%
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-2">
                Weekly Assessment Scores <span className="text-slate-600 normal-case">(0–100)</span>
              </label>
              {['assessment_1', 'assessment_2', 'assessment_3', 'assessment_4'].map((field, i) => (
                <div key={field} className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 w-14 shrink-0">Week {i + 1}</span>
                  <input type="range" min="0" max="100" step="1" value={form[field]}
                    onChange={e => set(field, e.target.value)}
                    className="flex-1 accent-indigo-500" />
                  <span className="font-mono text-sm w-8 text-right"
                    style={{ color: Number(form[field]) < 40 ? '#f87171' : Number(form[field]) < 55 ? '#fbbf24' : '#8b949e' }}>
                    {form[field]}
                  </span>
                </div>
              ))}
            </div>

            {/* Mini trajectory preview */}
            <div className="pt-2">
              <p className="text-xs text-slate-600 mb-1">Trajectory preview</p>
              <svg width="100%" height="40">
                {['assessment_1','assessment_2','assessment_3','assessment_4'].map((f, i, arr) => {
                  const x = (i / (arr.length - 1)) * 100;
                  const y = 40 - (Number(form[f]) / 100) * 36;
                  return (
                    <g key={f}>
                      {i > 0 && (
                        <line
                          x1={`${((i-1)/(arr.length-1))*100}%`} y1={40 - (Number(form[arr[i-1]]) / 100) * 36}
                          x2={`${x}%`} y2={y}
                          stroke="#6366f1" strokeWidth="2"
                        />
                      )}
                      <circle cx={`${x}%`} cy={y} r="4" fill="#6366f1" />
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right: Quiz + Assignment */}
          <div className="space-y-4 rounded-xl p-5"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Quiz & Assignments</h3>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">
                Assignment Score %
              </label>
              <div className="flex items-center gap-3">
                <input type="range" min="0" max="100" step="1" value={form.assignment_score}
                  onChange={e => set('assignment_score', e.target.value)}
                  className="flex-1 accent-purple-500" />
                <span className="font-mono text-sm font-semibold w-10 text-right"
                  style={{ color: form.assignment_score < 50 ? '#f87171' : form.assignment_score < 70 ? '#fbbf24' : '#a78bfa' }}>
                  {form.assignment_score}%
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1 uppercase tracking-wider">
                Quiz Average %
              </label>
              <div className="flex items-center gap-3">
                <input type="range" min="0" max="100" step="1" value={form.quiz_score}
                  onChange={e => set('quiz_score', e.target.value)}
                  className="flex-1 accent-pink-500" />
                <span className="font-mono text-sm font-semibold w-10 text-right"
                  style={{ color: form.quiz_score < 50 ? '#f87171' : form.quiz_score < 65 ? '#fbbf24' : '#f472b6' }}>
                  {form.quiz_score}%
                </span>
              </div>
            </div>

            {/* Summary tiles */}
            <div className="pt-2 grid grid-cols-2 gap-2">
              {[
                { label: 'Attendance', val: `${form.attendance_pct}%`, warn: form.attendance_pct < 75 },
                { label: 'Avg Score', val: `${Math.round((Number(form.assessment_1)+Number(form.assessment_2)+Number(form.assessment_3)+Number(form.assessment_4))/4)}`, warn: false },
                { label: 'Assignments', val: `${form.assignment_score}%`, warn: form.assignment_score < 65 },
                { label: 'Quiz', val: `${form.quiz_score}%`, warn: form.quiz_score < 60 },
              ].map(({ label, val, warn }) => (
                <div key={label} className="text-center p-3 rounded-lg" style={{ background: 'var(--surface-3)' }}>
                  <div className="text-lg font-bold" style={{ color: warn ? '#f87171' : '#8b949e' }}>{val}</div>
                  <div className="text-xs text-slate-600">{label}</div>
                </div>
              ))}
            </div>

            {/* Risk weight explanation */}
            <div className="pt-1 space-y-1.5">
              <p className="text-xs text-slate-600 uppercase tracking-wider">Risk Weights</p>
              {[
                { label: 'Attendance', w: 30, val: Math.round((100 - form.attendance_pct) * 0.30) },
                { label: 'Recent Avg', w: 35, val: Math.round((100 - recentAvg) * 0.35) },
                { label: 'Assignments', w: 15, val: Math.round((100 - form.assignment_score) * 0.15) },
                { label: 'Quiz', w: 10, val: Math.round((100 - form.quiz_score) * 0.10) },
              ].map(({ label, w, val }) => (
                <div key={label} className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 w-20 shrink-0">{label} ({w}%)</span>
                  <div className="flex-1 h-1.5 rounded-full" style={{ background: 'var(--surface-3)' }}>
                    <div className="h-full rounded-full" style={{ width: `${val}%`, background: riskColor }} />
                  </div>
                  <span className="text-slate-600 w-6 text-right font-mono">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Success/Error messages */}
        {success && (
          <div className="mt-4 p-4 rounded-xl flex items-center justify-between"
            style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.3)' }}>
            <div>
              <p className="text-green-400 font-semibold text-sm">✅ Student added successfully!</p>
              <p className="text-slate-500 text-xs mt-0.5">
                {success.student_id} — {success.added_by}
              </p>
            </div>
            <button onClick={() => navigate(`/student/${success.student_id}`)} className="btn btn-primary text-xs">
              View Profile →
            </button>
          </div>
        )}
        {error && (
          <div className="mt-4 p-3 rounded-xl"
            style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}>
            <p className="text-red-400 text-sm">⚠️ {error}</p>
          </div>
        )}

        {/* Submit */}
        <div className="mt-5 flex gap-3">
          <button type="submit" disabled={submitting || !form.name}
            className="btn btn-primary flex-1 justify-center py-3 text-sm"
            style={{ opacity: submitting || !form.name ? 0.6 : 1 }}>
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Adding Student…
              </span>
            ) : '+ Add Student to System'}
          </button>
          <button type="button" onClick={() => setForm(DEFAULT_FORM)} className="btn btn-ghost text-sm">
            Reset
          </button>
        </div>
      </form>
    </div>
  );
}
