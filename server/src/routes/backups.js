import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { readStore, writeStore } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  wrap(async (req, res) => {
    const r = await sshExec(
      req.ssh,
      `ls -lh --time-style=long-iso /var/backups/kucitcp 2>/dev/null | grep -E '\\.tar(\\.gz|\\.zst)?$' || true`,
      { useSudo: true }
    );
    const backups = r.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/\s+/);
        return {
          backup: parts[parts.length - 1] || line,
          SIZE: parts[4] || '-',
          DATE: parts[5] || '-',
          TIME: parts[6] || '-',
          TYPE: 'tar.gz',
        };
      });
    res.json({ mode: 'kucit', backups });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const targetDir = '/var/backups/kucitcp';
    const file = `kucitcp-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz`;
    await mustExec(
      req.ssh,
      `mkdir -p ${targetDir} && DIRS=""; for d in /etc/nginx /etc/apache2 /etc/bind /var/www /usr/local/kucit/data; do [ -e "$d" ] && DIRS="$DIRS $d"; done; [ -n "$DIRS" ] || { echo "No directories found to back up" >&2; exit 1; }; tar -czf ${shellQuote(`${targetDir}/${file}`)} $DIRS`,
      { useSudo: true, timeoutMs: 180_000 },
      'Failed to create backup'
    );
    res.json({ ok: true, message: `Backup ${file} created at ${targetDir}` });
  })
);

router.post(
  '/:backup/restore',
  wrap(async (req, res) => {
    const file = `/var/backups/kucitcp/${req.params.backup.replace(/[^a-zA-Z0-9._-]/g, '')}`;
    await mustExec(
      req.ssh,
      `test -f ${shellQuote(file)} && tar -xzf ${shellQuote(file)} -C / && (nginx -t && systemctl reload nginx 2>/dev/null || true)`,
      { useSudo: true, timeoutMs: 180_000 },
      'Failed to restore backup'
    );
    res.json({ ok: true, message: `Backup ${req.params.backup} restored successfully` });
  })
);

router.delete(
  '/:backup',
  wrap(async (req, res) => {
    const safeName = req.params.backup.replace(/[^a-zA-Z0-9._-]/g, '');
    await mustExec(req.ssh, `rm -f ${shellQuote(`/var/backups/kucitcp/${safeName}`)}`, { useSudo: true }, 'Failed to delete backup');
    res.json({ ok: true, message: `Backup ${safeName} deleted` });
  })
);

router.get(
  '/exclusions',
  wrap(async (req, res) => {
    const data = await readStore(req.ssh, 'exclusions', {});
    res.json({
      exclusions: {
        WEB: data.WEB || '',
        DNS: data.DNS || '',
        MAIL: data.MAIL || '',
        DB: data.DB || '',
        USER: data.USER || '',
      },
    });
  })
);

router.put(
  '/exclusions',
  wrap(async (req, res) => {
    const { web = '', dns = '', mail = '', db = '', udir = '' } = req.body || {};
    await writeStore(req.ssh, 'exclusions', { WEB: web, DNS: dns, MAIL: mail, DB: db, USER: udir });
    res.json({ ok: true, message: 'Backup exclusions saved' });
  })
);

export default router;
