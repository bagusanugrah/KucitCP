import React from 'react';
import { CheckCircle2, Sparkles, Shield, Terminal } from 'lucide-react';

export const metadata = {
  title: 'Changelog',
};

export default function ChangelogPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="space-y-3">
        <p className="text-xs font-mono uppercase tracking-widest text-copper-400">Changelog</p>
        <h1 className="text-4xl font-extrabold tracking-tight">What’s new in KucitCP</h1>
        <p className="text-sm text-[var(--muted)]">Release history and notable improvements.</p>
      </div>

      <div className="site-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-copper-500/15 text-copper-400 font-mono text-xs font-bold">
              v1.0.2
            </span>
            <h2 className="text-xl font-bold">Patch Release — SSH Session Resilience</h2>
          </div>
          <span className="text-xs font-mono text-[var(--muted)]">January 2027</span>
        </div>

        <ul className="space-y-2 text-xs text-[var(--muted)]">
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Tolerant SSH heartbeat:</strong> raised <code>sshPing()</code> timeout from <code>7s</code> to <code>15s</code> and now requires 2 consecutive failed pings before disconnecting, preventing false logouts on busy or low-RAM VPS servers.</span></li>
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Transient channel throttling fix:</strong> OpenSSH <code>Channel open failure</code> errors no longer tear down the entire SSH session or trigger misleading <code>SSH_DISCONNECTED</code> redirects.</span></li>
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Cleaner post-login flow:</strong> skips redundant ping and capability scan within 8 seconds of login to avoid immediate channel bursts on Overview load.</span></li>
        </ul>
      </div>

      <div className="site-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-copper-500/15 text-copper-400 font-mono text-xs font-bold">
              v1.0.1
            </span>
            <h2 className="text-xl font-bold">Patch Release — Real-World VPS Fixes &amp; Docs Preview</h2>
          </div>
          <span className="text-xs font-mono text-[var(--muted)]">December 2026</span>
        </div>

        <ul className="space-y-2 text-xs text-[var(--muted)]">
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Add Web Domain defaults:</strong> <code>Auto-create DNS</code>, <code>Auto-create mail</code>, and <code>Let&apos;s Encrypt SSL</code> now default to unchecked to prevent accidental zones or Certbot failures behind NAT/Cloudflare.</span></li>
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Partial SSL warning toast:</strong> when a domain is created successfully but Certbot fails, KucitCP now saves cleanly and displays an amber warning toast instead of a false failure error.</span></li>
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Engine installer:</strong> includes <code>git</code> by default on Ubuntu/Debian/RHEL minimal VPS images.</span></li>
          <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" /><span><strong>Website &amp; preview polish:</strong> mobile header GitHub icon, plain-text Windows 1-Click instructions, and accurate interactive preview across all 12 sidebar panels using RFC 5737 dummy data.</span></li>
        </ul>
      </div>

      <div className="site-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-copper-500/15 text-copper-400 font-mono text-xs font-bold">
              v1.0.0
            </span>
            <h2 className="text-xl font-bold">Initial Public Release</h2>
          </div>
          <span className="text-xs font-mono text-[var(--muted)]">December 2026</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-copper-400">
              <Sparkles className="w-4 h-4" /> Core Features
            </div>
            <ul className="space-y-1.5 text-xs text-[var(--muted)]">
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Dual SSH auth (Password &amp; Private Key + Passphrase + Sudo).</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Full management modules: Web/SSL, DNS, Mail, Databases, Users/Packages, Cron, Backups, Firewall, SFTP Files, Services, Config Editors, Logs &amp; Updates.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Live embedded xterm.js SSH WebSocket terminal.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Node.js / Python / Custom runtime app deployment.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Solid full-body Kucit cat brand identity &amp; multi-size favicon set.</li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-cyan-400">
              <Shield className="w-4 h-4" /> Reliability &amp; Security
            </div>
            <ul className="space-y-1.5 text-xs text-[var(--muted)]">
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Strict &lt;ConfigLoader&gt; hydration — hides edit form on load failure &amp; redirects immediately on SSH drop.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />SSH keepalive (10s) + heartbeat (30s) with standby login support.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Safe non-root sudo + stdin handling via umask 077 temp file.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />AES-256-GCM encrypted saved SSH profiles &amp; automatic .kucitbak config backups.</li>
              <li className="flex gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />Zero-config installers for Linux/macOS (install.sh) and Windows (install.bat / install.ps1) with auto Node.js 22 LTS setup.</li>
            </ul>
          </div>
        </div>

        <div className="pt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
          <Terminal className="w-3.5 h-3.5 text-copper-400" />
          Built with Node.js, Express 5, WebSocket, ssh2, React 19, Vite, Tailwind CSS v4, and Next.js 15.
        </div>
      </div>
    </div>
  );
}
