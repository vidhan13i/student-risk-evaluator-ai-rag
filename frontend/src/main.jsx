import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import StudentDetail from './pages/StudentDetail';
import Interventions from './pages/Interventions';
import LetterGeneration from './pages/LetterGeneration';
import AddStudent from './pages/AddStudent';
import './index.css';

// ── Protected Route guard ─────────────────────────────────────
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null; // wait for localStorage check
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

// ── Public Route (redirect if already logged in) ──────────────
function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return null;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return children;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public — Login */}
          <Route path="/login" element={
            <PublicRoute><Login /></PublicRoute>
          } />

          {/* Protected — All app pages inside Layout */}
          <Route element={
            <ProtectedRoute><Layout /></ProtectedRoute>
          }>
            <Route path="/"                    element={<Dashboard />} />
            <Route path="/student/:studentId"  element={<StudentDetail />} />
            <Route path="/interventions"        element={<Interventions />} />
            <Route path="/letter/:studentId"   element={<LetterGeneration />} />
            <Route path="/add-student"         element={<AddStudent />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
