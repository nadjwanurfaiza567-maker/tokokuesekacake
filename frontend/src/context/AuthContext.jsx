import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);
const SESSION_KEY = 'seka-cake-session';

function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return saved && typeof saved.token === 'string' && saved.user ? saved : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  const [loading, setLoading] = useState(Boolean(readSession()));
  const [sessionError, setSessionError] = useState('');

  const saveSession = useCallback((nextSession) => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    setSessionError('');
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setSessionError('');
  }, []);

  useEffect(() => {
    const current = readSession();
    if (!current) {
      setLoading(false);
      return;
    }
    api('/auth/me', { token: current.token })
      .then((result) => saveSession({ ...current, user: result.user }))
      .catch((error) => {
        if (error.status === 401) logout();
        else setSessionError(`Sesi belum dapat diverifikasi: ${error.message}`);
      })
      .finally(() => setLoading(false));
  }, [logout, saveSession]);

  const login = useCallback(async (identifier, password) => {
    const result = await api('/auth/login', {
      method: 'POST',
      body: { identifier, password }
    });
    saveSession(result);
    return result.user;
  }, [saveSession]);

  const register = useCallback(async (form) => {
    const result = await api('/auth/register', {
      method: 'POST',
      body: form
    });
    saveSession(result);
    return result.user;
  }, [saveSession]);

  const value = useMemo(() => ({
    token: session && session.token,
    user: session && session.user,
    loading,
    sessionError,
    login,
    register,
    logout
  }), [session, loading, sessionError, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return context;
}

export function dashboardPath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'penjual') return '/penjual';
  if (role === 'pelanggan') return '/pelanggan';
  return '/';
}
