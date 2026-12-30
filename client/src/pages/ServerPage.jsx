import React, { useCallback, useEffect, useState } from 'react';
import {
  Server,
  Play,
  Square,
  RotateCw,
  RefreshCw,
  Settings,
  Network,
  FileCode2,
  FileText,
  Download,
  Save,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';
import Modal from '../components/Modal.jsx';

const CONFIG_TARGETS = [
  { id: 'nginx', label: 'Nginx' },
  { id: 'apache2', label: 'Apache2' },
  { id: 'php', label: 'PHP-FPM' },
  { id: 'mysql', label: 'MySQL/MariaDB' },
  { id: 'pgsql', label: 'PostgreSQL' },
  { id: 'bind9', label: 'Bind9 DNS' },
  { id: 'dovecot', label: 'Dovecot Mail' },
  { id: 'sshd', label: 'OpenSSH' },
];

export default function ServerPage() {
  const { capabilities } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('services');
  const [services, setServices] = useState([]);
  const [ips, setIps] = useState([]);
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [configSvc, setConfigSvc] = useState('nginx');
  const [logSource, setLogSource] = useState('syslog');
  const [logText, setLogText] = useState('');
  const [ipModal, setIpModal] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, iRes] = await Promise.all([
        api.get('/api/server/services'),
        api.get('/api/server/ips'),
      ]);
      setServices(sRes.services || []);
      setIps(iRes.ips || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load services', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadUpdates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/server/updates');
      setUpdates(res.updates || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to check updates', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadLogs = useCallback(async (src = logSource) => {
    setLoading(true);
    try {
      const res = await api.get(`/api/server/logs?source=${encodeURIComponent(src)}&lines=150`);
      setLogText(res.log || '(empty)');
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load logs', message: err.message });
      setLogText(`Failed to load log: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [logSource, toast]);

  useEffect(() => {
    if (tab === 'services' || tab === 'ips') loadServices();
    if (tab === 'updates') loadUpdates();
    if (tab === 'logs') loadLogs(logSource);
  }, [tab, loadServices, loadUpdates, loadLogs, logSource]);

  const svcAction = async (name, action) => {
    const r = await toast.runTask({
      pending: `Running ${action} on ${name}...`,
      task: () => api.post(`/api/server/services/${encodeURIComponent(name)}/${action}`),
    });
    if (r.ok) loadServices();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Server className="w-6 h-6 text-brand-500" />
            Server, Services &amp; Configs
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Control daemons, global server settings, network IPs, raw config editors, logs, and updates.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['services', 'Services', Server],
          ['settings', 'Server Settings', Settings],
          ['editor', 'Config Editor', FileCode2],
          ['ips', 'Network IPs', Network],
          ['logs', 'System Logs', FileText],
          ['updates', 'Updates', Download],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={tab === id ? 'kucit-btn-primary py-2 text-xs' : 'kucit-btn-ghost py-2 text-xs'}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'services' && (
        <DataTable
          loading={loading}
          rows={services}
          rowKey={(r) => r.name}
          actions={<button onClick={loadServices} className="kucit-btn-ghost py-1.5 text-xs"><RefreshCw className="w-3.5 h-3.5" />Refresh</button>}
          columns={[
            { key: 'name', label: 'Service', render: (r) => <span className="font-mono font-semibold text-xs">{r.name}</span> },
            { key: 'state', label: 'Status', render: (r) => <StatusBadge variant={r.state === 'running' ? 'green' : 'red'}>{r.state}</StatusBadge> },
            { key: 'cpu', label: 'CPU', render: (r) => <span className="font-mono text-xs">{r.cpu}%</span> },
            { key: 'mem', label: 'MEM', render: (r) => <span className="font-mono text-xs">{r.mem} MB</span> },
            { key: 'uptime', label: 'Uptime', render: (r) => <span className="font-mono text-xs">{r.uptime}</span> },
            {
              key: 'actions',
              label: 'Actions',
              align: 'right',
              render: (r) => (
                <div className="flex items-center justify-end gap-1">
                  <button onClick={() => svcAction(r.name, 'start')} className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-emerald-400 cursor-pointer" title="Start"><Play className="w-3.5 h-3.5" /></button>
                  <button onClick={() => svcAction(r.name, 'stop')} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 cursor-pointer" title="Stop"><Square className="w-3.5 h-3.5" /></button>
                  <button onClick={() => svcAction(r.name, 'restart')} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-brand-400 cursor-pointer" title="Restart"><RotateCw className="w-3.5 h-3.5" /></button>
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'settings' && (
        <div className="kucit-card p-6">
          <ConfigLoader
            deps={['sys-config']}
            label="Loading server configuration over SSH..."
            errorTitle="Failed to load Server Settings"
            loader={() => api.get('/api/server/config')}
          >
            {(res) => <ServerSettingsForm initial={res.config || {}} hasEngine={capabilities?.hasEngine} />}
          </ConfigLoader>
        </div>
      )}

      {tab === 'editor' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {CONFIG_TARGETS.map((t) => (
              <button
                key={t.id}
                onClick={() => setConfigSvc(t.id)}
                className={configSvc === t.id ? 'kucit-btn-primary py-1.5 text-xs' : 'kucit-btn-ghost py-1.5 text-xs'}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="kucit-card p-5">
            <ConfigLoader
              deps={[configSvc]}
              label={`Reading config file ${configSvc} from server...`}
              errorTitle={`Failed to load config for ${configSvc}`}
              loader={() => api.get(`/api/server/service-config/${configSvc}`)}
            >
              {(res) => <RawConfigEditor key={res.path} svc={res.svc} path={res.path} initial={res.content} />}
            </ConfigLoader>
          </div>
        </div>
      )}

      {tab === 'ips' && (
        <div className="space-y-3">
          <DataTable
            loading={loading}
            rows={ips}
            rowKey={(r) => `${r.ip}-${r.INTERFACE}`}
            columns={[
              { key: 'ip', label: 'IP Address', render: (r) => <span className="font-mono font-semibold text-xs">{r.ip}</span> },
              { key: 'NETMASK', label: 'Netmask', render: (r) => <span className="font-mono text-xs">{r.NETMASK}</span> },
              { key: 'INTERFACE', label: 'Interface', render: (r) => <span className="font-mono text-xs">{r.INTERFACE}</span> },
              { key: 'STATUS', label: 'Status', render: (r) => <StatusBadge variant="cyan">{r.STATUS || 'shared'}</StatusBadge> },
              { key: 'OWNER', label: 'Owner', render: (r) => <span className="font-mono text-xs">{r.OWNER || '-'}</span> },
            ]}
          />
        </div>
      )}

      {tab === 'logs' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {['syslog', 'nginx', 'auth', 'mail', 'mysql', 'panel'].map((s) => (
              <button
                key={s}
                onClick={() => setLogSource(s)}
                className={logSource === s ? 'kucit-btn-primary py-1.5 text-xs uppercase' : 'kucit-btn-ghost py-1.5 text-xs uppercase'}
              >
                {s}
              </button>
            ))}
            <button onClick={() => loadLogs(logSource)} className="kucit-btn-ghost py-1.5 text-xs ml-auto">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
          <pre className="p-4 rounded-2xl bg-black/85 text-emerald-300 font-mono text-xs overflow-auto max-h-[65vh] whitespace-pre-wrap border border-[var(--border-subtle)]">
            {loading ? 'Loading server logs...' : logText}
          </pre>
        </div>
      )}

      {tab === 'updates' && (
        <DataTable
          loading={loading}
          rows={updates}
          rowKey={(r, i) => `${r.pkg}-${i}`}
          emptyText="All packages are up to date!"
          columns={[
            { key: 'pkg', label: 'Package', render: (r) => <span className="font-mono font-semibold text-xs">{r.pkg}</span> },
            { key: 'info', label: 'Detail', render: (r) => <span className="font-mono text-xs text-[var(--text-muted)]">{r.info || r.VERSION || r.LATEST || '-'}</span> },
          ]}
        />
      )}

      <AddIpModal open={ipModal} onClose={() => setIpModal(false)} onSaved={loadServices} />
    </div>
  );
}

function ServerSettingsForm({ initial, hasEngine }) {
  const toast = useToast();
  const [form, setForm] = useState({
    HOSTNAME: initial.HOSTNAME || '',
    TIMEZONE: initial.TIMEZONE || 'UTC',
    LANGUAGE: initial.LANGUAGE || 'en',
    API_SYSTEM: initial.API_SYSTEM || '0',
    APP_NAME: initial.APP_NAME || 'KucitCP',
    FROM_EMAIL: initial.FROM_EMAIL || '',
    BACKUP_GZIP: initial.BACKUP_GZIP || '4',
  });

  const submit = async (e) => {
    e.preventDefault();
    await toast.runTask({
      pending: 'Saving server settings...',
      success: 'Server settings updated',
      task: () => api.put('/api/server/config', form),
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Hostname</label>
          <input value={form.HOSTNAME} onChange={(e) => setForm({ ...form, HOSTNAME: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Timezone</label>
          <input value={form.TIMEZONE} onChange={(e) => setForm({ ...form, TIMEZONE: e.target.value })} placeholder="Asia/Jakarta" className="kucit-input font-mono" />
        </div>
        {hasEngine && (
          <>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">App Name</label>
              <input value={form.APP_NAME} onChange={(e) => setForm({ ...form, APP_NAME: e.target.value })} className="kucit-input" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">From Email</label>
              <input value={form.FROM_EMAIL} onChange={(e) => setForm({ ...form, FROM_EMAIL: e.target.value })} className="kucit-input font-mono" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Backup Gzip Level (1-9)</label>
              <input value={form.BACKUP_GZIP} onChange={(e) => setForm({ ...form, BACKUP_GZIP: e.target.value })} className="kucit-input font-mono" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Panel API</label>
              <select value={form.API_SYSTEM} onChange={(e) => setForm({ ...form, API_SYSTEM: e.target.value })} className="kucit-input font-mono">
                <option value="0">Disabled</option>
                <option value="1">Enabled (Legacy + Access Keys)</option>
                <option value="2">Access Keys Only</option>
              </select>
            </div>
          </>
        )}
      </div>
      <div className="flex justify-end pt-2">
        <button type="submit" className="kucit-btn-primary"><Save className="w-4 h-4" />Save Settings</button>
      </div>
    </form>
  );
}

function RawConfigEditor({ svc, path, initial }) {
  const toast = useToast();
  const [content, setContent] = useState(initial);
  const [restart, setRestart] = useState(true);

  const save = async () => {
    await toast.runTask({
      pending: `Saving configuration for ${svc}...`,
      success: `Config ${svc} saved successfully`,
      task: () => api.put(`/api/server/service-config/${svc}`, { path, content, restart }),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono text-brand-400">{path}</span>
        <label className="flex items-center gap-2 cursor-pointer text-[var(--text-muted)]">
          <input type="checkbox" checked={restart} onChange={(e) => setRestart(e.target.checked)} className="accent-orange-500" />
          Reload/Restart {svc} after saving
        </label>
      </div>
      <textarea
        rows={18}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        className="w-full p-4 rounded-xl bg-black/85 text-zinc-100 font-mono text-xs leading-relaxed outline-none border border-[var(--border-subtle)] focus:border-brand-500"
      />
      <div className="flex justify-end">
        <button onClick={save} className="kucit-btn-primary"><Save className="w-4 h-4" />Save Config (Auto Backup)</button>
      </div>
    </div>
  );
}

function AddIpModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ ip: '', netmask: '255.255.255.0', iface: 'eth0', status: 'shared' });
  return (
    <Modal open={open} onClose={onClose} title="Add IP Address" size="sm">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await toast.runTask({
            pending: `Adding IP ${form.ip}...`,
            task: () => api.post('/api/server/ips', form),
          });
          if (r.ok) { onClose(); onSaved(); }
        }}
        className="space-y-4"
      >
        <input required value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} placeholder="IP Address" className="kucit-input font-mono" />
        <input value={form.netmask} onChange={(e) => setForm({ ...form, netmask: e.target.value })} placeholder="Netmask" className="kucit-input font-mono" />
        <input value={form.iface} onChange={(e) => setForm({ ...form, iface: e.target.value })} placeholder="Interface (eth0)" className="kucit-input font-mono" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Save IP</button>
        </div>
      </form>
    </Modal>
  );
}
