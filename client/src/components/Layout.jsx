import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Globe,
  Network,
  Mail,
  Database,
  Clock,
  Archive,
  Shield,
  FolderOpen,
  Server,
  Terminal,
  LogOut,
  Search,
  Sun,
  Moon,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import KucitLogo from './KucitLogo.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import CommandPalette from './CommandPalette.jsx';
import StatusBadge from './StatusBadge.jsx';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/web', label: 'Web & SSL', icon: Globe },
  { to: '/dns', label: 'DNS Zones', icon: Network },
  { to: '/mail', label: 'Mail Server', icon: Mail },
  { to: '/databases', label: 'Databases', icon: Database },
  { to: '/users', label: 'Users & Packages', icon: Users },
  { to: '/cron', label: 'Cron Jobs', icon: Clock },
  { to: '/backups', label: 'Backups', icon: Archive },
  { to: '/firewall', label: 'Firewall', icon: Shield },
  { to: '/files', label: 'File Manager', icon: FolderOpen },
  { to: '/server', label: 'Server & Config', icon: Server },
  { to: '/terminal', label: 'SSH Terminal', icon: Terminal },
];

export default function Layout() {
  const { session, capabilities, activeUser, setActiveUser, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [scopeUsers, setScopeUsers] = useState([]);

  const loadScopeUsers = useCallback(async () => {
    if (!capabilities?.hasEngine) return;
    try {
      const res = await api.get('/api/users', { silentDisconnect: true });
      const names = (res.users || []).map((u) => u.username).filter(Boolean);
      setScopeUsers(names);
      if (names.length > 0) {
        setActiveUser((prev) =>
          names.includes(prev) ? prev : names.includes(session?.username) ? session.username : names[0]
        );
      }
    } catch {}
  }, [capabilities?.hasEngine, session?.username, setActiveUser]);

  useEffect(() => {
    if (capabilities?.hasEngine) loadScopeUsers();
  }, [capabilities?.hasEngine, loadScopeUsers]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const SidebarContent = ({ mobile = false }) => (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--border-subtle)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <KucitLogo size="sm" />
          {(!collapsed || mobile) && (
            <div className="min-w-0">
              <div className="text-base font-extrabold tracking-tight leading-none">
                Kucit<span className="text-brand-500">CP</span>
              </div>
              <div className="text-[10px] font-mono text-[var(--text-muted)] truncate mt-0.5">
                {capabilities?.hasEngine ? `panel v${capabilities.engineVersion || ''}` : 'linux ssh deck'}
              </div>
            </div>
          )}
        </div>
        {mobile ? (
          <button onClick={() => setMobileOpen(false)} className="p-1.5 text-[var(--text-muted)] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-2)] cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => mobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-brand-500/20 to-brand-500/5 text-brand-400 border border-brand-500/25 shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-2)] border border-transparent'
                }`
              }
              title={collapsed && !mobile ? item.label : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[var(--border-subtle)] space-y-2 shrink-0">
        {(!collapsed || mobile) && (
          <div className="px-3 py-2 rounded-xl bg-[var(--bg-surface-2)]/80 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[var(--text-primary)] truncate">
                {session?.username}@{session?.host}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)]">
              SSH :{session?.port} • {session?.authType === 'key' ? 'KEY' : 'PWD'}
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-500/12 border border-transparent hover:border-rose-500/25 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || mobile) && <span>Disconnect SSH</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 h-full bg-[var(--bg-surface)] border-r border-[var(--border-subtle)]">
            <SidebarContent mobile />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-[var(--bg-surface-2)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/70 hover:border-brand-500/40 text-xs text-[var(--text-muted)] transition-colors w-44 sm:w-72 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate flex-1 text-left">Search commands / domains...</span>
              <kbd className="hidden sm:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)]">⌘K</kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {capabilities?.hasEngine && (
              <div className="hidden md:flex items-center gap-1.5 text-xs">
                <span className="text-[var(--text-muted)]">Scope:</span>
                <select
                  value={scopeUsers.includes(activeUser) ? activeUser : (scopeUsers[0] || session?.username || 'root')}
                  onFocus={loadScopeUsers}
                  onChange={(e) => setActiveUser(e.target.value)}
                  className="kucit-input py-1 px-2.5 w-32 font-mono text-xs cursor-pointer"
                  title="Select owner user label from server users (multi-tenant isolation planned for v1.1.0)"
                >
                  {(scopeUsers.length > 0 ? scopeUsers : [activeUser || session?.username || 'root']).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="hidden sm:block">
              <StatusBadge variant={capabilities?.hasEngine ? 'green' : 'cyan'}>
                {capabilities?.hasEngine ? 'Kucit Engine' : 'Native Linux'}
              </StatusBadge>
            </div>

            <button
              onClick={toggle}
              className="p-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-surface-2)] transition-colors cursor-pointer"
              title="Toggle dark / light theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-brand-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
