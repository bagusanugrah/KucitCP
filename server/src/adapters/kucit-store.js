import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';

export const KUCIT_DIR = '/usr/local/kucit';
export const KUCIT_DATA = `${KUCIT_DIR}/data`;
export const KUCIT_CONF = `${KUCIT_DIR}/engine.conf`;
export const KUCIT_LOG = '/var/log/kucit/system.log';

function validateName(name) {
  if (!/^[a-z0-9_-]+$/i.test(name)) {
    throw new Error(`Invalid store name: ${name}`);
  }
}

export async function readStore(session, name, fallback = {}) {
  validateName(name);
  const file = `${KUCIT_DATA}/${name}.json`;
  const r = await sshExec(session, `cat ${shellQuote(file)} 2>/dev/null || true`, { useSudo: true });
  const raw = String(r.stdout || '').trim();
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export async function writeStore(session, name, data) {
  validateName(name);
  const file = `${KUCIT_DATA}/${name}.json`;
  const json = JSON.stringify(data, null, 2) + '\n';
  await mustExec(
    session,
    `mkdir -p ${shellQuote(KUCIT_DATA)} && chmod 700 ${shellQuote(KUCIT_DATA)} && tee ${shellQuote(file)} > /dev/null && chmod 600 ${shellQuote(file)}`,
    { useSudo: true, stdinData: json },
    `Failed to save store ${name}`
  );
  return data;
}

export async function readEngineConf(session) {
  const r = await sshExec(session, `cat ${shellQuote(KUCIT_CONF)} 2>/dev/null || true`, { useSudo: true });
  const out = {};
  for (const line of String(r.stdout || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) out[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return out;
}

export async function writeEngineConf(session, conf) {
  const text = Object.entries(conf)
    .map(([k, v]) => `${k}=${String(v ?? '').replace(/\n/g, ' ')}`)
    .join('\n') + '\n';
  await mustExec(
    session,
    `mkdir -p ${shellQuote(KUCIT_DIR)} && tee ${shellQuote(KUCIT_CONF)} > /dev/null`,
    { useSudo: true, stdinData: text },
    'Failed to save engine.conf'
  );
}

export async function appendLog(session, user, message) {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const time = now.toTimeString().slice(0, 8);
  try {
    const logs = await readStore(session, 'logs', []);
    const arr = Array.isArray(logs) ? logs : [];
    arr.unshift({
      id: String(Date.now()),
      USER: user || session.username || 'admin',
      MESSAGE: String(message || ''),
      DATE: date,
      TIME: time,
    });
    await writeStore(session, 'logs', arr.slice(0, 300));
    await sshExec(
      session,
      `mkdir -p /var/log/kucit && printf '%s\\n' ${shellQuote(`[${date} ${time}] [${user || 'admin'}] ${message}`)} >> ${shellQuote(KUCIT_LOG)}`,
      { useSudo: true }
    );
  } catch {
    // Non-fatal audit logging
  }
}

export function nowStamp() {
  const now = new Date();
  return {
    DATE: now.toISOString().slice(0, 10),
    TIME: now.toTimeString().slice(0, 8),
  };
}

export function safeDomain(raw) {
  const d = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9.-]/g, '');
  if (!d || !d.includes('.') || d.startsWith('.') || d.endsWith('.')) {
    throw new Error(`Invalid domain name: ${raw}`);
  }
  return d;
}

export function safeIdent(raw, label = 'Identifier') {
  const s = String(raw || '').trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(s)) {
    throw new Error(`${label} is invalid: only letters, numbers, dots, dashes, and underscores are allowed`);
  }
  return s;
}
