import express from 'express';
import path from 'node:path';
import multer from 'multer';
import { getSftp, sshExec, shellQuote } from '../ssh/pool.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
router.use(requireAuth);

function cleanPath(p) {
  const s = String(p || '/').trim() || '/';
  return path.posix.normalize(s.startsWith('/') ? s : `/${s}`);
}

function sftpCall(sftp, fn, ...args) {
  return new Promise((resolve, reject) => {
    fn.call(sftp, ...args, (err, result) => {
      if (err) reject(err);
      else resolve(result);
    });
  });
}

// List directory via SFTP
router.get(
  '/list',
  wrap(async (req, res) => {
    const dir = cleanPath(req.query.path || req.ssh.capabilities?.homeDir || '/');
    const sftp = await getSftp(req.ssh);
    try {
      const list = await sftpCall(sftp, sftp.readdir, dir);
      const items = list
        .map((entry) => {
          const isDir = (entry.attrs.mode & 0o170000) === 0o040000;
          const isLink = (entry.attrs.mode & 0o170000) === 0o120000;
          return {
            name: entry.filename,
            path: path.posix.join(dir, entry.filename),
            isDir,
            isLink,
            size: entry.attrs.size || 0,
            mode: (entry.attrs.mode & 0o777).toString(8).padStart(3, '0'),
            uid: entry.attrs.uid,
            gid: entry.attrs.gid,
            mtime: entry.attrs.mtime ? new Date(entry.attrs.mtime * 1000).toISOString() : null,
          };
        })
        .sort((a, b) => {
          if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
      res.json({ path: dir, parent: dir === '/' ? '/' : path.posix.dirname(dir), items });
    } finally {
      sftp.end();
    }
  })
);

// Read file content for inline editor
router.get(
  '/read',
  wrap(async (req, res) => {
    const filePath = cleanPath(req.query.path);
    const sftp = await getSftp(req.ssh);
    try {
      const stats = await sftpCall(sftp, sftp.stat, filePath);
      if (stats.size > 2 * 1024 * 1024) {
        throw new Error('File is too large for the inline editor (max 2MB). Please download it.');
      }
      const chunks = [];
      await new Promise((resolve, reject) => {
        const rs = sftp.createReadStream(filePath);
        rs.on('data', (c) => chunks.push(c));
        rs.on('error', reject);
        rs.on('end', resolve);
      });
      const buf = Buffer.concat(chunks);
      const isBinary = buf.includes(0);
      if (isBinary) {
        throw new Error('Binary files cannot be edited as text');
      }
      res.json({ path: filePath, content: buf.toString('utf8'), size: stats.size, mode: (stats.mode & 0o777).toString(8).padStart(3, '0') });
    } finally {
      sftp.end();
    }
  })
);

// Save file content
router.put(
  '/write',
  wrap(async (req, res) => {
    const { path: rawPath, content = '' } = req.body || {};
    if (!rawPath) throw new Error('File path is required');
    const filePath = cleanPath(rawPath);
    const sftp = await getSftp(req.ssh);
    try {
      await new Promise((resolve, reject) => {
        const ws = sftp.createWriteStream(filePath);
        ws.on('error', reject);
        ws.on('close', resolve);
        ws.end(Buffer.from(String(content), 'utf8'));
      });
      res.json({ ok: true, message: `File ${path.posix.basename(filePath)} saved successfully` });
    } finally {
      sftp.end();
    }
  })
);

// Upload file
router.post(
  '/upload',
  upload.single('file'),
  wrap(async (req, res) => {
    const dir = cleanPath(req.body?.dir || '/tmp');
    if (!req.file) throw new Error('No file uploaded');
    const target = path.posix.join(dir, path.basename(req.file.originalname));
    const sftp = await getSftp(req.ssh);
    try {
      await new Promise((resolve, reject) => {
        const ws = sftp.createWriteStream(target);
        ws.on('error', reject);
        ws.on('close', resolve);
        ws.end(req.file.buffer);
      });
      res.json({ ok: true, path: target, message: `File ${req.file.originalname} uploaded successfully` });
    } finally {
      sftp.end();
    }
  })
);

// Download file
router.get(
  '/download',
  wrap(async (req, res) => {
    const filePath = cleanPath(req.query.path);
    const sftp = await getSftp(req.ssh);
    res.setHeader('Content-Disposition', `attachment; filename="${path.posix.basename(filePath)}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    const rs = sftp.createReadStream(filePath);
    rs.on('error', (err) => {
      sftp.end();
      if (!res.headersSent) res.status(400).json({ error: err.message });
    });
    rs.on('close', () => sftp.end());
    rs.pipe(res);
  })
);

// Create folder
router.post(
  '/mkdir',
  wrap(async (req, res) => {
    const target = cleanPath(req.body?.path);
    const sftp = await getSftp(req.ssh);
    try {
      await sftpCall(sftp, sftp.mkdir, target);
      res.json({ ok: true, message: `Folder ${path.posix.basename(target)} created` });
    } finally {
      sftp.end();
    }
  })
);

// Rename / Move
router.post(
  '/rename',
  wrap(async (req, res) => {
    const from = cleanPath(req.body?.from);
    const to = cleanPath(req.body?.to);
    const sftp = await getSftp(req.ssh);
    try {
      await sftpCall(sftp, sftp.rename, from, to);
      res.json({ ok: true, message: 'Renamed successfully' });
    } finally {
      sftp.end();
    }
  })
);

// Chmod
router.post(
  '/chmod',
  wrap(async (req, res) => {
    const target = cleanPath(req.body?.path);
    const mode = String(req.body?.mode || '644').replace(/[^0-7]/g, '');
    await sshExec(req.ssh, `chmod ${mode} ${shellQuote(target)}`, { useSudo: true });
    res.json({ ok: true, message: `Permission ${target} changed to ${mode}` });
  })
);

// Delete file/folder
router.delete(
  '/delete',
  wrap(async (req, res) => {
    const target = cleanPath(req.query.path || req.body?.path);
    const protectedDirs = new Set([
      '/', '/etc', '/usr', '/var', '/root', '/home',
      '/bin', '/sbin', '/lib', '/lib64', '/boot',
      '/sys', '/proc', '/dev', '/usr/local/kucit',
    ]);
    if (protectedDirs.has(target)) {
      throw new Error('Deleting critical system directories is forbidden');
    }
    const r = await sshExec(req.ssh, `rm -rf ${shellQuote(target)}`, { useSudo: true });
    if (r.code !== 0) throw new Error(r.stderr || 'Failed to delete file/folder');
    res.json({ ok: true, message: `${path.posix.basename(target)} deleted successfully` });
  })
);

export default router;
