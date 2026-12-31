'use client';

import React, { useState } from 'react';
import {
  Activity,
  Archive,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Edit3,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Network,
  PanelLeftClose,
  PauseCircle,
  Plus,
  RefreshCw,
  Rocket,
  RotateCw,
  Search,
  Server,
  Shield,
  Square,
  Sun,
  Terminal,
  Trash2,
  Users,
  X,
  AlertOctagon,
} from 'lucide-react';
import { KucitLogo } from './KucitLogo';
import {
  BackupsPreviewPanel,
  CronPreviewPanel,
  DatabasesPreviewPanel,
  DnsPreviewPanel,
  FilesPreviewPanel,
  FirewallPreviewPanel,
  MailPreviewPanel,
  ServerPreviewPanel,
  UsersPreviewPanel,
} from './PreviewPanels';

type DemoState = 'normal' | 'loading' | 'error' | 'disconnect';
type PreviewTab =
  | 'overview'
  | 'web'
  | 'dns'
  | 'mail'
  | 'db'
  | 'users'
  | 'cron'
  | 'backups'
  | 'firewall'
  | 'files'
  | 'server'
  | 'terminal'
  | 'loader';

const SIDEBAR_ITEMS: { label: string; icon: React.ComponentType<{ className?: string }>; tab: PreviewTab }[] = [
  { label: 'Overview', icon: LayoutGrid, tab: 'overview' },
  { label: 'Web & SSL', icon: Globe, tab: 'web' },
  { label: 'DNS Zones', icon: Network, tab: 'dns' },
  { label: 'Mail Server', icon: Mail, tab: 'mail' },
  { label: 'Databases', icon: Database, tab: 'db' },
  { label: 'Users & Packages', icon: Users, tab: 'users' },
  { label: 'Cron Jobs', icon: Clock, tab: 'cron' },
  { label: 'Backups', icon: Archive, tab: 'backups' },
  { label: 'Firewall', icon: Shield, tab: 'firewall' },
  { label: 'File Manager', icon: FolderOpen, tab: 'files' },
  { label: 'Server & Config', icon: Server, tab: 'server' },
  { label: 'SSH Terminal', icon: Terminal, tab: 'terminal' },
];

export function InteractivePreview() {
  const [tab, setTab] = useState<PreviewTab>('overview');
  const [loaderState, setLoaderState] = useState<DemoState>('normal');

  const triggerLoad = (target: DemoState) => {
    setLoaderState('loading');
    setTimeout(() => setLoaderState(target), 850);
  };

  return (
    <div className="site-card overflow-hidden shadow-2xl border border-[var(--border)]">
      {/* Window chrome */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70">
        <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
        <span className="ml-2 text-xs font-mono text-[var(--muted)]">http://127.0.0.1:47831</span>
      </div>

      {/* Real app shell */}
      <div className="flex min-h-[460px] bg-[#0a0b0e] text-zinc-100">
        {/* Sidebar */}
        <aside className="hidden lg:flex w-52 shrink-0 flex-col justify-between border-r border-white/[0.07] bg-[#0f1014] p-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1 py-0.5">
              <div className="flex items-center gap-2">
                <KucitLogo size={26} />
                <div className="leading-tight">
                  <div className="text-sm font-extrabold tracking-tight">
                    Kucit<span className="text-copper-500">CP</span>
                  </div>
                  <div className="text-[9px] font-mono text-zinc-500">panel v1.0.0</div>
                </div>
              </div>
              <PanelLeftClose className="w-3.5 h-3.5 text-zinc-500" />
            </div>

            <nav className="space-y-0.5 text-[11px]">
              {SIDEBAR_ITEMS.map(({ label, icon: Icon, tab: itemTab }) => {
                const active =
                  (itemTab && tab === itemTab) ||
                  (tab === 'loader' && itemTab === 'web');
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => itemTab && setTab(itemTab)}
                    className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                      itemTab ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      active
                        ? 'bg-gradient-to-r from-copper-500/20 to-copper-500/5 text-copper-400 border border-copper-500/25 font-semibold'
                        : 'text-zinc-400 border border-transparent hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 pt-3">
            <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] text-[10px] font-mono">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-zinc-200">root@203.0.113.10</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              </div>
              <div className="text-zinc-500 mt-0.5">SSH :2222 · KEY</div>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold text-rose-400/90 py-0.5">
              <LogOut className="w-3 h-3" />
              Disconnect SSH
            </div>
          </div>
        </aside>

        {/* Main area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* App topbar */}
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-white/[0.07] bg-[#0d0e12]">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.07] text-[11px] text-zinc-500 w-56">
              <Search className="w-3 h-3 shrink-0" />
              <span className="flex-1 truncate">Search commands / domains...</span>
              <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-white/[0.06]">⌘K</span>
            </div>
            <div className="flex items-center gap-2 ml-auto text-[10px]">
              <div className="hidden sm:flex items-center gap-1.5 text-zinc-400">
                <span>Scope:</span>
                <span className="px-2 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] font-mono text-zinc-200">
                  root ▾
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Kucit Engine
              </span>
              <span className="p-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] text-amber-400">
                <Sun className="w-3 h-3" />
              </span>
            </div>
          </div>

          {/* Active panel */}
          <div className="flex-1 p-4 sm:p-5 overflow-hidden">
            {tab === 'overview' && (
              <div className="space-y-3.5 text-left">
                {/* Command deck header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[9px] font-mono uppercase tracking-widest text-copper-400">
                      COMMAND DECK · UBUNTU 24.04.4 LTS
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
                      prod-sg-01.example.com
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      IP: 198.51.100.42 · Kernel: 6.8.0-49-generic · Uptime: up 14 days
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTab('terminal')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] text-[10px] font-semibold text-zinc-200 cursor-pointer"
                    >
                      <Terminal className="w-3 h-3" /> SSH Terminal
                    </button>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-copper-500 to-orange-500 text-[10px] font-semibold text-white shadow">
                      <RefreshCw className="w-3 h-3" /> Refresh Data
                    </span>
                  </div>
                </div>

                {/* 4-column gauges */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
                  <div className="rounded-xl bg-[#111216] border border-white/[0.07] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">CPU Usage</span>
                      <span className="p-1 rounded-md bg-copper-500/15 text-copper-400">
                        <Cpu className="w-3 h-3" />
                      </span>
                    </div>
                    <div className="text-lg font-extrabold font-mono">18.4%</div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-copper-500 to-amber-400" style={{ width: '18%' }} />
                    </div>
                    <div className="text-[9px] font-mono text-zinc-500">4 vCPU · Load 0.42 0.38 0.31</div>
                  </div>

                  <div className="rounded-xl bg-[#111216] border border-white/[0.07] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">Memory (RAM)</span>
                      <span className="p-1 rounded-md bg-amber-500/15 text-amber-400">
                        <HardDrive className="w-3 h-3" />
                      </span>
                    </div>
                    <div className="text-lg font-extrabold font-mono">41.2%</div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-400" style={{ width: '41%' }} />
                    </div>
                    <div className="text-[9px] font-mono text-zinc-500">3.2 GB / 8.0 GB</div>
                  </div>

                  <div className="rounded-xl bg-[#111216] border border-white/[0.07] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">Disk (/)</span>
                      <span className="p-1 rounded-md bg-emerald-500/15 text-emerald-400">
                        <Database className="w-3 h-3" />
                      </span>
                    </div>
                    <div className="text-lg font-extrabold font-mono">29%</div>
                    <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: '29%' }} />
                    </div>
                    <div className="text-[9px] font-mono text-zinc-500">23.2 GB / 80.0 GB</div>
                  </div>

                  <div className="rounded-xl bg-[#111216] border border-white/[0.07] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">Engine Status</span>
                      <span className="p-1 rounded-md bg-emerald-500/15 text-emerald-400">
                        <Activity className="w-3 h-3" />
                      </span>
                    </div>
                    <div className="text-sm font-extrabold">Kucit Engine 1.0.0</div>
                    <div className="flex flex-wrap gap-1 text-[9px] font-semibold">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                        ● Connected
                      </span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-copper-500/15 text-copper-400 border border-copper-500/20">
                        ● x86_64
                      </span>
                    </div>
                    <div className="text-[9px] font-mono text-zinc-500">Swap: 0 / 512 MB</div>
                  </div>
                </div>

                {/* 8-column resource counters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
                  {[
                    { label: 'Web Domains', val: '12', icon: Globe, color: 'text-copper-400' },
                    { label: 'DNS Zones', val: '9', icon: Network, color: 'text-cyan-400' },
                    { label: 'Mail Domains', val: '4', icon: Mail, color: 'text-emerald-400' },
                    { label: 'Databases', val: '14', icon: Database, color: 'text-amber-400' },
                    { label: 'Users', val: '2', icon: Users, color: 'text-indigo-400' },
                    { label: 'Cron Jobs', val: '5', icon: Clock, color: 'text-fuchsia-400' },
                    { label: 'Backups', val: '6', icon: Archive, color: 'text-teal-400' },
                    { label: 'Firewall Rules', val: '8', icon: Shield, color: 'text-rose-400' },
                  ].map(({ label, val, icon: Icon, color }) => (
                    <div key={label} className="rounded-xl bg-[#111216] border border-white/[0.07] p-2.5 space-y-1">
                      <Icon className={`w-3.5 h-3.5 ${color}`} />
                      <div className="text-base font-extrabold font-mono leading-tight">{val}</div>
                      <div className="text-[9px] text-zinc-500 truncate">{label}</div>
                    </div>
                  ))}
                </div>

                {/* System services + Server notifications */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="md:col-span-2 rounded-xl bg-[#111216] border border-white/[0.07] p-3 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold">System Services</div>
                        <div className="text-[9px] text-zinc-500">Control server daemons asynchronously in the background</div>
                      </div>
                      <span className="text-[9px] font-semibold text-copper-400 shrink-0">Manage All →</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {['nginx', 'mariadb', 'mysql', 'named'].map((svc) => (
                        <div key={svc} className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold text-zinc-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                              {svc}
                            </div>
                            <div className="text-[9px] text-zinc-500 pl-3">running</div>
                          </div>
                          <div className="flex items-center gap-1.5 text-zinc-500">
                            <Square className="w-2.5 h-2.5" />
                            <RotateCw className="w-2.5 h-2.5" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#111216] border border-white/[0.07] p-3 flex flex-col justify-between">
                    <div className="text-xs font-bold">Server Notifications</div>
                    <div className="py-5 text-center space-y-1.5">
                      <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto" />
                      <div className="text-[10px] text-zinc-500">All systems look healthy — no new alerts.</div>
                    </div>
                    <div />
                  </div>
                </div>
              </div>
            )}

            {tab === 'web' && (
              <div className="space-y-4 text-left">
                {/* Page header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
                      <Globe className="w-4 h-4 text-copper-400 shrink-0" />
                      Web Domains &amp; SSL
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
                      Manage domains, aliases, Nginx/Apache templates, PHP-FPM, Let&apos;s Encrypt, redirects, FastCGI &amp; app runtimes.
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[10px] font-semibold text-zinc-200">
                      <RefreshCw className="w-3 h-3" /> Refresh
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-copper-500 to-orange-500 text-[10px] font-semibold text-white shadow">
                      <Plus className="w-3 h-3" /> Add Domain
                    </span>
                  </div>
                </div>

                {/* DataTable card */}
                <div className="rounded-xl bg-[#111216] border border-white/[0.07] overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[10px] text-zinc-500 w-56 max-w-full">
                      <Search className="w-3 h-3 shrink-0" />
                      <span className="truncate">Search domains...</span>
                    </div>
                    <span className="text-[10px] text-zinc-500 shrink-0">3 items</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
                          <th className="py-2.5 px-3.5 font-semibold">Domain</th>
                          <th className="py-2.5 px-3 font-semibold">IP</th>
                          <th className="py-2.5 px-3 font-semibold">SSL</th>
                          <th className="py-2.5 px-3 font-semibold">Template / PHP</th>
                          <th className="py-2.5 px-3 font-semibold">Status</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05] text-[11px]">
                        {[
                          { d: 'api.example.com', ip: '198.51.100.42', ssl: "Let's Encrypt", sslOn: true, tpl: 'proxy', php: 'node 22' },
                          { d: 'shop.example.com', ip: '198.51.100.42', ssl: "Let's Encrypt", sslOn: true, tpl: 'wordpress', php: 'PHP-8.3' },
                          { d: 'docs.example.com', ip: '198.51.100.42', ssl: 'No SSL', sslOn: false, tpl: 'default', php: 'default' },
                        ].map((r) => (
                          <tr key={r.d} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <div className="font-mono font-semibold text-zinc-100">{r.d}</div>
                              <div className="font-mono text-[9px] text-zinc-500">/var/www/{r.d}</div>
                            </td>
                            <td className="py-3 px-3 font-mono text-[10px] text-zinc-300 whitespace-nowrap">{r.ip}</td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              {r.sslOn ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                                  <span className="w-1 h-1 rounded-full bg-emerald-400" />
                                  {r.ssl}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-white/[0.06] text-zinc-400 border border-white/[0.08]">
                                  <span className="w-1 h-1 rounded-full bg-zinc-400" />
                                  No SSL
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono whitespace-nowrap">
                              <div className="text-[10px] text-zinc-200">{r.tpl}</div>
                              <div className="text-[9px] text-zinc-500">{r.php}</div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-500/20">
                                <span className="w-1 h-1 rounded-full bg-cyan-400" />
                                Active
                              </span>
                            </td>
                            <td className="py-3 px-3.5 whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2 text-zinc-400">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLoaderState('normal');
                                    setTab('loader');
                                  }}
                                  title="Edit Configuration"
                                  className="hover:text-copper-400 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <Rocket className="w-3 h-3" />
                                <Lock className="w-3 h-3" />
                                <PauseCircle className="w-3 h-3" />
                                <Shield className="w-3 h-3" />
                                <FileText className="w-3 h-3" />
                                <Trash2 className="w-3 h-3" />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === 'dns' && <DnsPreviewPanel />}
            {tab === 'mail' && <MailPreviewPanel />}
            {tab === 'db' && <DatabasesPreviewPanel />}
            {tab === 'users' && <UsersPreviewPanel />}
            {tab === 'cron' && <CronPreviewPanel />}
            {tab === 'backups' && <BackupsPreviewPanel />}
            {tab === 'firewall' && <FirewallPreviewPanel />}
            {tab === 'files' && <FilesPreviewPanel />}
            {tab === 'server' && <ServerPreviewPanel />}

            {tab === 'loader' && (
              <div className="space-y-4 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">Interactive &lt;ConfigLoader&gt; Safety Demo</div>
                    <div className="text-xs text-zinc-400">Click a button to test how KucitCP protects your live config.</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button onClick={() => triggerLoad('normal')} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 cursor-pointer">
                      Normal Load
                    </button>
                    <button onClick={() => triggerLoad('error')} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer">
                      Fail Load
                    </button>
                    <button onClick={() => triggerLoad('disconnect')} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 cursor-pointer">
                      SSH Dropped
                    </button>
                  </div>
                </div>

                {loaderState === 'loading' && (
                  <div className="rounded-xl bg-[#111216] border border-white/[0.07] p-5 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-copper-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading existing config from server...
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="skeleton-bar h-9" />
                      <div className="skeleton-bar h-9" />
                      <div className="skeleton-bar h-9" />
                      <div className="skeleton-bar h-9" />
                    </div>
                  </div>
                )}

                {loaderState === 'normal' && (
                  <div className="rounded-2xl bg-[#111216] border border-white/[0.08] overflow-hidden shadow-xl">
                    <div className="flex items-start justify-between gap-2 px-4 py-3 border-b border-white/[0.06]">
                      <div>
                        <div className="text-xs sm:text-sm font-bold text-zinc-100">Edit Configuration: api.example.com</div>
                        <div className="text-[10px] text-zinc-500">Loaded directly from server. The form is hidden if fetching fails.</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('web')}
                        aria-label="Close"
                        className="text-zinc-500 hover:text-zinc-200 shrink-0 mt-0.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="p-4 space-y-3 text-[10px]">
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          ['IP Address', '198.51.100.42', false],
                          ['Aliases (comma-separated)', 'www.api.example.com', false],
                          ['Web Template', 'default ▾', false],
                          ['PHP Backend Template', 'PHP-8.3 ▾', false],
                          ['Proxy Template', 'default ▾', false],
                          ['Custom Document Root', 'default or /public', true],
                          ['Redirect URL', 'https://target.com', true],
                          ['Redirect Code', '301 Permanent ▾', false],
                          ['FastCGI Cache Duration', '5m', false],
                          ['Web Stats', 'awstats / none', true],
                        ].map(([label, val, muted]) => (
                          <div key={label as string} className="space-y-1">
                            <div className="text-[9px] font-semibold text-zinc-400 truncate">{label as string}</div>
                            <div
                              className={`px-2.5 py-1.5 rounded-lg bg-[#171920] border border-white/[0.08] font-mono truncate ${
                                muted ? 'text-zinc-500' : 'text-zinc-200'
                              }`}
                            >
                              {val as string}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-3.5 px-3 py-2 rounded-lg bg-white/[0.03] text-[9px] font-medium text-zinc-300">
                        {[
                          ['Force HTTPS Redirect', true],
                          ['Enable HSTS', true],
                          ['Enable HTTP/3 (QUIC)', false],
                          ['FastCGI Cache', true],
                        ].map(([lbl, checked]) => (
                          <span key={lbl as string} className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-[3px] border inline-flex items-center justify-center text-[7px] ${
                                checked
                                  ? 'bg-copper-500 border-copper-500 text-white'
                                  : 'bg-white border-white/80'
                              }`}
                            >
                              {checked ? '✓' : ''}
                            </span>
                            {lbl as string}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.06]">
                        {[
                          ['HTTP Auth User (optional)', '', true],
                          ['HTTP Auth Password', '', true],
                          ['FTP User (vsftpd, optional)', 'e.g. site_ftp', true],
                          ['FTP Password', 'Required for new FTP user', true],
                        ].map(([label, val]) => (
                          <div key={label as string} className="space-y-1">
                            <div className="text-[9px] font-semibold text-zinc-400 truncate">{label as string}</div>
                            <div className="px-2.5 py-1.5 rounded-lg bg-[#171920] border border-white/[0.08] font-mono text-zinc-500 min-h-[26px] truncate">
                              {val as string}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setTab('web')}
                          className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[10px] font-semibold text-zinc-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <span className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-copper-500 to-orange-500 text-[10px] font-semibold text-white shadow">
                          Save Changes
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {loaderState === 'error' && (
                  <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-center space-y-2.5">
                    <AlertOctagon className="w-8 h-8 text-rose-500 mx-auto" />
                    <div className="text-sm font-bold">Failed to load configuration</div>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                      Permission denied reading domain config. <strong>The form is intentionally hidden</strong> so your existing config is never overwritten with blank values.
                    </p>
                    <button
                      onClick={() => triggerLoad('normal')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-xs font-semibold hover:bg-rose-500/15 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Retry
                    </button>
                  </div>
                )}

                {loaderState === 'disconnect' && (
                  <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-6 text-center space-y-2.5">
                    <LogOut className="w-8 h-8 text-amber-400 mx-auto" />
                    <div className="text-sm font-bold">SSH Connection Lost → Redirecting to /login</div>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                      Detected <code className="font-mono text-amber-300">SSH_DISCONNECTED</code> (HTTP 503). Session cleared automatically so you are immediately returned to the login deck.
                    </p>
                  </div>
                )}
              </div>
            )}

            {tab === 'terminal' && (
              <div className="space-y-3.5 text-left">
                {/* Page header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-copper-400 shrink-0" />
                      Live SSH Terminal
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                      root@203.0.113.10:2222
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      connected
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[10px] font-semibold text-zinc-200">
                      <RefreshCw className="w-3 h-3" /> Reconnect
                    </span>
                  </div>
                </div>

                {/* xterm.js-style terminal box */}
                <div className="rounded-xl bg-[#07080a] border border-white/[0.08] p-4 font-mono text-[11px] text-zinc-200 space-y-1.5 min-h-[340px]">
                  <div className="text-zinc-300">Last login: Thu Dec 31 05:36:17 2026 from 198.51.100.24</div>
                  <div className="text-zinc-500 pt-1">Welcome to Ubuntu 24.04.4 LTS (GNU/Linux 6.8.0-49-generic x86_64)</div>
                  <div className="pt-2">
                    <span className="text-zinc-100">root@prod-sg-01:~# </span>
                    <span className="text-zinc-300">systemctl is-active nginx mariadb</span>
                  </div>
                  <div className="text-zinc-300">active</div>
                  <div className="text-zinc-300">active</div>
                  <div className="pt-1.5">
                    <span className="text-zinc-100">root@prod-sg-01:~# </span>
                    <span className="text-zinc-300">free -h</span>
                  </div>
                  <div className="text-zinc-400">Mem:  7.8Gi total, 3.2Gi used, 4.6Gi available</div>
                  <div className="pt-1.5">
                    <span className="text-zinc-100">root@prod-sg-01:~# </span>
                    <span className="inline-block w-2 h-3.5 bg-zinc-200 align-middle animate-pulse" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
