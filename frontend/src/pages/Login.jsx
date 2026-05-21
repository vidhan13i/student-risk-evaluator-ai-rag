import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { studentApi } from '../utils/api';

const DEPARTMENTS = [
  'Computer Engineering', 'Information Technology',
  'Electronics & Telecom', 'Mechanical Engineering',
  'Civil Engineering', 'All Departments',
];
const ROLES = ['Professor', 'Associate Professor', 'HOD', 'Admin', 'Lecturer', 'Coordinator'];

const DEFAULT_REG = {
  full_name: '', username: '', email: '',
  department: 'Computer Engineering', role: 'Professor',
  password: '', confirm_password: '',
};

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [reg, setReg] = useState(DEFAULT_REG);
  const setR = (k, v) => setReg(r => ({ ...r, [k]: v }));

  // If no accounts yet — default to register
  useEffect(() => {
    studentApi.authStatus().then(res => {
      if (!res.data.has_accounts) setMode('register');
    }).catch(() => {});
  }, []);

  // Auto-generate username from full name
  useEffect(() => {
    if (mode === 'register' && reg.full_name) {
      const parts = reg.full_name.trim().toLowerCase().split(' ');
      const generated = parts.length >= 2
        ? `${parts[0][0]}.${parts[parts.length - 1]}`
        : parts[0];
      setR('username', generated);
    }
  }, [reg.full_name, mode]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) { setError('Enter username and password'); return; }
    setLoading(true); setError('');
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) { setError(err.message || 'Invalid credentials'); }
    finally { setLoading(false); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!reg.full_name || !reg.username || !reg.password) { setError('Please fill all required fields'); return; }
    if (reg.password !== reg.confirm_password) { setError('Passwords do not match'); return; }
    if (reg.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true); setError('');
    try {
      await register(reg);
      navigate('/', { replace: true });
    } catch (err) { setError(err.message || 'Registration failed'); }
    finally { setLoading(false); }
  };

  const inputCls = "w-full px-4 py-2.5 rounded-xl text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all";
  const inputStyle = { background: 'var(--surface-3)', border: '1px solid var(--border)' };
  const selectStyle = { ...inputStyle, color: '#e2e8f0' };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12"
      style={{ background: 'var(--surface-0)' }}>
      {/* Background glows */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle,#6366f1,transparent)' }} />
        <div className="absolute -bottom-20 -right-20 w-80 h-80 rounded-full opacity-15"
          style={{ background: 'radial-gradient(circle,#a855f7,transparent)' }} />
      </div>

      <div className="relative w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg,#6366f1,#a855f7)' }}>
            <span className="text-3xl">🎓</span>
          </div>
          <h1 className="text-3xl font-bold text-white mb-1">
            EarlyWarning<span className="gradient-text">AI</span>
          </h1>
          <p className="text-slate-500 text-sm">Faculty Dashboard · Student Early Warning System</p>
        </div>

        {/* Card */}
        <div className="rounded-2xl p-8"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}>

          {/* Mode Toggle */}
          <div className="flex rounded-xl p-1 mb-6"
            style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}>
            {['login', 'register'].map(m => (
              <button key={m} type="button" onClick={() => { setMode(m); setError(''); }}
                className="flex-1 py-2 rounded-lg text-sm font-medium transition-all capitalize"
                style={{
                  background: mode === m ? 'linear-gradient(135deg,#6366f1,#8b5cf6)' : 'transparent',
                  color: mode === m ? 'white' : '#8b949e',
                }}>
                {m === 'login' ? '← Sign In' : 'Create Account →'}
              </button>
            ))}
          </div>

          {/* ── LOGIN FORM ── */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Username</label>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="your username" autoFocus className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Password</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                    className={inputCls + ' pr-10'} style={inputStyle} />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-sm">
                    {showPw ? '🙈' : '👁'}
                  </button>
                </div>
              </div>
              {error && <ErrorBanner msg={error} />}
              <SubmitBtn loading={loading} label="Sign In →" />
              <p className="text-center text-xs text-slate-600 pt-1">
                No account yet?{' '}
                <button type="button" onClick={() => { setMode('register'); setError(''); }}
                  className="text-indigo-400 hover:text-indigo-300 font-medium">
                  Create one here
                </button>
              </p>
            </form>
          )}

          {/* ── REGISTER FORM ── */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              {/* Full name */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Full Name *</label>
                <input type="text" value={reg.full_name} onChange={e => setR('full_name', e.target.value)}
                  placeholder="Dr. Priya Sharma" autoFocus className={inputCls} style={inputStyle} />
              </div>

              {/* Username (auto-generated but editable) */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
                  Username * <span className="text-slate-600 normal-case">(auto-generated, editable)</span>
                </label>
                <input type="text" value={reg.username} onChange={e => setR('username', e.target.value.toLowerCase().replace(/\s/g, '.'))}
                  placeholder="dr.sharma" className={inputCls + ' font-mono'} style={inputStyle} />
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Email</label>
                <input type="email" value={reg.email} onChange={e => setR('email', e.target.value)}
                  placeholder="you@college.edu" className={inputCls} style={inputStyle} />
              </div>

              {/* Department + Role side by side */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Department</label>
                  <select value={reg.department} onChange={e => setR('department', e.target.value)}
                    className={inputCls} style={selectStyle}>
                    {DEPARTMENTS.map(d => <option key={d} value={d} style={{ background: '#161b22' }}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Role</label>
                  <select value={reg.role} onChange={e => setR('role', e.target.value)}
                    className={inputCls} style={selectStyle}>
                    {ROLES.map(r => <option key={r} value={r} style={{ background: '#161b22' }}>{r}</option>)}
                  </select>
                </div>
              </div>

              {/* Password + Confirm */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Password *</label>
                  <div className="relative">
                    <input type={showPw ? 'text' : 'password'} value={reg.password}
                      onChange={e => setR('password', e.target.value)} placeholder="min 6 chars"
                      className={inputCls + ' pr-8'} style={inputStyle} />
                    <button type="button" onClick={() => setShowPw(!showPw)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
                      {showPw ? '🙈' : '👁'}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">Confirm *</label>
                  <input type={showPw ? 'text' : 'password'} value={reg.confirm_password}
                    onChange={e => setR('confirm_password', e.target.value)} placeholder="repeat password"
                    className={inputCls} style={{
                      ...inputStyle,
                      borderColor: reg.confirm_password && reg.password !== reg.confirm_password
                        ? 'rgba(239,68,68,0.5)' : 'var(--border)',
                    }} />
                </div>
              </div>

              {/* Password strength */}
              {reg.password && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3].map(n => (
                      <div key={n} className="flex-1 h-1 rounded-full transition-all"
                        style={{
                          background: reg.password.length >= n * 4
                            ? n === 1 ? '#f87171' : n === 2 ? '#fbbf24' : '#4ade80'
                            : 'var(--surface-3)',
                        }} />
                    ))}
                  </div>
                  <p className="text-xs text-slate-600">
                    {reg.password.length < 4 ? 'Too short' : reg.password.length < 8 ? 'Fair' : 'Strong'}
                  </p>
                </div>
              )}

              {error && <ErrorBanner msg={error} />}
              <SubmitBtn loading={loading} label="Create Account →" />
              <p className="text-center text-xs text-slate-600 pt-1">
                Already have an account?{' '}
                <button type="button" onClick={() => { setMode('login'); setError(''); }}
                  className="text-indigo-400 hover:text-indigo-300 font-medium">
                  Sign in here
                </button>
              </p>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-slate-700 mt-4">
          Student Early Warning System · Powered by LangGraph + Groq LLaMA 3
        </p>
      </div>
    </div>
  );
}

function ErrorBanner({ msg }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm"
      style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)' }}>
      <span>⚠️</span>
      <span className="text-red-400">{msg}</span>
    </div>
  );
}

function SubmitBtn({ loading, label }) {
  return (
    <button type="submit" disabled={loading}
      className="w-full py-3 rounded-xl font-semibold text-sm text-white transition-all"
      style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', opacity: loading ? 0.7 : 1 }}>
      {loading ? (
        <span className="flex items-center justify-center gap-2">
          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          Please wait…
        </span>
      ) : label}
    </button>
  );
}
