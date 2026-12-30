import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Cpu,
  HardDrive,
  MemoryStick,
  Activity,
  Globe,
  Database,
  Mail,
  Network,
  Users,
  Clock,
  Archive,
  Shield,
  RefreshCw,
  RotateCw,
  Play,
  Square,
  Download,
  Terminal,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import StatusBadge from '../components/StatusBadge.jsx';

function Gauge({ label, pct, detail, icon: Icon, color = 'brand' }) {
  const barColors = {
    brand: 'from-brand-500 to-amber-400',
    emerald: 'from-emerald-500 to-teal-400',
    cyan: 'from-cyan-500 to-sky-400',
    rose: 'from-rose-500 to-pink-400',
  };
  const activeColor = pct > 85 ? barColors.rose : barColors[color];

  return (
    <div className="kucit-card p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {label}
        </span>
        <div className="p-2 rounded-xl bg-[var(--bg-surface-2)]">
          <Icon className="w-4 h-4 text-brand-400" />
        </div>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-extrabold tracking-tight font-mono">{pct}%</span>
      </div>
      <div className="h-2 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${activeColor} transition-all duration-500`}
          style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
        />
      </div>
      <p className="text-xs text-[var(--text-muted)] font-mono">{detail}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { capabilities, session, refreshCapabilities } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (forceCaps = false) => {
    setLoading(true);
    try {
      if (forceCaps) await refreshCapabilities();
      const res = await api.get('/api/dashboard/overview');
      setData(res);
    } catch (err) {
      if (!err?.isDisconnect) {
        toast.push({ type: 'error', title: 'Failed to load telemetry', message: err.message });
      }
    } finally {
      setLoading(false);
    }
  }, [toast, refreshCapabilities]);

  useEffect(() => {
    load(true);
  }, [load]);

  const controlService = async (name, action) => {
    const res = await toast.runTask({
      pending: `Running ${action} on ${name}...`,
      success: `Service ${name}: ${action} completed`,
      errorPrefix: `Failed to ${action} ${name}`,
      task: () => api.post(`/api/server/services/${encodeURIComponent(name)}/${action}`),
    });
    if (res.ok) load();
  };

  const ackNotif = async (id) => {
    await toast.runTask({
      pending: 'Acknowledging notification...',
      task: () => api.post(`/api/dashboard/notifications/${id}/ack`, { user: 'admin' }),
    });
    load();
  };

  const m = data?.metrics;
  const c = data?.counts || {};
  const svcs = data?.services || [];

  const statTiles = [
    { label: 'Web Domains', val: c.webDomains ?? 0, to: '/web', icon: Globe, accent: 'text-brand-400' },
    { label: 'DNS Zones', val: c.dnsDomains ?? 0, to: '/dns', icon: Network, accent: 'text-cyan-400' },
    { label: 'Mail Domains', val: c.mailDomains ?? 0, to: '/mail', icon: Mail, accent: 'text-emerald-400' },
    { label: 'Databases', val: c.databases ?? 0, to: '/databases', icon: Database, accent: 'text-amber-400' },
    { label: 'Users', val: c.users ?? 0, to: '/users', icon: Users, accent: 'text-indigo-400' },
    { label: 'Cron Jobs', val: c.cronJobs ?? 0, to: '/cron', icon: Clock, accent: 'text-pink-400' },
    { label: 'Backups', val: c.backups ?? 0, to: '/backups', icon: Archive, accent: 'text-teal-400' },
    { label: 'Firewall Rules', val: c.firewallRules ?? 0, to: '/firewall', icon: Shield, accent: 'text-rose-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-brand-400">
            Command Deck • {capabilities?.osName || 'Linux'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            {m?.hostname || session?.host}
          </h1>
          <p className="text-xs text-[var(--text-muted)] font-mono mt-1">
            IP: {m?.ip || session?.host} • Kernel: {capabilities?.kernel} • Uptime: {m?.uptime || '-'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/terminal" className="kucit-btn-ghost">
            <Terminal className="w-4 h-4" />
            SSH Terminal
          </Link>
          <button onClick={() => load(true)} disabled={loading} className="kucit-btn-primary">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Vanilla Linux Full-Stack Engine Installer Banner */}
      {capabilities && !capabilities.hasEngine && (
        <div className="kucit-card p-5 border-brand-500/35 bg-gradient-to-r from-brand-500/12 via-transparent to-cyan-500/8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-2xl">
            <div className="p-2.5 rounded-xl bg-brand-500/20 text-brand-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Native Linux Mode Active</h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                Kucit Engine is not installed on this server yet. You can still manage services, Nginx/Apache, databases, cron, firewall, SFTP files, logs, and SSH terminal. Want to enable the full Kucit Engine stack (Nginx, Certbot, MariaDB, PHP-FPM, Bind9, UFW, Fail2ban)?
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/terminal?mode=install-engine')}
            className="kucit-btn-primary shrink-0"
          >
            <Download className="w-4 h-4" />
            Prepare Engine Installer
          </button>
        </div>
      )}

      {/* Telemetry Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Gauge
          label="CPU Usage"
          pct={m?.cpuPct ?? 0}
          detail={`${m?.cores ?? 1} vCPU • Load ${m?.load ?? '0 0 0'}`}
          icon={Cpu}
          color="brand"
        />
        <Gauge
          label="Memory (RAM)"
          pct={m?.memPct ?? 0}
          detail={`${m?.memUsed ?? 0} MB / ${m?.memTotal ?? 0} MB`}
          icon={MemoryStick}
          color="cyan"
        />
        <Gauge
          label="Disk (/)"
          pct={m?.diskPct ?? 0}
          detail={`${((m?.diskUsed ?? 0) / 1024).toFixed(1)} GB / ${((m?.diskTotal ?? 0) / 1024).toFixed(1)} GB`}
          icon={HardDrive}
          color="emerald"
        />
        <div className="kucit-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Engine Status
            </span>
            <div className="p-2 rounded-xl bg-[var(--bg-surface-2)]">
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <div className="text-2xl font-extrabold tracking-tight">
            {capabilities?.hasEngine ? `Kucit Engine ${capabilities.engineVersion}` : 'Linux SSH'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge variant="green">Connected</StatusBadge>
            <StatusBadge variant="orange">{capabilities?.arch || 'amd64'}</StatusBadge>
          </div>
          <p className="text-xs text-[var(--text-muted)] font-mono">
            Swap: {m?.swapUsed ?? 0} / {m?.swapTotal ?? 0} MB
          </p>
        </div>
      </div>

      {/* Resource Counters Bento */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
        {statTiles.map((s) => {
          const Icon = s.icon;
          return (
            <Link
              key={s.to}
              to={s.to}
              className="kucit-card p-4 hover:border-brand-500/45 transition-all group"
            >
              <Icon className={`w-4 h-4 ${s.accent} mb-2 group-hover:scale-110 transition-transform`} />
              <div className="text-2xl font-extrabold font-mono leading-none">{s.val}</div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1.5 truncate">{s.label}</div>
            </Link>
          );
        })}
      </div>

      {/* Services & Notifications */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 kucit-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">System Services</h2>
              <p className="text-xs text-[var(--text-muted)]">Control server daemons asynchronously in the background</p>
            </div>
            <Link to="/server" className="text-xs font-semibold text-brand-400 hover:underline">
              Manage All →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {svcs.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] col-span-2 py-6 text-center">
                {loading ? 'Loading service status...' : 'No services detected'}
              </p>
            ) : (
              svcs.slice(0, 12).map((s) => (
                <div
                  key={s.name}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          s.state === 'running' ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                      />
                      <span className="font-mono text-xs font-semibold truncate">{s.name}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5 pl-4">
                      {s.state} {s.cpu ? `• CPU ${s.cpu}%` : ''} {s.mem ? `• MEM ${s.mem}M` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {s.state === 'running' ? (
                      <button
                        onClick={() => controlService(s.name, 'stop')}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                        title="Stop"
                      >
                        <Square className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => controlService(s.name, 'start')}
                        className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-[var(--text-muted)] hover:text-emerald-400 cursor-pointer"
                        title="Start"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => controlService(s.name, 'restart')}
                      className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer"
                      title="Restart"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="kucit-card p-5 space-y-4">
          <h2 className="text-base font-bold">Server Notifications</h2>
          {(data?.notifications || []).length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500/60 mx-auto" />
              <p className="text-xs text-[var(--text-muted)]">All systems look healthy — no new alerts.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold">{n.topic}</span>
                    {!n.ack && (
                      <button
                        onClick={() => ackNotif(n.id)}
                        className="text-[10px] font-semibold text-brand-400 hover:underline cursor-pointer shrink-0"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">{n.notice}</p>
                  <p className="text-[10px] font-mono text-[var(--text-muted)]/70">
                    {n.date} {n.time}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
