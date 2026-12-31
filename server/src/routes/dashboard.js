import express from 'express';
import { sshExec } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/overview',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);

    const metricsCmd = `
      HOST=$(hostname 2>/dev/null || echo unknown)
      UPTIME=$(uptime -p 2>/dev/null || uptime | sed 's/.*up \\([^,]*\\).*/\\1/')
      LOAD=$(awk '{print $1, $2, $3}' /proc/loadavg 2>/dev/null || echo "0 0 0")
      CORES=$(nproc 2>/dev/null || echo 1)
      CPU_STAT=$(top -bn1 2>/dev/null | awk '/%Cpu|Cpu\\(s\\)/{for(i=1;i<=NF;i++) if($i ~ /id,?$/){print 100-$(i-1); exit}}')
      [ -z "$CPU_STAT" ] && CPU_STAT=0
      MEM_LINE=$(free -m 2>/dev/null | awk '/^Mem:/{print $2, $3, $7}')
      SWAP_LINE=$(free -m 2>/dev/null | awk '/^Swap:/{print $2, $3}')
      DISK_LINE=$(df -m / 2>/dev/null | awk 'NR==2{print $2, $3, $4, $5}')
      IP_ADDR=$(hostname -I 2>/dev/null | awk '{print $1}')
      printf 'hostname=%s\\n' "$HOST"
      printf 'uptime=%s\\n' "$UPTIME"
      printf 'load=%s\\n' "$LOAD"
      printf 'cores=%s\\n' "$CORES"
      printf 'cpuPct=%s\\n' "$CPU_STAT"
      printf 'mem=%s\\n' "$MEM_LINE"
      printf 'swap=%s\\n' "$SWAP_LINE"
      printf 'disk=%s\\n' "$DISK_LINE"
      printf 'ip=%s\\n' "$IP_ADDR"
    `;
    const mRes = await sshExec(req.ssh, metricsCmd, { timeoutMs: 12_000 });
    const raw = {};
    for (const line of String(mRes.stdout || '').split('\n')) {
      const idx = line.indexOf('=');
      if (idx > 0) raw[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }

    const [memTotal = 0, memUsed = 0, memAvail = 0] = String(raw.mem || '')
      .split(/\s+/)
      .map(Number);
    const [swapTotal = 0, swapUsed = 0] = String(raw.swap || '')
      .split(/\s+/)
      .map(Number);
    const [diskTotal = 0, diskUsed = 0, diskFree = 0, diskPctStr = '0%'] = String(
      raw.disk || ''
    ).split(/\s+/);

    const metrics = {
      hostname: raw.hostname || caps.hostname,
      uptime: raw.uptime || '-',
      load: raw.load || '0 0 0',
      cores: Number(raw.cores) || 1,
      cpuPct: Math.min(100, Math.max(0, Math.round((Number(raw.cpuPct) || 0) * 10) / 10)),
      memTotal,
      memUsed,
      memAvail,
      memPct: memTotal > 0 ? Math.round((memUsed / memTotal) * 1000) / 10 : 0,
      swapTotal,
      swapUsed,
      diskTotal: Number(diskTotal) || 0,
      diskUsed: Number(diskUsed) || 0,
      diskFree: Number(diskFree) || 0,
      diskPct: parseFloat(String(diskPctStr).replace('%', '')) || 0,
      ip: raw.ip || req.ssh.host,
    };

    const svcs = [
      'nginx', 'apache2', 'httpd', 'php-fpm', 'mariadb', 'mysql', 'postgresql',
      'named', 'bind9', 'postfix', 'dovecot', 'fail2ban', 'ufw', 'firewalld',
      'cron', 'crond', 'ssh', 'sshd', 'docker', 'redis-server', 'redis',
    ];
    const probeRes = await sshExec(
      req.ssh,
      `for s in ${svcs.join(' ')}; do
        if systemctl list-unit-files "$s.service" >/dev/null 2>&1 || systemctl status "$s" >/dev/null 2>&1; then
          st=$(systemctl is-active "$s" 2>/dev/null | head -n1)
          [ -z "$st" ] && st=inactive
          echo "$s|$st"
        fi
      done`,
      { timeoutMs: 12_000 }
    ).catch(() => ({ stdout: '' }));

    const services = probeRes.stdout
      .trim()
      .split('\n')
      .filter((line) => line.includes('|'))
      .map((line) => {
        const [name, st] = line.split('|');
        return {
          name,
          system: name,
          state: st === 'active' ? 'running' : 'stopped',
          cpu: 0,
          mem: 0,
          uptime: st === 'active' ? 'active' : '0',
        };
      });

    let counts = {
      users: 0,
      webDomains: 0,
      dnsDomains: 0,
      mailDomains: 0,
      databases: 0,
      cronJobs: 0,
      backups: 0,
      firewallRules: 0,
    };
    let notifications = [];

    if (caps.hasEngine) {
      const [users, web, dns, mail, db, fw, notif] = await Promise.all([
        readStore(req.ssh, 'users', {}),
        readStore(req.ssh, 'web', {}),
        readStore(req.ssh, 'dns', {}),
        readStore(req.ssh, 'mail', {}),
        readStore(req.ssh, 'db', {}),
        readStore(req.ssh, 'firewall', { rules: {}, bans: {} }),
        readStore(req.ssh, 'notifications', {}),
      ]);
      counts.users = Object.keys(users).length;
      counts.webDomains = Object.keys(web).length;
      counts.dnsDomains = Object.keys(dns).length;
      counts.mailDomains = Object.keys(mail).length;
      counts.databases = Object.keys(db).length;
      counts.firewallRules = Object.keys(fw?.rules || {}).length;
      notifications = Object.entries(notif || {})
        .slice(0, 8)
        .map(([id, n]) => ({
          id,
          topic: n.TOPIC || '',
          notice: n.NOTICE || '',
          type: n.TYPE || 'info',
          ack: n.ACK === 'yes',
          date: n.DATE || '',
          time: n.TIME || '',
        }));
    }

    const liveCounts = await sshExec(
      req.ssh,
      `
      U=$(awk -F: '$3>=1000 && $3<65534{c++} END{print c+0}' /etc/passwd)
      W=$(
        for f in /etc/nginx/sites-enabled/* /etc/nginx/conf.d/*.conf /etc/apache2/sites-enabled/*.conf /etc/httpd/conf.d/*.conf; do
          [ -f "$f" ] || continue
          srv=$(grep -m1 -E 'server_name|ServerName' "$f" 2>/dev/null | sed -E 's/.*(server_name|ServerName)[[:space:]]+//; s/;.*//' | awk '{print $1}')
          [ -n "$srv" ] && [ "$srv" != "_" ] && echo "$srv"
        done | sort -u | wc -l
      )
      C=$(crontab -l 2>/dev/null | grep -Ev '^[[:space:]]*(#|$)' | wc -l)
      B=$(ls /var/backups/kucitcp/*.tar.gz 2>/dev/null | wc -l)
      F=0
      if command -v ufw >/dev/null 2>&1; then
        F=$(ufw status numbered 2>/dev/null | grep -cE '^[[:space:]]*\\[[[:space:]]*[0-9]+\\]' || true)
      elif command -v firewall-cmd >/dev/null 2>&1; then
        F=$(firewall-cmd --list-all 2>/dev/null | awk '/ports:|services:/{for(i=2;i<=NF;i++) c++} END{print c+0}')
      elif command -v iptables >/dev/null 2>&1; then
        F=$(iptables -L INPUT -n --line-numbers 2>/dev/null | tail -n +3 | grep -cv '^$' || true)
      fi
      echo "$U|$W|$C|$B|\${F:-0}"
      `,
      { timeoutMs: 8000, useSudo: true }
    ).catch(() => ({ stdout: '0|0|0|0|0' }));
    const [u, w, c, b, f] = liveCounts.stdout.trim().split('|').map(Number);
    if (!caps.hasEngine) {
      counts.users = u || 0;
      counts.webDomains = w || 0;
    } else {
      counts.users = Math.max(counts.users, u || 0);
      counts.webDomains = Math.max(counts.webDomains, w || 0);
    }
    counts.cronJobs = c || 0;
    counts.backups = b || 0;
    counts.firewallRules = f || 0;

    res.json({
      capabilities: caps,
      metrics,
      services,
      counts,
      sysInfo: {
        HOSTNAME: metrics.hostname,
        OS: caps.osName,
        ARCH: caps.arch,
        VERSION: caps.engineVersion || '1.0.0',
      },
      notifications,
    });
  })
);

router.post(
  '/notifications/:id/ack',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (!caps.hasEngine) return res.json({ ok: true });
    const notif = await readStore(req.ssh, 'notifications', {});
    if (notif[req.params.id]) {
      notif[req.params.id].ACK = 'yes';
      await writeStore(req.ssh, 'notifications', notif);
    }
    res.json({ ok: true, message: 'Notification acknowledged' });
  })
);

export default router;
