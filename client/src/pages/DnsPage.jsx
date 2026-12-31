import React, { useCallback, useEffect, useState } from 'react';
import { Network, Plus, RefreshCw, Edit3, Trash2, List, Shield } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import DataTable from '../components/DataTable.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function DnsPage() {
  const { activeUser, capabilities } = useAuth();
  const toast = useToast();
  const [zones, setZones] = useState([]);
  const [templates, setTemplates] = useState(['default', 'child-ns']);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editZone, setEditZone] = useState(null);
  const [recordsZone, setRecordsZone] = useState(null);
  const [records, setRecords] = useState([]);
  const [recLoading, setRecLoading] = useState(false);
  const [deleteZone, setDeleteZone] = useState(null);
  const [newRec, setNewRec] = useState({ record: '@', type: 'A', value: '', priority: '', ttl: '14400' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, tplRes] = await Promise.all([
        api.get(`/api/dns?user=${encodeURIComponent(activeUser)}`),
        api.get('/api/dns/templates').catch(() => ({ templates: ['default', 'child-ns'] })),
      ]);
      setZones(res.zones || []);
      if (Array.isArray(tplRes?.templates) && tplRes.templates.length > 0) {
        setTemplates(tplRes.templates);
      }
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load DNS zones', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [activeUser, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const openRecords = async (domain) => {
    setRecordsZone(domain);
    setRecLoading(true);
    try {
      const res = await api.get(`/api/dns/${encodeURIComponent(domain)}/records?user=${encodeURIComponent(activeUser)}`);
      setRecords(res.records || []);
    } catch (err) {
      if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to load DNS records', message: err.message });
    } finally {
      setRecLoading(false);
    }
  };

  const addRecord = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Adding DNS record ${newRec.record}...`,
      task: () => api.post(`/api/dns/${encodeURIComponent(recordsZone)}/records`, { user: activeUser, ...newRec }),
    });
    if (res.ok) {
      setNewRec({ record: '', type: 'A', value: '', priority: '', ttl: '14400' });
      openRecords(recordsZone);
      load();
    }
  };

  const columns = [
    { key: 'domain', label: 'Zone Domain', render: (r) => <span className="font-mono font-semibold">{r.domain}</span> },
    { key: 'IP', label: 'IP', render: (r) => <span className="font-mono text-xs">{r.IP}</span> },
    { key: 'RECORDS', label: 'Records', render: (r) => <StatusBadge variant="cyan">{r.RECORDS ?? 0} rec</StatusBadge> },
    { key: 'TPL', label: 'Template', render: (r) => <span className="font-mono text-xs">{r.TPL || 'default'}</span> },
    { key: 'DNSSEC', label: 'DNSSEC', render: (r) => <StatusBadge variant={r.DNSSEC === 'yes' ? 'green' : 'slate'}>{r.DNSSEC === 'yes' ? 'Enabled' : 'Off'}</StatusBadge> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button onClick={() => openRecords(r.domain)} className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer" title="Manage Records">
            <List className="w-4 h-4" />
          </button>
          <button onClick={() => setEditZone(r.domain)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit Zone">
            <Edit3 className="w-4 h-4" />
          </button>
          <button onClick={() => setDeleteZone(r.domain)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete Zone">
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
            <Network className="w-6 h-6 text-cyan-400" />
            DNS Zones &amp; Records
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage Bind9 zones, A/AAAA/CNAME/MX/TXT/SRV/CAA records, TTL, and DNSSEC.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="kucit-btn-ghost"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
          <button disabled={!capabilities?.hasEngine} onClick={() => setAddOpen(true)} className="kucit-btn-primary"><Plus className="w-4 h-4" />Add Zone</button>
        </div>
      </div>

      {!capabilities?.hasEngine && (
        <div className="kucit-card p-4 text-sm text-[var(--text-muted)] border-amber-500/30">
          Full DNS zone management requires Kucit Engine (Bind9). You can still edit raw Bind9 config in <strong>Server &amp; Config</strong>.
        </div>
      )}

      <DataTable columns={columns} rows={zones} loading={loading} rowKey={(r) => r.domain} searchPlaceholder="Search DNS zones..." />

      {/* Add Zone */}
      <AddZoneModal open={addOpen} onClose={() => setAddOpen(false)} user={activeUser} templates={templates} onSaved={load} />

      {/* Edit Zone wrapped in STRICT ConfigLoader */}
      <Modal open={Boolean(editZone)} onClose={() => setEditZone(null)} title={`Edit DNS Zone: ${editZone}`} size="md">
        {editZone && (
          <ConfigLoader
            deps={[editZone, activeUser]}
            loader={() => api.get(`/api/dns/${encodeURIComponent(editZone)}?user=${encodeURIComponent(activeUser)}`)}
          >
            {(res) => (
              <EditZoneForm
                initial={res.zone}
                user={activeUser}
                templates={templates}
                onDone={() => { setEditZone(null); load(); }}
                onCancel={() => setEditZone(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      {/* Records Drawer */}
      <Modal open={Boolean(recordsZone)} onClose={() => setRecordsZone(null)} title={`DNS Records: ${recordsZone}`} size="xl">
        <div className="space-y-4">
          <form onSubmit={addRecord} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 p-3 rounded-xl bg-[var(--bg-surface-2)]/60">
            <input required value={newRec.record} onChange={(e) => setNewRec({ ...newRec, record: e.target.value })} placeholder="@ / www" className="kucit-input font-mono text-xs" />
            <select value={newRec.type} onChange={(e) => setNewRec({ ...newRec, type: e.target.value })} className="kucit-input font-mono text-xs">
              {['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA', 'PTR'].map((t) => <option key={t}>{t}</option>)}
            </select>
            <input required value={newRec.value} onChange={(e) => setNewRec({ ...newRec, value: e.target.value })} placeholder="IP / Target / TXT" className="kucit-input font-mono text-xs sm:col-span-2" />
            <input value={newRec.priority} onChange={(e) => setNewRec({ ...newRec, priority: e.target.value })} placeholder="Prio" className="kucit-input font-mono text-xs" />
            <button type="submit" className="kucit-btn-primary text-xs py-2"><Plus className="w-3.5 h-3.5" />Add</button>
          </form>

          <DataTable
            loading={recLoading}
            rows={records}
            rowKey={(r) => r.id}
            searchPlaceholder="Search records..."
            columns={[
              { key: 'RECORD', label: 'Record', render: (r) => <span className="font-mono font-semibold text-xs">{r.RECORD}</span> },
              { key: 'TYPE', label: 'Type', render: (r) => <StatusBadge variant="orange" dot={false}>{r.TYPE}</StatusBadge> },
              { key: 'VALUE', label: 'Value', render: (r) => <span className="font-mono text-xs break-all max-w-md inline-block">{r.VALUE}</span> },
              { key: 'PRIORITY', label: 'Prio', render: (r) => <span className="font-mono text-xs">{r.PRIORITY || '-'}</span> },
              { key: 'TTL', label: 'TTL', render: (r) => <span className="font-mono text-xs">{r.TTL || '-'}</span> },
              {
                key: 'del',
                label: '',
                align: 'right',
                render: (r) => (
                  <button
                    onClick={async () => {
                      const res = await toast.runTask({
                        pending: `Deleting record #${r.id}...`,
                        task: () => api.del(`/api/dns/${encodeURIComponent(recordsZone)}/records/${r.id}?user=${encodeURIComponent(activeUser)}`),
                      });
                      if (res.ok) openRecords(recordsZone);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ),
              },
            ]}
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteZone)}
        onClose={() => setDeleteZone(null)}
        title="Delete DNS Zone"
        message={`Delete entire zone "${deleteZone}" and all its records?`}
        confirmText="Delete Zone"
        onConfirm={async () => {
          const z = deleteZone;
          const r = await toast.runTask({
            pending: `Deleting DNS zone ${z}...`,
            task: () => api.del(`/api/dns/${encodeURIComponent(z)}?user=${encodeURIComponent(activeUser)}`),
          });
          if (r.ok) load();
        }}
      />
    </div>
  );
}

function AddZoneModal({ open, onClose, user, templates, onSaved }) {
  const toast = useToast();
  const [domain, setDomain] = useState('');
  const [ip, setIp] = useState('');
  const [tpl, setTpl] = useState('default');
  const [ns, setNs] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Creating DNS zone ${domain}...`,
      task: () => api.post('/api/dns', { user, domain, ip, tpl, ns }),
    });
    if (res.ok) {
      setDomain(''); setIp(''); setTpl('default'); setNs('');
      onClose(); onSaved();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add DNS Zone" size="sm">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Domain</label>
          <input required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address</label>
          <input required value={ip} onChange={(e) => setIp(e.target.value)} placeholder="103.xx.xx.xx" className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Template</label>
          <select value={tpl} onChange={(e) => setTpl(e.target.value)} className="kucit-input font-mono cursor-pointer">
            {(templates?.length ? templates : ['default', 'child-ns']).map((t) => (
              <option key={t} value={t}>
                {t === 'child-ns' ? 'child-ns (custom nameserver glue)' : t === 'default' ? 'default (standard zone)' : t}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            {tpl === 'child-ns'
              ? 'Adds @, www, NS records plus A glue records for nameserver subdomains (e.g. ns1, ns2) pointing to the zone IP.'
              : 'Standard zone with @ (A), www (A), and NS records.'}
          </p>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Nameservers (optional, comma-separated)</label>
          <input value={ns} onChange={(e) => setNs(e.target.value)} placeholder="ns1.example.com,ns2.example.com" className="kucit-input font-mono text-xs" />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="kucit-btn-ghost">Cancel</button>
          <button type="submit" className="kucit-btn-primary">Save Zone</button>
        </div>
      </form>
    </Modal>
  );
}

function EditZoneForm({ initial, user, templates, onDone, onCancel }) {
  const toast = useToast();
  const tplOptions = Array.from(new Set([...(templates?.length ? templates : ['default', 'child-ns']), initial.TPL || 'default']));
  const [form, setForm] = useState({
    ip: initial.IP || '',
    tpl: initial.TPL || 'default',
    soa: initial.SOA || '',
    exp: initial.EXP || '',
    ttl: initial.TTL || '14400',
    dnssec: initial.DNSSEC === 'yes',
  });

  const submit = async (e) => {
    e.preventDefault();
    const res = await toast.runTask({
      pending: `Saving zone ${initial.domain}...`,
      task: () => api.put(`/api/dns/${encodeURIComponent(initial.domain)}`, { user, ...form }),
    });
    if (res.ok) onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">IP Address</label>
          <input value={form.ip} onChange={(e) => setForm({ ...form, ip: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">Template</label>
          <select value={form.tpl} onChange={(e) => setForm({ ...form, tpl: e.target.value })} className="kucit-input font-mono cursor-pointer">
            {tplOptions.map((t) => (
              <option key={t} value={t}>
                {t === 'child-ns' ? 'child-ns (custom nameserver glue)' : t === 'default' ? 'default (standard zone)' : t}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            {form.tpl === 'child-ns'
              ? 'Auto-creates missing A glue records for NS subdomains on this domain (e.g. ns1, ns2).'
              : 'Standard zone with @ (A), www (A), and NS records.'}
          </p>
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">SOA</label>
          <input value={form.soa} onChange={(e) => setForm({ ...form, soa: e.target.value })} className="kucit-input font-mono" />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[var(--text-muted)]">TTL</label>
          <input value={form.ttl} onChange={(e) => setForm({ ...form, ttl: e.target.value })} className="kucit-input font-mono" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
        <input type="checkbox" checked={form.dnssec} onChange={(e) => setForm({ ...form, dnssec: e.target.checked })} className="accent-orange-500" />
        <Shield className="w-3.5 h-3.5 text-emerald-400" /> Enable DNSSEC
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="kucit-btn-ghost">Cancel</button>
        <button type="submit" className="kucit-btn-primary">Save Changes</button>
      </div>
    </form>
  );
}
