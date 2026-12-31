import crypto from 'node:crypto';
import { getSession, SshDisconnectError } from '../ssh/pool.js';
import { readStore, writeStore } from '../adapters/kucit-store.js';

export function hashApiSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyApiSecret(secret, storedHash) {
  if (!storedHash || !String(storedHash).startsWith('scrypt:')) return false;
  const [, salt, hex] = String(storedHash).split(':');
  if (!salt || !hex) return false;
  try {
    const expected = Buffer.from(hex, 'hex');
    const actual = crypto.scryptSync(String(secret), salt, expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function extractApiKey(req) {
  const idHeader = req.headers['x-kucit-access-key'];
  const secretHeader = req.headers['x-kucit-secret-key'];
  if (idHeader && secretHeader) {
    return { keyId: String(idHeader).trim(), secret: String(secretHeader).trim() };
  }
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Basic ')) {
    const decoded = Buffer.from(auth.slice(6).trim(), 'base64').toString('utf8');
    const idx = decoded.indexOf(':');
    if (idx > 0) {
      return { keyId: decoded.slice(0, idx).trim(), secret: decoded.slice(idx + 1).trim() };
    }
  }
  return null;
}

export function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  if (req.headers['x-kucit-token']) return String(req.headers['x-kucit-token']).trim();
  if (req.query?.token) return String(req.query.token).trim();
  return '';
}

export async function requireAuth(req, res, next) {
  const token = extractToken(req);
  const session = getSession(token);
  if (!session) {
    return res.status(401).json({
      error: 'SSH session is inactive or disconnected. Please log in again.',
      code: 'SSH_DISCONNECTED',
    });
  }
  const apiKey = extractApiKey(req);
  if (apiKey) {
    try {
      const store = await readStore(session, 'access-keys', {});
      const entry = store[apiKey.keyId];
      if (!entry || !entry.SECRET_HASH || !verifyApiSecret(apiKey.secret, entry.SECRET_HASH)) {
        return res.status(401).json({
          error: 'Invalid API access key or secret.',
          code: 'INVALID_API_KEY',
        });
      }
      const perm = String(entry.PERMISSIONS || 'user').toLowerCase();
      const isVerifyEndpoint = req.baseUrl === '/api/auth' && req.path === '/verify-key';
      if (perm === 'read-only' && !isVerifyEndpoint && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return res.status(403).json({
          error: `API key "${apiKey.keyId}" has read-only permissions.`,
          code: 'API_KEY_FORBIDDEN',
        });
      }
      entry.LAST_USED = new Date().toISOString();
      await writeStore(session, 'access-keys', store).catch(() => {});
      req.apiKey = { id: apiKey.keyId, user: entry.USER, permissions: entry.PERMISSIONS };
    } catch (err) {
      return handleRouteError(res, err);
    }
  }
  req.ssh = session;
  req.token = token;
  next();
}

export function handleRouteError(res, err) {
  if (err instanceof SshDisconnectError || err?.code === 'SSH_DISCONNECTED') {
    return res.status(503).json({
      error: err.message || 'SSH connection to the server was lost.',
      code: 'SSH_DISCONNECTED',
    });
  }
  const msg = err?.message || 'A server error occurred';
  if (/Not connected|Channel open failure|Connection lost|ECONNRESET|socket hang up/i.test(msg)) {
    return res.status(503).json({
      error: 'SSH connection to the server was lost.',
      code: 'SSH_DISCONNECTED',
    });
  }
  return res.status(400).json({
    error: msg,
    code: err?.code || 'SERVER_ERROR',
  });
}

export function wrap(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (err) {
      handleRouteError(res, err);
    }
  };
}
