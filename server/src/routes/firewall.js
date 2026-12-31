import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, appendLog, nowStamp } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

function validateRuleInput({ action = 'ACCEPT', port, protocol = 'TCP', ip = '0.0.0.0/0', comment = '' }) {
  const cleanAction = String(action || 'ACCEPT').toUpperCase();
  if (!['ACCEPT', 'DROP'].includes(cleanAction)) {
    throw new Error('Action must be ACCEPT or DROP');
  }
  const cleanProto = String(protocol || 'TCP').toUpperCase();
  if (!['TCP', 'UDP', 'ICMP'].includes(cleanProto)) {
    throw new Error('Protocol must be TCP, UDP, or ICMP');
  }
  const cleanPort = String(port || '').trim().replace(/\s+/g, '');
  if (cleanProto !== 'ICMP' && !/^[0-9]+([:,][0-9]+)*$/.test(cleanPort)) {
    throw new Error('Invalid port format (use e.g. 8080, 3000:3010, or 80,443)');
  }
  const cleanIp = String(ip || '0.0.0.0/0').trim() || '0.0.0.0/0';
  if (cleanIp !== '0.0.0.0/0' && cleanIp !== 'any' && !/^[0-9a-fA-F.:/]+$/.test(cleanIp)) {
    throw new Error('Invalid IP address or CIDR');
  }
  const cleanComment = String(comment || '').replace(/[^a-zA-Z0-9 ._-]/g, '').trim().slice(0, 60);
  return { cleanAction, cleanProto, cleanPort, cleanIp, cleanComment };
}

function parseUfwLine(line) {
  const m = line.match(/^\[\s*(\d+)\]\s+(.*)$/);
  if (!m) return null;
  const num = m[1];
  let rest = m[2].trim();
  let comment = '';
  const cIdx = rest.indexOf('#');
  if (cIdx >= 0) {
    comment = rest.slice(cIdx + 1).trim();
    rest = rest.slice(0, cIdx).trim();
  }
  const actionMatch = rest.match(/\b(ALLOW|DENY|REJECT|LIMIT)\s+(?:IN|OUT|FWD)?\s*/i);
  const action = actionMatch && /ALLOW|LIMIT/i.test(actionMatch[1]) ? 'ACCEPT' : 'DROP';
  let toPart = rest;
  let fromPart = '0.0.0.0/0';
  if (actionMatch) {
    const idx = actionMatch.index;
    toPart = rest.slice(0, idx).trim();
    fromPart = rest.slice(idx + actionMatch[0].length).trim() || '0.0.0.0/0';
  }
  if (/^Anywhere(\s*\(v6\))?$/i.test(fromPart)) fromPart = '0.0.0.0/0';
  const proto = /\/udp\b|\bUDP\b/i.test(toPart) ? 'UDP' : /icmp/i.test(toPart) ? 'ICMP' : 'TCP';
  const port = toPart.replace(/\s*\(v6\)\s*/gi, '').replace(/\/(tcp|udp)$/i, '').trim() || 'any';
  return { rule: num, ACTION: action, PROTOCOL: proto, PORT: port, IP: fromPart, COMMENT: comment, SUSPENDED: 'no' };
}

function guardActiveSshPort(session, action, proto, port) {
  if (action !== 'DROP' || proto === 'ICMP') return;
  const activePort = String(session.port || 22);
  const list = port.split(',');
  for (const item of list) {
    if (item === activePort) {
      throw new Error(`Refusing to DROP your active SSH port (${activePort}) to prevent lockout.`);
    }
    if (item.includes(':')) {
      const [s, e] = item.split(':').map(Number);
      const p = Number(activePort);
      if (Number.isFinite(s) && Number.isFinite(e) && p >= s && p <= e) {
        throw new Error(`Refusing to DROP port range ${item} covering your active SSH port (${activePort}).`);
      }
    }
  }
}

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
        .map((l) => parseUfwLine(l.trim()))
        .filter(Boolean);
    } else if (caps.hasFirewalld) {
      engine = 'firewalld';
      const r = await sshExec(req.ssh, 'firewall-cmd --list-all 2>/dev/null || true', { useSudo: true });
      const portsLine = r.stdout.split('\n').find((l) => l.trim().startsWith('ports:')) || '';
      const svcsLine = r.stdout.split('\n').find((l) => l.trim().startsWith('services:')) || '';
      const richLines = r.stdout.split('\n').filter((l) => l.trim().startsWith('rule '));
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
        ...richLines.map((rl, i) => {
          const ipM = rl.match(/source address="([^"]+)"/);
          const portM = rl.match(/port port="([^"]+)" protocol="([^"]+)"/);
          const act = /\bdrop\b|\breject\b/i.test(rl) ? 'DROP' : 'ACCEPT';
          return {
            rule: `rich:${rl.trim()}`,
            ACTION: act,
            PROTOCOL: (portM?.[2] || 'TCP').toUpperCase(),
            PORT: portM?.[1] || 'any',
            IP: ipM?.[1] || '0.0.0.0/0',
            COMMENT: `rich rule #${i + 1}`,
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
          const extra = p.slice(5).join(' ');
          const dpt = extra.match(/dpt:([0-9:]+)/);
          const cmt = extra.match(/\/\*\s*([^*]+?)\s*\*\//);
          return {
            rule: p[0],
            ACTION: p[1],
            PROTOCOL: p[2].toUpperCase(),
            IP: p[4] || '0.0.0.0/0',
            PORT: dpt ? dpt[1] : extra || 'any',
            COMMENT: cmt ? cmt[1] : 'iptables',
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
    const { cleanAction, cleanProto, cleanPort, cleanIp, cleanComment } = validateRuleInput(req.body || {});
    guardActiveSshPort(req.ssh, cleanAction, cleanProto, cleanPort);
    const caps = await detectCapabilities(req.ssh);

    if (caps.hasUfw) {
      if (cleanProto === 'ICMP') {
        throw new Error('UFW handles ICMP rules via /etc/ufw/before.rules; use TCP or UDP in UFW mode.');
      }
      const act = cleanAction === 'ACCEPT' ? 'allow' : 'deny';
      const cmtFlag = cleanComment ? ` comment ${shellQuote(cleanComment)}` : '';
      const hasSource = cleanIp && cleanIp !== '0.0.0.0/0' && cleanIp !== 'any';
      const cmd = hasSource
        ? `ufw ${act} from ${shellQuote(cleanIp)} to any port ${shellQuote(cleanPort)} proto ${cleanProto.toLowerCase()}${cmtFlag}`
        : `ufw ${act} ${shellQuote(`${cleanPort}/${cleanProto.toLowerCase()}`)}${cmtFlag}`;
      await mustExec(req.ssh, cmd, { useSudo: true }, 'Failed to add UFW rule');
      await appendLog(req.ssh, req.ssh.username, `Added UFW rule ${cleanAction} ${cleanPort}/${cleanProto} from ${cleanIp}`);
      return res.json({ ok: true, message: `UFW rule ${cleanAction} ${cleanPort}/${cleanProto} (${cleanIp}) added` });
    }

    if (caps.hasFirewalld) {
      const hasSource = cleanIp && cleanIp !== '0.0.0.0/0' && cleanIp !== 'any';
      if (hasSource || cleanAction === 'DROP') {
        const fwAct = cleanAction === 'ACCEPT' ? 'accept' : 'drop';
        const srcClause = hasSource ? ` source address="${cleanIp}"` : '';
        const portClause = cleanProto === 'ICMP' ? ` protocol value="icmp"` : ` port port="${cleanPort.replace(':', '-')}" protocol="${cleanProto.toLowerCase()}"`;
        const rich = `rule family="ipv4"${srcClause}${portClause} ${fwAct}`;
        await mustExec(
          req.ssh,
          `firewall-cmd --permanent --add-rich-rule=${shellQuote(rich)} && firewall-cmd --reload`,
          { useSudo: true },
          'Failed to add firewalld rich rule'
        );
        return res.json({ ok: true, message: `firewalld rule added (${cleanAction} ${cleanPort}/${cleanProto} from ${cleanIp})` });
      }
      await mustExec(
        req.ssh,
        `firewall-cmd --permanent --add-port=${shellQuote(`${cleanPort.replace(':', '-')}/${cleanProto.toLowerCase()}`)} && firewall-cmd --reload`,
        { useSudo: true },
        'Failed to open port in firewalld'
      );
      return res.json({ ok: true, message: `Port ${cleanPort}/${cleanProto} opened in firewalld` });
    }

    if (caps.hasIptables) {
      const srcFlag = cleanIp && cleanIp !== '0.0.0.0/0' && cleanIp !== 'any' ? ` -s ${shellQuote(cleanIp)}` : '';
      const portFlag = cleanProto === 'ICMP' ? '' : ` --dport ${shellQuote(cleanPort)}`;
      const cmtFlag = cleanComment ? ` -m comment --comment ${shellQuote(cleanComment)}` : '';
      const cmd = `iptables -I INPUT -p ${cleanProto.toLowerCase()}${srcFlag}${portFlag}${cmtFlag} -j ${cleanAction}`;
      await mustExec(req.ssh, cmd, { useSudo: true }, 'Failed to add iptables rule');
      return res.json({ ok: true, message: `iptables rule added (${cleanAction} ${cleanPort}/${cleanProto})` });
    }

    throw new Error('No supported firewall engine (ufw/firewalld/iptables) is active on this server');
  })
);

router.delete(
  '/rules/:rule',
  wrap(async (req, res) => {
    const ruleId = String(req.params.rule || '');
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasUfw) {
      if (!/^\d+$/.test(ruleId)) throw new Error('Invalid UFW rule number');
      await mustExec(req.ssh, `yes | ufw delete ${shellQuote(ruleId)}`, { useSudo: true }, 'Failed to delete UFW rule');
      return res.json({ ok: true, message: `UFW rule #${ruleId} deleted` });
    }
    if (caps.hasFirewalld) {
      if (ruleId.startsWith('rich:')) {
        const rich = ruleId.slice(5);
        await mustExec(
          req.ssh,
          `firewall-cmd --permanent --remove-rich-rule=${shellQuote(rich)} && firewall-cmd --reload`,
          { useSudo: true },
          'Failed to remove firewalld rich rule'
        );
        return res.json({ ok: true, message: 'firewalld rich rule deleted' });
      }
      await mustExec(
        req.ssh,
        `firewall-cmd --permanent --remove-port=${shellQuote(ruleId)} && firewall-cmd --reload`,
        { useSudo: true },
        'Failed to close port in firewalld'
      );
      return res.json({ ok: true, message: 'Firewalld port closed' });
    }
    if (caps.hasIptables) {
      if (!/^\d+$/.test(ruleId)) throw new Error('Invalid iptables rule number');
      await mustExec(req.ssh, `iptables -D INPUT ${shellQuote(ruleId)}`, { useSudo: true }, 'Failed to delete iptables rule');
      return res.json({ ok: true, message: `iptables rule #${ruleId} deleted` });
    }
    throw new Error('Firewall engine is not supported');
  })
);

router.post(
  '/bans',
  wrap(async (req, res) => {
    const { ip, chain = 'sshd' } = req.body || {};
    if (!ip || !/^[0-9a-fA-F.:/]+$/.test(String(ip).trim())) throw new Error('Valid IP address is required');
    const cleanIp = String(ip).trim();
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasFail2ban) {
      await mustExec(req.ssh, `fail2ban-client set ${shellQuote(chain.toLowerCase())} banip ${shellQuote(cleanIp)}`, { useSudo: true }, 'Failed to ban IP via fail2ban');
    } else if (caps.hasUfw) {
      await mustExec(req.ssh, `ufw deny from ${shellQuote(cleanIp)}`, { useSudo: true }, 'Failed to block IP via UFW');
    } else {
      await mustExec(req.ssh, `iptables -I INPUT -s ${shellQuote(cleanIp)} -j DROP`, { useSudo: true }, 'Failed to block IP via iptables');
    }
    const store = await readStore(req.ssh, 'firewall', { bans: {} });
    store.bans = store.bans || {};
    store.bans[cleanIp] = { CHAIN: chain, ...nowStamp() };
    await writeStore(req.ssh, 'firewall', store);
    res.json({ ok: true, message: `IP ${cleanIp} blocked successfully (${chain})` });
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
