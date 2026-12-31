import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog } from '../adapters/kucit-store.js';
import { checkQuota } from '../adapters/quotas.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

const BACKUP_DIR = '/var/backups/kucitcp';

function safeBackupName(raw) {
  return String(raw || '').replace(/[^a-zA-Z0-9._-]/g, '');
}

function splitPatterns(raw) {
  return String(raw || '')
    .split(/[\n,]+/)
    .map((x) => x.trim())
    .filter((x) => x && !x.includes('..'));
}

router.get(
  '/',
  wrap(async (req, res) => {
    const r = await sshExec(
      req.ssh,
      `ls -lh --time-style=long-iso ${BACKUP_DIR} 2>/dev/null | grep -E '\\.tar(\\.gz|\\.zst)?$' || true`,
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
    const caps = await detectCapabilities(req.ssh);
    const countRes = await sshExec(req.ssh, `ls -1 ${BACKUP_DIR}/*.tar.gz 2>/dev/null | wc -l`, { useSudo: true });
    await checkQuota(req.ssh, req.body?.user || req.ssh.username, 'BACKUPS', Number(countRes.stdout.trim()) || 0);

    const excl = caps.hasEngine ? await readStore(req.ssh, 'exclusions', {}) : {};
    const exclPatterns = [
      ...splitPatterns(excl.WEB),
      ...splitPatterns(excl.DNS),
      ...splitPatterns(excl.MAIL),
      ...splitPatterns(excl.DB),
      ...splitPatterns(excl.USER),
    ];
    const exclFlags = exclPatterns.map((p) => `--exclude=${shellQuote(p)}`).join(' ');

    const file = `kucitcp-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.tar.gz`;
    const dumpDir = '/tmp/kucit_backup_stage';

    const script = `
      set -e
      mkdir -p ${BACKUP_DIR}
      rm -rf ${dumpDir}
      mkdir -p ${dumpDir}
      chmod 700 ${dumpDir}
      if command -v mysqldump >/dev/null 2>&1; then
        mysqldump --all-databases --single-transaction --routines --triggers > ${dumpDir}/mysql-all.sql 2>/dev/null || rm -f ${dumpDir}/mysql-all.sql
      elif command -v mariadb-dump >/dev/null 2>&1; then
        mariadb-dump --all-databases --single-transaction --routines --triggers > ${dumpDir}/mysql-all.sql 2>/dev/null || rm -f ${dumpDir}/mysql-all.sql
      fi
      if command -v pg_dumpall >/dev/null 2>&1; then
        su - postgres -c pg_dumpall > ${dumpDir}/pgsql-all.sql 2>/dev/null || rm -f ${dumpDir}/pgsql-all.sql
      fi
      crontab -l > ${dumpDir}/crontab.txt 2>/dev/null || rm -f ${dumpDir}/crontab.txt
      DIRS=""
      for d in /etc/nginx /etc/apache2 /etc/bind /etc/postfix /etc/dovecot /var/www /usr/local/kucit/data; do
        [ -e "$d" ] && DIRS="$DIRS $d"
      done
      [ -n "$(ls -A ${dumpDir} 2>/dev/null)" ] && DIRS="$DIRS ${dumpDir}"
      [ -n "$DIRS" ] || { echo "No directories found to back up" >&2; rm -rf ${dumpDir}; exit 1; }
      tar ${exclFlags} -czf ${shellQuote(`${BACKUP_DIR}/${file}`)} $DIRS
      rm -rf ${dumpDir}
    `;

    await mustExec(
      req.ssh,
      script,
      { useSudo: true, timeoutMs: 240_000 },
      'Failed to create backup'
    );
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Created backup ${file}`);
    res.json({ ok: true, message: `Backup ${file} created at ${BACKUP_DIR}` });
  })
);

router.post(
  '/:backup/restore',
  wrap(async (req, res) => {
    const safeName = safeBackupName(req.params.backup);
    const file = `${BACKUP_DIR}/${safeName}`;
    const {
      web = 'yes',
      dns = 'yes',
      mail = 'yes',
      db = 'yes',
      cron = 'yes',
      udir = 'yes',
    } = req.body || {};

    const prefixes = [];
    if (web === 'yes') prefixes.push('etc/nginx', 'etc/apache2', 'var/www');
    if (dns === 'yes') prefixes.push('etc/bind');
    if (mail === 'yes') prefixes.push('etc/postfix', 'etc/dovecot', 'usr/local/kucit/data/mail.json');
    if (udir === 'yes') prefixes.push('usr/local/kucit/data');
    if (db === 'yes') prefixes.push('tmp/kucit_backup_stage/mysql-all.sql', 'tmp/kucit_backup_stage/pgsql-all.sql');
    if (cron === 'yes') prefixes.push('tmp/kucit_backup_stage/crontab.txt');

    if (prefixes.length === 0) {
      throw new Error('Select at least one component to restore');
    }

    const prefixArgs = prefixes.map((p) => shellQuote(p)).join(' ');
    const script = `
      set -e
      test -f ${shellQuote(file)} || { echo "Backup archive not found" >&2; exit 1; }
      LIST=$(tar -tzf ${shellQuote(file)})
      TO_EXTRACT=""
      for p in ${prefixArgs}; do
        if printf '%s\\n' "$LIST" | grep -qE "^(\\.\\/)?$p(/|$)"; then
          TO_EXTRACT="$TO_EXTRACT $p"
        fi
      done
      if [ -n "$TO_EXTRACT" ]; then
        tar -xzf ${shellQuote(file)} -C / $TO_EXTRACT
      fi
      if [ ${db === 'yes' ? '1' : '0'} -eq 1 ]; then
        if [ -f /tmp/kucit_backup_stage/mysql-all.sql ]; then
          mysql < /tmp/kucit_backup_stage/mysql-all.sql 2>/dev/null || mariadb < /tmp/kucit_backup_stage/mysql-all.sql 2>/dev/null || true
        fi
        if [ -f /tmp/kucit_backup_stage/pgsql-all.sql ]; then
          su - postgres -c psql < /tmp/kucit_backup_stage/pgsql-all.sql >/dev/null 2>&1 || true
        fi
      fi
      if [ ${cron === 'yes' ? '1' : '0'} -eq 1 ] && [ -f /tmp/kucit_backup_stage/crontab.txt ]; then
        crontab /tmp/kucit_backup_stage/crontab.txt 2>/dev/null || true
      fi
      rm -rf /tmp/kucit_backup_stage
      if [ ${web === 'yes' ? '1' : '0'} -eq 1 ]; then
        (nginx -t && systemctl reload nginx 2>/dev/null) || true
      fi
      if [ ${dns === 'yes' ? '1' : '0'} -eq 1 ]; then
        (rndc reload 2>/dev/null || systemctl reload bind9 2>/dev/null || true)
      fi
    `;

    await mustExec(req.ssh, script, { useSudo: true, timeoutMs: 240_000 }, 'Failed to restore backup');
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Restored backup ${safeName}`);
    res.json({ ok: true, message: `Selected components from ${safeName} restored successfully` });
  })
);

router.get(
  '/:backup/download',
  wrap(async (req, res) => {
    const safeName = safeBackupName(req.params.backup);
    const filePath = `${BACKUP_DIR}/${safeName}`;
    const { getSftp } = await import('../ssh/pool.js');
    const sftp = await getSftp(req.ssh);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Content-Type', 'application/gzip');
    const rs = sftp.createReadStream(filePath);
    rs.on('error', (err) => {
      sftp.end();
      if (!res.headersSent) res.status(404).json({ error: err.message });
    });
    rs.on('close', () => sftp.end());
    rs.pipe(res);
  })
);

router.delete(
  '/:backup',
  wrap(async (req, res) => {
    const safeName = safeBackupName(req.params.backup);
    await mustExec(req.ssh, `rm -f ${shellQuote(`${BACKUP_DIR}/${safeName}`)}`, { useSudo: true }, 'Failed to delete backup');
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
    res.json({ ok: true, message: 'Backup exclusions saved (applied on next backup)' });
  })
);

// Offsite Backup Sync (Rclone / SFTP)
router.get(
  '/remote',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ remote: { provider: 'rclone', target: '', host: '', port: '22', user: '', path: '/backups' } });
    const data = await readStore(req.ssh, 'backup-remote', {});
    res.json({
      remote: {
        provider: data.provider || 'rclone',
        target: data.target || '',
        host: data.host || '',
        port: String(data.port || '22'),
        user: data.user || '',
        path: data.path || '/backups',
      },
    });
  })
);

router.put(
  '/remote',
  wrap(async (req, res) => {
    const provider = req.body?.provider === 'sftp' ? 'sftp' : 'rclone';
    const target = String(req.body?.target || '').trim();
    const host = String(req.body?.host || '').trim();
    const portNum = Number(req.body?.port || 22);
    const user = String(req.body?.user || '').trim();
    const remotePath = String(req.body?.path || '/backups').trim();

    if (provider === 'rclone') {
      if (!target || !/^[a-zA-Z0-9._-]+:[\w./-]*$/.test(target)) {
        throw new Error('Enter a valid rclone target (e.g. s3remote:my-bucket/kucitcp)');
      }
    } else {
      if (!host || !/^[a-zA-Z0-9.-]+$/.test(host)) throw new Error('Invalid SFTP host');
      if (!user || !/^[a-zA-Z0-9._-]+$/.test(user)) throw new Error('Invalid SFTP username');
      if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) throw new Error('Invalid SFTP port');
      if (!remotePath || remotePath.includes('..') || !/^\/?[\w./-]+$/.test(remotePath)) {
        throw new Error('Invalid remote SFTP path');
      }
    }

    await writeStore(req.ssh, 'backup-remote', {
      provider,
      target,
      host,
      port: String(portNum),
      user,
      path: remotePath,
    });
    await appendLog(req.ssh, req.body?.owner || req.ssh.username, `Updated offsite backup config (${provider})`);
    res.json({ ok: true, message: `Offsite backup config (${provider}) saved` });
  })
);

router.post(
  '/:backup/sync',
  wrap(async (req, res) => {
    const safeName = safeBackupName(req.params.backup);
    const file = `${BACKUP_DIR}/${safeName}`;
    const cfg = await readStore(req.ssh, 'backup-remote', {});
    if (!cfg || !cfg.provider) {
      throw new Error('Configure an offsite backup target first (Remote Sync button).');
    }
    if (cfg.provider === 'rclone') {
      if (!cfg.target) throw new Error('Rclone target is not configured.');
      await mustExec(
        req.ssh,
        `command -v rclone >/dev/null 2>&1 || { echo "rclone is not installed on this server (install rclone and configure a remote first)" >&2; exit 1; }
         test -f ${shellQuote(file)} || { echo "Backup archive not found" >&2; exit 1; }
         rclone copy ${shellQuote(file)} ${shellQuote(cfg.target)}`,
        { useSudo: true, timeoutMs: 240_000 },
        'Failed to sync backup via rclone'
      );
      await appendLog(req.ssh, req.body?.user || req.ssh.username, `Synced ${safeName} to ${cfg.target}`);
      return res.json({ ok: true, message: `Synced ${safeName} to ${cfg.target}` });
    }
    if (!cfg.host || !cfg.user || !cfg.path) {
      throw new Error('SFTP remote host, user, and path are required.');
    }
    const port = Number(cfg.port || 22);
    const dest = `${cfg.user}@${cfg.host}:${cfg.path.replace(/\/+$/, '')}/${safeName}`;
    await mustExec(
      req.ssh,
      `command -v scp >/dev/null 2>&1 || { echo "scp/openssh-client is not installed on this server" >&2; exit 1; }
       test -f ${shellQuote(file)} || { echo "Backup archive not found" >&2; exit 1; }
       scp -o BatchMode=yes -o StrictHostKeyChecking=accept-new -P ${port} ${shellQuote(file)} ${shellQuote(dest)}`,
      { useSudo: true, timeoutMs: 240_000 },
      'Failed to sync backup via SFTP/SCP (ensure SSH key auth is configured from VPS to remote target)'
    );
    await appendLog(req.ssh, req.body?.user || req.ssh.username, `Synced ${safeName} to ${dest}`);
    res.json({ ok: true, message: `Synced ${safeName} to ${dest}` });
  })
);

export default router;
