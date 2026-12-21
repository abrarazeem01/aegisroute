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
    try {
      const savedEmail = localStorage.getItem('aegis_email') || 'analyst@aegisroute.org';
      const profile = await api.me(savedEmail);
      setUser(profile);
    } catch {
      // Fallback profile only if backend is unreachable so UI stays navigable
      setUser({
        id: 'usr-lead-01',
        full_name: 'Hamza Siddiqui',
        email: 'analyst@aegisroute.org',
        role: 'Lead Analyst',
        organization: 'AegisRoute Intelligence Lab',
        designation: 'Lead Corridor Intelligence Analyst',
        department: 'Anti-Trafficking & OSINT',
        country: 'Pakistan',
        preferred_language: 'en',
        time_zone: 'Asia/Karachi',
        theme_preference: 'obsidian',
        mfa_enabled: false,
        notification_preferences: { high_risk_alerts: true, cluster_updates: true, weekly_digest: false },
        created_at: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
    const res = await api.login(email, password);
    localStorage.setItem('aegis_token', res.access_token);
    localStorage.setItem('aegis_email', res.user.email);
    setUser(res.user);
    return { mfaRequired: res.mfa_required };
  };

  const register = async (payload: { full_name: string; email: string; password: string; role: string; organization: string }) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signUp({
        email: payload.email,
        password: payload.password,
        options: { data: { full_name: payload.full_name, role: payload.role } },
      });
      if (error) throw error;
    }
    const res = await api.register(payload);
    localStorage.setItem('aegis_token', res.access_token);
    localStorage.setItem('aegis_email', res.user.email);
    setUser(res.user);
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    localStorage.removeItem('aegis_token');
    localStorage.removeItem('aegis_email');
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
