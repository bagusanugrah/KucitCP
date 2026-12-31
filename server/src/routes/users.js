import crypto from 'node:crypto';
import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog, nowStamp, safeIdent } from '../adapters/kucit-store.js';
import { applyDiskQuota } from '../adapters/quotas.js';
import { hashApiSecret, requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    const meta = caps.hasEngine ? await readStore(req.ssh, 'users', {}) : {};
    const pkgs = caps.hasEngine ? await readStore(req.ssh, 'packages', {}) : {};
    const webStore = caps.hasEngine ? await readStore(req.ssh, 'web', {}) : {};
    const dnsStore = caps.hasEngine ? await readStore(req.ssh, 'dns', {}) : {};
    const mailStore = caps.hasEngine ? await readStore(req.ssh, 'mail', {}) : {};
    const dbStore = caps.hasEngine ? await readStore(req.ssh, 'db', {}) : {};

    const countOwned = (storeObj, uname, isRootUser) => {
      const vals = Object.values(storeObj || {});
      return vals.filter((item) => {
        const owner = item?.USER;
        if (!owner) return isRootUser;
        return owner === uname;
      }).length;
    };

    const r = await sshExec(
      req.ssh,
      `awk -F: '($3==0 || ($3>=1000 && $3<65534)){print $1"|"$3"|"$5"|"$6"|"$7}' /etc/passwd`
    );
    const diskRes = await sshExec(
      req.ssh,
      `du -sm /root /home/* 2>/dev/null || true`,
      { useSudo: true }
    ).catch(() => ({ stdout: '' }));
    const diskMap = {};
    for (const line of diskRes.stdout.trim().split('\n').filter(Boolean)) {
      const [mbStr, dirPath] = line.split(/\s+/);
      if (dirPath) diskMap[dirPath] = `${mbStr} MB`;
    }

    const users = r.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [username, uid, name, home, shell] = line.split('|');
        const m = meta[username] || {};
        const isRootUser = uid === '0';
        const pkgName = m.PACKAGE || (isRootUser ? 'default' : 'default');
        const pkg = pkgs[pkgName] || {};
        return {
          username,
          UID: uid,
          NAME: m.NAME || name || username,
          CONTACT: m.CONTACT || '',
          HOME: home,
          SHELL: m.SHELL || shell,
          PACKAGE: m.PACKAGE || (isRootUser ? 'system-root' : 'default'),
          ROLE: m.ROLE || (isRootUser ? 'admin' : 'user'),
          SUSPENDED: m.SUSPENDED || 'no',
          NS: m.NS || '',
          U_WEB_DOMAINS: caps.hasEngine ? String(countOwned(webStore, username, isRootUser)) : '-',
          U_DNS_DOMAINS: caps.hasEngine ? String(countOwned(dnsStore, username, isRootUser)) : '-',
          U_MAIL_DOMAINS: caps.hasEngine ? String(countOwned(mailStore, username, isRootUser)) : '-',
          U_DATABASES: caps.hasEngine ? String(countOwned(dbStore, username, isRootUser)) : '-',
          U_DISK: diskMap[home] || '-',
          DISK_QUOTA: pkg.DISK_QUOTA || 'unlimited',
        };
      });
    res.json({ mode: caps.hasEngine ? 'kucit' : 'linux', users });
  })
);

router.get(
  '/packages',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ mode: 'linux', packages: [] });
    const data = await readStore(req.ssh, 'packages', {});
    const packages = Object.entries(data || {}).map(([name, p]) => ({ name, ...p }));
    res.json({ mode: 'kucit', packages });
  })
);

router.get(
  '/shells',
  wrap(async (req, res) => {
    const r = await sshExec(req.ssh, 'cat /etc/shells 2>/dev/null | grep -v "^#" | grep -v "^$"');
    const shells = [...new Set([...r.stdout.trim().split('\n').filter(Boolean), '/usr/sbin/nologin', '/bin/bash'])];
    res.json({ shells });
  })
);

router.get(
  '/:username',
  wrap(async (req, res) => {
    const username = safeIdent(req.params.username, 'Username');
    const caps = await detectCapabilities(req.ssh);
    const meta = caps.hasEngine ? await readStore(req.ssh, 'users', {}) : {};
    const r = await sshExec(req.ssh, `getent passwd ${shellQuote(username)}`);
    if (r.code !== 0 || !r.stdout.trim()) throw new Error(`User ${username} not found`);
    const [, , uid, , name, home, shell] = r.stdout.trim().split(':');
    const m = meta[username] || {};
    res.json({
      mode: caps.hasEngine ? 'kucit' : 'linux',
      user: {
        username,
        UID: uid,
        NAME: m.NAME || name || username,
        CONTACT: m.CONTACT || '',
        HOME: home,
        SHELL: m.SHELL || shell,
        PACKAGE: m.PACKAGE || 'default',
        ROLE: m.ROLE || (uid === '0' ? 'admin' : 'user'),
        NS: m.NS || '',
        SUSPENDED: m.SUSPENDED || 'no',
      },
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const { username: rawU, password, email = '', pkg = 'default', name = '', role = 'user', shell = '/bin/bash' } = req.body || {};
    const username = safeIdent(rawU, 'Username');
    if (!password) throw new Error('Password is required');
    const resolvedShell = shell === 'nologin' ? '/usr/sbin/nologin' : shell === 'bash' ? '/bin/bash' : shell;
    await mustExec(
      req.ssh,
      `useradd -m -s ${shellQuote(resolvedShell)} -c ${shellQuote(name)} ${shellQuote(username)} && echo ${shellQuote(`${username}:${password}`)} | chpasswd`,
      { useSudo: true },
      'Failed to create Linux user'
    );
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const users = await readStore(req.ssh, 'users', {});
      const pkgs = await readStore(req.ssh, 'packages', {});
      users[username] = { NAME: name, CONTACT: email, PACKAGE: pkg, ROLE: role, SHELL: resolvedShell, SUSPENDED: 'no', ...nowStamp() };
      await writeStore(req.ssh, 'users', users);
      if (pkgs[pkg]?.DISK_QUOTA !== undefined) {
        await applyDiskQuota(req.ssh, username, pkgs[pkg].DISK_QUOTA);
      }
      await appendLog(req.ssh, req.ssh.username, `Created user ${username}`);
    }
    res.json({ ok: true, message: `User ${username} created successfully` });
  })
);

router.put(
  '/:username',
  wrap(async (req, res) => {
    const username = safeIdent(req.params.username, 'Username');
    const { password, email, pkg, name, role, shell, ns } = req.body || {};
    const cmds = [];
    const resolvedShell = shell === 'nologin' ? '/usr/sbin/nologin' : shell === 'bash' ? '/bin/bash' : shell;
    if (name !== undefined) cmds.push(`usermod -c ${shellQuote(name)} ${shellQuote(username)}`);
    if (resolvedShell) cmds.push(`usermod -s ${shellQuote(resolvedShell)} ${shellQuote(username)}`);
    if (password) cmds.push(`echo ${shellQuote(`${username}:${password}`)} | chpasswd`);
    if (cmds.length) {
      await mustExec(req.ssh, cmds.join(' && '), { useSudo: true }, 'Failed to update user');
    }
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const users = await readStore(req.ssh, 'users', {});
      const pkgs = await readStore(req.ssh, 'packages', {});
      users[username] = {
        ...(users[username] || {}),
        ...(name !== undefined ? { NAME: name } : {}),
        ...(email !== undefined ? { CONTACT: email } : {}),
        ...(pkg ? { PACKAGE: pkg } : {}),
        ...(role ? { ROLE: role } : {}),
        ...(resolvedShell ? { SHELL: resolvedShell } : {}),
        ...(ns !== undefined ? { NS: ns } : {}),
      };
      await writeStore(req.ssh, 'users', users);
      if (pkg && pkgs[pkg]?.DISK_QUOTA !== undefined) {
        await applyDiskQuota(req.ssh, username, pkgs[pkg].DISK_QUOTA);
      }
      await appendLog(req.ssh, req.ssh.username, `Updated user ${username}`);
    }
    res.json({ ok: true, message: `User ${username} updated successfully` });
  })
);

router.post(
  '/:username/suspend',
  wrap(async (req, res) => {
    const username = safeIdent(req.params.username, 'Username');
    await mustExec(req.ssh, `usermod -L ${shellQuote(username)}`, { useSudo: true }, 'Failed to suspend user');
    const users = await readStore(req.ssh, 'users', {});
    users[username] = { ...(users[username] || {}), SUSPENDED: 'yes' };
    await writeStore(req.ssh, 'users', users);
    await appendLog(req.ssh, req.ssh.username, `Suspended user ${username}`);
    res.json({ ok: true, message: `User ${username} suspended` });
  })
);

router.post(
  '/:username/unsuspend',
  wrap(async (req, res) => {
    const username = safeIdent(req.params.username, 'Username');
    await mustExec(req.ssh, `usermod -U ${shellQuote(username)}`, { useSudo: true }, 'Failed to unsuspend user');
    const users = await readStore(req.ssh, 'users', {});
    users[username] = { ...(users[username] || {}), SUSPENDED: 'no' };
    await writeStore(req.ssh, 'users', users);
    await appendLog(req.ssh, req.ssh.username, `Unsuspended user ${username}`);
    res.json({ ok: true, message: `User ${username} re-enabled` });
  })
);

router.delete(
  '/:username',
  wrap(async (req, res) => {
    const username = safeIdent(req.params.username, 'Username');
    if (username === 'root') throw new Error('Deleting the root user is not allowed');
    await mustExec(req.ssh, `userdel -r ${shellQuote(username)}`, { useSudo: true }, 'Failed to delete user');
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const users = await readStore(req.ssh, 'users', {});
      delete users[username];
      await writeStore(req.ssh, 'users', users);
      const accessKeys = await readStore(req.ssh, 'access-keys', {});
      let changedKeys = false;
      for (const [id, k] of Object.entries(accessKeys || {})) {
        if (k?.USER === username) {
          delete accessKeys[id];
          changedKeys = true;
        }
      }
      if (changedKeys) await writeStore(req.ssh, 'access-keys', accessKeys);
      await appendLog(req.ssh, req.ssh.username, `Deleted user ${username}`);
    }
    res.json({ ok: true, message: `User ${username} deleted successfully` });
  })
);

// SSH Keys (authorized_keys)
router.get(
  '/:username/ssh-keys',
  wrap(async (req, res) => {
    const u = safeIdent(req.params.username, 'Username');
    const authKeysPath = u === 'root' ? '/root/.ssh/authorized_keys' : `/home/${u}/.ssh/authorized_keys`;
    const r = await sshExec(req.ssh, `cat ${shellQuote(authKeysPath)} 2>/dev/null || true`, { useSudo: true });
    const keys = r.stdout
      .trim()
      .split('\n')
      .filter((l) => l && !l.startsWith('#'))
      .map((line, i) => ({
        id: String(i + 1),
        ID: String(i + 1),
        KEY: line,
        TYPE: line.split(' ')[0] || 'ssh',
        COMMENT: line.split(' ').slice(2).join(' ') || '',
      }));
    res.json({ keys });
  })
);

router.post(
  '/:username/ssh-keys',
  wrap(async (req, res) => {
    const { key } = req.body || {};
    if (!key?.trim()) throw new Error('Public key is required');
    const u = safeIdent(req.params.username, 'Username');
    const home = u === 'root' ? '/root' : `/home/${u}`;
    await mustExec(
      req.ssh,
      `mkdir -p ${shellQuote(`${home}/.ssh`)} && chmod 700 ${shellQuote(`${home}/.ssh`)} && printf '%s\\n' ${shellQuote(key.trim())} >> ${shellQuote(`${home}/.ssh/authorized_keys`)} && chmod 600 ${shellQuote(`${home}/.ssh/authorized_keys`)} && chown -R ${shellQuote(`${u}:${u}`)} ${shellQuote(`${home}/.ssh`)}`,
      { useSudo: true },
      'Failed to add SSH key'
    );
    res.json({ ok: true, message: 'SSH key added successfully' });
  })
);

router.delete(
  '/:username/ssh-keys/:id',
  wrap(async (req, res) => {
    const u = safeIdent(req.params.username, 'Username');
    const authKeysPath = u === 'root' ? '/root/.ssh/authorized_keys' : `/home/${u}/.ssh/authorized_keys`;
    const r = await mustExec(req.ssh, `cat ${shellQuote(authKeysPath)}`, { useSudo: true }, 'Failed to read authorized_keys');
    const activeLines = r.stdout.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
    const idx = Number(req.params.id) - 1;
    if (idx < 0 || idx >= activeLines.length) throw new Error('SSH key not found');
    const targetLine = activeLines[idx];
    const remaining = r.stdout.split('\n').filter((l) => l !== targetLine).join('\n');
    await mustExec(
      req.ssh,
      `tee ${shellQuote(authKeysPath)} > /dev/null && chmod 600 ${shellQuote(authKeysPath)}`,
      { useSudo: true, stdinData: remaining },
      'Failed to delete SSH key'
    );
    res.json({ ok: true, message: 'SSH key deleted' });
  })
);

// Access Keys (API)
router.get(
  '/:username/access-keys',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ keys: [] });
    const data = await readStore(req.ssh, 'access-keys', {});
    const keys = Object.entries(data)
      .filter(([, k]) => !k.USER || k.USER === req.params.username)
      .map(([id, k]) => {
        const { SECRET_HASH, ...safe } = k || {};
        return { id, ...safe };
      });
    res.json({ keys });
  })
);

router.post(
  '/:username/access-keys',
  wrap(async (req, res) => {
    const { permissions = 'user', comment = 'KucitCP' } = req.body || {};
    const id = `kcp_${crypto.randomBytes(6).toString('hex')}`;
    const secret = crypto.randomBytes(24).toString('base64url');
    const data = await readStore(req.ssh, 'access-keys', {});
    data[id] = {
      USER: req.params.username,
      PERMISSIONS: permissions,
      COMMENT: comment,
      SECRET_HASH: hashApiSecret(secret),
      LAST_USED: '',
      ...nowStamp(),
    };
    await writeStore(req.ssh, 'access-keys', data);
    res.json({
      ok: true,
      result: JSON.stringify({ ACCESS_KEY_ID: id, SECRET_ACCESS_KEY: secret }, null, 2),
      message: 'Access key created',
    });
  })
);

router.delete(
  '/:username/access-keys/:id',
  wrap(async (req, res) => {
    const data = await readStore(req.ssh, 'access-keys', {});
    delete data[req.params.id];
    await writeStore(req.ssh, 'access-keys', data);
    res.json({ ok: true, message: 'Access key deleted' });
  })
);

// User Audit Logs
router.get(
  '/:username/logs',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ logs: [], authLogs: [] });
    const logs = await readStore(req.ssh, 'logs', []);
    res.json({ logs: Array.isArray(logs) ? logs : [], authLogs: [] });
  })
);

// Packages CRUD
router.post(
  '/packages',
  wrap(async (req, res) => {
    const p = req.body || {};
    const pkgName = safeIdent(p.name, 'Package name');
    const pkgs = await readStore(req.ssh, 'packages', {});
    pkgs[pkgName] = {
      WEB_TEMPLATE: p.WEB_TEMPLATE || 'default',
      PROXY_TEMPLATE: p.PROXY_TEMPLATE || 'default',
      BACKEND_TEMPLATE: p.BACKEND_TEMPLATE || 'default',
      DNS_TEMPLATE: p.DNS_TEMPLATE || 'default',
      WEB_DOMAINS: p.WEB_DOMAINS ?? 'unlimited',
      WEB_ALIASES: p.WEB_ALIASES ?? 'unlimited',
      DNS_DOMAINS: p.DNS_DOMAINS ?? 'unlimited',
      DNS_RECORDS: p.DNS_RECORDS ?? 'unlimited',
      MAIL_DOMAINS: p.MAIL_DOMAINS ?? 'unlimited',
      MAIL_ACCOUNTS: p.MAIL_ACCOUNTS ?? 'unlimited',
      DATABASES: p.DATABASES ?? 'unlimited',
      CRON_JOBS: p.CRON_JOBS ?? 'unlimited',
      DISK_QUOTA: p.DISK_QUOTA ?? 'unlimited',
      BANDWIDTH: p.BANDWIDTH ?? 'unlimited',
      BACKUPS: p.BACKUPS ?? '1',
      SHELL: p.SHELL || 'nologin',
      NS: p.NS || 'ns1.example.com,ns2.example.com',
      RATE_LIMIT: p.RATE_LIMIT || '200',
    };
    await writeStore(req.ssh, 'packages', pkgs);
    res.json({ ok: true, message: `Package ${pkgName} saved successfully` });
  })
);

router.put(
  '/packages/:name',
  wrap(async (req, res) => {
    const pkgName = safeIdent(req.params.name, 'Package name');
    const p = req.body || {};
    const pkgs = await readStore(req.ssh, 'packages', {});
    if (!pkgs[pkgName]) throw new Error(`Package ${pkgName} not found`);
    pkgs[pkgName] = {
      ...pkgs[pkgName],
      ...(p.WEB_DOMAINS !== undefined ? { WEB_DOMAINS: String(p.WEB_DOMAINS) } : {}),
      ...(p.DNS_DOMAINS !== undefined ? { DNS_DOMAINS: String(p.DNS_DOMAINS) } : {}),
      ...(p.MAIL_DOMAINS !== undefined ? { MAIL_DOMAINS: String(p.MAIL_DOMAINS) } : {}),
      ...(p.DATABASES !== undefined ? { DATABASES: String(p.DATABASES) } : {}),
      ...(p.CRON_JOBS !== undefined ? { CRON_JOBS: String(p.CRON_JOBS) } : {}),
      ...(p.DISK_QUOTA !== undefined ? { DISK_QUOTA: String(p.DISK_QUOTA) } : {}),
      ...(p.BANDWIDTH !== undefined ? { BANDWIDTH: String(p.BANDWIDTH) } : {}),
      ...(p.BACKUPS !== undefined ? { BACKUPS: String(p.BACKUPS) } : {}),
    };
    await writeStore(req.ssh, 'packages', pkgs);
    if (p.DISK_QUOTA !== undefined) {
      const users = await readStore(req.ssh, 'users', {});
      for (const [uname, uObj] of Object.entries(users || {})) {
        if ((uObj?.PACKAGE || 'default') === pkgName) {
          await applyDiskQuota(req.ssh, uname, p.DISK_QUOTA);
        }
      }
    }
    res.json({ ok: true, message: `Package ${pkgName} updated successfully` });
  })
);

router.delete(
  '/packages/:name',
  wrap(async (req, res) => {
    const pkgName = safeIdent(req.params.name, 'Package name');
    if (pkgName === 'default') throw new Error('The default package cannot be deleted');
    const pkgs = await readStore(req.ssh, 'packages', {});
    delete pkgs[pkgName];
    await writeStore(req.ssh, 'packages', pkgs);
    res.json({ ok: true, message: `Package ${pkgName} deleted successfully` });
  })
);

export default router;
