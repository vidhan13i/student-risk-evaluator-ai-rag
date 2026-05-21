import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/',              label: 'Dashboard',     icon: '⊞', end: true },
  { to: '/interventions', label: 'Interventions', icon: '⚡', end: false },
  { to: '/add-student',   label: 'Add Student',   icon: '+', end: false },
];

export default function Layout() {
  const { teacher, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--surface-0)' }}>
      {/* ── Top Navigation Bar ── */}
      <header
        className="sticky top-0 z-50 border-b"
        style={{
          background: 'rgba(13,17,23,0.85)',
          backdropFilter: 'blur(16px)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-screen-2xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-base font-bold"
              style={{ background: 'linear-gradient(135deg,#6366f1,#a855f7)' }}
            >
              🎓
            </div>
            <div>
              <span className="font-bold text-sm text-white tracking-tight">
                EarlyWarning<span className="gradient-text">AI</span>
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 ml-2">Faculty Dashboard</span>
            </div>
          </div>

          {/* Nav links */}
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(({ to, label, icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/25'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }`
                }
              >
                <span className="text-xs font-bold">{icon}</span>
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right: live status + teacher + logout */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5">
              <span className="pulse-dot" />
              <span className="text-xs text-slate-500">Groq LLaMA 3</span>
            </div>

            <a
              href="http://localhost:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost text-xs px-2 py-1 hidden md:inline-flex"
            >
              API ↗
            </a>

            {/* Teacher avatar + info */}
            {teacher && (
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                  style={{ background: 'linear-gradient(135deg,#6366f1,#a855f7)', color: 'white' }}>
                  {teacher.avatar}
                </div>
                <div className="hidden sm:block text-right">
                  <div className="text-xs font-medium text-slate-200 leading-none">
                    {teacher.full_name.split(' ').slice(0, 2).join(' ')}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{teacher.role}</div>
                </div>
              </div>
            )}

            <button
              onClick={handleLogout}
              className="btn btn-ghost text-xs px-2 py-1 text-red-400 hover:text-red-300 hover:bg-red-500/10"
              title="Sign out"
            >
              ⏻ Sign out
            </button>
          </div>
        </div>
      </header>

      {/* ── Page Content ── */}
      <main className="flex-1 max-w-screen-2xl mx-auto w-full px-6 py-6">
        <div className="page-enter">
          <Outlet />
        </div>
      </main>

      {/* ── Footer ── */}
      <footer
        className="border-t text-center py-3"
        style={{ borderColor: 'var(--border)' }}
      >
        <p className="text-xs text-slate-600">
          Student Early Warning System · Powered by LangGraph + Groq LLaMA 3 + FastAPI
          {teacher && (
            <span className="ml-3 text-slate-700">· Signed in as {teacher.full_name}</span>
          )}
        </p>
      </footer>
    </div>
  );
}
