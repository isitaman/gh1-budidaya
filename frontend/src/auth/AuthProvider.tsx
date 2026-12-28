import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthError, setTokenProvider } from '../api/client';
import { decodeJwtPayload, tokenMasihValid } from './auth-core';

export type AuthUser = { email: string; nama: string; credential: string };

type AuthContextValue = {
  user: AuthUser | null;
  authNotice: string;
  login: (credential: string) => void;
  logout: () => void;
};

const STORAGE_KEY = 'bt_token';
const AuthContext = createContext<AuthContextValue | null>(null);

function bacaSesi(): AuthUser | null {
  const token = sessionStorage.getItem(STORAGE_KEY);
  if (!token || !tokenMasihValid(token, Date.now())) {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
  const p = decodeJwtPayload(token);
  if (!p?.email) return null;
  return { email: p.email, nama: p.name || p.email, credential: token };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(bacaSesi);
  const [authNotice, setAuthNotice] = useState('');
  const tokenRef = useRef<string | null>(user?.credential ?? null);

  useEffect(() => {
    setTokenProvider(() => tokenRef.current);
    onAuthError(err => {
      if (err.code === 'TOKEN_KEDALUWARSA') {
        setAuthNotice('Sesi login berakhir. Silakan masuk lagi dengan Google.');
      } else {
        setAuthNotice('Akun Google Anda tidak terdaftar atau tidak aktif. Hubungi admin.');
      }
      tokenRef.current = null;
      sessionStorage.removeItem(STORAGE_KEY);
      setUser(null);
    });
    return () => onAuthError(null);
  }, []);

  const login = (credential: string) => {
    const p = decodeJwtPayload(credential);
    if (!p?.email) {
      setAuthNotice('Token login tidak valid. Coba lagi.');
      return;
    }
    tokenRef.current = credential;
    sessionStorage.setItem(STORAGE_KEY, credential);
    setAuthNotice('');
    setUser({ email: p.email, nama: p.name || p.email, credential });
  };

  const logout = () => {
    tokenRef.current = null;
    sessionStorage.removeItem(STORAGE_KEY);
    try { window.google?.accounts.id.disableAutoSelect(); } catch { /* GIS belum termuat */ }
    setUser(null);
  };

  const value = useMemo(() => ({ user, authNotice, login, logout }), [user, authNotice]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus di dalam AuthProvider');
  return ctx;
}
