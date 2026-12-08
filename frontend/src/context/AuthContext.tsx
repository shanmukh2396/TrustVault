import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setCsrfToken } from '@/lib/api';
import { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  expiresAt: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await api.get<{
        authenticated: boolean;
        user: User | null;
        csrfToken: string | null;
        expiresAt: string | null;
      }>('/auth/session');
      if (res.data.authenticated && res.data.user) {
        setUser(res.data.user);
        setExpiresAt(res.data.expiresAt);
        setCsrfToken(res.data.csrfToken);
      } else {
        setUser(null);
        setExpiresAt(null);
        setCsrfToken(null);
      }
    } catch {
      setUser(null);
      setExpiresAt(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<{ user: User; csrfToken: string; expiresAt: string }>('/auth/login', {
      email,
      password,
    });
    setUser(res.data.user);
    setExpiresAt(res.data.expiresAt);
    setCsrfToken(res.data.csrfToken);
    return res.data.user;
  }, []);

  const register = useCallback(
    async (input: { name: string; email: string; password: string; confirmPassword: string }) => {
      const res = await api.post<{ user: User; csrfToken: string; expiresAt: string }>(
        '/auth/register',
        input
      );
      setUser(res.data.user);
      setExpiresAt(res.data.expiresAt);
      setCsrfToken(res.data.csrfToken);
      return res.data.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Always clear local session state even if server session already expired
    } finally {
      setUser(null);
      setExpiresAt(null);
      setCsrfToken(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        expiresAt,
        loading,
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
