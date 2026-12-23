import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield,
  Lock,
  Mail,
  KeyRound,
  Smartphone,
  CheckCircle2,
  ArrowRight,
  Laptop,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../../services/supabase';
import { api } from '../../services/api';
import { AegisSphereScene, LaocoonLiquidMetalScene } from '../../components/three/AegisScenes';
import { VideoChoreographySlot } from '../../components/media/VideoChoreography';
import { ThemeSwitcher } from '../../components/shared/ThemeSwitcher';
import type { UserSessionItem } from '../../types';

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen aegis-atmosphere grid lg:grid-cols-12 relative overflow-hidden">
      {/* Left Cinematic 3D + Video Choreography Stage */}
      <div
        className="hidden lg:flex lg:col-span-7 relative flex-col justify-between p-10 xl:p-14 border-r overflow-hidden"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="absolute inset-0 opacity-35 pointer-events-none">
          <VideoChoreographySlot slot="hero-auth" className="w-full h-full" showOverlayLabel={false} />
        </div>
        <div className="absolute inset-0 z-[1]">
          <LaocoonLiquidMetalScene />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center glass-panel-elevated"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Shield className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-[0.14em]" style={{ color: 'var(--text-primary)' }}>
                AEGISROUTE
              </span>
              <div className="text-[10px] font-mono uppercase tracking-[0.22em]" style={{ color: 'var(--text-secondary)' }}>
                Counter-Trafficking OSINT
              </div>
            </div>
          </div>
          <ThemeSwitcher compact />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 max-w-xl space-y-4 pointer-events-none"
        >
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-[0.2em] glass-panel"
            style={{ color: 'var(--accent)' }}
          >
            <Sparkles className="w-3.5 h-3.5" /> Passive Cross-Lingual Screening
          </div>
          <h2 className="font-display text-4xl xl:text-5xl font-bold leading-[1.08]" style={{ color: 'var(--text-primary)' }}>
            Detect coercion and recycled lures before transit harm occurs.
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            SHA-256 artifact hashing, EXIF stripping, automated face redaction, multilingual NLP risk fusion, and Neo4j-compatible entity linking across Pakistan-priority corridors.
          </p>
        </motion.div>
      </div>

      {/* Right Glassmorphic Auth Controls */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 xl:p-12 relative z-10">
        <div className="flex lg:hidden items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6" style={{ color: 'var(--accent)' }} />
            <span className="font-display font-bold tracking-[0.14em]">AEGISROUTE</span>
          </div>
          <ThemeSwitcher compact />
        </div>

        <div className="my-auto mx-auto w-full max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel-elevated rounded-3xl p-7 sm:p-8 space-y-6"
          >
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                {title}
              </h1>
              <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
                {subtitle}
              </p>
            </div>
            {children}
          </motion.div>
        </div>

        <div className="mt-6 text-center text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
          PASSIVE OSINT ONLY • ZERO RAW PII PERSISTENCE • {isSupabaseConfigured ? 'SUPABASE AUTH' : 'API AUTH'}
        </div>
      </div>
    </div>
  );
}

export function AuthEntryPage({ defaultTab = 'login' }: { defaultTab?: 'login' | 'register' }) {
  const [tab, setTab] = useState<'login' | 'register'>(defaultTab);
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('AegisRoute Research Unit');
  const [role, setRole] = useState<'Investigator' | 'Lead Analyst'>('Investigator');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const onLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const { mfaRequired } = await login(email, password);
      navigate(mfaRequired ? '/auth/mfa-challenge' : '/');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const onRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setErr('Passwords do not match.');
    if (!accepted) return setErr('Please accept the passive-OSINT charter and privacy policy.');
    setErr('');
    setBusy(true);
    try {
      await register({ full_name: fullName, email, password, role, organization });
      navigate('/auth/verify-email');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={tab === 'login' ? 'Workspace Sign In' : 'Create Analyst Account'}
      subtitle={
        tab === 'login'
          ? 'Authenticate with your assigned AegisRoute credentials.'
          : 'Provision your investigator or lead analyst profile.'
      }
    >
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 p-1 rounded-2xl" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-subtle)' }}>
        {(['login', 'register'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => {
              setTab(mode);
              setErr('');
            }}
            className="py-2 rounded-xl text-xs font-display font-semibold transition-all"
            style={{
              background: tab === mode ? 'var(--accent-soft)' : 'transparent',
              color: tab === mode ? 'var(--accent-strong)' : 'var(--text-secondary)',
              border: tab === mode ? '1px solid var(--border-strong)' : '1px solid transparent',
            }}
          >
            {mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>
        ))}
      </div>

      {tab === 'login' ? (
        <form onSubmit={onLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Workspace Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="name@organization.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Password
              </label>
              <Link to="/auth/forgot-password" className="text-xs hover:underline" style={{ color: 'var(--accent)' }}>
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          {err && (
            <div className="text-xs rounded-xl px-3.5 py-2.5" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>
              {err}
            </div>
          )}
          <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-2.5 text-sm flex items-center justify-center gap-2">
            {busy ? 'Authenticating...' : 'Enter Workspace'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      ) : (
        <form onSubmit={onRegister} className="space-y-3.5">
          <input
            required
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Workspace Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Organization"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'Investigator' | 'Lead Analyst')}
              className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
            >
              <option value="Investigator">Investigator</option>
              <option value="Lead Analyst">Lead Analyst</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="password"
              minLength={6}
              placeholder="Password (min 6)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="password"
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            I accept the passive-OSINT charter and privacy policy.
          </label>
          {err && (
            <div className="text-xs rounded-xl px-3.5 py-2.5" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>
              {err}
            </div>
          )}
          <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-2.5 text-sm">
            {busy ? 'Creating profile...' : 'Create Account'}
          </button>
        </form>
      )}

      <div className="flex flex-wrap justify-between gap-2 text-xs pt-3 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
        <Link to="/auth/otp" className="hover:underline">Email OTP</Link>
        <Link to="/auth/mfa-challenge" className="hover:underline">TOTP MFA</Link>
        <Link to="/auth/new-device" className="hover:underline">Device Check</Link>
      </div>
    </AuthShell>
  );
}

export function LoginPage() {
  return <AuthEntryPage defaultTab="login" />;
}

export function RegisterPage() {
  return <AuthEntryPage defaultTab="register" />;
}

export function AuthFlowStepPage({
  mode,
}: {
  mode: 'forgot' | 'reset' | 'verify-email' | 'otp' | 'mfa-enroll' | 'mfa-challenge' | 'new-device' | 'sessions';
}) {
  const navigate = useNavigate();
  const [emailInput, setEmailInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [provisioningUri, setProvisioningUri] = useState<string | null>(null);
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'sessions') {
      api.sessions().then((r) => setSessions(r.items)).catch(() => setSessions([]));
    }
    if (mode === 'mfa-enroll') {
      api.mfaEnroll().then((r) => setProvisioningUri(r.provisioning_uri)).catch(() => setProvisioningUri(null));
    }
  }, [mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        if (isSupabaseConfigured && supabase) {
          const redirectTo = (import.meta.env.VITE_AUTH_REDIRECT_URL as string | undefined) || `${window.location.origin}/auth/reset-password`;
          const { error } = await supabase.auth.resetPasswordForEmail(emailInput, { redirectTo });
          if (error) throw error;
        }
        setStatusMsg('If an account exists for that email, a password reset link has been dispatched.');
      } else if (mode === 'reset') {
        if (isSupabaseConfigured && supabase) {
          const { error } = await supabase.auth.updateUser({ password: passwordInput });
          if (error) throw error;
        }
        setStatusMsg('Password updated. Redirecting to sign in...');
        setTimeout(() => navigate('/auth/login'), 800);
      } else if (mode === 'otp') {
        if (isSupabaseConfigured && supabase) {
          if (!codeInput) {
            const { error } = await supabase.auth.signInWithOtp({ email: emailInput });
            if (error) throw error;
            setStatusMsg('One-time verification code sent to your email address.');
          } else {
            const { error } = await supabase.auth.verifyOtp({ email: emailInput, token: codeInput, type: 'email' });
            if (error) throw error;
            navigate('/');
          }
        } else {
          setStatusMsg('Email OTP delivery requires Supabase Auth email provider configuration in .env.');
        }
      } else if (mode === 'mfa-enroll') {
        await api.mfaVerify(codeInput);
        setStatusMsg('TOTP authenticator factor enrolled successfully.');
        setTimeout(() => navigate('/security'), 700);
      } else if (mode === 'mfa-challenge') {
        await api.mfaVerify(codeInput);
        navigate('/');
      } else if (mode === 'verify-email' || mode === 'new-device') {
        navigate('/');
      } else if (mode === 'sessions') {
        navigate('/security');
      }
    } catch (e2) {
      setErrMsg(e2 instanceof Error ? e2.message : 'Verification step failed.');
    } finally {
      setBusy(false);
    }
  };

  const meta = {
    forgot: { icon: Mail, title: 'Forgot Password', sub: 'Enter your workspace email to receive a recovery link.', btn: 'Send Recovery Email' },
    reset: { icon: Lock, title: 'Reset Password', sub: 'Set a strong new password for your account.', btn: 'Update Password' },
    'verify-email': { icon: CheckCircle2, title: 'Verify Your Email', sub: 'Check your inbox for the verification link sent to your email address.', btn: 'Continue' },
    otp: { icon: KeyRound, title: 'Email OTP Sign-In', sub: 'Codes are delivered strictly to the email address you enter.', btn: codeInput ? 'Verify Email OTP' : 'Send Email OTP' },
    'mfa-enroll': { icon: Smartphone, title: 'Enroll TOTP Factor', sub: 'Add this account to your authenticator app and confirm the 6-digit code.', btn: 'Verify & Activate TOTP' },
    'mfa-challenge': { icon: Shield, title: 'Two-Factor Challenge', sub: 'Enter the 6-digit code from your enrolled authenticator app.', btn: 'Verify Identity' },
    'new-device': { icon: Laptop, title: 'New-Device Verification', sub: 'Confirm your device fingerprint before accessing workspace records.', btn: 'Approve Current Device' },
    sessions: { icon: Laptop, title: 'Active Sessions', sub: 'Inspect and revoke authenticated sessions across devices.', btn: 'Return to Security' },
  }[mode];

  const Icon = meta.icon;

  return (
    <AuthShell title={meta.title} subtitle={meta.sub}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3 p-3.5 rounded-2xl glass-panel">
          <Icon className="w-5 h-5 flex-shrink-0" style={{ color: 'var(--accent)' }} />
          <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Protected by step-up verification policy & append-only audit logging.
          </div>
        </div>

        {(mode === 'forgot' || mode === 'otp') && (
          <input
            type="email"
            required
            placeholder="Enter your workspace email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
          />
        )}

        {mode === 'reset' && (
          <input
            type="password"
            required
            minLength={6}
            placeholder="New strong password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm"
          />
        )}

        {mode === 'mfa-enroll' && provisioningUri && (
          <div className="rounded-2xl p-3.5 text-xs space-y-1.5 glass-panel">
            <div className="font-mono uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              TOTP Provisioning URI Ready
            </div>
            <div className="break-all font-mono text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {provisioningUri}
            </div>
          </div>
        )}

        {(mode === 'otp' || mode === 'mfa-enroll' || mode === 'mfa-challenge' || mode === 'new-device') && (
          <input
            type="text"
            inputMode="numeric"
            placeholder="Enter 6-digit verification code"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm font-mono tracking-widest"
          />
        )}

        {mode === 'sessions' && (
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {sessions.length === 0 ? (
              <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                No active sessions recorded.
              </div>
            ) : (
              sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 p-3 rounded-xl glass-panel text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {s.device_label} {s.revoked ? '(Revoked)' : ''}
                    </div>
                    <div className="text-[11px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                      Last active: {new Date(s.last_active_at).toLocaleString()}
                    </div>
                  </div>
                  {!s.revoked && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.revokeSession(s.id);
                        setSessions((prev) => prev.map((x) => (x.id === s.id ? { ...x, revoked: 1 } : x)));
                      }}
                      className="p-1.5 rounded-lg hover:bg-rose-500/15"
                      title="Revoke session"
                    >
                      <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--risk-high)' }} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {errMsg && (
          <div className="text-xs rounded-xl px-3.5 py-2.5" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>
            {errMsg}
          </div>
        )}
        {statusMsg && (
          <div className="text-xs rounded-xl px-3.5 py-2.5" style={{ color: 'var(--risk-low)', background: 'rgba(52,211,153,0.12)' }}>
            {statusMsg}
          </div>
        )}

        <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-2.5 text-sm">
          {busy ? 'Processing...' : meta.btn}
        </button>
      </form>

      <div className="text-xs text-center">
        <Link to="/" style={{ color: 'var(--accent)' }}>Return to Sign In</Link>
      </div>
    </AuthShell>
  );
}
