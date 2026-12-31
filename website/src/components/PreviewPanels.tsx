'use client';

import React, { useState } from 'react';
import {
  Archive,
  ArrowUp,
  Ban,
  Clock,
  CloudUpload,
  Database,
  Download,
  Edit3,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Home,
  KeyRound,
  List,
  Mail,
  Network,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Server,
  Settings,
  Shield,
  Square,
  Trash2,
  Upload,
  Users,
  Package,
} from 'lucide-react';

function Badge({
  children,
  variant = 'emerald',
  dot = true,
}: {
  children: React.ReactNode;
  variant?: 'emerald' | 'cyan' | 'orange' | 'amber' | 'rose' | 'slate';
  dot?: boolean;
}) {
  const styles = {
    emerald: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20',
    cyan: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/20',
    orange: 'bg-copper-500/15 text-copper-400 border-copper-500/20',
    amber: 'bg-amber-500/15 text-amber-400 border-amber-500/20',
    rose: 'bg-rose-500/15 text-rose-400 border-rose-500/20',
    slate: 'bg-white/[0.06] text-zinc-400 border-white/[0.08]',
  };
  const dots = {
    emerald: 'bg-emerald-400',
    cyan: 'bg-cyan-400',
    orange: 'bg-copper-400',
    amber: 'bg-amber-400',
    rose: 'bg-rose-400',
    slate: 'bg-zinc-400',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold border whitespace-nowrap ${styles[variant]}`}>
      {dot && <span className={`w-1 h-1 rounded-full ${dots[variant]}`} />}
      {children}
    </span>
  );
}

function TableShell({
  placeholder = 'Search...',
  count,
  rightExtra,
  children,
}: {
  placeholder?: string;
  count?: string;
  rightExtra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-[#111216] border border-white/[0.07] overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[10px] text-zinc-500 w-52 max-w-full">
          <Search className="w-3 h-3 shrink-0" />
          <span className="truncate">{placeholder}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {count && <span className="text-[10px] text-zinc-500">{count}</span>}
          {rightExtra}
        </div>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

function BtnGhost({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[10px] font-semibold text-zinc-200 whitespace-nowrap">
      {children}
    </span>
  );
}

function BtnPrimary({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-copper-500 to-orange-500 text-[10px] font-semibold text-white shadow whitespace-nowrap">
      {children}
    </span>
  );
}

export function DnsPreviewPanel() {
  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Network className="w-4 h-4 text-cyan-400 shrink-0" />
            DNS Zones &amp; Records
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Manage Bind9 zones, templates (default, no-mail, child-ns, Google, Microsoft 365, Zoho), records, TTL, and expiration.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> Add Zone</BtnPrimary>
        </div>
      </div>

      <TableShell placeholder="Search DNS zones..." count="2 items">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 px-3.5 font-semibold">Zone Domain</th>
              <th className="py-2.5 px-3 font-semibold">IP</th>
              <th className="py-2.5 px-3 font-semibold">Records</th>
              <th className="py-2.5 px-3 font-semibold">Template</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[11px]">
            {[
              { z: 'example.com', exp: '2027-12-31', ip: '198.51.100.42', rec: '15 rec', tpl: 'default' },
              { z: 'example.org', exp: '2028-04-15', ip: '198.51.100.42', rec: '11 rec', tpl: 'gmail' },
            ].map((r) => (
              <tr key={r.z} className="hover:bg-white/[0.02]">
                <td className="py-3 px-3.5 whitespace-nowrap">
                  <div className="font-mono font-semibold text-zinc-100">{r.z}</div>
                  <div className="font-mono text-[9px] text-zinc-500">Exp: {r.exp}</div>
                </td>
                <td className="py-3 px-3 font-mono text-[10px] text-zinc-300 whitespace-nowrap">{r.ip}</td>
                <td className="py-3 px-3 whitespace-nowrap"><Badge variant="cyan">{r.rec}</Badge></td>
                <td className="py-3 px-3 font-mono text-[10px] text-zinc-300 whitespace-nowrap">{r.tpl}</td>
                <td className="py-3 px-3 whitespace-nowrap"><Badge variant="emerald">Active</Badge></td>
                <td className="py-3 px-3.5 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2 text-zinc-400">
                    <List className="w-3 h-3" />
                    <Edit3 className="w-3 h-3" />
                    <PauseCircle className="w-3 h-3" />
                    <Trash2 className="w-3 h-3" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}

export function MailPreviewPanel() {
  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
            Mail Server &amp; Accounts
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Postfix + Dovecot virtual Maildir stack active — manage domains, mailboxes, OpenDKIM, aliases, and forwarding.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><List className="w-3 h-3" /> Queue</BtnGhost>
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> Add Mail Domain</BtnPrimary>
        </div>
      </div>

      <TableShell placeholder="Search mail domains..." count="1 item">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 px-3.5 font-semibold">Mail Domain</th>
              <th className="py-2.5 px-3 font-semibold">Accounts</th>
              <th className="py-2.5 px-3 font-semibold">AntiSpam</th>
              <th className="py-2.5 px-3 font-semibold">DKIM</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[11px]">
            <tr className="hover:bg-white/[0.02]">
              <td className="py-3 px-3.5 font-mono font-semibold text-zinc-100 whitespace-nowrap">example.com</td>
              <td className="py-3 px-3 whitespace-nowrap"><Badge variant="cyan">3</Badge></td>
              <td className="py-3 px-3 whitespace-nowrap"><Badge variant="emerald">yes</Badge></td>
              <td className="py-3 px-3 whitespace-nowrap"><Badge variant="emerald">Live Key</Badge></td>
              <td className="py-3 px-3 whitespace-nowrap"><Badge variant="emerald">Active</Badge></td>
              <td className="py-3 px-3.5 whitespace-nowrap">
                <div className="flex items-center justify-end gap-2 text-zinc-400">
                  <Users className="w-3 h-3" />
                  <KeyRound className="w-3 h-3" />
                  <Edit3 className="w-3 h-3" />
                  <PauseCircle className="w-3 h-3" />
                  <Trash2 className="w-3 h-3" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}

export function DatabasesPreviewPanel() {
  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Database className="w-4 h-4 text-amber-400 shrink-0" />
            Databases
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Create and manage MariaDB/MySQL and PostgreSQL databases without touching the terminal.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> Create Database</BtnPrimary>
        </div>
      </div>

      <TableShell placeholder="Search databases..." count="2 items">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 px-3.5 font-semibold">Database</th>
              <th className="py-2.5 px-3 font-semibold">DB User</th>
              <th className="py-2.5 px-3 font-semibold">Engine</th>
              <th className="py-2.5 px-3 font-semibold">Host</th>
              <th className="py-2.5 px-3 font-semibold">Disk</th>
              <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[11px]">
            {[
              { db: 'app_prod', user: 'app_user', engine: 'mysql', host: 'localhost', disk: '- MB', v: 'orange' as const },
              { db: 'analytics', user: 'pg_reader', engine: 'pgsql', host: 'localhost', disk: '- MB', v: 'cyan' as const },
            ].map((r) => (
              <tr key={r.db} className="hover:bg-white/[0.02]">
                <td className="py-3 px-3.5 font-mono font-semibold text-zinc-100 whitespace-nowrap">{r.db}</td>
                <td className="py-3 px-3 font-mono text-[10px] text-zinc-300 whitespace-nowrap">{r.user}</td>
                <td className="py-3 px-3 whitespace-nowrap"><Badge variant={r.v}>{r.engine}</Badge></td>
                <td className="py-3 px-3 font-mono text-[10px] text-zinc-300 whitespace-nowrap">{r.host}</td>
                <td className="py-3 px-3 font-mono text-[10px] text-zinc-400 whitespace-nowrap">{r.disk}</td>
                <td className="py-3 px-3.5 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2 text-zinc-400">
                    <Edit3 className="w-3 h-3" />
                    <Trash2 className="w-3 h-3" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}

export function UsersPreviewPanel() {
  const [sub, setSub] = useState<'users' | 'packages'>('users');
  return (
    <div className="space-y-3.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-400 shrink-0" />
            Users, Package &amp; Keys
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Manage user accounts, resource packages, SSH keys, API access keys, and audit logs.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> {sub === 'users' ? 'Add User' : 'Add Package'}</BtnPrimary>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setSub('users')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
            sub === 'users'
              ? 'bg-gradient-to-r from-copper-500 to-orange-500 text-white shadow'
              : 'bg-white/[0.04] border border-white/[0.08] text-zinc-300'
          }`}
        >
          <Users className="w-3 h-3" /> Users (3)
        </button>
        <button
          type="button"
          onClick={() => setSub('packages')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
            sub === 'packages'
              ? 'bg-gradient-to-r from-copper-500 to-orange-500 text-white shadow'
              : 'bg-white/[0.04] border border-white/[0.08] text-zinc-300'
          }`}
        >
          <Package className="w-3 h-3" /> Package (1)
        </button>
      </div>

      {sub === 'users' ? (
        <TableShell placeholder="Search..." count="3 items">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3.5 font-semibold">User</th>
                <th className="py-2.5 px-3 font-semibold">Package</th>
                <th className="py-2.5 px-3 font-semibold">Role</th>
                <th className="py-2.5 px-3 font-semibold">Web</th>
                <th className="py-2.5 px-3 font-semibold">DB</th>
                <th className="py-2.5 px-3 font-semibold">Disk</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[10px]">
              {[
                { u: 'root', sub: 'root • /bin/bash', pkg: 'system-root', role: 'admin', web: '3', db: '2', disk: '42 MB / unlimited' },
                { u: 'ubuntu', sub: 'Ubuntu • /bin/bash', pkg: 'default', role: 'user', web: '0', db: '0', disk: '1 MB / unlimited' },
                { u: 'vmail', sub: 'vmail • /usr/sbin/nologin', pkg: 'default', role: 'user', web: '0', db: '0', disk: '- / unlimited' },
              ].map((r) => (
                <tr key={r.u} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-md bg-copper-500/15 text-copper-400 font-mono font-bold text-[9px] inline-flex items-center justify-center uppercase">
                        {r.u.slice(0, 2)}
                      </span>
                      <div>
                        <div className="font-mono font-semibold text-zinc-100">{r.u}</div>
                        <div className="text-[8px] text-zinc-500">{r.sub}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap"><Badge variant="orange" dot={false}>{r.pkg}</Badge></td>
                  <td className="py-2.5 px-3 whitespace-nowrap"><Badge variant={r.role === 'admin' ? 'cyan' : 'slate'} dot={false}>{r.role}</Badge></td>
                  <td className="py-2.5 px-3 font-mono text-zinc-300">{r.web}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-300">{r.db}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-400 whitespace-nowrap">{r.disk}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap"><Badge variant="emerald">Active</Badge></td>
                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5 text-zinc-400">
                      <Edit3 className="w-3 h-3" />
                      <KeyRound className="w-3 h-3" />
                      <Shield className="w-3 h-3" />
                      <FileText className="w-3 h-3" />
                      <PauseCircle className="w-3 h-3" />
                      <Trash2 className="w-3 h-3" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      ) : (
        <TableShell placeholder="Search..." count="1 item">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3.5 font-semibold">Name Package</th>
                <th className="py-2.5 px-3 font-semibold">Web</th>
                <th className="py-2.5 px-3 font-semibold">DNS</th>
                <th className="py-2.5 px-3 font-semibold">Mail</th>
                <th className="py-2.5 px-3 font-semibold">DB</th>
                <th className="py-2.5 px-3 font-semibold">Disk</th>
                <th className="py-2.5 px-3 font-semibold">Backups</th>
                <th className="py-2.5 px-3.5 font-semibold text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[10px] font-mono">
              <tr>
                <td className="py-3 px-3.5 font-semibold text-zinc-100">default</td>
                <td className="py-3 px-3 text-zinc-300">unlimited</td>
                <td className="py-3 px-3 text-zinc-300">unlimited</td>
                <td className="py-3 px-3 text-zinc-300">unlimited</td>
                <td className="py-3 px-3 text-zinc-300">unlimited</td>
                <td className="py-3 px-3 text-zinc-300">unlimited</td>
                <td className="py-3 px-3 text-zinc-300">5</td>
                <td className="py-3 px-3.5 text-right"><Trash2 className="w-3 h-3 text-rose-400 inline" /></td>
              </tr>
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}

export function CronPreviewPanel() {
  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Clock className="w-4 h-4 text-pink-400 shrink-0" />
            Cron Jobs
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Automate scheduled scripts and workers with quick presets.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> Add Cron</BtnPrimary>
        </div>
      </div>

      <TableShell placeholder="Search..." count="2 items">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 px-3.5 font-semibold">#</th>
              <th className="py-2.5 px-3 font-semibold">Schedule</th>
              <th className="py-2.5 px-3 font-semibold">Command</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[10px]">
            {[
              { id: '1', sched: '0 2 * * *', cmd: '/usr/bin/certbot renew --quiet' },
              { id: '2', sched: '*/5 * * * *', cmd: 'php /var/www/shop.example.com/artisan schedule:run' },
            ].map((r) => (
              <tr key={r.id} className="hover:bg-white/[0.02]">
                <td className="py-3 px-3.5 font-mono text-zinc-500">#{r.id}</td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-md bg-white/[0.05] text-copper-400">
                    {r.sched}
                  </span>
                </td>
                <td className="py-3 px-3 font-mono text-zinc-200 whitespace-nowrap">{r.cmd}</td>
                <td className="py-3 px-3 whitespace-nowrap"><Badge variant="emerald">Active</Badge></td>
                <td className="py-3 px-3.5 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2 text-zinc-400">
                    <Edit3 className="w-3 h-3" />
                    <Trash2 className="w-3 h-3" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}

export function BackupsPreviewPanel() {
  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Archive className="w-4 h-4 text-teal-400 shrink-0" />
            Backups &amp; Restore
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Create server snapshots, restore selectively, and manage exclusions.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <BtnGhost><CloudUpload className="w-3 h-3" /> Remote Sync</BtnGhost>
          <BtnGhost><Settings className="w-3 h-3" /> Exclusions</BtnGhost>
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> Create Backup</BtnPrimary>
        </div>
      </div>

      <TableShell placeholder="Search..." count="2 items">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 px-3.5 font-semibold">Archive</th>
              <th className="py-2.5 px-3 font-semibold">Type</th>
              <th className="py-2.5 px-3 font-semibold">Size</th>
              <th className="py-2.5 px-3 font-semibold">Date</th>
              <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[10px]">
            {[
              { name: 'kucitcp-backup-2026-12-31T02-00-00-000Z.tar.gz', size: '142M', date: '2026-12-31 02:00' },
              { name: 'kucitcp-backup-2026-12-30T02-00-00-000Z.tar.gz', size: '139M', date: '2026-12-30 02:00' },
            ].map((r) => (
              <tr key={r.name} className="hover:bg-white/[0.02]">
                <td className="py-3 px-3.5 font-mono font-semibold text-zinc-100 whitespace-nowrap">{r.name}</td>
                <td className="py-3 px-3 whitespace-nowrap"><Badge variant="cyan" dot={false}>tar.gz</Badge></td>
                <td className="py-3 px-3 font-mono text-zinc-300 whitespace-nowrap">{r.size}</td>
                <td className="py-3 px-3 font-mono text-zinc-400 whitespace-nowrap">{r.date}</td>
                <td className="py-3 px-3.5 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2 text-zinc-400">
                    <Download className="w-3 h-3" />
                    <CloudUpload className="w-3 h-3" />
                    <RotateCcw className="w-3 h-3" />
                    <Trash2 className="w-3 h-3" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}

export function FirewallPreviewPanel() {
  const [sub, setSub] = useState<'rules' | 'bans'>('rules');
  return (
    <div className="space-y-3.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <Shield className="w-4 h-4 text-rose-400 shrink-0" />
            Firewall &amp; Fail2ban
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Active engine: <span className="font-mono text-copper-400">ufw</span> • Manage port rules, source IPs, and banned IP lists.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>
          <BtnGhost><Ban className="w-3 h-3 text-rose-400" /> Ban IP</BtnGhost>
          <BtnPrimary><Plus className="w-3 h-3" /> Add Rule</BtnPrimary>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setSub('rules')}
          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
            sub === 'rules'
              ? 'bg-gradient-to-r from-copper-500 to-orange-500 text-white shadow'
              : 'bg-white/[0.04] border border-white/[0.08] text-zinc-300'
          }`}
        >
          Rules IPv4 (3)
        </button>
        <button
          type="button"
          onClick={() => setSub('bans')}
          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-semibold cursor-pointer ${
            sub === 'bans'
              ? 'bg-gradient-to-r from-copper-500 to-orange-500 text-white shadow'
              : 'bg-white/[0.04] border border-white/[0.08] text-zinc-300'
          }`}
        >
          Fail2ban (1)
        </button>
      </div>

      {sub === 'rules' ? (
        <TableShell placeholder="Search..." count="3 items">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3.5 font-semibold">#</th>
                <th className="py-2.5 px-3 font-semibold">Action</th>
                <th className="py-2.5 px-3 font-semibold">Proto</th>
                <th className="py-2.5 px-3 font-semibold">Port</th>
                <th className="py-2.5 px-3 font-semibold">IP Source</th>
                <th className="py-2.5 px-3 font-semibold">Comment</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[10px]">
              {[
                { id: '1', action: 'ACCEPT', proto: 'TCP', port: '2222', ip: '0.0.0.0/0', comment: 'SSH' },
                { id: '2', action: 'ACCEPT', proto: 'TCP', port: '80', ip: '0.0.0.0/0', comment: 'HTTP' },
                { id: '3', action: 'ACCEPT', proto: 'TCP', port: '443', ip: '0.0.0.0/0', comment: 'HTTPS' },
              ].map((r) => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 px-3.5 font-mono text-zinc-500">#{r.id}</td>
                  <td className="py-2.5 px-3"><Badge variant="emerald">{r.action}</Badge></td>
                  <td className="py-2.5 px-3 font-mono text-zinc-300">{r.proto}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-zinc-100">{r.port}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-300">{r.ip}</td>
                  <td className="py-2.5 px-3 text-zinc-500">{r.comment}</td>
                  <td className="py-2.5 px-3.5 text-right"><Trash2 className="w-3 h-3 text-zinc-400 inline" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      ) : (
        <TableShell placeholder="Search..." count="1 item">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3.5 font-semibold">Banned IP</th>
                <th className="py-2.5 px-3 font-semibold">Chain</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3.5 font-semibold text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[10px]">
              <tr>
                <td className="py-3 px-3.5 font-mono font-semibold text-rose-400">192.0.2.55</td>
                <td className="py-3 px-3"><Badge variant="orange" dot={false}>SSH</Badge></td>
                <td className="py-3 px-3 font-mono text-zinc-400">2026-12-31 04:18:10</td>
                <td className="py-3 px-3.5 text-right font-semibold text-emerald-400">Unban</td>
              </tr>
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}

export function FilesPreviewPanel() {
  return (
    <div className="space-y-3.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-copper-400 shrink-0" />
            SFTP File Manager
          </div>
          <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
            Browse, edit code inline, upload, and download server files directly via SFTP.
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BtnGhost><FolderPlus className="w-3 h-3" /> New Folder</BtnGhost>
          <BtnPrimary><Upload className="w-3 h-3" /> Upload</BtnPrimary>
        </div>
      </div>

      {/* Path bar */}
      <div className="flex items-center gap-2 p-2 rounded-xl bg-[#111216] border border-white/[0.07]">
        <span className="p-1.5 rounded-lg bg-white/[0.04] text-zinc-400"><Home className="w-3 h-3" /></span>
        <span className="p-1.5 rounded-lg bg-white/[0.04] text-zinc-400"><ArrowUp className="w-3 h-3" /></span>
        <div className="flex-1 px-3 py-1 rounded-lg bg-white/[0.03] border border-white/[0.07] font-mono text-[10px] text-zinc-200">
          /root
        </div>
        <BtnGhost>Open</BtnGhost>
        <span className="p-1.5 rounded-lg bg-white/[0.04] text-zinc-400"><RefreshCw className="w-3 h-3" /></span>
      </div>

      <div className="rounded-xl bg-[#111216] border border-white/[0.07] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
                <th className="py-2.5 px-3.5 font-semibold">Name</th>
                <th className="py-2.5 px-3 font-semibold">Size</th>
                <th className="py-2.5 px-3 font-semibold">Perm</th>
                <th className="py-2.5 px-3 font-semibold">Modified</th>
                <th className="py-2.5 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-[10px]">
              {[
                { name: '.config', isDir: true, size: '-', perm: '700', mod: '12/31/2026, 12:35:46 PM' },
                { name: '.ssh', isDir: true, size: '-', perm: '700', mod: '12/31/2026, 12:18:22 PM' },
                { name: '.bashrc', isDir: false, size: '3.1 KB', perm: '644', mod: '12/31/2026, 12:18:55 PM' },
                { name: '.profile', isDir: false, size: '161 B', perm: '644', mod: '4/22/2024, 8:04:27 PM' },
              ].map((r) => (
                <tr key={r.name} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-2 font-mono font-semibold text-zinc-100">
                      {r.isDir ? (
                        <Folder className="w-3.5 h-3.5 text-copper-400 shrink-0" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      )}
                      {r.name}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-zinc-400 whitespace-nowrap">{r.size}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-400 whitespace-nowrap">{r.perm}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-500 whitespace-nowrap">{r.mod}</td>
                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2 text-zinc-400">
                      {!r.isDir && <Edit3 className="w-3 h-3" />}
                      {!r.isDir && <Download className="w-3 h-3" />}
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
  );
}

export function ServerPreviewPanel() {
  const tabs = [
    { label: 'Services', icon: Server, active: true },
    { label: 'Server Settings', icon: Settings, active: false },
    { label: 'Config Editor', icon: FileText, active: false },
    { label: 'Network IPs', icon: Network, active: false },
    { label: 'System Logs', icon: FileText, active: false },
    { label: 'Updates', icon: Download, active: false },
  ];
  return (
    <div className="space-y-3.5 text-left">
      <div>
        <div className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
          <Server className="w-4 h-4 text-copper-400 shrink-0" />
          Server, Services &amp; Configs
        </div>
        <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
          Control daemons, global server settings, network IPs, raw config editors, logs, and updates.
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map(({ label, icon: Icon, active }) => (
          <span
            key={label}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold ${
              active
                ? 'bg-gradient-to-r from-copper-500 to-orange-500 text-white shadow'
                : 'bg-white/[0.04] border border-white/[0.08] text-zinc-300'
            }`}
          >
            <Icon className="w-3 h-3" />
            {label}
          </span>
        ))}
      </div>

      <TableShell
        placeholder="Search..."
        count="12 items"
        rightExtra={<BtnGhost><RefreshCw className="w-3 h-3" /> Refresh</BtnGhost>}
      >
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[9px] uppercase tracking-wider text-zinc-500">
              <th className="py-2 px-3.5 font-semibold">Service</th>
              <th className="py-2 px-3 font-semibold">Status</th>
              <th className="py-2 px-3 font-semibold">CPU</th>
              <th className="py-2 px-3 font-semibold">MEM</th>
              <th className="py-2 px-3 font-semibold">Uptime</th>
              <th className="py-2 px-3.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-[10px]">
            {['nginx', 'mariadb', 'mysql', 'named', 'bind9', 'postfix', 'dovecot', 'fail2ban'].map((svc) => (
              <tr key={svc} className="hover:bg-white/[0.02]">
                <td className="py-2 px-3.5 font-mono font-semibold text-zinc-100">{svc}</td>
                <td className="py-2 px-3"><Badge variant="emerald">running</Badge></td>
                <td className="py-2 px-3 font-mono text-zinc-400">0%</td>
                <td className="py-2 px-3 font-mono text-zinc-400">0 MB</td>
                <td className="py-2 px-3 font-mono text-zinc-400">active</td>
                <td className="py-2 px-3.5 whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2">
                    <Play className="w-2.5 h-2.5 text-emerald-400" />
                    <Square className="w-2.5 h-2.5 text-rose-400" />
                    <RotateCw className="w-2.5 h-2.5 text-copper-400" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>
    </div>
  );
}
