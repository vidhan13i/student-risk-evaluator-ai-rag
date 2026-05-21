import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { studentApi, RISK_CONFIG } from '../utils/api';
import { RiskBadge, LoadingSpinner, ErrorState } from '../components/SharedComponents';

const LETTER_TYPES = [
  { value: 'intervention', label: 'Intervention Alert', icon: '⚡', desc: 'Formal academic intervention notice' },
  { value: 'warning', label: 'Academic Warning', icon: '⚠️', desc: 'Warning for continued poor performance' },
  { value: 'progress', label: 'Progress Review', icon: '📊', desc: 'Periodic progress review update' },
];

const RECIPIENTS = [
  { value: 'faculty', label: 'Faculty / Coordinator', icon: '👨‍🏫' },
  { value: 'parent', label: 'Parent / Guardian', icon: '👨‍👩‍👧' },
  { value: 'counsellor', label: 'Student Counsellor', icon: '🧠' },
  { value: 'student', label: 'Student (Direct)', icon: '🎓' },
];

export default function LetterGeneration() {
  const { studentId } = useParams();
  const navigate = useNavigate();

  const [student, setStudent] = useState(null);
  const [loadingStudent, setLoadingStudent] = useState(true);
  const [studentError, setStudentError] = useState(null);

  const [letterType, setLetterType] = useState('intervention');
  const [recipient, setRecipient] = useState('faculty');
  const [additionalContext, setAdditionalContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [letter, setLetter] = useState('');
  const [letterError, setLetterError] = useState(null);
  const [editedLetter, setEditedLetter] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [processingMs, setProcessingMs] = useState(null);

  const letterRef = useRef(null);

  // Load student info
  useEffect(() => {
    studentApi.dashboard()
      .then(r => {
        const found = (r.data.students || []).find(s => s.student_id === studentId);
        if (found) setStudent(found);
        else setStudentError('Student not found');
      })
      .catch(e => setStudentError(e.message))
      .finally(() => setLoadingStudent(false));
  }, [studentId]);

  // Auto-generate default letter on mount
  useEffect(() => {
    if (student && !letter) {
      handleGenerate();
    }
  }, [student]);

  const handleGenerate = async () => {
    setGenerating(true);
    setLetterError(null);
    const t0 = Date.now();
    try {
      const res = await studentApi.generateLetter(studentId, {
        student_id: studentId,
        letter_type: letterType,
        recipient,
        additional_context: additionalContext || null,
      });
      const data = res.data;
      setLetter(data.letter);
      setEditedLetter(data.letter);
      setIsEditing(false);
      setGeneratedAt(new Date().toLocaleString());
      setProcessingMs(data.processing_time_ms);
    } catch (e) {
      setLetterError(e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(isEditing ? editedLetter : letter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handlePrint = () => {
    const content = isEditing ? editedLetter : letter;
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head>
        <title>Intervention Letter — ${student?.name}</title>
        <style>
          body { font-family: 'Times New Roman', serif; margin: 2cm; font-size: 12pt; line-height: 1.6; color: #000; }
          pre { white-space: pre-wrap; font-family: inherit; }
        </style>
      </head><body><pre>${content}</pre></body></html>
    `);
    w.document.close();
    w.print();
  };

  if (loadingStudent) return <LoadingSpinner message="Loading student profile…" />;
  if (studentError) return <ErrorState message={studentError} onRetry={() => window.location.reload()} />;
  if (!student) return null;

  const cfg = RISK_CONFIG[student.risk_level] || RISK_CONFIG.medium;
  const displayLetter = isEditing ? editedLetter : letter;

  return (
    <div className="space-y-5">
      {/* ── Breadcrumb ── */}
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Link to="/" className="hover:text-slate-300 transition-colors">Dashboard</Link>
        <span>›</span>
        <Link to={`/student/${studentId}`} className="hover:text-slate-300 transition-colors">
          {student.name}
        </Link>
        <span>›</span>
        <span className="text-slate-300">Letter Generation</span>
      </div>

      {/* ── Page Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Letter Generation</h1>
          <p className="text-slate-500 text-sm mt-1">
            AI-generated formal letters via Groq LLaMA 3 · Grounded in RAG evidence
          </p>
        </div>
        <button onClick={() => navigate(`/student/${studentId}`)} className="btn btn-ghost text-xs">
          ← Back to Profile
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* ── Left: Controls ── */}
        <div className="lg:col-span-2 space-y-4">
          {/* Student Summary Card */}
          <div className="rounded-xl p-4"
            style={{ background: `linear-gradient(135deg, ${cfg.bg}, var(--surface-2))`, border: `1px solid ${cfg.border}` }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold"
                style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                {student.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-white">{student.name}</div>
                <div className="text-xs text-slate-500 font-mono">{student.student_id}</div>
                <div className="text-xs text-slate-500">{student.branch} · Sem {student.semester}</div>
              </div>
              <RiskBadge level={student.risk_level} />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3">
              {[
                { l: 'Risk Score', v: student.risk_score?.toFixed(0), c: cfg.color },
                { l: 'Attendance', v: `${student.attendance_pct?.toFixed(0)}%`, c: student.attendance_pct < 75 ? '#f87171' : '#4ade80' },
                { l: 'Pred. Grade', v: student.predicted_grade?.toFixed(0), c: student.predicted_grade < 50 ? '#f87171' : '#fbbf24' },
              ].map(({ l, v, c }) => (
                <div key={l} className="text-center p-2 rounded-lg" style={{ background: 'rgba(0,0,0,0.2)' }}>
                  <div className="text-base font-bold" style={{ color: c }}>{v}</div>
                  <div className="text-xs text-slate-600">{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Letter Type */}
          <div className="rounded-xl p-4 space-y-3"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Letter Type</h3>
            <div className="space-y-2">
              {LETTER_TYPES.map(lt => (
                <button key={lt.value}
                  onClick={() => setLetterType(lt.value)}
                  className="w-full text-left p-3 rounded-lg transition-all"
                  style={{
                    background: letterType === lt.value ? 'rgba(99,102,241,0.12)' : 'var(--surface-3)',
                    border: `1px solid ${letterType === lt.value ? 'rgba(99,102,241,0.35)' : 'var(--border)'}`,
                  }}>
                  <div className="flex items-center gap-2">
                    <span>{lt.icon}</span>
                    <div>
                      <div className="text-sm font-medium text-slate-200">{lt.label}</div>
                      <div className="text-xs text-slate-500">{lt.desc}</div>
                    </div>
                    {letterType === lt.value && (
                      <span className="ml-auto text-indigo-400 text-lg">●</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Recipient */}
          <div className="rounded-xl p-4 space-y-3"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Recipient</h3>
            <div className="grid grid-cols-2 gap-2">
              {RECIPIENTS.map(r => (
                <button key={r.value}
                  onClick={() => setRecipient(r.value)}
                  className="p-2.5 rounded-lg text-xs transition-all text-center"
                  style={{
                    background: recipient === r.value ? 'rgba(99,102,241,0.12)' : 'var(--surface-3)',
                    border: `1px solid ${recipient === r.value ? 'rgba(99,102,241,0.35)' : 'var(--border)'}`,
                    color: recipient === r.value ? '#818cf8' : '#8b949e',
                  }}>
                  <div className="text-lg mb-0.5">{r.icon}</div>
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Additional Context */}
          <div className="rounded-xl p-4 space-y-2"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Additional Context <span className="text-slate-600 normal-case">(optional)</span>
            </h3>
            <textarea
              value={additionalContext}
              onChange={e => setAdditionalContext(e.target.value)}
              rows={3}
              placeholder="E.g. Student has a family emergency, exam is next week, previous warnings sent…"
              className="w-full px-3 py-2 rounded-lg text-sm text-slate-300 placeholder-slate-600 resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500"
              style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}
            />
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="btn btn-primary w-full justify-center text-sm py-3"
            style={{ opacity: generating ? 0.7 : 1 }}>
            {generating ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Generating with Groq LLaMA 3…
              </>
            ) : (
              <>✨ {letter ? 'Regenerate Letter' : 'Generate Letter'}</>
            )}
          </button>
          {letterError && (
            <p className="text-xs text-red-400 text-center">{letterError}</p>
          )}
        </div>

        {/* ── Right: Letter Preview ── */}
        <div className="lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-slate-200">
                {letter ? '📄 Generated Letter' : '📄 Letter Preview'}
              </h2>
              {generatedAt && (
                <span className="text-xs text-slate-600">Generated {generatedAt}</span>
              )}
              {processingMs && (
                <span className="text-xs font-mono text-slate-600">{processingMs}ms</span>
              )}
            </div>
            {letter && (
              <div className="flex gap-2">
                <button
                  onClick={() => setIsEditing(!isEditing)}
                  className={`btn text-xs ${isEditing ? 'btn-primary' : 'btn-ghost'}`}>
                  {isEditing ? '✓ Done Editing' : '✏ Edit'}
                </button>
                <button onClick={handleCopy} className="btn btn-ghost text-xs">
                  {copied ? '✓ Copied!' : '📋 Copy'}
                </button>
                <button onClick={handlePrint} className="btn btn-ghost text-xs">
                  🖨 Print
                </button>
              </div>
            )}
          </div>

          {/* Letter Content */}
          <div className="rounded-xl overflow-hidden"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', minHeight: 500 }}>
            {generating ? (
              <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="relative">
                  <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20" />
                  <div className="w-16 h-16 rounded-full border-4 border-transparent border-t-indigo-500 animate-spin absolute inset-0" />
                </div>
                <div className="text-center">
                  <p className="text-slate-300 text-sm font-medium mb-1">Generating with Groq LLaMA 3…</p>
                  <p className="text-slate-600 text-xs">RAG retrieval → Prompt construction → AI generation</p>
                </div>
              </div>
            ) : letter ? (
              <div className="p-6">
                {/* Letter header decoration */}
                <div className="border-b pb-4 mb-5"
                  style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-indigo-400 uppercase tracking-widest">
                        Student Early Warning System
                      </div>
                      <div className="text-xs text-slate-500">
                        Student Success & Early Warning Office · AI-Generated
                      </div>
                    </div>
                    <RiskBadge level={student.risk_level} />
                  </div>
                </div>

                {isEditing ? (
                  <textarea
                    value={editedLetter}
                    onChange={e => setEditedLetter(e.target.value)}
                    className="w-full font-mono text-sm text-slate-300 leading-relaxed resize-none focus:outline-none"
                    style={{ background: 'transparent', minHeight: 480 }}
                    rows={20}
                  />
                ) : (
                  <pre ref={letterRef}
                    className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap font-mono">
                    {letter}
                  </pre>
                )}

                {/* Letter Footer */}
                <div className="border-t pt-4 mt-5"
                  style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-slate-600">
                      {LETTER_TYPES.find(lt => lt.value === letterType)?.label} ·
                      To: {RECIPIENTS.find(r => r.value === recipient)?.label}
                    </div>
                    <div className="text-xs text-slate-600 font-mono">
                      {student.student_id}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-96 gap-4">
                <span className="text-6xl">✉</span>
                <div className="text-center">
                  <p className="text-slate-300 text-sm font-medium mb-1">
                    Configure and generate your letter
                  </p>
                  <p className="text-slate-600 text-xs max-w-xs">
                    Select letter type, recipient, optionally add context, then click Generate.
                    The AI will use RAG evidence to personalize the letter.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Template Tips */}
          <div className="rounded-xl p-4"
            style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              💡 Tips
            </h3>
            <ul className="space-y-1">
              {[
                'Use "Edit" mode to customize names, dates, or specific details',
                'Switch recipients to get different tones (parent vs. faculty)',
                'Add context like "exam in 2 weeks" for more targeted letters',
                'Print creates a clean printer-friendly version',
              ].map((tip, i) => (
                <li key={i} className="text-xs text-slate-500 flex gap-2">
                  <span className="text-indigo-500 shrink-0">→</span>
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
