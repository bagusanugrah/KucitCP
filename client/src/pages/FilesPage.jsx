import React, { useCallback, useEffect, useState } from 'react';
import {
  FolderOpen,
  File,
  Folder,
  ArrowUp,
  RefreshCw,
  FolderPlus,
  Upload,
  Download,
  Trash2,
  Save,
  Home,
  Edit3,
} from 'lucide-react';
import { api, getToken } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ConfigLoader from '../components/ConfigLoader.jsx';

export default function FilesPage() {
  const { capabilities } = useAuth();
  const toast = useToast();
  const [cwd, setCwd] = useState(capabilities?.homeDir || '/');
  const [parent, setParent] = useState('/');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editFile, setEditFile] = useState(null);
  const [mkdirOpen, setMkdirOpen] = useState(false);
  const [newFolder, setNewFolder] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pathInput, setPathInput] = useState(cwd);

  const load = useCallback(
    async (dir = cwd) => {
      setLoading(true);
      try {
        const res = await api.get(`/api/files/list?path=${encodeURIComponent(dir)}`);
        setCwd(res.path);
        setPathInput(res.path);
        setParent(res.parent);
        setItems(res.items || []);
      } catch (err) {
        if (!err?.isDisconnect) toast.push({ type: 'error', title: 'Failed to open directory', message: err.message });
      } finally {
        setLoading(false);
      }
    },
    [cwd, toast]
  );

  useEffect(() => {
    load(capabilities?.homeDir || '/');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('dir', cwd);
    fd.append('file', file);
    const res = await toast.runTask({
      pending: `Uploading ${file.name}...`,
      task: () => api.upload('/api/files/upload', fd),
    });
    if (res.ok) load(cwd);
    e.target.value = '';
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2.5">
            <FolderOpen className="w-6 h-6 text-brand-500" />
            SFTP File Manager
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">Browse, edit code inline, upload, and download server files directly via SFTP.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setMkdirOpen(true)} className="kucit-btn-ghost"><FolderPlus className="w-4 h-4" />New Folder</button>
          <label className="kucit-btn-primary cursor-pointer">
            <Upload className="w-4 h-4" />
            Upload
            <input type="file" onChange={handleUpload} className="hidden" />
          </label>
        </div>
      </div>

      {/* Path Bar */}
      <form
        onSubmit={(e) => { e.preventDefault(); load(pathInput); }}
        className="flex items-center gap-2 kucit-card p-2.5"
      >
        <button type="button" onClick={() => load(capabilities?.homeDir || '/')} className="p-2 rounded-lg hover:bg-[var(--bg-surface-2)] cursor-pointer" title="Home">
          <Home className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => load(parent)} className="p-2 rounded-lg hover:bg-[var(--bg-surface-2)] cursor-pointer" title="Parent Directory">
          <ArrowUp className="w-4 h-4" />
        </button>
        <input
          value={pathInput}
          onChange={(e) => setPathInput(e.target.value)}
          className="kucit-input font-mono text-xs py-2 flex-1"
        />
        <button type="submit" className="kucit-btn-ghost text-xs py-2">Open</button>
        <button type="button" onClick={() => load(cwd)} className="p-2 rounded-lg hover:bg-[var(--bg-surface-2)] cursor-pointer">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </form>

      {/* File Table */}
      <div className="kucit-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-2)]/60 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Perm</th>
                <th className="px-4 py-3">Modified</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-[var(--text-muted)]">Loading directory via SFTP...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-[var(--text-muted)]">This folder is empty.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item.path} className="hover:bg-[var(--bg-surface-2)]/40 transition-colors">
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => (item.isDir ? load(item.path) : setEditFile(item.path))}
                        className="flex items-center gap-2.5 font-mono text-xs hover:text-brand-400 cursor-pointer text-left"
                      >
                        {item.isDir ? <Folder className="w-4 h-4 text-brand-400 shrink-0" /> : <File className="w-4 h-4 text-[var(--text-muted)] shrink-0" />}
                        <span className={item.isDir ? 'font-semibold' : ''}>{item.name}</span>
                      </button>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-muted)]">{item.isDir ? '-' : formatSize(item.size)}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[var(--text-muted)]">{item.mode}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[var(--text-muted)]">{item.mtime ? new Date(item.mtime).toLocaleString() : '-'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {!item.isDir && (
                          <>
                            <button onClick={() => setEditFile(item.path)} className="p-1.5 rounded-lg hover:bg-brand-500/15 text-[var(--text-muted)] hover:text-brand-400 cursor-pointer" title="Edit">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <a
                              href={`/api/files/download?path=${encodeURIComponent(item.path)}&token=${encodeURIComponent(getToken())}`}
                              className="p-1.5 rounded-lg hover:bg-cyan-500/15 text-[var(--text-muted)] hover:text-cyan-400"
                              title="Download"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </>
                        )}
                        <button onClick={() => setDeleteTarget(item)} className="p-1.5 rounded-lg hover:bg-rose-500/15 text-[var(--text-muted)] hover:text-rose-400 cursor-pointer" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Code Editor wrapped in STRICT ConfigLoader */}
      <Modal open={Boolean(editFile)} onClose={() => setEditFile(null)} title={`Edit File: ${editFile}`} size="xl">
        {editFile && (
          <ConfigLoader
            deps={[editFile]}
            label={`Reading file ${editFile} via SFTP...`}
            errorTitle="Failed to open file"
            loader={() => api.get(`/api/files/read?path=${encodeURIComponent(editFile)}`)}
          >
            {(res) => (
              <FileEditor
                path={res.path}
                initialContent={res.content}
                onClose={() => setEditFile(null)}
              />
            )}
          </ConfigLoader>
        )}
      </Modal>

      <Modal open={mkdirOpen} onClose={() => setMkdirOpen(false)} title="Create New Folder" size="sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const target = cwd === '/' ? `/${newFolder}` : `${cwd}/${newFolder}`;
            const r = await toast.runTask({
              pending: `Creating folder ${newFolder}...`,
              task: () => api.post('/api/files/mkdir', { path: target }),
            });
            if (r.ok) { setNewFolder(''); setMkdirOpen(false); load(cwd); }
          }}
          className="space-y-4"
        >
          <input required value={newFolder} onChange={(e) => setNewFolder(e.target.value)} placeholder="folder-name" className="kucit-input font-mono" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMkdirOpen(false)} className="kucit-btn-ghost">Cancel</button>
            <button type="submit" className="kucit-btn-primary">Create</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Item"
        message={`Delete "${deleteTarget?.path}" permanently?`}
        confirmText="Delete"
        onConfirm={async () => {
          const target = deleteTarget.path;
          const r = await toast.runTask({
            pending: `Deleting ${deleteTarget.name}...`,
            task: () => api.del(`/api/files/delete?path=${encodeURIComponent(target)}`),
          });
          if (r.ok) load(cwd);
        }}
      />
    </div>
  );
}

function FileEditor({ path, initialContent, onClose }) {
  const toast = useToast();
  const [content, setContent] = useState(initialContent);

  const save = async () => {
    await toast.runTask({
      pending: `Saving ${path}...`,
      success: `File saved`,
      task: () => api.put('/api/files/write', { path, content }),
    });
  };

  return (
    <div className="space-y-4">
      <textarea
        rows={20}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        className="w-full p-4 rounded-xl bg-black/85 text-zinc-100 font-mono text-xs leading-relaxed outline-none border border-[var(--border-subtle)] focus:border-brand-500"
      />
      <div className="flex justify-end gap-2">
        <button onClick={onClose} className="kucit-btn-ghost">Close</button>
        <button onClick={save} className="kucit-btn-primary"><Save className="w-4 h-4" />Save File</button>
      </div>
    </div>
  );
}
