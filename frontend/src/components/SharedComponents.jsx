import { RISK_CONFIG, formatScore, getTrendInfo } from '../utils/api';

// ── Risk Badge ─────────────────────────────────────────────────
export const RiskBadge = ({ level, size = 'sm' }) => {
  const cfg = RISK_CONFIG[level] || RISK_CONFIG.medium;
  const sizeClass = size === 'lg'
    ? 'px-3 py-1 text-sm font-semibold'
    : 'px-2 py-0.5 text-xs font-semibold';
  return (
    <span className={`rounded-full uppercase tracking-wider ${sizeClass} ${cfg.badge}`}>
      {cfg.icon} {level}
    </span>
  );
};

// ── Risk Score Ring ────────────────────────────────────────────
export const RiskRing = ({ score, level, size = 80 }) => {
  const cfg = RISK_CONFIG[level] || RISK_CONFIG.medium;
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - (score || 0) / 100);
  return (
    <svg width={size} height={size} className="rotate-[-90deg]">
      <circle cx={size/2} cy={size/2} r={r} fill="none"
        stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
      <circle cx={size/2} cy={size/2} r={r} fill="none"
        stroke={cfg.color} strokeWidth="8"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        className="risk-ring"
      />
      <text x={size/2} y={size/2} textAnchor="middle" dominantBaseline="central"
        fill={cfg.color} fontSize={size * 0.22} fontWeight="700"
        className="rotate-90" style={{ transform: `rotate(90deg)`, transformOrigin: `${size/2}px ${size/2}px` }}>
        {Math.round(score || 0)}
      </text>
    </svg>
  );
};

// ── Sparkline ──────────────────────────────────────────────────
export const Sparkline = ({ scores, width = 80, height = 28 }) => {
  const vals = scores ? Object.values(scores) : [];
  if (vals.length < 2) return null;
  const min = Math.min(...vals), max = Math.max(...vals);
  const pad = 4;
  const pts = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * (width - pad * 2);
    const y = height - pad - ((v - min) / (max - min || 1)) * (height - pad * 2);
    return `${x},${y}`;
  });
  const isDown = vals[vals.length - 1] < vals[0];
  const col = isDown ? '#f87171' : '#4ade80';
  return (
    <svg width={width} height={height}>
      <polyline fill="none" stroke={col} strokeWidth="1.5" points={pts.join(' ')} />
      {pts.map((p, i) => {
        const [x, y] = p.split(',');
        return <circle key={i} cx={x} cy={y} r="2.5" fill={col} />;
      })}
    </svg>
  );
};

// ── Stat Card ─────────────────────────────────────────────────
export const StatCard = ({ label, value, sub, color = '#6366f1', icon, trend }) => (
  <div
    className="rounded-xl p-5 flex flex-col gap-2 transition-all duration-200 hover:-translate-y-0.5"
    style={{
      background: 'var(--surface-2)',
      border: '1px solid var(--border)',
    }}
  >
    <div className="flex items-center justify-between">
      <span className="text-slate-400 text-xs font-medium uppercase tracking-wider">{label}</span>
      <span className="text-lg">{icon}</span>
    </div>
    <span className="text-3xl font-bold tracking-tight" style={{ color }}>{value}</span>
    {sub && <span className="text-slate-500 text-xs">{sub}</span>}
    {trend && (
      <div className="flex items-center gap-1 mt-1">
        <span style={{ color: trend.color }} className="text-xs font-medium">
          {trend.icon} {trend.label}
        </span>
      </div>
    )}
  </div>
);

// ── Loading Spinner ────────────────────────────────────────────
export const LoadingSpinner = ({ message = 'Loading…', sub }) => (
  <div className="flex flex-col items-center justify-center py-20 gap-3">
    <div className="relative">
      <div className="w-14 h-14 rounded-full border-4 border-indigo-500/20" />
      <div className="w-14 h-14 rounded-full border-4 border-transparent border-t-indigo-500 animate-spin absolute inset-0" />
    </div>
    <p className="text-slate-300 text-sm font-medium">{message}</p>
    {sub && <p className="text-slate-600 text-xs max-w-xs text-center">{sub}</p>}
  </div>
);

// ── Error State ────────────────────────────────────────────────
export const ErrorState = ({ message, onRetry }) => (
  <div className="flex flex-col items-center justify-center py-20 gap-4">
    <div
      className="rounded-xl p-6 max-w-md text-center"
      style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)' }}
    >
      <div className="text-4xl mb-3">⚠️</div>
      <h2 className="text-red-400 font-semibold text-base mb-2">Connection Failed</h2>
      <p className="text-slate-400 text-sm mb-3">{message}</p>
      <p className="text-slate-600 text-xs mb-4">
        Ensure FastAPI is running:{' '}
        <code className="bg-slate-800 px-1.5 py-0.5 rounded text-slate-300">
          uvicorn main:app --reload
        </code>
      </p>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-primary">
          ↺ Retry
        </button>
      )}
    </div>
  </div>
);

// ── Empty State ────────────────────────────────────────────────
export const EmptyState = ({ icon = '📭', title, message }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3">
    <span className="text-5xl">{icon}</span>
    <h3 className="text-slate-300 font-semibold">{title}</h3>
    {message && <p className="text-slate-500 text-sm text-center max-w-xs">{message}</p>}
  </div>
);

// ── Section Header ─────────────────────────────────────────────
export const SectionHeader = ({ title, sub, action }) => (
  <div className="flex items-start justify-between mb-4">
    <div>
      <h2 className="text-base font-semibold text-slate-100">{title}</h2>
      {sub && <p className="text-slate-500 text-xs mt-0.5">{sub}</p>}
    </div>
    {action}
  </div>
);

// ── Feature Contribution Bar ───────────────────────────────────
export const ContributionBar = ({ feature, value, pct, label }) => {
  const barColor = pct > 35 ? '#f87171' : pct > 20 ? '#fbbf24' : '#6366f1';
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-300">{feature}</span>
        <span className="text-slate-500 font-mono">{label || `${value}`} · {pct}%</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface-3)' }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, background: barColor }}
        />
      </div>
    </div>
  );
};

// ── Subject Status Badge ───────────────────────────────────────
export const SubjectStatusBadge = ({ status }) => {
  const map = {
    passing:  'bg-green-500/10 text-green-400 border-green-500/25',
    at_risk:  'bg-amber-500/10 text-amber-400 border-amber-500/25',
    failing:  'bg-red-500/10 text-red-400 border-red-500/25',
  };
  return (
    <span className={`px-2 py-0.5 text-xs rounded-full border ${map[status] || map.at_risk}`}>
      {status?.replace('_', ' ')}
    </span>
  );
};

// ── Trend Pill ────────────────────────────────────────────────
export const TrendPill = ({ slope }) => {
  const t = getTrendInfo(slope);
  return (
    <span className="text-xs font-medium" style={{ color: t.color }}>
      {t.icon} {t.label}
    </span>
  );
};
