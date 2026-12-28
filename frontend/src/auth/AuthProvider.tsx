import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, onAuthError, post, setTokenProvider } from '../api/client';
import { decodeJwtPayload } from './auth-core';

export type AuthUser = { email: string; nama: string; credential: string };

type AuthContextValue = {
  user: AuthUser | null;
  authNotice: string;
  login: (credential: string) => Promise<void>;
  logout: () => void;
};

type Sesi = { token: string; email: string; nama: string };

// Sesi backend (HMAC, tanpa kedaluwarsa) disimpan permanen di perangkat.
const STORAGE_KEY = 'bt_sesi';
const LEGACY_KEY = 'bt_token';
const AuthContext = createContext<AuthContextValue | null>(null);

function bacaSesi(): AuthUser | null {
  sessionStorage.removeItem(LEGACY_KEY);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Sesi;
    if (s && typeof s.token === 'string' && s.token && typeof s.email === 'string' && s.email) {
      return { email: s.email, nama: s.nama || s.email, credential: s.token };
    }
  } catch {
    /* data rusak: anggap belum login */
  }
  localStorage.removeItem(STORAGE_KEY);
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(bacaSesi);
  const [authNotice, setAuthNotice] = useState('');
  const tokenRef = useRef<string | null>(user?.credential ?? null);
  // Daftarkan token secara sinkron saat render: efek anak (query) berjalan
  // sebelum efek AuthProvider, jadi token harus sudah siap sebelum request pertama.
  tokenRef.current = user?.credential ?? null;
  setTokenProvider(() => tokenRef.current);

  useEffect(() => {
    onAuthError(err => {
      if (err.code === 'TOKEN_KEDALUWARSA') {
        setAuthNotice('Sesi login berakhir. Silakan masuk lagi dengan Google.');
      } else {
        setAuthNotice('Akun Google Anda tidak terdaftar atau tidak aktif. Hubungi admin.');
      }
      tokenRef.current = null;
      localStorage.removeItem(STORAGE_KEY);
      setUser(null);
    });
    return () => onAuthError(null);
  }, []);

  const login = async (credential: string) => {
    const p = decodeJwtPayload(credential);
    if (!p?.email) {
      setAuthNotice('Token login tidak valid. Coba lagi.');
      return;
    }
    try {
      const res = await post<{ token: string; email: string }>('login', { credential });
      if (!res?.token) throw new Error('Server tidak mengembalikan sesi login.');
      const email = res.email || p.email;
      const nama = p.name || email;
      const sesi: Sesi = { token: res.token, email, nama };
      tokenRef.current = res.token;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sesi));
      setAuthNotice('');
      setUser({ email, nama, credential: res.token });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AKSES_DITOLAK') {
        setAuthNotice('Akun Google Anda tidak terdaftar atau tidak aktif. Hubungi admin.');
      } else if (err instanceof ApiError && err.code === 'TOKEN_KEDALUWARSA') {
        setAuthNotice('Token login tidak valid atau kedaluwarsa. Coba lagi.');
      } else {
        setAuthNotice(err instanceof Error ? err.message : 'Gagal masuk. Coba lagi.');
      }
    }
  };

  const logout = () => {
    tokenRef.current = null;
    localStorage.removeItem(STORAGE_KEY);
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
