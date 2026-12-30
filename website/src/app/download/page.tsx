import React from 'react';
import Link from 'next/link';
import { Monitor, Terminal, CheckCircle2, ArrowRight } from 'lucide-react';
import { CodeBlock } from '@/components/CodeBlock';

export const metadata = {
  title: 'Download & Install',
};

export default function DownloadPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-12">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <p className="text-xs font-mono uppercase tracking-widest text-copper-400">Download &amp; Install</p>
        <h1 className="text-4xl font-extrabold tracking-tight">Install once. Always ready.</h1>
        <p className="text-sm text-[var(--muted)] leading-relaxed">
          KucitCP installs cleanly in under a minute on Linux, macOS, and Windows — and automatically installs Node.js 22 LTS if your computer doesn’t have it yet.
        </p>
      </div>

      {/* Linux / macOS */}
      <div className="site-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-copper-500/15 text-copper-400 flex items-center justify-center">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Linux &amp; macOS</h2>
            <p className="text-xs text-[var(--muted)]">Ubuntu, Debian, Fedora, Arch, openSUSE, Alpine &amp; macOS</p>
          </div>
        </div>
        <CodeBlock
          title="One-Command Persistent Install"
          code={`git clone https://github.com/bagusanugrah/KucitCP.git
cd KucitCP
bash install.sh`}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[var(--muted)] pt-1">
          {[
            'Auto-installs curl & Node.js 22 LTS',
            'Registers systemd --user + enable-linger',
            'Adds kucitcp CLI to your PATH',
            'Creates desktop launcher & opens browser',
          ].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Windows */}
      <div className="site-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Windows 10 / 11</h2>
            <p className="text-xs text-[var(--muted)]">Double-click install.bat or run PowerShell</p>
          </div>
        </div>
        <CodeBlock
          title="PowerShell"
          language="powershell"
          code={`git clone https://github.com/bagusanugrah/KucitCP.git
cd KucitCP
powershell -ExecutionPolicy Bypass -File .\\install.ps1`}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[var(--muted)] pt-1">
          {[
            'Auto-installs Node.js 22 LTS (winget / MSI)',
            'Runs hidden in background (no CMD window)',
            'Auto-starts on Windows login',
            'Desktop & Start Menu shortcuts with Kucit icon',
          ].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="text-center">
        <Link href="/docs/user-guide/ssh-login" className="btn-primary">
          Next: Connect via SSH
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
