import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, nowStamp } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    let engine = 'none';
    let rules = [];
    if (caps.hasUfw) {
      engine = 'ufw';
      const r = await sshExec(req.ssh, 'ufw status numbered 2>/dev/null || true', { useSudo: true });
      rules = r.stdout
        .split('\n')
        .filter((l) => /^\[\s*\d+\]/.test(l.trim()))
        .map((line) => {
          const m = line.match(/^\[\s*(\d+)\]\s+(.*)$/);
          return {
            rule: m ? m[1] : line,
            ACTION: /ALLOW/i.test(line) ? 'ACCEPT' : 'DROP',
            PROTOCOL: /UDP/i.test(line) ? 'UDP' : 'TCP',
            PORT: m ? m[2] : line,
            IP: '0.0.0.0/0',
            COMMENT: 'ufw',
            SUSPENDED: 'no',
          };
        });
    } else if (caps.hasFirewalld) {
      engine = 'firewalld';
      const r = await sshExec(req.ssh, 'firewall-cmd --list-all 2>/dev/null || true', { useSudo: true });
      const portsLine = r.stdout.split('\n').find((l) => l.trim().startsWith('ports:')) || '';
      const svcsLine = r.stdout.split('\n').find((l) => l.trim().startsWith('services:')) || '';
      const ports = portsLine.replace(/.*ports:\s*/, '').trim().split(/\s+/).filter(Boolean);
      const svcs = svcsLine.replace(/.*services:\s*/, '').trim().split(/\s+/).filter(Boolean);
      rules = [
        ...svcs.map((s, i) => ({
          rule: `svc-${i + 1}`,
          ACTION: 'ACCEPT',
          PROTOCOL: 'SERVICE',
          PORT: s,
          IP: '0.0.0.0/0',
          COMMENT: 'firewalld service',
          SUSPENDED: 'no',
        })),
        ...ports.map((p, i) => {
          const [port, proto = 'tcp'] = p.split('/');
          return {
            rule: p,
            ACTION: 'ACCEPT',
            PROTOCOL: proto.toUpperCase(),
            PORT: port,
            IP: '0.0.0.0/0',
            COMMENT: `firewalld port #${i + 1}`,
            SUSPENDED: 'no',
          };
        }),
      ];
    } else if (caps.hasIptables) {
      engine = 'iptables';
      const r = await sshExec(req.ssh, 'iptables -L INPUT -n --line-numbers 2>/dev/null || true', { useSudo: true });
      rules = r.stdout
        .split('\n')
        .slice(2)
        .filter(Boolean)
        .map((line) => {
          const p = line.trim().split(/\s+/);
          return {
            rule: p[0],
            ACTION: p[1],
            PROTOCOL: p[2],
            IP: p[4],
            PORT: p.slice(5).join(' '),
            COMMENT: 'iptables',
            SUSPENDED: 'no',
          };
        });
    }
    const fwStore = caps.hasEngine ? await readStore(req.ssh, 'firewall', { bans: {} }) : { bans: {} };
    const bans = Object.entries(fwStore.bans || {}).map(([ip, b]) => ({ ip, ...b }));
    res.json({ mode: caps.hasEngine ? 'kucit' : 'linux', engine, rules, ipv6Rules: [], bans, ipsets: [] });
  })
);

router.post(
  '/rules',
  wrap(async (req, res) => {
    const { action = 'ACCEPT', port, protocol = 'TCP' } = req.body || {};
    if (!port) throw new Error('Port is required');
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasUfw) {
      const act = action === 'ACCEPT' ? 'allow' : 'deny';
      await mustExec(req.ssh, `ufw ${act} ${shellQuote(`${port}/${protocol.toLowerCase()}`)}`, { useSudo: true }, 'Failed to add UFW rule');
      return res.json({ ok: true, message: `UFW rule ${port}/${protocol} added` });
    }
    if (caps.hasFirewalld) {
      await mustExec(
        req.ssh,
        `firewall-cmd --permanent --add-port=${shellQuote(`${port}/${protocol.toLowerCase()}`)} && firewall-cmd --reload`,
        { useSudo: true },
        'Failed to open port in firewalld'
      );
      return res.json({ ok: true, message: `Port ${port}/${protocol} opened in firewalld` });
    }
    throw new Error('No supported firewall engine (ufw/firewalld) is active on this server');
  })
);

router.delete(
  '/rules/:rule',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasUfw) {
      await mustExec(req.ssh, `yes | ufw delete ${shellQuote(req.params.rule)}`, { useSudo: true }, 'Failed to delete UFW rule');
      return res.json({ ok: true, message: 'UFW rule deleted' });
    }
    if (caps.hasFirewalld) {
      await mustExec(
        req.ssh,
        `firewall-cmd --permanent --remove-port=${shellQuote(req.params.rule)} && firewall-cmd --reload`,
        { useSudo: true },
        'Failed to close port in firewalld'
      );
      return res.json({ ok: true, message: 'Firewalld port closed' });
    }
    throw new Error('Firewall engine is not supported');
  })
);

router.post(
  '/bans',
  wrap(async (req, res) => {
    const { ip, chain = 'sshd' } = req.body || {};
    if (!ip) throw new Error('IP address is required');
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasFail2ban) {
      await mustExec(req.ssh, `fail2ban-client set ${shellQuote(chain.toLowerCase())} banip ${shellQuote(ip)}`, { useSudo: true }, 'Failed to ban IP via fail2ban');
    } else if (caps.hasUfw) {
      await mustExec(req.ssh, `ufw deny from ${shellQuote(ip)}`, { useSudo: true }, 'Failed to block IP via UFW');
    } else {
      await mustExec(req.ssh, `iptables -I INPUT -s ${shellQuote(ip)} -j DROP`, { useSudo: true }, 'Failed to block IP via iptables');
    }
    const store = await readStore(req.ssh, 'firewall', { bans: {} });
    store.bans = store.bans || {};
    store.bans[ip] = { CHAIN: chain, ...nowStamp() };
    await writeStore(req.ssh, 'firewall', store);
    res.json({ ok: true, message: `IP ${ip} blocked successfully (${chain})` });
  })
);

router.delete(
  '/bans/:ip',
  wrap(async (req, res) => {
    const ip = req.params.ip;
    const chain = req.query.chain || 'sshd';
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasFail2ban) {
      await sshExec(req.ssh, `fail2ban-client set ${shellQuote(chain.toLowerCase())} unbanip ${shellQuote(ip)}`, { useSudo: true });
    }
    if (caps.hasUfw) {
      await sshExec(req.ssh, `ufw delete deny from ${shellQuote(ip)}`, { useSudo: true });
    }
    if (caps.hasIptables) {
      await sshExec(req.ssh, `iptables -D INPUT -s ${shellQuote(ip)} -j DROP 2>/dev/null || true`, { useSudo: true });
    }
    const store = await readStore(req.ssh, 'firewall', { bans: {} });
    delete (store.bans || {})[ip];
    await writeStore(req.ssh, 'firewall', store);
    res.json({ ok: true, message: `Removed ban for IP ${ip}` });
  })
);

export default router;
