import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, readEngineConf, writeEngineConf } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/services',
  wrap(async (req, res) => {
    const svcs = [
      'nginx', 'apache2', 'httpd', 'php-fpm', 'mariadb', 'mysql', 'postgresql',
      'named', 'bind9', 'postfix', 'dovecot', 'fail2ban', 'ufw',
      'firewalld', 'cron', 'crond', 'ssh', 'sshd', 'docker', 'redis-server', 'redis',
    ];
    const r = await sshExec(
      req.ssh,
      `for s in ${svcs.join(' ')}; do
        if systemctl list-unit-files "$s.service" >/dev/null 2>&1 || systemctl status "$s" >/dev/null 2>&1; then
          st=$(systemctl is-active "$s" 2>/dev/null | head -n1)
          [ -z "$st" ] && st=inactive
          en=$(systemctl is-enabled "$s" 2>/dev/null | head -n1)
          [ -z "$en" ] && en=disabled
          echo "$s|$st|$en"
        fi
      done`
    );
    const services = r.stdout
      .trim()
      .split('\n')
      .filter((line) => line.includes('|'))
      .map((line) => {
        const [name, st, en] = line.split('|');
        return { name, system: name, state: st === 'active' ? 'running' : 'stopped', enabled: en, cpu: 0, mem: 0, uptime: st };
      });
    res.json({ mode: 'kucit', services });
  })
);

router.post(
  '/services/:name/:action',
  wrap(async (req, res) => {
    const { name, action } = req.params;
    if (!['start', 'stop', 'restart', 'reload'].includes(action)) {
      throw new Error('Invalid service action');
    }
    await mustExec(req.ssh, `systemctl ${action} ${shellQuote(name)}`, { useSudo: true }, `Failed to ${action} ${name}`);
    res.json({ ok: true, message: `Service ${name}: ${action} completed` });
  })
);

router.get(
  '/config',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    const stored = caps.hasEngine ? await readEngineConf(req.ssh) : {};
    const r = await sshExec(
      req.ssh,
      `printf 'HOSTNAME=%s\\nTIMEZONE=%s\\nKERNEL=%s\\nARCH=%s\\n' "$(hostname)" "$(timedatectl show -p Timezone --value 2>/dev/null || cat /etc/timezone 2>/dev/null || echo UTC)" "$(uname -r)" "$(uname -m)"`
    );
    const live = {};
    r.stdout.trim().split('\n').forEach((line) => {
      const i = line.indexOf('=');
      if (i > 0) live[line.slice(0, i)] = line.slice(i + 1);
    });
    const config = { ...live, ...stored, HOSTNAME: stored.HOSTNAME || live.HOSTNAME, TIMEZONE: stored.TIMEZONE || live.TIMEZONE };
    res.json({ mode: caps.hasEngine ? 'kucit' : 'linux', config, info: live });
  })
);

router.put(
  '/config',
  wrap(async (req, res) => {
    const updates = req.body || {};
    if (updates.HOSTNAME) {
      await mustExec(req.ssh, `hostnamectl set-hostname ${shellQuote(updates.HOSTNAME)}`, { useSudo: true }, 'Failed to update hostname');
    }
    if (updates.TIMEZONE) {
      await mustExec(req.ssh, `timedatectl set-timezone ${shellQuote(updates.TIMEZONE)}`, { useSudo: true }, 'Failed to update timezone');
    }
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const current = await readEngineConf(req.ssh);
      await writeEngineConf(req.ssh, { ...current, ...updates });
    }
    res.json({ ok: true, message: 'Server configuration saved successfully' });
  })
);

router.get(
  '/ips',
  wrap(async (req, res) => {
    const r = await sshExec(req.ssh, `ip -o -4 addr show | awk '{print $2"|"$4}'`);
    const ips = r.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [iface, cidr] = line.split('|');
        const [ip, mask] = cidr.split('/');
        return { ip, INTERFACE: iface, NETMASK: `/${mask}`, STATUS: 'shared', OWNER: 'root', NAME: iface };
      });
    res.json({ mode: 'kucit', ips });
  })
);

const CONFIG_FILES = {
  nginx: ['/etc/nginx/nginx.conf'],
  apache2: ['/etc/apache2/apache2.conf', '/etc/httpd/conf/httpd.conf'],
  mysql: ['/etc/mysql/mariadb.conf.d/50-server.cnf', '/etc/mysql/my.cnf', '/etc/my.cnf'],
  pgsql: ['/etc/postgresql/*/main/postgresql.conf', '/var/lib/pgsql/data/postgresql.conf'],
  php: ['/etc/php/*/fpm/php.ini', '/etc/php.ini'],
  bind9: ['/etc/bind/named.conf.options', '/etc/named.conf'],
  dovecot: ['/etc/dovecot/dovecot.conf'],
  sshd: ['/etc/ssh/sshd_config'],
};

router.get(
  '/service-config/:svc',
  wrap(async (req, res) => {
    const svc = req.params.svc;
    const candidates = CONFIG_FILES[svc];
    if (!candidates) throw new Error(`Config editor is not available for ${svc}`);
    const findCmd = candidates.map((c) => `ls -1 ${c} 2>/dev/null`).join('; ');
    const found = await sshExec(req.ssh, `${findCmd} | head -n 1`);
    const filePath = found.stdout.trim();
    if (!filePath) throw new Error(`Configuration file for ${svc} not found on server`);
    const content = await mustExec(req.ssh, `cat ${shellQuote(filePath)}`, { useSudo: true }, `Failed to read ${filePath}`);
    res.json({ svc, path: filePath, content: content.stdout });
  })
);

router.put(
  '/service-config/:svc',
  wrap(async (req, res) => {
    const { path: filePath, content = '', restart = true } = req.body || {};
    if (!filePath) throw new Error('File path is required');
    await sshExec(req.ssh, `cp ${shellQuote(filePath)} ${shellQuote(`${filePath}.kucitbak`)}`, { useSudo: true });
    await mustExec(req.ssh, `tee ${shellQuote(filePath)} > /dev/null`, {
      useSudo: true,
      stdinData: String(content),
    }, 'Failed to save configuration');
    if (restart) {
      const unitAliases = {
        nginx: ['nginx'],
        apache2: ['apache2', 'httpd'],
        mysql: ['mariadb', 'mysql', 'mysqld'],
        pgsql: ['postgresql'],
        php: ['php8.5-fpm', 'php8.4-fpm', 'php8.3-fpm', 'php8.2-fpm', 'php8.1-fpm', 'php-fpm'],
        bind9: ['bind9', 'named'],
        dovecot: ['dovecot'],
        sshd: ['ssh', 'sshd'],
      };
      const units = unitAliases[req.params.svc] || [req.params.svc];
      const reloadCmd = units
        .map((u) => `(systemctl reload ${shellQuote(u)} 2>/dev/null || systemctl restart ${shellQuote(u)} 2>/dev/null)`)
        .join(' || ');
      await sshExec(req.ssh, reloadCmd, { useSudo: true });
    }
    res.json({ ok: true, message: `Config ${req.params.svc} saved (backup: .kucitbak)` });
  })
);

router.get(
  '/logs',
  wrap(async (req, res) => {
    const source = req.query.source || 'syslog';
    const lines = Math.min(500, Math.max(20, Number(req.query.lines) || 120));
    const map = {
      syslog: `journalctl -n ${lines} --no-pager 2>/dev/null || tail -n ${lines} /var/log/syslog /var/log/messages 2>/dev/null`,
      nginx: `tail -n ${lines} /var/log/nginx/error.log 2>/dev/null || journalctl -u nginx -n ${lines} --no-pager`,
      auth: `tail -n ${lines} /var/log/auth.log /var/log/secure 2>/dev/null || journalctl -u ssh -u sshd -n ${lines} --no-pager`,
      mail: `tail -n ${lines} /var/log/mail.log 2>/dev/null || echo "Mail logs unavailable"`,
      panel: `tail -n ${lines} /var/log/kucit/system.log /var/log/kucit/error.log 2>/dev/null || echo "Kucit Engine logs are not yet available"`,
      mysql: `tail -n ${lines} /var/log/mysql/error.log /var/log/mariadb/mariadb.log 2>/dev/null || journalctl -u mariadb -u mysql -n ${lines} --no-pager`,
    };
    const r = await sshExec(req.ssh, map[source] || map.syslog, { useSudo: true });
    res.json({ source, log: r.stdout || '(no logs)' });
  })
);

router.get(
  '/updates',
  wrap(async (req, res) => {
    const r = await sshExec(
      req.ssh,
      `(apt list --upgradable 2>/dev/null | tail -n +2) || (dnf check-update -q 2>/dev/null) || true`
    );
    const updates = r.stdout
      .trim()
      .split('\n')
      .filter(Boolean)
      .slice(0, 60)
      .map((line) => ({ pkg: line.split(/[\/\s]/)[0], info: line }));
    res.json({ mode: 'kucit', updates });
  })
);

router.get(
  '/search',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) return res.json({ results: [] });
    const [users, web, dns, mail, db] = await Promise.all([
      readStore(req.ssh, 'users', {}),
      readStore(req.ssh, 'web', {}),
      readStore(req.ssh, 'dns', {}),
      readStore(req.ssh, 'mail', {}),
      readStore(req.ssh, 'db', {}),
    ]);
    const results = [];
    for (const u of Object.keys(users || {})) if (u.toLowerCase().includes(q)) results.push({ type: 'user', name: u, to: '/users' });
    for (const d of Object.keys(web || {})) if (d.toLowerCase().includes(q)) results.push({ type: 'web', name: d, to: '/web' });
    for (const d of Object.keys(dns || {})) if (d.toLowerCase().includes(q)) results.push({ type: 'dns', name: d, to: '/dns' });
    for (const d of Object.keys(mail || {})) if (d.toLowerCase().includes(q)) results.push({ type: 'mail', name: d, to: '/mail' });
    for (const d of Object.keys(db || {})) if (d.toLowerCase().includes(q)) results.push({ type: 'db', name: d, to: '/databases' });
    res.json({ results: results.slice(0, 20) });
  })
);

export default router;
