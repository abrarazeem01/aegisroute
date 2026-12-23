import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  authMode: 'supabase' | 'local_backend';
  login: (email: string, password: string) => Promise<{ mfaRequired: boolean }>;
  register: (payload: { full_name: string; email: string; password: string; role: string; organization: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateLocalUser: (u: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('aegis_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await api.me();
      setUser(profile);
    } catch {
      localStorage.removeItem('aegis_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const cleanEmail = email.trim();
    let supabaseAccessToken: string | undefined;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) throw error;
      supabaseAccessToken = data.session?.access_token;
    }
    const res = await api.login(cleanEmail, password, supabaseAccessToken);
    localStorage.setItem('aegis_token', res.access_token);
    setUser(res.user);
    return { mfaRequired: res.mfa_required };
  };

  const register = async (payload: { full_name: string; email: string; password: string; role: string; organization: string }) => {
    const cleanEmail = payload.email.trim();
    if (isSupabaseConfigured && supabase) {
      const redirectTo = (import.meta.env.VITE_AUTH_REDIRECT_URL as string | undefined) || `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: payload.password,
        options: {
          emailRedirectTo: redirectTo,
          data: { full_name: payload.full_name, role: payload.role },
        },
      });
      if (error) throw error;
    }
    const res = await api.register({ ...payload, email: cleanEmail });
    localStorage.setItem('aegis_token', res.access_token);
    setUser(res.user);
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    await api.logout().catch(() => {});
    localStorage.removeItem('aegis_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authMode: isSupabaseConfigured ? 'supabase' : 'local_backend',
        login,
        register,
        logout,
        refreshUser,
        updateLocalUser: setUser,
      }}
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
