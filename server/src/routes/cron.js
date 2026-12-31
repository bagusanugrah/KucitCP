import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { checkQuota } from '../adapters/quotas.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  wrap(async (req, res) => {
    const r = await sshExec(req.ssh, 'crontab -l 2>/dev/null || true');
    const jobs = r.stdout
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
      .map((line, idx) => {
        const parts = line.split(/\s+/);
        return {
          job: String(idx + 1),
          MIN: parts[0] || '*',
          HOUR: parts[1] || '*',
          DAY: parts[2] || '*',
          MONTH: parts[3] || '*',
          WDAY: parts[4] || '*',
          CMD: parts.slice(5).join(' '),
          SUSPENDED: 'no',
        };
      });
    res.json({ mode: 'kucit', jobs });
  })
);

router.get(
  '/:job',
  wrap(async (req, res) => {
    const r = await sshExec(req.ssh, 'crontab -l 2>/dev/null || true');
    const lines = r.stdout.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    const idx = Number(req.params.job) - 1;
    if (!lines[idx]) throw new Error('Cron job not found');
    const parts = lines[idx].split(/\s+/);
    res.json({
      job: {
        job: req.params.job,
        MIN: parts[0],
        HOUR: parts[1],
        DAY: parts[2],
        MONTH: parts[3],
        WDAY: parts[4],
        CMD: parts.slice(5).join(' '),
      },
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const { min = '*', hour = '*', day = '*', month = '*', wday = '*', cmd } = req.body || {};
    if (!cmd?.trim()) throw new Error('Cron command is required');
    const existingRes = await sshExec(req.ssh, 'crontab -l 2>/dev/null || true');
    const existingCount = existingRes.stdout.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).length;
    await checkQuota(req.ssh, req.body?.user || req.ssh.username, 'CRON_JOBS', existingCount);
    const line = `${min} ${hour} ${day} ${month} ${wday} ${cmd.trim()}`;
    await mustExec(req.ssh, `(crontab -l 2>/dev/null; echo ${shellQuote(line)}) | crontab -`, {}, 'Failed to add cron job');
    res.json({ ok: true, message: 'Cron job added successfully' });
  })
);

router.put(
  '/:job',
  wrap(async (req, res) => {
    const { min = '*', hour = '*', day = '*', month = '*', wday = '*', cmd } = req.body || {};
    if (!cmd?.trim()) throw new Error('Cron command is required');
    const r = await sshExec(req.ssh, 'crontab -l 2>/dev/null || true');
    const lines = r.stdout.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    const idx = Number(req.params.job) - 1;
    if (idx < 0 || idx >= lines.length) throw new Error('Cron job not found');
    lines[idx] = `${min} ${hour} ${day} ${month} ${wday} ${cmd.trim()}`;
    await mustExec(req.ssh, 'crontab -', { stdinData: lines.join('\n') + '\n' }, 'Failed to update cron job');
    res.json({ ok: true, message: 'Cron job updated' });
  })
);

router.delete(
  '/:job',
  wrap(async (req, res) => {
    const r = await sshExec(req.ssh, 'crontab -l 2>/dev/null || true');
    const lines = r.stdout.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    const idx = Number(req.params.job) - 1;
    if (idx < 0 || idx >= lines.length) throw new Error('Cron job not found');
    lines.splice(idx, 1);
    await mustExec(req.ssh, 'crontab -', { stdinData: lines.join('\n') + (lines.length ? '\n' : '') }, 'Failed to delete cron job');
    res.json({ ok: true, message: 'Cron job deleted' });
  })
);

export default router;
