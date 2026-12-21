import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  ShieldCheck,
  SearchCheck,
  Briefcase,
  Share2,
  Layers,
  Building2,
  BarChart3,
  Activity,
  Globe,
  Network,
  Bookmark,
  FolderKanban,
  FileDown,
  Bell,
  History,
  Settings,
  Lock,
  HelpCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  Shield,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ThemeSwitcher } from '../shared/ThemeSwitcher';

const NAV_GROUPS = [
  {
    label: 'MAIN',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard },
      { to: '/intelligence', label: 'Intelligence Center', icon: ShieldCheck },
      { to: '/precheck', label: 'Pre-Check Assessment', icon: SearchCheck },
      { to: '/investigations', label: 'Investigations', icon: Briefcase },
      { to: '/entities', label: 'Entity Intelligence', icon: Share2 },
      { to: '/clusters', label: 'Risk Clusters', icon: Layers },
      { to: '/accommodation', label: 'Accommodation Intel', icon: Building2 },
    ],
  },
  {
    label: 'ANALYTICS',
    items: [
      { to: '/analytics', label: 'Threat Analytics', icon: BarChart3 },
      { to: '/patterns', label: 'Recruitment Patterns', icon: Activity },
      { to: '/geography', label: 'Geographic Intel', icon: Globe },
      { to: '/network', label: 'Network Analysis', icon: Network },
    ],
  },
  {
    label: 'WORKSPACE',
    items: [
      { to: '/saved', label: 'Saved Records', icon: Bookmark },
      { to: '/my-investigations', label: 'My Investigations', icon: FolderKanban },
      { to: '/collections', label: 'Case Collections', icon: Layers },
      { to: '/reports', label: 'Reports', icon: FileDown },
    ],
  },
  {
    label: 'SYSTEM',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/history', label: 'Activity History', icon: History },
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/security', label: 'Security & Access', icon: Lock },
      { to: '/help', label: 'Help & Docs', icon: HelpCircle },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, authMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const renderNav = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 h-16 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={() => {
            navigate('/');
            onNavigate?.();
          }}
          className="flex items-center gap-2.5 overflow-hidden text-left"
        >
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--accent-soft)', border: '1px solid var(--border-strong)' }}
          >
            <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          {!collapsed && (
            <div className="truncate">
              <div className="font-display font-semibold text-sm leading-tight" style={{ color: 'var(--text-primary)' }}>
                AEGISROUTE
              </div>
              <div className="text-[10px] font-mono uppercase tracking-[0.14em]" style={{ color: 'var(--text-muted)' }}>
                Intelligence SaaS
              </div>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex items-center justify-center w-7 h-7 rounded-lg aegis-btn-ghost"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Experience CTA */}
      <div className="px-3 pt-3">
        <NavLink
          to="/experience"
          onClick={onNavigate}
          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all"
          style={{
            background: location.pathname === '/experience' ? 'var(--accent)' : 'var(--accent-soft)',
            color: location.pathname === '/experience' ? 'var(--accent-contrast)' : 'var(--accent)',
            border: '1px solid var(--border-strong)',
          }}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Aegis 3D Experience</span>}
        </NavLink>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] transition-colors ${
                        isActive ? 'font-medium' : 'opacity-80 hover:opacity-100'
                      }`
                    }
                    style={({ isActive }) => ({
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                      color: isActive ? 'var(--accent-strong)' : 'var(--text-secondary)',
                    })}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Profile Footer */}
      <div className="p-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        {user ? (
          <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl" style={{ backgroundColor: 'var(--bg-surface-hover)' }}>
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {user.full_name}
                </div>
                <div className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
                  {user.role}
                </div>
              </div>
            )}
            {!collapsed && (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/auth/login');
                }}
                title="Sign out"
                className="p-1.5 rounded-lg opacity-70 hover:opacity-100"
                style={{ color: 'var(--text-secondary)' }}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigate('/auth/login')}
            className="w-full aegis-btn-primary rounded-xl py-2 text-xs"
          >
            {collapsed ? 'In' : 'Sign In'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:block sticky top-0 h-screen shrink-0 glass-sidebar transition-all duration-200 z-30"
        style={{ width: collapsed ? 72 : 258 }}
      >
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -270 }}
              animate={{ x: 0 }}
              exit={{ x: -270 }}
              transition={{ duration: 0.2 }}
              className="fixed left-0 top-0 bottom-0 w-64 glass-sidebar z-50 lg:hidden"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 p-1 rounded-lg"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="w-4 h-4" />
              </button>
              {renderNav(() => setMobileOpen(false))}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-20 h-16 px-4 md:px-6 flex items-center justify-between border-b glass-panel rounded-none border-x-0 border-t-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl aegis-btn-ghost"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--risk-low)' }} />
              <span className="hidden sm:inline">PASSIVE OSINT ONLY</span>
              <span className="opacity-40 hidden sm:inline">|</span>
              <span className="hidden md:inline uppercase">
                {authMode === 'supabase' ? 'Supabase Auth' : 'Local API Mode'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/precheck')}
              className="aegis-btn-primary rounded-xl px-3.5 py-1.5 text-xs hidden sm:inline-flex items-center gap-1.5"
            >
              <SearchCheck className="w-3.5 h-3.5" />
              New Pre-Check
            </button>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="aegis-btn-ghost rounded-xl p-2"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
            </button>
            <ThemeSwitcher />
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
