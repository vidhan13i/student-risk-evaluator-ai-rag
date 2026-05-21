import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 90000,
  headers: { 'Content-Type': 'application/json' },
});

// Auto-attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ew_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const msg = err.response?.data?.detail || err.message || 'API error';
    return Promise.reject(new Error(msg));
  }
);


export const studentApi = {
  health:           ()                 => api.get('/health'),
  dashboard:        (params = {})      => api.get('/dashboard', { params }),
  student:          (id)               => api.get(`/student/${id}`),
  students:         ()                 => api.get('/students'),
  analytics:        ()                 => api.get('/analytics'),
  subjects:         (id)               => api.get(`/student/${id}/subjects`),
  riskExplanation:  (id)               => api.get(`/student/${id}/risk-explanation`),
  generateLetter:   (id, payload)      => api.post(`/student/${id}/generate-letter`, payload),
  addStudent:       (payload)          => api.post('/students/add', payload),
  updateNote:       (id, note)         => api.put(`/student/${id}/note?note=${encodeURIComponent(note)}`),
  deleteStudent:    (id)               => api.delete(`/student/${id}`),
  refresh:          (rebuildRag=false) => api.post(`/refresh?rebuild_rag=${rebuildRag}`),
  upload:           (file) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  // Auth
  login:      (username, password) => {
    const form = new FormData();
    form.append('username', username);
    form.append('password', password);
    return api.post('/auth/login', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  register:   (payload) => api.post('/auth/register', payload),
  authStatus: ()        => api.get('/auth/status'),
  departments: ()       => api.get('/auth/departments'),
  me:         ()        => api.get('/auth/me'),
};

export default api;

// ── Shared constants ────────────────────────────────────────────

export const RISK_CONFIG = {
  high: {
    color: '#f87171',
    bg: 'rgba(239,68,68,0.08)',
    border: 'rgba(239,68,68,0.3)',
    badge: 'bg-red-500/15 text-red-400 border border-red-500/30',
    label: 'High Risk',
    icon: '🔴',
  },
  medium: {
    color: '#fbbf24',
    bg: 'rgba(245,158,11,0.08)',
    border: 'rgba(245,158,11,0.3)',
    badge: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    label: 'Medium Risk',
    icon: '🟡',
  },
  low: {
    color: '#4ade80',
    bg: 'rgba(34,197,94,0.08)',
    border: 'rgba(34,197,94,0.3)',
    badge: 'bg-green-500/15 text-green-400 border border-green-500/30',
    label: 'Low Risk',
    icon: '🟢',
  },
};

export const BRANCH_COLORS = {
  'Computer Engineering': '#6366f1',
  'Information Technology': '#8b5cf6',
  'Electronics & Telecom': '#ec4899',
  'Mechanical Engineering': '#f59e0b',
  'Civil Engineering': '#10b981',
};

export const getBranchColor = (branch) => {
  for (const [key, color] of Object.entries(BRANCH_COLORS)) {
    if (branch?.includes(key.split(' ')[0])) return color;
  }
  return '#6366f1';
};

export const formatScore = (val, decimals = 0) =>
  val !== undefined && val !== null ? Number(val).toFixed(decimals) : '--';

export const getTrendInfo = (slope) => {
  if (slope > 1) return { icon: '↑', color: '#4ade80', label: 'Improving' };
  if (slope < -1) return { icon: '↓', color: '#f87171', label: 'Declining' };
  return { icon: '→', color: '#94a3b8', label: 'Stable' };
};

export const CHART_THEME = {
  tooltip: {
    contentStyle: {
      background: '#161b22',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 8,
      fontSize: 12,
    },
  },
  grid: '#21262d',
  axis: '#484f58',
};
