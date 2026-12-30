import React, { useCallback, useEffect, useState } from 'react';
import { Database, Plus, RefreshCw, Edit3, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function DatabasesPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [dbs, setDbs] = useState([]);
  const [meta, setMeta] = useState({ types: ['mysql'], hosts: ['localhost'] });
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editDb, setEditDb] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, mRes] = await Promise.all([
        api.get(`/api/db?user=${encodeURIComponent(activeUser)}`),
        api.get('/api/db/meta'),
      ]);
      setDbs(res.databases || []);
      setMeta(mRes);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load databases', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    { key: 'database', label: 'Database', render: (r) => <span className="font-mono font-semibold">{r.database}</span> },
    { key: 'DBUSER', label: 'DB User', render: (r) => <span className="font-mono text-xs">{r.DBUSER || '-'}</span> },
    { key: 'TYPE', label: 'Engine', render: (r) => <StatusBadge variant={r.TYPE === 'pgsql' ? 'cyan' : 'orange'}>{r.TYPE || 'mysql'}</StatusBadge> },
    { key: 'HOST', label: 'Host', render: (r) => <span className="font-mono text-xs">{r.HOST || 'localhost'}</span> },
    { key: 'U_DISK', label: 'Disk', render: (r) => <span className="font-mono text-xs">{r.U_DISK ?? '-'} MB</span> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          {capabilities?.hasEngine && (
            <button onClick={() => setEditDb(r.database)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit Password / User">
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          <button onClick={() => setDeleteTarget(r.database)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete Database">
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
            <Database className="w-6 h-6 text-amber-400" />
            Databases
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Create and manage MariaDB/MySQL and PostgreSQL databases without touching the terminal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Create Database</button>
        </div>
      </div>

      <DataTable columns={columns} rows={dbs} loading={loading} rowKey={(r) => r.database} searchPlaceholder="Search databases..." />

      <AddDbModal open={addOpen} onClose={() => setAddOpen(false)} user={activeUser} meta={meta} onSaved={load} />

      <Modal open={Boolean(editDb)} onClose={() => setEditDb(null)} title={`Edit Database: ${editDb}`} size="sm">
        {editDb && (
          <ConfigLoader
            deps={[editDb, activeUser]}
            loader={() => api.get(`/api/db/${encodeURIComponent(editDb)}?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <EditDbForm
                initial={res.database}
                user={activeUser}
                onDone={() => { setEditDb(null); load(); }}
                onCancel={() => setEditDb(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Database"
        message={`All tables and data in database "${deleteTarget}" will be permanently deleted!`}
        confirmText="Delete Permanently"
        onConfirm={async () => {
          const target = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting database ${target}...`,
            task: () => api.del(`/api/db/${encodeURIComponent(target)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function AddDbModal({ open, onClose, user, meta, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ database: '', dbuser: '', dbpass: '', type: 'mysql', host: 'localhost', charset: 'utf8mb4' });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Creating database ${form.database}...`,
      task: () => api.post('/api/db', { user, ...form }),
    });
    if (res.ok) {
      setForm({ database: '', dbuser: '', dbpass: '', type: 'mysql', host: 'localhost', charset: 'utf8mb4' });
      onClose(); onSaved();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create New Database" size="sm">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Database Name</label>
          <input required value={form.database} onChange={(e) => setForm({ ...form, database: e.target.value })} placeholder="myapp" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Database User</label>
          <input required value={form.dbuser} onChange={(e) => setForm({ ...form, dbuser: e.target.value })} placeholder="myapp_user" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Password</label>
          <input required type="password" value={form.dbpass} onChange={(e) => setForm({ ...form, dbpass: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="kucit-input font-mono">
              {(meta.types?.length ? meta.types : ['mysql', 'pgsql']).map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Host</label>
            <select value={form.host} onChange={(e) => setForm({ ...form, host: e.target.value })} className="kucit-input font-mono">
              {(meta.hosts?.length ? meta.hosts : ['localhost']).map((h) => <option key={h}>{h}</option>)}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Create Database</button>
        </div>
      </form>
    </Modal>
  );
}

function EditDbForm({ initial, user, onDone, onCancel }) {
  const toast = useToast();
  const [dbuser, setDbuser] = useState(initial.DBUSER || '');
  const [dbpass, setDbpass] = useState('');
  const [owner, setOwner] = useState(user);

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Updating database ${initial.database}...`,
      task: () => api.put(`/api/db/${encodeURIComponent(initial.database)}`, { user, dbuser, dbpass, owner }),
    });
    if (res.ok) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-muted)]">DB User</label>
        <input value={dbuser} onChange={(e) => setDbuser(e.target.value)} className="kucit-input font-mono" />
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-muted)]">New Password (optional)</label>
        <input type="password" value={dbpass} onChange={(e) => setDbpass(e.target.value)} placeholder="Leave blank to keep unchanged" className="kucit-input font-mono" />
      </div>
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-[var(--text-muted)]">Owner</label>
        <input value={owner} onChange={(e) => setOwner(e.target.value)} className="kucit-input font-mono" />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save</button>
      </div>
    </form>
  );
}
