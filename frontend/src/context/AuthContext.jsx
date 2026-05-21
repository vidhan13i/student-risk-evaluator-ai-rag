import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { studentApi } from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [teacher, setTeacher] = useState(null);
  const [loading, setLoading] = useState(true); // checking stored token on boot

  // On mount — try to restore session from localStorage
  useEffect(() => {
    const token = localStorage.getItem('ew_token');
    const stored = localStorage.getItem('ew_teacher');
    if (token && stored) {
      try {
        setTeacher(JSON.parse(stored));
      } catch {}
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await studentApi.login(username, password);
    const { access_token, teacher: teacherData } = res.data;
    localStorage.setItem('ew_token', access_token);
    localStorage.setItem('ew_teacher', JSON.stringify(teacherData));
    setTeacher(teacherData);
    return teacherData;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await studentApi.register(payload);
    const { access_token, teacher: teacherData } = res.data;
    localStorage.setItem('ew_token', access_token);
    localStorage.setItem('ew_teacher', JSON.stringify(teacherData));
    setTeacher(teacherData);
    return teacherData;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('ew_token');
    localStorage.removeItem('ew_teacher');
    setTeacher(null);
  }, []);

  return (
    <AuthContext.Provider value={{ teacher, loading, login, register, logout, isAuthenticated: !!teacher }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
