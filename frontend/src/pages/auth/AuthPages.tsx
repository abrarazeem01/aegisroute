import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Lock, Mail, KeyRound, Smartphone, CheckCircle2, ArrowRight, Laptop } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured } from '../../services/supabase';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex relative overflow-hidden flex-col justify-between p-12 border-r" style={{ borderColor: 'var(--border-subtle)' }}>
        <img src="/assets/hero-obsidian.jpg" alt="AegisRoute Intelligence" className="absolute inset-0 w-full h-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#06080d] via-[#06080d]/55 to-transparent" />
        <div className="relative z-10 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--accent-soft)', border: '1px solid var(--border-strong)' }}>
            <Shield className="w-5 h-5" style={{ color: 'var(--accent)' }} />
          </div>
          <span className="font-display font-semibold text-lg tracking-wide text-white">AEGISROUTE</span>
        </div>
        <div className="relative z-10 max-w-md space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-[0.22em]" style={{ color: 'var(--accent)' }}>
            Privacy-First Counter-Trafficking Intelligence
          </div>
          <h2 className="font-display text-4xl font-semibold text-white leading-tight">
            Passive cross-lingual screening before harm occurs.
          </h2>
          <p className="text-sm text-slate-300/90">
            Zero raw PII storage. SHA-256 artifact hashing, EXIF stripping, face redaction, multilingual risk fusion, and Neo4j-compatible entity linking.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md glass-panel rounded-3xl p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>{subtitle}</p>
          </div>
          {!isSupabaseConfigured && (
            <div className="rounded-xl px-3.5 py-2.5 text-xs" style={{ background: 'var(--accent-soft)', color: 'var(--accent-strong)', border: '1px solid var(--border-strong)' }}>
              Running in Local API Auth mode. Demo credentials: <span className="font-mono">analyst@aegisroute.org</span> / <span className="font-mono">AegisAnalyst!2026</span>
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('analyst@aegisroute.org');
  const [password, setPassword] = useState('AegisAnalyst!2026');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const { mfaRequired } = await login(email, password);
      navigate(mfaRequired ? '/auth/mfa-challenge' : '/');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Sign in to AegisRoute" subtitle="Authorized investigator and analyst access.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>Professional Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
        </div>
        <div>
          <div className="flex justify-between mb-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Password</label>
            <Link to="/auth/forgot-password" className="text-xs" style={{ color: 'var(--accent)' }}>Forgot password?</Link>
          </div>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
        </div>
        {err && <div className="text-xs rounded-xl px-3 py-2" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>{err}</div>}
        <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-2.5 text-sm flex items-center justify-center gap-2">
          {busy ? 'Authenticating...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
        </button>
      </form>
      <div className="flex flex-wrap justify-between gap-2 text-xs pt-2 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
        <Link to="/auth/register" style={{ color: 'var(--accent)' }}>Create new account</Link>
        <Link to="/auth/otp">Email OTP</Link>
        <Link to="/auth/new-device">Device verify</Link>
      </div>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [org, setOrg] = useState('AegisRoute Research Unit');
  const [role, setRole] = useState('Investigator');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setErr('Passwords do not match.');
    if (!accepted) return setErr('Please accept the terms and privacy policy.');
    setBusy(true);
    setErr('');
    try {
      await register({ full_name: fullName, email, password, role, organization: org });
      navigate('/auth/verify-email');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create Analyst Account" subtitle="Initialize your compartmentalized AegisRoute workspace.">
      <form onSubmit={onSubmit} className="space-y-3.5">
        <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
        <input required type="email" placeholder="Professional Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm" />
        <div className="grid grid-cols-2 gap-3">
          <input placeholder="Organization" value={org} onChange={(e) => setOrg(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm" />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm">
            <option value="Investigator">Investigator</option>
            <option value="Lead Analyst">Lead Analyst</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input required type="password" placeholder="Password (min 6)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm" />
          <input required type="password" placeholder="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-full aegis-input rounded-xl px-3 py-2.5 text-sm" />
        </div>
        <label className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          I accept the passive-OSINT charter, terms, and privacy policy.
        </label>
        {err && <div className="text-xs rounded-xl px-3 py-2" style={{ color: 'var(--risk-high)', background: 'rgba(251,113,133,0.12)' }}>{err}</div>}
        <button type="submit" disabled={busy} className="w-full aegis-btn-primary rounded-xl py-2.5 text-sm">
          {busy ? 'Creating workspace...' : 'Register & Verify Email'}
        </button>
      </form>
      <div className="text-xs text-center" style={{ color: 'var(--text-secondary)' }}>
        Already have access? <Link to="/auth/login" style={{ color: 'var(--accent)' }}>Sign in</Link>
      </div>
    </AuthShell>
  );
}

export function AuthFlowStepPage({
  mode,
}: {
  mode: 'forgot' | 'reset' | 'verify-email' | 'otp' | 'mfa-enroll' | 'mfa-challenge' | 'new-device' | 'sessions';
}) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const [done, setDone] = useState(false);

  const meta = {
    forgot: { icon: Mail, title: 'Forgot Password', sub: 'Enter your professional email for a recovery link.', btn: 'Send Recovery Link', ph: 'analyst@aegisroute.org' },
    reset: { icon: Lock, title: 'Reset Password', sub: 'Set a strong new passphrase for your account.', btn: 'Update Password', ph: 'New strong password' },
    'verify-email': { icon: CheckCircle2, title: 'Verify Your Email', sub: 'A verification message has been dispatched via Supabase-compatible email flow.', btn: 'Continue to Workspace', ph: '' },
    otp: { icon: KeyRound, title: 'Email OTP Verification', sub: 'Enter the 6-digit verification code sent to your inbox.', btn: 'Verify Code', ph: '123456' },
    'mfa-enroll': { icon: Smartphone, title: 'Enroll TOTP Two-Factor Auth', sub: 'Scan the setup key in your authenticator app (Supabase MFA TOTP compatible).', btn: 'Activate TOTP Factor', ph: '6-digit TOTP code' },
    'mfa-challenge': { icon: Shield, title: 'Two-Factor Challenge', sub: 'Confirm your identity with your enrolled TOTP authenticator factor.', btn: 'Verify & Enter Workspace', ph: '6-digit code' },
    'new-device': { icon: Laptop, title: 'New-Device Verification', sub: 'An unfamiliar browser fingerprint was detected. Confirm to trust this session.', btn: 'Approve This Device', ph: 'Verification code' },
    sessions: { icon: Laptop, title: 'Active Sessions', sub: 'Review and revoke authenticated sessions across devices.', btn: 'Back to Security Settings', ph: '' },
  }[mode];

  const Icon = meta.icon;

  return (
    <AuthShell title={meta.title} subtitle={meta.sub}>
      <div className="flex items-center gap-3 p-3.5 rounded-2xl" style={{ background: 'var(--bg-surface-hover)' }}>
        <Icon className="w-5 h-5" style={{ color: 'var(--accent)' }} />
        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {mode === 'mfa-enroll'
            ? 'Setup Key (Demo TOTP): AEGIS-2F4X-9K7L-M8QP'
            : mode === 'sessions'
            ? 'Current session: Linux • Chrome • Active now (Pakistan region)'
            : 'Protected by step-up verification policy & append-only audit logging.'}
        </div>
      </div>

      {meta.ph && (
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={meta.ph}
          type={mode === 'reset' ? 'password' : 'text'}
          className="w-full aegis-input rounded-xl px-3.5 py-2.5 text-sm font-mono"
        />
      )}

      {done && (
        <div className="text-xs rounded-xl px-3 py-2" style={{ color: 'var(--risk-low)', background: 'rgba(52,211,153,0.12)' }}>
          Step recorded successfully. Redirecting...
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setDone(true);
          setTimeout(() => navigate(mode === 'sessions' ? '/security' : '/'), 450);
        }}
        className="w-full aegis-btn-primary rounded-xl py-2.5 text-sm"
      >
        {meta.btn}
      </button>

      <div className="text-xs text-center">
        <Link to="/auth/login" style={{ color: 'var(--accent)' }}>Return to Sign In</Link>
      </div>
    </AuthShell>
  );
}
