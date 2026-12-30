import { getSession, SshDisconnectError } from '../ssh/pool.js';

export function extractToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  if (req.headers['x-kucit-token']) return String(req.headers['x-kucit-token']).trim();
  if (req.query?.token) return String(req.query.token).trim();
  return '';
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  const session = getSession(token);
  if (!session) {
    return res.status(401).json({
      error: 'SSH session is inactive or disconnected. Please log in again.',
      code: 'SSH_DISCONNECTED',
    });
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
