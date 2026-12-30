import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Download,
  ShieldCheck,
  Zap,
  Globe,
  Network,
  Mail,
  Database,
  Users,
  Clock,
  Archive,
  Shield,
  FolderOpen,
  Server,
  Terminal,
  KeyRound,
  Check,
  X,
} from 'lucide-react';
import { InstallTabs } from '@/components/InstallTabs';
import { InteractivePreview } from '@/components/InteractivePreview';

const FEATURES = [
  { icon: KeyRound, title: 'Dual SSH Login', desc: 'Password or OpenSSH/PEM private key with passphrase, sudo support, and AES-256-GCM saved profiles.' },
  { icon: Zap, title: 'Background Saves', desc: 'Async mutations with live toast feedback (Saving → Success / Error). Zero full-page refreshes.' },
  { icon: ShieldCheck, title: 'Safe Form Hydration', desc: 'Skeleton loading before edit forms appear. On failure, forms stay hidden; on SSH drop, redirects to login.' },
  { icon: Globe, title: 'Web Domains & SSL', desc: 'Nginx/Apache templates, PHP-FPM, Let’s Encrypt, custom SSL, redirects, FastCGI cache & Node/Python apps.' },
  { icon: Network, title: 'DNS Zones & Records', desc: 'Full Bind9 zone management, A/AAAA/CNAME/MX/TXT/SRV/CAA/PTR records, TTL, and DNSSEC.' },
  { icon: Mail, title: 'Mail Server Suite', desc: 'Mail domains, mailboxes, quotas, aliases, forwarding, AntiSpam, AntiVirus, DKIM & mail SSL.' },
  { icon: Database, title: 'Databases', desc: 'MariaDB/MySQL and PostgreSQL databases, users, password rotation, and ownership management.' },
  { icon: Users, title: 'Users, Packages & Keys', desc: 'Multi-user scopes, resource quota packages, SSH authorized_keys, API access keys, and audit logs.' },
  { icon: Clock, title: 'Cron Jobs', desc: 'Full schedule CRUD with one-click presets (every minute, 5 min, hourly, daily, weekly).' },
  { icon: Archive, title: 'Backups & Restore', desc: 'Create snapshots, selectively restore web/dns/mail/db/cron/dirs, and manage exclusions cleanly.' },
  { icon: Shield, title: 'Firewall & Fail2ban', desc: 'IPv4/IPv6 rules via panel engine, UFW, firewalld, or iptables plus IP ban/unban management.' },
  { icon: FolderOpen, title: 'SFTP File Manager', desc: 'Browse, upload (50 MB), download, mkdir, delete, and edit code inline directly over SFTP.' },
  { icon: Server, title: 'Services & Config Editor', desc: 'Daemon controls, global settings, raw config editor with auto .kucitbak backup, logs & updates.' },
  { icon: Terminal, title: 'Embedded SSH Terminal', desc: 'Full 256-color xterm.js WebSocket PTY terminal right inside your browser when you need shell access.' },
];

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      {/* Hero */}
      <section className="relative site-grid border-b border-[var(--border)]">
        <div className="pointer-events-none glow-orb absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] h-[380px] rounded-full bg-copper-500/20 blur-[130px]" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-24 text-center space-y-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-copper-500/30 bg-copper-500/10 text-copper-400 text-xs font-semibold">
            <span>v1.0.0</span>
            <span className="text-[var(--muted)]">·</span>
            <span>Local-First SSH Control Panel</span>
          </div>

          <div className="space-y-4 max-w-4xl mx-auto">
            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.06]">
              Manage remote servers{' '}
              <span className="bg-gradient-to-r from-copper-400 via-amber-400 to-copper-600 bg-clip-text text-transparent">
                without installing a panel
              </span>{' '}
              on your VPS.
            </h1>
            <p className="text-base sm:text-lg text-[var(--muted)] max-w-2xl mx-auto leading-relaxed">
              KucitCP runs locally on your Linux, Windows, or macOS machine and controls your servers securely over SSH — with async saves, strict config safety, and zero exposed admin ports.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/download" className="btn-primary">
              <Download className="w-4 h-4" />
              Install KucitCP
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/docs" className="btn-ghost">
              <BookOpen className="w-4 h-4" />
              Read Documentation
            </Link>
          </div>

          <div className="pt-2">
            <InstallTabs />
          </div>
        </div>
      </section>

      {/* Interactive Live Preview */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8 sm:-mt-12 relative z-10 pb-20">
        <InteractivePreview />
      </section>

      {/* Features Bento Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <p className="text-xs font-mono uppercase tracking-widest text-copper-400">Everything You Need</p>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Full server power, zero terminal friction.
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Every workflow developers touch daily — unified inside one fast, modern local deck.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="site-card p-5 space-y-2.5 hover:border-copper-500/40 transition-colors">
                <div className="w-9 h-9 rounded-xl bg-copper-500/12 text-copper-400 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">{f.title}</h3>
                <p className="text-xs text-[var(--muted)] leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Comparison Matrix */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <p className="text-xs font-mono uppercase tracking-widest text-copper-400">Why Local-First?</p>
          <h2 className="text-3xl font-extrabold tracking-tight">KucitCP vs Cloud-Installed Panels</h2>
        </div>

        <div className="site-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/60">
                <tr className="text-xs uppercase tracking-wider text-[var(--muted)]">
                  <th className="px-5 py-3.5">Capability</th>
                  <th className="px-5 py-3.5 text-copper-400">KucitCP (Local SSH)</th>
                  <th className="px-5 py-3.5">Traditional Cloud Panel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-xs sm:text-sm">
                {[
                  ['Exposed public admin port on VPS', 'None (bound to 127.0.0.1)', 'Required (public attack surface)'],
                  ['Extra RAM/CPU overhead on VPS', 'Zero persistent daemon', 'Always running on server'],
                  ['Works on vanilla Linux servers', true, false],
                  ['Switch across multiple VPS easily', true, false],
                  ['Hides edit form if config load fails', true, false],
                  ['Saves in background without reload', true, false],
                  ['Auto-installs Node.js on fresh PC', true, false],
                ].map(([label, a, b]) => (
                  <tr key={String(label)}>
                    <td className="px-5 py-3.5 font-medium">{label}</td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-400">
                      {a === true ? <Check className="w-4 h-4" /> : a}
                    </td>
                    <td className="px-5 py-3.5 text-[var(--muted)]">
                      {b === false ? <X className="w-4 h-4 text-rose-400" /> : b}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Compatibility Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="site-card p-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-3">
            <p className="text-xs font-mono uppercase tracking-widest text-copper-400">Compatibility</p>
            <h3 className="text-2xl font-extrabold tracking-tight">Runs on your desk. Manages your fleet.</h3>
            <p className="text-sm text-[var(--muted)]">
              Install once on Windows, Linux, or macOS — connect to Ubuntu, Debian, Fedora, RHEL, CentOS, Rocky, Alma, or Arch servers over SSH.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['Linux', 'Windows 10/11', 'macOS', 'Ubuntu 22/24/26', 'Debian 12/13', 'Fedora', 'RHEL / CentOS', 'Rocky / Alma', 'Arch Linux', 'Node.js >= 18'].map((os) => (
              <span
                key={os}
                className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 text-xs font-mono font-medium"
              >
                {os}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-24 text-center space-y-6">
        <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
          Ready to manage servers the calm way?
        </h2>
        <p className="text-sm text-[var(--muted)] max-w-xl mx-auto">
          One script. One local port. Always ready whenever you open your browser.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/download" className="btn-primary">
            <Download className="w-4 h-4" />
            Get Started Now
          </Link>
          <Link href="/docs/community/contributing" className="btn-ghost">
            Contribute on GitHub
          </Link>
        </div>
      </section>
    </div>
  );
}
