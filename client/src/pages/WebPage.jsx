import React, { useCallback, useEffect, useState } from 'react';
import {
  Globe,
  Plus,
  RefreshCw,
  ShieldCheck,
  Edit3,
  Trash2,
  FileText,
  PauseCircle,
  PlayCircle,
  Rocket,
  Lock,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function WebPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [domains, setDomains] = useState([]);
  const [meta, setMeta] = useState({ webTemplates: ['default'], backendTemplates: ['default'], proxyTemplates: ['default'], ips: [], apps: [] });
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editDomain, setEditDomain] = useState(null);
  const [sslDomain, setSslDomain] = useState(null);
  const [logDomain, setLogDomain] = useState(null);
  const [logType, setLogType] = useState('access');
  const [logContent, setLogContent] = useState('');
  const [logLoading, setLogLoading] = useState(false);
  const [appDomain, setAppDomain] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, mRes] = await Promise.all([
        api.get(`/api/web?user=${encodeURIComponent(activeUser)}`),
        api.get('/api/web/meta'),
      ]);
      setDomains(dRes.domains || []);
      setMeta(mRes);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load web domains', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openLogs = async (domain, type = 'access') => {
    setLogDomain(domain);
    setLogType(type);
    setLogLoading(true);
    try {
      const res = await api.get(`/api/web/${encodeURIComponent(domain)}/logs?user=${encodeURIComponent(activeUser)}&type=${type}`);
      setLogContent(res.log || '(empty)');
    } catch (err) {
      setLogContent(`Failed to load log: ${err.message}`);
    } finally {
      setLogLoading(false);
    }
  };

  const issueLE = async (domain) => {
    const r = await toast.runTask({
      pending: `Issuing Let's Encrypt SSL for ${domain}...`,
      success: `SSL enabled for ${domain}`,
      errorPrefix: `SSL failed for ${domain}`,
      task: () => api.post(`/api/web/${encodeURIComponent(domain)}/ssl/letsencrypt`, { user: activeUser }),
    });
    if (r.ok) load();
  };

  const toggleSuspend = async (row) => {
    const isSusp = row.SUSPENDED === 'yes';
    const r = await toast.runTask({
      pending: `${isSusp ? 'Enabling' : 'Suspending'} ${row.domain}...`,
      task: () =>
        api.post(`/api/web/${encodeURIComponent(row.domain)}/${isSusp ? 'unsuspend' : 'suspend'}`, { user: activeUser }),
    });
    if (r.ok) load();
  };

  const columns = [
    {
      key: 'domain',
      label: 'Domain',
      render: (r) => (
        <div>
          <div className="font-mono font-semibold text-[var(--text-primary)]">{r.domain}</div>
          <div className="text-[11px] text-[var(--text-muted)] font-mono truncate max-w-xs">{r.DOCUMENT_ROOT || '-'}</div>
        </div>
      ),
    },
    {
      key: 'IP',
      label: 'IP',
      render: (r) => <span className="font-mono text-xs">{r.IP || '-'}</span>,
    },
    {
      key: 'SSL',
      label: 'SSL',
      render: (r) =>
        r.SSL === 'yes' ? (
          <StatusBadge variant="green">{r.LETSENCRYPT === 'yes' ? "Let's Encrypt" : 'SSL Active'}</StatusBadge>
        ) : (
          <StatusBadge variant="slate">No SSL</StatusBadge>
        ),
    },
    {
      key: 'TPL',
      label: 'Template / PHP',
      render: (r) => (
        <div className="text-xs font-mono">
          <div>{r.TPL || '-'}</div>
          <div className="text-[10px] text-[var(--text-muted)]">{r.BACKEND || '-'}</div>
        </div>
      ),
    },
    {
      key: 'STATUS',
      label: 'Status',
      render: (r) =>
        r.SUSPENDED === 'yes' ? (
          <StatusBadge variant="red">Suspended</StatusBadge>
        ) : (
          <StatusBadge variant="cyan">Active</StatusBadge>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          {capabilities?.hasEngine && (
            <>
              <button
                onClick={() => setEditDomain(r.domain)}
                className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer"
                title="Edit Configuration"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setAppDomain(r.domain)}
                className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer"
                title="Deploy App Runtime (Node/Python/Custom)"
              >
                <Rocket className="w-4 h-4" />
              </button>
              <button
                onClick={() => setSslDomain(r.domain)}
                className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-[var(--text-muted)] hover:text-emerald-400 cursor-pointer"
                title="Custom SSL Certificate"
              >
                <Lock className="w-4 h-4" />
              </button>
              <button
                onClick={() => toggleSuspend(r)}
                className="p-1.5 rounded-lg hover:bg-amber-500/15 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
                title={r.SUSPENDED === 'yes' ? 'Unsuspend' : 'Suspend'}
              >
                {r.SUSPENDED === 'yes' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
              </button>
            </>
          )}
          <button
            onClick={() => issueLE(r.domain)}
            className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-[var(--text-muted)] hover:text-emerald-400 cursor-pointer"
            title="Issue Let's Encrypt SSL"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
          <button
            onClick={() => openLogs(r.domain, 'access')}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            title="View Access/Error Logs"
          >
            <FileText className="w-4 h-4" />
          </button>
          <button
            onClick={() => setDeleteTarget(r.domain)}
            className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
            title="Delete Domain"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Globe className="w-6 h-6 text-brand-500" />
            Web Domains &amp; SSL
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage domains, aliases, Nginx/Apache templates, PHP-FPM, Let&apos;s Encrypt, redirects, FastCGI &amp; app runtimes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button onClick={() => setAddOpen(true)} className="kucit-btn-primary">
            <Plus className="w-4 h-4" />
            Add Domain
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={domains}
        loading={loading}
        rowKey={(r) => r.domain}
        searchPlaceholder="Search domains..."
      />

      {/* Add Domain Modal */}
      <AddWebModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        user={activeUser}
        ips={meta.ips || []}
        onSaved={load}
      />

      {/* Edit Domain Modal wrapped in STRICT ConfigLoader */}
      <Modal
        open={Boolean(editDomain)}
        onClose={() => setEditDomain(null)}
        title={`Edit Configuration: ${editDomain}`}
        subtitle="Loaded directly from server. The form is hidden if fetching fails."
        size="lg"
      >
        {editDomain && (
          <ConfigLoader
            deps={[editDomain, activeUser]}
            label={`Loading configuration for ${editDomain}...`}
            errorTitle={`Failed to load configuration ${editDomain}`}
            loader={() =>
              api.get(`/api/web/${encodeURIComponent(editDomain)}?user=${encodeURIComponent(activeUser)}`)
            }
          >
            {(res) => (
              <EditWebForm
                initial={res.domain}
                meta={meta}
                user={activeUser}
                onDone={() => {
                  setEditDomain(null);
                  load();
                }}
                onCancel={() => setEditDomain(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      {/* Custom SSL Modal */}
      <CustomSslModal
        domain={sslDomain}
        user={activeUser}
        onClose={() => setSslDomain(null)}
        onSaved={load}
      />

      {/* Quick Install WebApp */}
      <QuickAppModal
        domain={appDomain}
        user={activeUser}
        apps={meta.apps || []}
        onClose={() => setAppDomain(null)}
      />

      {/* Logs Modal */}
      <Modal
        open={Boolean(logDomain)}
        onClose={() => setLogDomain(null)}
        title={`Logs: ${logDomain}`}
        size="xl"
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            {['access', 'error'].map((t) => (
              <button
                key={t}
                onClick={() => openLogs(logDomain, t)}
                className={logType === t ? 'kucit-btn-primary py-1.5 text-xs' : 'kucit-btn-ghost py-1.5 text-xs'}
              >
                {t.toUpperCase()} LOG
              </button>
            ))}
          </div>
          <pre className="p-4 rounded-xl bg-black/80 text-emerald-300 font-mono text-xs overflow-auto max-h-[60vh] whitespace-pre-wrap">
            {logLoading ? 'Loading logs from server...' : logContent}
          </pre>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Web Domain"
        message={`Domain "${deleteTarget}" and its vhost will be deleted from the server.`}
        confirmText="Delete Domain"
        onConfirm={async () => {
          const target = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting ${target}...`,
            task: () => api.del(`/api/web/${encodeURIComponent(target)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function AddWebModal({ open, onClose, user, ips, onSaved }) {
  const toast = useToast();
  const [domain, setDomain] = useState('');
  const [ip, setIp] = useState('');
  const [aliases, setAliases] = useState('');
  const [createDns, setCreateDns] = useState(false);
  const [createMail, setCreateMail] = useState(false);
  const [letsencrypt, setLetsencrypt] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Adding domain ${domain}...`,
      errorPrefix: 'Failed to add domain',
      task: () =>
        api.post('/api/web', { user, domain, ip, aliases, createDns, createMail, letsencrypt }),
    });
    if (res.ok) {
      setDomain('');
      setAliases('');
      setCreateDns(false);
      setCreateMail(false);
      setLetsencrypt(false);
      onClose();
      onSaved();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add New Web Domain" size="md">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Domain Name</label>
          <input required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" className="kucit-input font-mono" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address (Optional)</label>
            <input list="ip-list" value={ip} onChange={(e) => setIp(e.target.value)} placeholder="Automatic" className="kucit-input font-mono" />
            <datalist id="ip-list">
              {ips.map((i) => <option key={i} value={i} />)}
            </datalist>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Aliases (comma-separated)</label>
            <input value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="www.example.com" className="kucit-input font-mono" />
          </div>
        </div>
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={createDns} onChange={(e) => setCreateDns(e.target.checked)} className="accent-orange-500" />
              Auto-create DNS zone
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={createMail} onChange={(e) => setCreateMail(e.target.checked)} className="accent-orange-500" />
              Auto-create mail domain
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={letsencrypt} onChange={(e) => setLetsencrypt(e.target.checked)} className="accent-orange-500" />
              Enable Let&apos;s Encrypt SSL
            </label>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Enable only what you need (skip DNS if using Cloudflare; skip Let&apos;s Encrypt if port 80 is behind NAT).
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Save Domain</button>
        </div>
      </form>
    </Modal>
  );
}

function EditWebForm({ initial, meta, user, onDone, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    ip: initial.IP || '',
    alias: initial.ALIAS || '',
    tpl: initial.TPL || 'default',
    backend: initial.BACKEND || 'default',
    proxy: initial.PROXY || 'default',
    proxyExt: initial.PROXY_EXT || '',
    customDocroot: initial.CUSTOM_DOCROOT || '',
    redirect: initial.REDIRECT || '',
    redirectCode: initial.REDIRECT_CODE || '301',
    sslForce: initial.SSL_FORCE === 'yes',
    sslHsts: initial.SSL_HSTS === 'yes',
    sslHttp3: initial.SSL_HTTP3 === 'yes',
    fastcgiCache: initial.FASTCGI_CACHE === 'yes',
    fastcgiDuration: initial.FASTCGI_DURATION || '5m',
    stats: initial.STATS || '',
    statsUser: initial.STATS_USER || '',
    statsPass: '',
    httpAuthUser: initial.AUTH_USER || '',
    httpAuthPass: '',
    ftpUser: initial.FTP_USER || '',
    ftpPass: '',
  });

  const set = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Saving configuration for ${initial.domain}...`,
      success: `Configuration for ${initial.domain} saved`,
      errorPrefix: `Failed to save ${initial.domain}`,
      task: () => api.put(`/api/web/${encodeURIComponent(initial.domain)}`, { user, ...form }),
    });
    if (res.ok) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address</label>
          <input value={form.ip} onChange={(e) => set('ip', e.target.value)} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Aliases (comma-separated)</label>
          <input value={form.alias} onChange={(e) => set('alias', e.target.value)} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Web Template</label>
          <select value={form.tpl} onChange={(e) => set('tpl', e.target.value)} className="kucit-input font-mono">
            {meta.webTemplates?.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">PHP Backend Template</label>
          <select value={form.backend} onChange={(e) => set('backend', e.target.value)} className="kucit-input font-mono">
            {meta.backendTemplates?.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Proxy Template</label>
          <select value={form.proxy} onChange={(e) => set('proxy', e.target.value)} className="kucit-input font-mono">
            {meta.proxyTemplates?.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Custom Document Root</label>
          <input value={form.customDocroot} onChange={(e) => set('customDocroot', e.target.value)} placeholder="default or /public" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Redirect URL</label>
          <input value={form.redirect} onChange={(e) => set('redirect', e.target.value)} placeholder="https://target.com" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Redirect Code</label>
          <select value={form.redirectCode} onChange={(e) => set('redirectCode', e.target.value)} className="kucit-input font-mono">
            <option value="301">301 Permanent</option>
            <option value="302">302 Temporary</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">FastCGI Cache Duration</label>
          <input value={form.fastcgiDuration} onChange={(e) => set('fastcgiDuration', e.target.value)} placeholder="5m" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Web Stats</label>
          <input value={form.stats} onChange={(e) => set('stats', e.target.value)} placeholder="awstats / none" className="kucit-input font-mono" />
        </div>
      </div>

      <div className="flex flex-wrap gap-5 p-4 rounded-xl bg-[var(--bg-surface-2)]/60 text-xs">
        {[
          ['sslForce', 'Force HTTPS Redirect'],
          ['sslHsts', 'Enable HSTS'],
          ['sslHttp3', 'Enable HTTP/3 (QUIC)'],
          ['fastcgiCache', 'FastCGI Cache'],
        ].map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 cursor-pointer font-medium">
            <input type="checkbox" checked={form[k]} onChange={(e) => set(k, e.target.checked)} className="accent-orange-500" />
            {label}
          </label>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-[var(--border-subtle)]">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">HTTP Auth User (optional)</label>
          <input value={form.httpAuthUser} onChange={(e) => set('httpAuthUser', e.target.value)} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">HTTP Auth Password</label>
          <input type="password" value={form.httpAuthPass} onChange={(e) => set('httpAuthPass', e.target.value)} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">FTP User (vsftpd, optional)</label>
          <input value={form.ftpUser} onChange={(e) => set('ftpUser', e.target.value)} placeholder="e.g. site_ftp" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">FTP Password</label>
          <input type="password" value={form.ftpPass} onChange={(e) => set('ftpPass', e.target.value)} placeholder={initial.FTP_USER ? 'Leave blank to keep current' : 'Required for new FTP user'} className="kucit-input font-mono" />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Changes</button>
      </div>
    </form>
  );
}

function CustomSslModal({ domain, user, onClose, onSaved }) {
  const toast = useToast();
  const [cert, setCert] = useState('');
  const [key, setKey] = useState('');
  const [ca, setCa] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Installing Custom SSL for ${domain}...`,
      task: () => api.post(`/api/web/${encodeURIComponent(domain)}/ssl/custom`, { user, cert, key, ca }),
    });
    if (res.ok) {
      setCert(''); setKey(''); setCa('');
      onClose();
      onSaved();
    }
  };

  return (
    <Modal open={Boolean(domain)} onClose={onClose} title={`Custom SSL: ${domain}`} size="md">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">SSL Certificate (.crt)</label>
          <textarea required rows={4} value={cert} onChange={(e) => setCert(e.target.value)} className="kucit-input font-mono text-xs" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">SSL Private Key (.key)</label>
          <textarea required rows={4} value={key} onChange={(e) => setKey(e.target.value)} className="kucit-input font-mono text-xs" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">CA Bundle (optional)</label>
          <textarea rows={3} value={ca} onChange={(e) => setCa(e.target.value)} className="kucit-input font-mono text-xs" />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Install SSL</button>
        </div>
      </form>
    </Modal>
  );
}

function QuickAppModal({ domain, user, apps, onClose }) {
  const toast = useToast();
  const runtimes = (apps || []).map((a) => (typeof a === 'string' ? { id: a.toLowerCase(), label: a, hint: '' } : a));
  const [runtime, setRuntime] = useState(runtimes[0]?.id || 'node');
  const [version, setVersion] = useState('system');
  const [cmd, setCmd] = useState('');
  const [dir, setDir] = useState('app');
  const [installCmd, setInstallCmd] = useState('');

  const install = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Configuring runtime ${runtime} on ${domain}...`,
      errorPrefix: `Failed to deploy runtime ${runtime}`,
      task: () =>
        api.post(`/api/web/${encodeURIComponent(domain)}/quick-install`, {
          user,
          runtime,
          version,
          cmd,
          dir,
          installCmd,
        }),
    });
    if (res.ok) onClose();
  };

  return (
    <Modal open={Boolean(domain)} onClose={onClose} title={`Deploy App Runtime → ${domain}`} size="md">
      <form onSubmit={install} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {runtimes.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setRuntime(a.id)}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                runtime === a.id
                  ? 'border-brand-500 bg-brand-500/15 text-brand-400'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/50 hover:border-brand-500/40'
              }`}
            >
              <div className="text-sm font-semibold">{a.label}</div>
              {a.hint && <div className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5 truncate">{a.hint}</div>}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Runtime Version</label>
            <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="system / 22 / 20" className="kucit-input font-mono text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">App Folder (relative)</label>
            <input value={dir} onChange={(e) => setDir(e.target.value)} placeholder="app" className="kucit-input font-mono text-xs" />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">
            Start Command {runtime === 'node' ? '(optional for Node)' : '(required)'}
          </label>
          <input
            required={runtime !== 'node'}
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder={runtime === 'python' ? 'gunicorn -b 127.0.0.1:$PORT app:app' : 'npm start'}
            className="kucit-input font-mono text-xs"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Install / Build Command (optional)</label>
          <input value={installCmd} onChange={(e) => setInstallCmd(e.target.value)} placeholder="npm install --production" className="kucit-input font-mono text-xs" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Deploy {runtime}</button>
        </div>
      </form>
    </Modal>
  );
}
