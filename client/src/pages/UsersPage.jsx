import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  KeyRound,
  Package,
  PauseCircle,
  PlayCircle,
  FileText,
  Shield,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function UsersPage() {
  const { capabilities, setActiveUser } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [packages, setPackages] = useState([]);
  const [shells, setShells] = useState(['nologin', 'bash']);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [sshUser, setSshUser] = useState(null);
  const [apiUser, setApiUser] = useState(null);
  const [logUser, setLogUser] = useState(null);
  const [pkgOpen, setPkgOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, pRes, sRes] = await Promise.all([
        api.get('/api/users'),
        api.get('/api/users/packages'),
        api.get('/api/users/shells'),
      ]);
      setUsers(uRes.users || []);
      setPackages(pRes.packages || []);
      setShells(sRes.shells || ['nologin', 'bash']);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load users', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const userCols = [
    {
      key: 'username',
      label: 'User',
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-500/15 text-brand-400 flex items-center justify-center font-mono font-bold text-xs uppercase">
            {r.username?.slice(0, 2)}
          </div>
          <div>
            <button
              onClick={() => {
                setActiveUser(r.username);
                toast.push({ type: 'info', title: `Active scope: ${r.username}` });
              }}
              className="font-mono font-semibold hover:text-brand-400 cursor-pointer"
              title="Click to set as active scope"
            >
              {r.username}
            </button>
            <div className="text-[11px] text-[var(--text-muted)]">{r.NAME || '-'} • {r.CONTACT || r.SHELL || ''}</div>
          </div>
        </div>
      ),
    },
    { key: 'PACKAGE', label: 'Package', render: (r) => <StatusBadge variant="orange" dot={false}>{r.PACKAGE || '-'}</StatusBadge> },
    { key: 'ROLE', label: 'Role', render: (r) => <StatusBadge variant={r.ROLE === 'admin' ? 'cyan' : 'slate'} dot={false}>{r.ROLE || 'user'}</StatusBadge> },
    { key: 'U_WEB_DOMAINS', label: 'Web', render: (r) => <span className="font-mono text-xs">{r.U_WEB_DOMAINS ?? '-'}</span> },
    { key: 'U_DATABASES', label: 'DB', render: (r) => <span className="font-mono text-xs">{r.U_DATABASES ?? '-'}</span> },
    { key: 'U_DISK', label: 'Disk', render: (r) => <span className="font-mono text-xs">{r.U_DISK ?? '-'} / {r.DISK_QUOTA || '∞'}</span> },
    { key: 'STATUS', label: 'Status', render: (r) => r.SUSPENDED === 'yes' ? <StatusBadge variant="red">Suspended</StatusBadge> : <StatusBadge variant="green">Active</StatusBadge> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => setEditUser(r.username)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit User"><Edit3 className="w-4 h-4" /></button>
          <button onClick={() => setSshUser(r.username)} className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer" title="SSH Keys"><KeyRound className="w-4 h-4" /></button>
          {capabilities?.hasEngine && (
            <>
              <button onClick={() => setApiUser(r.username)} className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-[var(--text-muted)] hover:text-emerald-400 cursor-pointer" title="Access Keys / API"><Shield className="w-4 h-4" /></button>
              <button onClick={() => setLogUser(r.username)} className="p-1.5 rounded-lg hover:bg-[var(--bg-surface-2)] text-[var(--text-muted)] cursor-pointer" title="Logs"><FileText className="w-4 h-4" /></button>
              <button
                onClick={async () => {
                  const isSusp = r.SUSPENDED === 'yes';
                  const res = await toast.runTask({
                    pending: `${isSusp ? 'Enabling' : 'Suspending'} ${r.username}...`,
                    task: () => api.post(`/api/users/${encodeURIComponent(r.username)}/${isSusp ? 'unsuspend' : 'suspend'}`),
                  });
                  if (res.ok) load();
                }}
                className="p-1.5 rounded-lg hover:bg-amber-500/15 text-[var(--text-muted)] hover:text-amber-400 cursor-pointer"
              >
                {r.SUSPENDED === 'yes' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
              </button>
            </>
          )}
          <button onClick={() => setDeleteTarget(r.username)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete User"><Trash2 className="w-4 h-4" /></button>
        </div>
      ),
    },
  ];

  const pkgCols = [
    { key: 'name', label: 'Name Package', render: (r) => <span className="font-mono font-semibold">{r.name}</span> },
    { key: 'WEB_DOMAINS', label: 'Web', render: (r) => <span className="font-mono text-xs">{r.WEB_DOMAINS}</span> },
    { key: 'DNS_DOMAINS', label: 'DNS', render: (r) => <span className="font-mono text-xs">{r.DNS_DOMAINS}</span> },
    { key: 'MAIL_DOMAINS', label: 'Mail', render: (r) => <span className="font-mono text-xs">{r.MAIL_DOMAINS}</span> },
    { key: 'DATABASES', label: 'DB', render: (r) => <span className="font-mono text-xs">{r.DATABASES}</span> },
    { key: 'DISK_QUOTA', label: 'Disk', render: (r) => <span className="font-mono text-xs">{r.DISK_QUOTA}</span> },
    { key: 'BACKUPS', label: 'Backups', render: (r) => <span className="font-mono text-xs">{r.BACKUPS}</span> },
    {
      key: 'del',
      label: '',
      align: 'right',
      render: (r) => (
        <button
          onClick={async () => {
            const res = await toast.runTask({
              pending: `Deleting package ${r.name}...`,
              task: () => api.del(`/api/users/packages/${encodeURIComponent(r.name)}`),
            });
            if (res.ok) load();
          }}
          className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-indigo-400" />
            Users, Package &amp; Keys
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage user accounts, resource packages, SSH keys, API access keys, and audit logs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          {tab === 'packages' ? (
            <button onClick={() => setPkgOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add Package</button>
          ) : (
            <button onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add User</button>
          )}
        </div>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab('users')} className={tab === 'users' ? 'kucit-btn-primary py-2 text-xs' : 'kucit-btn-ghost py-2 text-xs'}>
          <Users className="w-3.5 h-3.5" /> Users ({users.length})
        </button>
        {capabilities?.hasEngine && (
          <button onClick={() => setTab('packages')} className={tab === 'packages' ? 'kucit-btn-primary py-2 text-xs' : 'kucit-btn-ghost py-2 text-xs'}>
            <Package className="w-3.5 h-3.5" /> Package ({packages.length})
          </button>
        )}
      </div>

      {tab === 'users' ? (
        <DataTable columns={userCols} rows={users} loading={loading} rowKey={(r) => r.username} />
      ) : (
        <DataTable columns={pkgCols} rows={packages} loading={loading} rowKey={(r) => r.name} />
      )}

      <AddUserModal open={addOpen} onClose={() => setAddOpen(false)} packages={packages} shells={shells} onSaved={load} />
      <AddPackageModal open={pkgOpen} onClose={() => setPkgOpen(false)} onSaved={load} />

      <Modal open={Boolean(editUser)} onClose={() => setEditUser(null)} title={`Edit User: ${editUser}`} size="md">
        {editUser && (
          <ConfigLoader deps={[editUser]} loader={() => api.get(`/api/users/${encodeURIComponent(editUser)}`)}>
            {(res) => (
              <EditUserForm
                initial={res.user}
                packages={packages}
                shells={shells}
                hasEngine={capabilities?.hasEngine}
                onDone={() => { setEditUser(null); load(); }}
                onCancel={() => setEditUser(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <SshKeysModal username={sshUser} onClose={() => setSshUser(null)} />
      <AccessKeysModal username={apiUser} onClose={() => setApiUser(null)} />
      <UserLogsModal username={logUser} onClose={() => setLogUser(null)} />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete User"
        message={`Delete user "${deleteTarget}" and all of their data/domains?`}
        confirmText="Delete User"
        onConfirm={async () => {
          const u = deleteTarget;
          const r = await toast.runTask({
            pending: `Deleting user ${u}...`,
            task: () => api.del(`/api/users/${encodeURIComponent(u)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function AddUserModal({ open, onClose, packages, shells, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ username: '', password: '', email: '', name: '', pkg: 'default', role: 'user', shell: 'nologin' });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Creating user ${form.username}...`,
      task: () => api.post('/api/users', form),
    });
    if (res.ok) {
      setForm({ username: '', password: '', email: '', name: '', pkg: 'default', role: 'user', shell: 'nologin' });
      onClose(); onSaved();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add New User" size="md">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Username</label>
            <input required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="kucit-input font-mono" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Password</label>
            <input required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="kucit-input font-mono" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="kucit-input" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Full Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="kucit-input" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">Package</label>
            <select value={form.pkg} onChange={(e) => setForm({ ...form, pkg: e.target.value })} className="kucit-input font-mono">
              {(packages.length ? packages.map((p) => p.name) : ['default']).map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">SSH Shell</label>
            <select value={form.shell} onChange={(e) => setForm({ ...form, shell: e.target.value })} className="kucit-input font-mono">
              {shells.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Create User</button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserForm({ initial, packages, shells, hasEngine, onDone, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState({
    password: '',
    email: initial.CONTACT || '',
    name: initial.NAME || '',
    pkg: initial.PACKAGE || 'default',
    role: initial.ROLE || 'user',
    shell: initial.SHELL || 'nologin',
    ns: initial.NS || '',
  });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Saving user ${initial.username}...`,
      task: () => api.put(`/api/users/${encodeURIComponent(initial.username)}`, form),
    });
    if (res.ok) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">New Password (optional)</label>
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Leave blank to keep unchanged" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="kucit-input" />
        </div>
        {hasEngine && (
          <>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="kucit-input" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Package</label>
              <select value={form.pkg} onChange={(e) => setForm({ ...form, pkg: e.target.value })} className="kucit-input font-mono">
                {(packages.length ? packages.map((p) => p.name) : [form.pkg]).map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-muted)]">Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="kucit-input font-mono">
                <option value="user">user</option>
                <option value="admin">admin</option>
              </select>
            </div>
          </>
        )}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Shell</label>
          <select value={form.shell} onChange={(e) => setForm({ ...form, shell: e.target.value })} className="kucit-input font-mono">
            {shells.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Changes</button>
      </div>
    </form>
  );
}

function AddPackageModal({ open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', WEB_DOMAINS: '10', DNS_DOMAINS: '10', MAIL_DOMAINS: '10', DATABASES: '10', DISK_QUOTA: '10000', BANDWIDTH: 'unlimited', BACKUPS: '3' });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Saving package ${form.name}...`,
      task: () => api.post('/api/users/packages', form),
    });
    if (res.ok) { onClose(); onSaved(); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create Resource Package" size="md">
      <form onSubmit={submit} className="grid grid-cols-2 gap-4">
        <div className="col-span-2 space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Name Package</label>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="kucit-input font-mono" />
        </div>
        {['WEB_DOMAINS', 'DNS_DOMAINS', 'MAIL_DOMAINS', 'DATABASES', 'DISK_QUOTA', 'BANDWIDTH', 'BACKUPS'].map((k) => (
          <div key={k} className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)]">{k}</label>
            <input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="kucit-input font-mono text-xs" />
          </div>
        ))}
        <div className="col-span-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Save Package</button>
        </div>
      </form>
    </Modal>
  );
}

function SshKeysModal({ username, onClose }) {
  const toast = useToast();
  const [keys, setKeys] = useState([]);
  const [keyInput, setKeyInput] = useState('');

  const load = useCallback(async () => {
    if (!username) return;
    try {
      const res = await api.get(`/api/users/${encodeURIComponent(username)}/ssh-keys`);
      setKeys(res.keys || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load SSH keys', message: err.message });
    }
  }, [username, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <Modal open={Boolean(username)} onClose={onClose} title={`SSH Keys: ${username}`} size="lg">
      <div className="space-y-4">
        <div className="flex gap-2">
          <input value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="ssh-ed25519 AAAA... user@laptop" className="kucit-input font-mono text-xs flex-1" />
          <button
            onClick={async () => {
              const r = await toast.runTask({
                pending: 'Adding SSH key...',
                task: () => api.post(`/api/users/${encodeURIComponent(username)}/ssh-keys`, { key: keyInput }),
              });
              if (r.ok) { setKeyInput(''); load(); }
            }}
            className="kucit-btn-primary shrink-0"
          >
            Add
          </button>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {keys.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">No SSH keys found.</p>
          ) : (
            keys.map((k) => (
              <div key={k.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-surface-2)]/60 font-mono text-xs">
                <span className="truncate">{k.KEY || k.ID}</span>
                <button
                  onClick={async () => {
                    const r = await toast.runTask({
                      pending: 'Deleting SSH key...',
                      task: () => api.del(`/api/users/${encodeURIComponent(username)}/ssh-keys/${encodeURIComponent(k.id)}`),
                    });
                    if (r.ok) load();
                  }}
                  className="text-rose-400 hover:bg-rose-500/15 p-1 rounded cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

function AccessKeysModal({ username, onClose }) {
  const toast = useToast();
  const [keys, setKeys] = useState([]);
  const [comment, setComment] = useState('KucitCP');
  const [permissions, setPermissions] = useState('user');
  const [created, setCreated] = useState('');

  const load = useCallback(async () => {
    if (!username) return;
    try {
      const res = await api.get(`/api/users/${encodeURIComponent(username)}/access-keys`);
      setKeys(res.keys || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load API access keys', message: err.message });
    }
  }, [username, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <Modal open={Boolean(username)} onClose={onClose} title={`API Access Keys: ${username}`} size="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Key label" className="kucit-input text-xs flex-1 min-w-[160px]" />
          <select value={permissions} onChange={(e) => setPermissions(e.target.value)} className="kucit-input text-xs font-mono w-36">
            <option value="user">user (read/write)</option>
            <option value="read-only">read-only</option>
            <option value="admin">admin</option>
          </select>
          <button
            onClick={async () => {
              const r = await toast.runTask({
                pending: 'Creating access key...',
                task: () => api.post(`/api/users/${encodeURIComponent(username)}/access-keys`, { comment, permissions }),
              });
              if (r.ok) { setCreated(r.data?.result || ''); load(); }
            }}
            className="kucit-btn-primary shrink-0"
          >
            Generate Key
          </button>
        </div>
        {created && <pre className="p-3 rounded-xl bg-black/80 text-emerald-300 font-mono text-xs overflow-auto">{created}</pre>}
        <p className="text-[11px] text-[var(--text-muted)]">
          Authenticate API requests with <code className="font-mono">X-Kucit-Access-Key</code> &amp; <code className="font-mono">X-Kucit-Secret-Key</code> (or Basic auth) alongside an active <code className="font-mono">X-Kucit-Token</code> session. Secrets are stored hashed with scrypt.
        </p>
        <div className="space-y-2">
          {keys.map((k) => (
            <div key={k.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-surface-2)]/60 text-xs font-mono">
              <div className="min-w-0">
                <div className="truncate">{k.id} • {k.COMMENT}</div>
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  perm: {k.PERMISSIONS || 'user'}{k.LAST_USED ? ` • last used: ${k.LAST_USED.slice(0, 19).replace('T', ' ')}` : ' • never used'}
                </div>
              </div>
              <button
                onClick={async () => {
                  const r = await toast.runTask({
                    pending: 'Deleting key...',
                    task: () => api.del(`/api/users/${encodeURIComponent(username)}/access-keys/${encodeURIComponent(k.id)}`),
                  });
                  if (r.ok) load();
                }}
                className="text-rose-400 p-1 cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

function UserLogsModal({ username, onClose }) {
  const [data, setData] = useState({ logs: [], authLogs: [] });
  useEffect(() => {
    if (!username) return;
    api.get(`/api/users/${encodeURIComponent(username)}/logs`).then(setData).catch(() => {});
  }, [username]);
  return (
    <Modal open={Boolean(username)} onClose={onClose} title={`Audit Log: ${username}`} size="xl">
      <div className="space-y-2 max-h-[60vh] overflow-y-auto font-mono text-xs">
        {data.logs.map((l) => (
          <div key={l.id} className="p-2.5 rounded-lg bg-[var(--bg-surface-2)]/50">
            <span className="text-brand-400">[{l.DATE} {l.TIME}]</span> {l.MESSAGE}
          </div>
        ))}
        {data.logs.length === 0 && <p className="text-[var(--text-muted)] text-center py-6">No activity logs found.</p>}
      </div>
    </Modal>
  );
}
