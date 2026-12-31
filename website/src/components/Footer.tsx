import React from 'react';
import Link from 'next/link';
import { KucitLogo } from './KucitLogo';

export function Footer() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <KucitLogo size={32} />
            <span className="text-lg font-extrabold tracking-tight">
              Kucit<span className="text-copper-500">CP</span>
            </span>
          </div>
          <p className="text-xs text-[var(--muted)] leading-relaxed max-w-xs">
            Local-first SSH server control panel built with Node.js, React 19, and Tailwind CSS v4.
          </p>
          <p className="text-xs text-[var(--muted)] italic">
            Named in memory of Kucit — my cat who went missing and never came back.
          </p>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Product</h4>
          <ul className="space-y-2 text-sm">
            <li><Link href="/download" className="text-[var(--muted)] hover:text-copper-400">Download &amp; Install</Link></li>
            <li><Link href="/changelog" className="text-[var(--muted)] hover:text-copper-400">Changelog</Link></li>
            <li><Link href="/docs/architecture/security" className="text-[var(--muted)] hover:text-copper-400">Security Model</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Documentation</h4>
          <ul className="space-y-2 text-sm">
            <li><Link href="/docs" className="text-[var(--muted)] hover:text-copper-400">Introduction</Link></li>
            <li><Link href="/docs/introduction/getting-started" className="text-[var(--muted)] hover:text-copper-400">Installation Guide</Link></li>
            <li><Link href="/docs/user-guide/ssh-login" className="text-[var(--muted)] hover:text-copper-400">SSH Login</Link></li>
            <li><Link href="/docs/server-administration/kucit-engine" className="text-[var(--muted)] hover:text-copper-400">Kucit Engine Setup</Link></li>
            <li><Link href="/docs/reference/rest-api" className="text-[var(--muted)] hover:text-copper-400">REST API Reference</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Community</h4>
          <ul className="space-y-2 text-sm">
            <li><a href="https://github.com/bagusanugrah/KucitCP" target="_blank" rel="noreferrer" className="text-[var(--muted)] hover:text-copper-400">GitHub Repository</a></li>
            <li><Link href="/docs/community/contributing" className="text-[var(--muted)] hover:text-copper-400">Contributing Guide</Link></li>
            <li><Link href="/docs/community/troubleshooting" className="text-[var(--muted)] hover:text-copper-400">Troubleshooting &amp; FAQ</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[var(--border)] py-5 px-4 sm:px-6 text-center text-xs text-[var(--muted)]">
        © {new Date().getFullYear()} KucitCP · Open-source local SSH server control deck by{' '}
        <a
          href="https://github.com/bagusanugrah"
          target="_blank"
          rel="noreferrer"
          className="text-[var(--fg)]/85 hover:text-copper-400 underline decoration-copper-500/40 underline-offset-2 transition-colors font-medium"
        >
          Bagus Anugrah
        </a>
        .
      </div>
    </footer>
  );
}
