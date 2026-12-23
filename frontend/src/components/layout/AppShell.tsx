import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Lenis from 'lenis';
import {
  Activity,
  BarChart3,
  Bell,
  Bookmark,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSearch,
  FileText,
  Flame,
  FolderSearch,
  Languages,
  Layers,
  Layers3,
  Lock,
  LogOut,
  Menu,
  Network,
  Orbit,
  Settings,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { ThemeSwitcher } from '../shared/ThemeSwitcher';
import { JobTray } from '../shared/JobTray';

const NAV_ITEMS = [
  { label: 'OVERVIEW', path: '/overview', icon: Activity },
  { label: 'FORGERY LAB', path: '/forgery', icon: Flame },
  { label: 'PRIVACY BLUR', path: '/privacy-blur', icon: Lock },
  { label: 'NLP COERCION', path: '/nlp-coercion', icon: Languages },
  { label: 'ROOM MATCHER', path: '/rooms', icon: Building2 },
  { label: 'OCR TRIAGE', path: '/ocr-triage', icon: FileSearch },
  { label: 'RISK FUSION', path: '/fusion', icon: Layers3 },
  { label: 'NEO4J GRAPH', path: '/graph', icon: Network },
  { label: 'INTELLIGENCE CENTER', path: '/intelligence', icon: Database },
  { label: 'PRE-CHECK', path: '/precheck', icon: ShieldCheck },
  { label: 'INVESTIGATIONS', path: '/investigations', icon: FolderSearch },
  { label: 'RISK CLUSTERS', path: '/clusters', icon: Layers },
  { label: 'THREAT ANALYTICS', path: '/analytics', icon: BarChart3 },
  { label: 'REPORTS', path: '/reports', icon: FileText },
  { label: 'SAVED RECORDS', path: '/saved', icon: Bookmark },
  { label: 'SETTINGS', path: '/settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    api
      .notifications()
      .then((res) => setUnreadCount(res.items.filter((n) => !n.is_read).length))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3.5 py-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--accent-soft)', border: '1px solid var(--border-strong)' }}
          >
            <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display font-bold text-sm tracking-[0.14em] truncate" style={{ color: 'var(--text-primary)' }}>
                AEGISROUTE
              </div>
              <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                PASSIVE OSINT
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex p-1.5 rounded-lg hover:bg-white/5"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-[11px] font-mono tracking-wider transition-all ${
                  isActive ? 'font-semibold' : 'opacity-80 hover:opacity-100'
                }`
              }
              style={({ isActive }) => ({
                background: isActive ? 'var(--accent-soft)' : 'transparent',
                color: isActive ? 'var(--accent-strong)' : 'var(--text-secondary)',
                border: isActive ? '1px solid var(--border-strong)' : '1px solid transparent',
              })}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}

        <div className="pt-2 mt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <NavLink
            to="/experience"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-[11px] font-mono tracking-wider opacity-85 hover:opacity-100"
            style={{ color: 'var(--accent)' }}
          >
            <Orbit className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span className="truncate">AEGIS EXPERIENCE</span>}
          </NavLink>
        </div>
      </nav>

      <div className="p-3 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
        {!collapsed && user && (
          <div className="px-2.5 py-2 rounded-xl" style={{ background: 'var(--bg-input)' }}>
            <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
              {user.full_name}
            </div>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] font-mono uppercase" style={{ color: 'var(--accent)' }}>
                {user.role}
              </span>
              {user.role === 'Admin' && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                  SINGLE ADMIN
                </span>
              )}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs aegis-btn-ghost"
        >
          <LogOut className="w-3.5 h-3.5" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen aegis-atmosphere flex">
      {/* Desktop Floating Glassmorphic Sidebar */}
      <aside
        className={`hidden lg:block sticky top-3 h-[calc(100vh-1.5rem)] ml-3 my-3 rounded-3xl glass-panel transition-all duration-300 flex-shrink-0 ${
          collapsed ? 'w-[76px]' : 'w-[264px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 h-full glass-panel-elevated">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 px-4 sm:px-7 py-3.5 flex items-center justify-between gap-3 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl glass-panel"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>ACTOR-ATTRIBUTED WORKSPACE · {user?.full_name?.toUpperCase() || 'ANALYST'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher compact />
            <Link
              to="/notifications"
              className="relative p-2 rounded-full glass-panel hover:scale-105 transition-transform"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" style={{ color: 'var(--text-primary)' }} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-[10px] font-mono flex items-center justify-center bg-rose-500 text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-7 pb-16 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
        <JobTray />
      </div>
    </div>
  );
}
