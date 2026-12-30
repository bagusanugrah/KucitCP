import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  KeyRound,
  Lock,
  Server,
  Upload,
  Loader2,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Terminal,
  Zap,
  Bookmark,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import KucitLogo from '../components/KucitLogo.jsx';

export default function LoginPage() {
  const { login, connected } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [profiles, setProfiles] = useState([]);
  const [authType, setAuthType] = useState('password');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [username, setUsername] = useState('root');
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [sudoPassword, setSudoPassword] = useState('');
  const [showSudo, setShowSudo] = useState(false);
  const [saveProfile, setSaveProfile] = useState(true);
  const [profileLabel, setProfileLabel] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (connected) navigate('/', { replace: true });
  }, [connected, navigate]);

  const loadProfiles = async () => {
    try {
      const res = await api.get('/api/auth/profiles', { silentDisconnect: true });
      setProfiles(res.profiles || []);
    } catch {}
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleKeyFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPrivateKey(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login({
        host,
        port: Number(port) || 22,
        username,
        authType,
        password,
        privateKey,
        passphrase,
        sudoPassword,
        saveProfile,
        profileLabel: profileLabel.trim() || `${username}@${host}`,
      });
      toast.push({
        type: 'success',
        title: `Connected to ${res.capabilities?.hostname || host}`,
        message: res.capabilities?.hasEngine
          ? `Kucit Engine v${res.capabilities.engineVersion || ''} detected`
          : 'Native Linux mode active',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Failed to connect via SSH');
    } finally {
      setSubmitting(false);
    }
  };

  const connectSaved = async (p) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await login({ profileId: p.id });
      toast.push({
        type: 'success',
        title: `Connected to ${p.label}`,
        message: res.capabilities?.hasEngine ? 'Kucit Engine active' : 'Native Linux mode active',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.message || 'Failed to connect using saved profile');
    } finally {
      setSubmitting(false);
    }
  };

  const removeSaved = async (e, id) => {
    e.stopPropagation();
    await api.del(`/api/auth/profiles/${id}`, { silentDisconnect: true });
    setProfiles((prev) => prev.filter((x) => x.id !== id));
    toast.push({ type: 'info', title: 'Server profile deleted' });
  };

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] kucit-grid-bg relative overflow-hidden">
      {/* Ambient copper & cyan glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-brand-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-cyan-500/12 blur-[140px]" />

      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Deck */}
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-3">
            <KucitLogo size="md" />
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight leading-none">
                Kucit<span className="text-brand-500">CP</span>
              </h1>
              <p className="text-xs font-mono text-[var(--text-muted)] mt-1">
                local-first ssh control deck
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              Deploy &amp; manage cloud servers with <span className="text-brand-500">KucitCP</span> — straight from your desk.
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              No heavy control panel installed on your VPS. Connect to any server over encrypted SSH (password or private key) — all changes save in the background with zero page reloads.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3 pt-2">
            {[
              { icon: ShieldCheck, title: 'Dual SSH Auth', desc: 'Password or Private Key (.pem / id_ed25519) + Passphrase' },
              { icon: Zap, title: 'Background Save', desc: 'Async configuration saves without full page refreshes' },
              { icon: Terminal, title: 'Full KucitCP Power', desc: 'Web, SSL, DNS, Mail, DB, Cron, Backup, Firewall, SFTP & Terminal' },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-3 p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 backdrop-blur">
                <div className="p-2 rounded-xl bg-brand-500/12 text-brand-400 shrink-0">
                  <f.icon className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Saved Servers */}
          {profiles.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Bookmark className="w-3.5 h-3.5 text-brand-500" />
                Saved Servers (Encrypted Locally)
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => connectSaved(p)}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-brand-500/50 transition-all text-left group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-brand-500/15 text-brand-400 flex items-center justify-center shrink-0">
                        <Server className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{p.label}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          {p.username}@{p.host}:{p.port} • {p.authType === 'key' ? 'KEY' : 'PWD'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        onClick={(e) => removeSaved(e, p.id)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10"
                        title="Delete profile"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </span>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-brand-400 transition-colors" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right SSH Login Form */}
        <div className="lg:col-span-7">
          <form onSubmit={handleSubmit} className="kucit-card p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h3 className="text-xl font-bold tracking-tight">SSH Server Connection</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Credentials are used strictly to open a direct SSH session from your local machine.
                </p>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-8 space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Server Host / IP</label>
                <input
                  required
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="103.xx.xx.xx or vps.domain.com"
                  className="kucit-input font-mono"
                />
              </div>
              <div className="sm:col-span-4 space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">SSH Port</label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  className="kucit-input font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">SSH Username</label>
                <input
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (e.target.value !== 'root') setShowSudo(true);
                  }}
                  placeholder="root / ubuntu / debian"
                  className="kucit-input font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">Authentication Method</label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setAuthType('password')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      authType === 'password'
                        ? 'bg-brand-500 text-white shadow'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthType('key')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      authType === 'key'
                        ? 'bg-brand-500 text-white shadow'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    SSH Key
                  </button>
                </div>
              </div>
            </div>

            {authType === 'password' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-muted)]">SSH Password</label>
                <div className="relative">
                  <input
                    required
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter SSH server password"
                    className="kucit-input pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[var(--text-muted)]">Private Key (OpenSSH / PEM)</label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-400 hover:text-brand-300 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Choose Key File
                      <input type="file" onChange={handleKeyFile} className="hidden" accept=".pem,.key,.ppk,*" />
                    </label>
                  </div>
                  <textarea
                    required
                    rows={5}
                    value={privateKey}
                    onChange={(e) => setPrivateKey(e.target.value)}
                    placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n...\n-----END OPENSSH PRIVATE KEY-----'}
                    className="kucit-input font-mono text-xs leading-relaxed"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">Key Passphrase (Optional)</label>
                  <input
                    type="password"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Leave blank if your key has no passphrase"
                    className="kucit-input font-mono"
                  />
                </div>
              </div>
            )}

            {/* Optional Sudo Password for non-root */}
            {username !== 'root' && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50 p-3.5 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSudo}
                    onChange={(e) => setShowSudo(e.target.checked)}
                    className="accent-orange-500"
                  />
                  Use sudo password (optional for non-root users without NOPASSWD)
                </label>
                {showSudo && (
                  <input
                    type="password"
                    value={sudoPassword}
                    onChange={(e) => setSudoPassword(e.target.value)}
                    placeholder="Sudo password (leave blank if same as SSH password)"
                    className="kucit-input font-mono text-xs"
                  />
                )}
              </div>
            )}

            {/* Save Profile Option */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={saveProfile}
                  onChange={(e) => setSaveProfile(e.target.checked)}
                  className="accent-orange-500"
                />
                Save profile locally (AES-256)
              </label>
              {saveProfile && (
                <input
                  value={profileLabel}
                  onChange={(e) => setProfileLabel(e.target.value)}
                  placeholder="Server label (e.g. Production VPS)"
                  className="kucit-input py-1.5 text-xs flex-1"
                />
              )}
            </div>

            <button type="submit" disabled={submitting} className="kucit-btn-primary w-full py-3 text-sm">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Connecting via SSH...
                </>
              ) : (
                <>
                  Connect to Server
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
