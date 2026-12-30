'use client';

import React, { useState } from 'react';
import {
  Activity,
  Globe,
  ShieldCheck,
  Terminal,
  AlertOctagon,
  RefreshCw,
  LogOut,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { KucitLogo } from './KucitLogo';

type DemoState = 'normal' | 'loading' | 'error' | 'disconnect';

export function InteractivePreview() {
  const [tab, setTab] = useState<'overview' | 'web' | 'loader' | 'terminal'>('overview');
  const [loaderState, setLoaderState] = useState<DemoState>('normal');

  const triggerLoad = (target: DemoState) => {
    setLoaderState('loading');
    setTimeout(() => setLoaderState(target), 850);
  };

  return (
    <div className="site-card overflow-hidden shadow-2xl border border-[var(--border)]">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-2)]/70">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-rose-500/80" />
          <span className="w-3 h-3 rounded-full bg-amber-400/80" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
          <span className="ml-2 text-xs font-mono text-[var(--muted)]">http://127.0.0.1:47831</span>
        </div>

        <div className="flex flex-wrap gap-1">
          {[
            { id: 'overview', label: 'Telemetry', icon: Activity },
            { id: 'web', label: 'Web & SSL', icon: Globe },
            { id: 'loader', label: 'ConfigLoader Demo', icon: ShieldCheck },
            { id: 'terminal', label: 'SSH Terminal', icon: Terminal },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === id
                  ? 'bg-copper-500 text-white shadow'
                  : 'text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[340px]">
        {/* Mini sidebar */}
        <div className="hidden md:flex md:col-span-3 border-r border-[var(--border)] p-4 flex-col justify-between bg-[var(--surface)]/80">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <KucitLogo size={28} />
              <div className="text-sm font-extrabold">
                Kucit<span className="text-copper-500">CP</span>
              </div>
            </div>
            <div className="space-y-1 text-xs">
              {['Overview', 'Web & SSL', 'DNS Zones', 'Mail Server', 'Databases', 'Cron Jobs', 'Backups', 'Firewall', 'File Manager'].map((item, i) => (
                <div
                  key={item}
                  className={`px-2.5 py-1.5 rounded-lg ${
                    (tab === 'overview' && i === 0) || (tab === 'web' && i === 1) || (tab === 'loader' && i === 1)
                      ? 'bg-copper-500/15 text-copper-400 font-semibold'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--surface-2)] text-[10px] font-mono">
            <div className="flex items-center justify-between">
              <span className="truncate">root@prod-sg-01</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <div className="text-[var(--muted)] mt-0.5">SSH :22 · KEY</div>
          </div>
        </div>

        {/* Main preview panel */}
        <div className="md:col-span-9 p-5 sm:p-6 bg-[var(--bg)]/60">
          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-widest text-copper-400">Ubuntu 24.04 LTS</div>
                  <div className="text-xl font-extrabold">prod-sg-01.example.com</div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                  ● Standby Connected
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'CPU Usage', val: '18.4%', sub: '4 vCPU · Load 0.42 0.38', pct: '18%', grad: 'from-copper-500 to-amber-400' },
                  { label: 'Memory (RAM)', val: '41.2%', sub: '3.2 GB / 8.0 GB', pct: '41%', grad: 'from-cyan-500 to-sky-400' },
                  { label: 'Disk (/)', val: '29.0%', sub: '23.2 GB / 80.0 GB', pct: '29%', grad: 'from-emerald-500 to-teal-400' },
                ].map((g) => (
                  <div key={g.label} className="site-card p-4 space-y-2.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{g.label}</div>
                    <div className="text-2xl font-extrabold font-mono">{g.val}</div>
                    <div className="h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
                      <div className={`h-full rounded-full bg-gradient-to-r ${g.grad}`} style={{ width: g.pct }} />
                    </div>
                    <div className="text-[11px] font-mono text-[var(--muted)]">{g.sub}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[['Web Domains', '12'], ['DNS Zones', '9'], ['Databases', '14'], ['Backups', '6']].map(([k, v]) => (
                  <div key={k} className="site-card p-3">
                    <div className="text-xl font-extrabold font-mono">{v}</div>
                    <div className="text-[11px] text-[var(--muted)]">{k}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'web' && (
            <div className="space-y-4">
              <div className="text-base font-bold">Web Domains &amp; SSL</div>
              <div className="space-y-2">
                {[
                  { d: 'api.example.com', ssl: "Let's Encrypt", tpl: 'node 22 runtime', ip: '103.42.18.9' },
                  { d: 'shop.example.com', ssl: "Let's Encrypt", tpl: 'PHP-8.3 · FastCGI', ip: '103.42.18.9' },
                  { d: 'docs.example.com', ssl: 'Force HTTPS + HSTS', tpl: 'nginx static', ip: '103.42.18.9' },
                ].map((r) => (
                  <div key={r.d} className="site-card p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-sm font-semibold">{r.d}</div>
                      <div className="text-[11px] font-mono text-[var(--muted)]">{r.ip} · {r.tpl}</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                      ● {r.ssl}
                    </span>
                  </div>
                ))}
              </div>
              <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Saved api.example.com in background — zero page reload!
              </div>
            </div>
          )}

          {tab === 'loader' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold">Interactive &lt;ConfigLoader&gt; Safety Demo</div>
                  <div className="text-xs text-[var(--muted)]">Click a button to test how KucitCP protects your live config.</div>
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
                <div className="site-card p-5 space-y-3">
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
                <div className="site-card p-5 space-y-3">
                  <div className="text-xs font-semibold text-emerald-400">✓ Form populated from server — safe to edit</div>
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <div className="p-2.5 rounded-lg bg-[var(--surface-2)]">domain: api.example.com</div>
                    <div className="p-2.5 rounded-lg bg-[var(--surface-2)]">php: PHP-8.3</div>
                    <div className="p-2.5 rounded-lg bg-[var(--surface-2)]">ssl: Let&apos;s Encrypt</div>
                    <div className="p-2.5 rounded-lg bg-[var(--surface-2)]">fastcgi: 5m</div>
                  </div>
                </div>
              )}

              {loaderState === 'error' && (
                <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-center space-y-2.5">
                  <AlertOctagon className="w-8 h-8 text-rose-500 mx-auto" />
                  <div className="text-sm font-bold">Failed to load configuration</div>
                  <p className="text-xs text-[var(--muted)] max-w-sm mx-auto">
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
                  <p className="text-xs text-[var(--muted)] max-w-sm mx-auto">
                    Detected <code className="font-mono text-amber-300">SSH_DISCONNECTED</code> (HTTP 503). Session cleared automatically so you are immediately returned to the login deck.
                  </p>
                </div>
              )}
            </div>
          )}

          {tab === 'terminal' && (
            <div className="rounded-2xl bg-[#090a0d] border border-white/10 p-4 font-mono text-xs text-zinc-200 space-y-1.5 min-h-[260px]">
              <div className="text-emerald-400">root@prod-sg-01:~# uname -a</div>
              <div className="text-zinc-400">Linux prod-sg-01 6.8.0-49-generic x86_64 GNU/Linux</div>
              <div className="text-emerald-400 pt-2">root@prod-sg-01:~# systemctl is-active nginx mariadb</div>
              <div>active</div>
              <div>active</div>
              <div className="text-emerald-400 pt-2">root@prod-sg-01:~# free -h</div>
              <div className="text-zinc-400">Mem:  7.8Gi total, 3.2Gi used, 4.6Gi available</div>
              <div className="text-copper-400 pt-2">root@prod-sg-01:~# <span className="inline-block w-2 h-4 bg-copper-500 align-middle animate-pulse" /></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
