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
