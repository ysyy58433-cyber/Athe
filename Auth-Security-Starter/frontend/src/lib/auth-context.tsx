'use client';
import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {AuthApi, setAuthCallbacks, type User} from './api';

type Ctx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  setSession: (token: string, user: User) => void;
  clearSession: () => void;
  refreshMe: () => Promise<User | null>;
  logout: () => Promise<void>;
};
const AuthCtx = createContext<Ctx | null>(null);
const TOKEN_KEY = 'ass_access_token';

export function AuthProvider({children}:{children:React.ReactNode}) {
  const [user, setUser] = useState<User|null>(null);
  const [token, setToken] = useState<string|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string|null>(null);

  useEffect(() => {
    setAuthCallbacks(
      (t) => { sessionStorage.setItem(TOKEN_KEY, t); setToken(t); },
      () => { sessionStorage.removeItem(TOKEN_KEY); setToken(null); setUser(null); },
    );
    const t = typeof window !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;
    if (t) setToken(t);
    (async () => {
      try {
        let access = t;
        if (!access) {
          try { const r = await AuthApi.refresh(); access = r.access_token; sessionStorage.setItem(TOKEN_KEY, access); setToken(access); } catch { access = null; }
        }
        if (access) {
          const me = await AuthApi.me(access);
          setUser(me);
        }
      } catch (e:any) {
        sessionStorage.removeItem(TOKEN_KEY); setToken(null); setUser(null);
      } finally { setLoading(false); }
    })();
  }, []);

  const value = useMemo<Ctx>(() => ({
    user, token, loading, error,
    setSession: (t,u) => { sessionStorage.setItem(TOKEN_KEY,t); setToken(t); setUser(u); setError(null); },
    clearSession: () => { sessionStorage.removeItem(TOKEN_KEY); setToken(null); setUser(null); },
    refreshMe: async () => {
      const t = sessionStorage.getItem(TOKEN_KEY) || token;
      if (!t) return null;
      const me = await AuthApi.me(t); setUser(me); return me;
    },
    logout: async () => { try { await AuthApi.logout(); } catch {} sessionStorage.removeItem(TOKEN_KEY); setToken(null); setUser(null); }
  }), [user, token, loading, error]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
