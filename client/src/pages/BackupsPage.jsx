import React, { useCallback, useEffect, useState } from 'react';
import { Archive, Plus, RefreshCw, RotateCcw, Trash2, Settings2, Download, CloudUpload } from 'lucide-react';
import { api, getToken } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function BackupsPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [exclOpen, setExclOpen] = useState(false);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [restoreOpts, setRestoreOpts] = useState({ web: 'yes', dns: 'yes', mail: 'yes', db: 'yes', cron: 'yes', udir: 'yes' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/backups?user=${encodeURIComponent(activeUser)}`);
      setBackups(res.backups || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load backups', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => { load(); }, [load]);

  const createBackup = async () => {
    const res = await toast.runTask({
      pending: `Creating backup for ${activeUser}...`,
      success: 'Backup created successfully',
      errorPrefix: 'Failed to create backup',
      task: () => api.post('/api/backups', { user: activeUser }),
    });
    if (res.ok) load();
  };

  const columns = [
    { key: 'backup', label: 'Archive', render: (r) => <span className="font-mono font-semibold text-xs">{r.backup}</span> },
    { key: 'TYPE', label: 'Type', render: (r) => <StatusBadge variant="cyan" dot={false}>{r.TYPE || 'tar'}</StatusBadge> },
    { key: 'SIZE', label: 'Size', render: (r) => <span className="font-mono text-xs">{r.SIZE || '-'}</span> },
    { key: 'DATE', label: 'Date', render: (r) => <span className="font-mono text-xs">{r.DATE || '-'} {r.TIME || ''}</span> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <a
            href={`/api/backups/${encodeURIComponent(r.backup)}/download?token=${encodeURIComponent(getToken())}`}
            className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400"
            title="Download Archive"
          >
            <Download className="w-4 h-4" />
          </a>
          {capabilities?.hasEngine && (
            <>
              <button
                onClick={async () => {
                  await toast.runTask({
                    pending: `Syncing ${r.backup} offsite...`,
                    errorPrefix: 'Offsite sync failed',
                    task: () => api.post(`/api/backups/${encodeURIComponent(r.backup)}/sync`, { user: activeUser }),
                  });
                }}
                className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer"
                title="Sync Offsite (Rclone/SFTP)"
              >
                <CloudUpload className="w-4 h-4" />
              </button>
              <button onClick={() => setRestoreTarget(r.backup)} className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-[var(--text-muted)] hover:text-emerald-400 cursor-pointer" title="Restore">
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}
          <button onClick={() => setDeleteTarget(r.backup)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete">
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
            <Archive className="w-6 h-6 text-teal-400" />
            Backups &amp; Restore
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">Create server snapshots, restore selectively, and manage exclusions.</p>
        </div>
        <div className="flex items-center gap-2">
          {capabilities?.hasEngine && (
            <>
              <button onClick={() => setRemoteOpen(true)} className="kucit-btn-ghost"><CloudUpload className="w-4 h-4" />Remote Sync</button>
              <button onClick={() => setExclOpen(true)} className="kucit-btn-ghost"><Settings2 className="w-4 h-4" />Exclusions</button>
            </>
          )}
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button onClick={createBackup} className="kucit-btn-primary"><Plus className="w-4 h-4" />Create Backup</button>
        </div>
      </div>

      <DataTable columns={columns} rows={backups} loading={loading} rowKey={(r) => r.backup} />

      <Modal open={Boolean(restoreTarget)} onClose={() => setRestoreTarget(null)} title={`Restore: ${restoreTarget}`} size="sm">
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-muted)]">Select components to restore:</p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[['web', 'Web Domains'], ['dns', 'DNS Zones'], ['mail', 'Mail Server'], ['db', 'Databases'], ['cron', 'Cron Jobs'], ['udir', 'User Dirs']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restoreOpts[k] === 'yes'}
                  onChange={(e) => setRestoreOpts({ ...restoreOpts, [k]: e.target.checked ? 'yes' : 'no' })}
                  className="accent-orange-500"
                />
                {l}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setRestoreTarget(null)} className="kucit-btn-ghost">Cancel</button>
            <button
              onClick={async () => {
                const target = restoreTarget;
                setRestoreTarget(null);
                await toast.runTask({
                  pending: `Restoring backup ${target}...`,
                  task: () => api.post(`/api/backups/${encodeURIComponent(target)}/restore`, { user: activeUser, ...restoreOpts }),
                });
              }}
              className="kucit-btn-primary"
            >
              Start Restore
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={remoteOpen} onClose={() => setRemoteOpen(false)} title="Offsite Backup Sync (Rclone / SFTP)" size="md">
        {remoteOpen && (
          <ConfigLoader
            deps={[activeUser]}
            loader={() => api.get(`/api/backups/remote?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <RemoteSyncForm
                initial={res.remote || {}}
                onDone={() => setRemoteOpen(false)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <Modal open={exclOpen} onClose={() => setExclOpen(false)} title="Backup Exclusions" size="md">
        {exclOpen && (
          <ConfigLoader
            deps={[activeUser]}
            loader={() => api.get(`/api/backups/exclusions?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <ExclusionsForm
                initial={res.exclusions || {}}
                user={activeUser}
                onDone={() => setExclOpen(false)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Backup"
        message={`Delete backup archive "${deleteTarget}" from the server?`}
        confirmText="Delete"
        onConfirm={async () => {
          const b = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting backup ${b}...`,
            task: () => api.del(`/api/backups/${encodeURIComponent(b)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function RemoteSyncForm({ initial, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({
    provider: initial.provider || 'rclone',
    target: initial.target || '',
    host: initial.host || '',
    port: initial.port || '22',
    user: initial.user || '',
    path: initial.path || '/backups',
  });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await toast.runTask({
          pending: 'Saving offsite backup config...',
          task: () => api.put('/api/backups/remote', form),
        });
        if (r.ok) onDone();
      }}
      className="space-y-3"
    >
      <div className="space-y-1">
        <label className="text-xs font-semibold text-[var(--text-muted)]">Provider</label>
        <select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} className="kucit-input font-mono text-xs">
          <option value="rclone">Rclone (S3 / R2 / B2 / Drive / SFTP)</option>
          <option value="sftp">Direct SFTP / SCP (key auth)</option>
        </select>
      </div>
      {form.provider === 'rclone' ? (
        <div className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Rclone Target</label>
          <input required value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder="s3remote:my-bucket/kucitcp" className="kucit-input font-mono text-xs" />
          <p className="text-[11px] text-[var(--text-muted)]">Requires <code className="font-mono">rclone</code> installed and configured on the target VPS.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Remote Host</label>
            <input required value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} placeholder="backup.example.com" className="kucit-input font-mono text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">SSH Port</label>
            <input value={form.port} onChange={(e) => setForm({ ...form, port: e.target.value })} placeholder="22" className="kucit-input font-mono text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Username</label>
            <input required value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} placeholder="backup" className="kucit-input font-mono text-xs" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Remote Path</label>
            <input required value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} placeholder="/backups/kucitcp" className="kucit-input font-mono text-xs" />
          </div>
          <p className="sm:col-span-2 text-[11px] text-[var(--text-muted)]">Uses <code className="font-mono">scp -o BatchMode=yes</code> (configure SSH key auth from the VPS to the remote host).</p>
        </div>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onDone} className="kucit-btn-ghost">Close</button>
        <button type="submit" className="kucit-btn-primary">Save Remote Config</button>
      </div>
    </form>
  );
}

function ExclusionsForm({ initial, user, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({
    web: initial.WEB || '',
    dns: initial.DNS || '',
    mail: initial.MAIL || '',
    db: initial.DB || '',
    udir: initial.USER || '',
  });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const r = await toast.runTask({
          pending: 'Saving exclusions...',
          task: () => api.put('/api/backups/exclusions', { user, ...form }),
        });
        if (r.ok) onDone();
      }}
      className="space-y-3"
    >
      {[['web', 'Web Domains'], ['dns', 'DNS'], ['mail', 'Mail'], ['db', 'Databases'], ['udir', 'User Dirs']].map(([k, l]) => (
        <div key={k} className="space-y-1">
          <label className="text-xs font-semibold text-[var(--text-muted)]">{l}</label>
          <input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder="e.g. domain.com,tmp/*" className="kucit-input font-mono text-xs" />
        </div>
      ))}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onDone} className="kucit-btn-ghost">Close</button>
        <button type="submit" className="kucit-btn-primary">Save Exclusions</button>
      </div>
    </form>
  );
}
