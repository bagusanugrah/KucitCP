import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CONFIG_DIR = process.env.KUCITCP_DATA_DIR || path.join(os.homedir(), '.kucitcp');
const SECRET_FILE = path.join(CONFIG_DIR, 'secret');
const PROFILES_FILE = path.join(CONFIG_DIR, 'profiles.enc');

function ensureDir() {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
}

function getKey() {
  ensureDir();
  if (fs.existsSync(SECRET_FILE)) {
    const hex = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(hex)) {
      return Buffer.from(hex, 'hex');
    }
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(SECRET_FILE, key.toString('hex'), { mode: 0o600 });
  return key;
}

function encrypt(data) {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  });
}

function decrypt(payload) {
  const key = getKey();
  const { iv, tag, data } = JSON.parse(payload);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(data, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8'));
}

export function loadProfilesRaw() {
  ensureDir();
  if (!fs.existsSync(PROFILES_FILE)) return [];
  try {
    return decrypt(fs.readFileSync(PROFILES_FILE, 'utf8'));
  } catch {
    return [];
  }
}

export function saveProfilesRaw(profiles) {
  ensureDir();
  fs.writeFileSync(PROFILES_FILE, encrypt(profiles), { mode: 0o600 });
}

export function listProfilesSafe() {
  return loadProfilesRaw().map((p) => ({
    id: p.id,
    label: p.label,
    host: p.host,
    port: p.port,
    username: p.username,
    authType: p.authType,
    hasSecret: Boolean(p.password || p.privateKey),
    hasPassphrase: Boolean(p.passphrase),
    hasSudoPassword: Boolean(p.sudoPassword),
    color: p.color || '#f97316',
    lastConnected: p.lastConnected || null,
  }));
}

export function upsertProfile(profile) {
  const list = loadProfilesRaw();
  const id = profile.id || crypto.randomUUID();
  const existingIdx = list.findIndex((x) => x.id === id);
  const record = {
    id,
    label: profile.label || `${profile.username}@${profile.host}`,
    host: profile.host,
    port: Number(profile.port) || 22,
    username: profile.username,
    authType: profile.authType || 'password',
    password: profile.password ?? (existingIdx >= 0 ? list[existingIdx].password : ''),
    privateKey: profile.privateKey ?? (existingIdx >= 0 ? list[existingIdx].privateKey : ''),
    passphrase: profile.passphrase ?? (existingIdx >= 0 ? list[existingIdx].passphrase : ''),
    sudoPassword: profile.sudoPassword ?? (existingIdx >= 0 ? list[existingIdx].sudoPassword : ''),
    color: profile.color || (existingIdx >= 0 ? list[existingIdx].color : '#f97316'),
    lastConnected: new Date().toISOString(),
  };
  if (existingIdx >= 0) {
    list[existingIdx] = record;
  } else {
    list.unshift(record);
  }
  saveProfilesRaw(list);
  return id;
}

export function getProfileById(id) {
  return loadProfilesRaw().find((p) => p.id === id) || null;
}

export function deleteProfileById(id) {
  const list = loadProfilesRaw().filter((p) => p.id !== id);
  saveProfilesRaw(list);
  return true;
}

export function getConfigDir() {
  ensureDir();
  return CONFIG_DIR;
}
