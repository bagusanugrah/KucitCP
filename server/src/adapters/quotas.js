import { sshExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from './detect.js';
import { readStore } from './kucit-store.js';

const LABELS = {
  WEB_DOMAINS: 'web domains',
  DNS_DOMAINS: 'DNS zones',
  MAIL_DOMAINS: 'mail domains',
  DATABASES: 'databases',
  CRON_JOBS: 'cron jobs',
  BACKUPS: 'backups',
};

/**
 * Enforces numeric package quota limits when Kucit Engine is active.
 * Unlimited / empty / non-numeric values allow unlimited creation.
 */
export async function checkQuota(session, username, resourceKey, currentCount) {
  const caps = await detectCapabilities(session);
  if (!caps.hasEngine) return;
  const users = await readStore(session, 'users', {});
  const userObj = users[username] || users.admin || {};
  const pkgName = userObj.PACKAGE || 'default';
  const pkgs = await readStore(session, 'packages', {});
  const pkg = pkgs[pkgName];
  if (!pkg) return;

  const rawLimit = String(pkg[resourceKey] ?? 'unlimited').trim().toLowerCase();
  if (!rawLimit || rawLimit === 'unlimited' || rawLimit === '∞') return;

  const limit = Number(rawLimit);
  if (!Number.isFinite(limit) || limit < 0) return;

  if (currentCount >= limit) {
    const label = LABELS[resourceKey] || resourceKey;
    throw new Error(
      `Package quota exceeded for "${username}" (${pkgName}): limit is ${limit} ${label} (currently ${currentCount}).`
    );
  }
}

/**
 * Applies kernel disk quota (in MB) when `setquota` is installed and the root
 * filesystem has usrquota enabled. Returns `{ applied, mode }` without failing
 * on cloud/container filesystems that do not mount usrquota.
 */
export async function applyDiskQuota(session, username, rawQuotaMb) {
  if (!username || username === 'root') return { applied: false, mode: 'skipped' };
  const qStr = String(rawQuotaMb ?? 'unlimited').trim().toLowerCase();
  const isUnlimited = !qStr || qStr === 'unlimited' || qStr === '∞' || qStr === '0';
  const mb = isUnlimited ? 0 : Number(qStr);
  if (!Number.isFinite(mb) || mb < 0) return { applied: false, mode: 'invalid' };
  const kb = Math.round(mb * 1024);
  const res = await sshExec(
    session,
    `if command -v setquota >/dev/null 2>&1 && quotaon -p / 2>/dev/null | grep -qi 'is on'; then
       setquota -u ${shellQuote(username)} ${kb} ${kb} 0 0 / && echo KERNEL_OK
     else
       echo SOFT_ONLY
     fi`,
    { useSudo: true }
  ).catch(() => ({ stdout: 'SOFT_ONLY' }));
  if (res.stdout.includes('KERNEL_OK')) return { applied: true, mode: 'kernel' };
  return { applied: false, mode: 'soft' };
}
