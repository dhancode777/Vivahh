import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setInMemoryToken } from '../services/api';
import type { UserSession } from '../types/matrimonial';

interface RegisterPayload {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  profileType: 'Bride' | 'Groom';
  dob: string;
  termsAccepted: boolean;
}

interface AuthContextValue {
  user: UserSession | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserSession>;
  register: (payload: RegisterPayload) => Promise<UserSession>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  adminLogin: (passcode: string) => Promise<UserSession>;
  adminClaim: (payload: { fullName: string; email: string; passcode: string }) => Promise<UserSession>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: UserSession | null }>('/api/auth/me');
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setInMemoryToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setInMemoryToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setInMemoryToken(null);
      setUser(null);
    }
  }, []);

  const adminLogin = useCallback(async (passcode: string) => {
    const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    setInMemoryToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const adminClaim = useCallback(async (payload: { fullName: string; email: string; passcode: string }) => {
    const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/admin/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setInMemoryToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshUser, adminLogin, adminClaim }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
