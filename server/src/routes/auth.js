import express from 'express';
import {
  createSession,
  destroySession,
  getSession,
  sshPing,
  sshExec,
} from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import {
  listProfilesSafe,
  upsertProfile,
  getProfileById,
  deleteProfileById,
} from '../store/profiles.js';
import { extractToken, requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();

// List locally saved SSH profiles (secrets stripped)
router.get('/profiles', (_req, res) => {
  res.json({ profiles: listProfilesSafe() });
});

// Delete a saved SSH profile
router.delete('/profiles/:id', (req, res) => {
  deleteProfileById(req.params.id);
  res.json({ ok: true, message: 'SSH profile deleted' });
});

// Login via SSH (password or private key, or saved profileId)
router.post(
  '/login',
  wrap(async (req, res) => {
    const body = req.body || {};
    let host = body.host;
    let port = body.port || 22;
    let username = body.username;
    let authType = body.authType || 'password';
    let password = body.password || '';
    let privateKey = body.privateKey || '';
    let passphrase = body.passphrase || '';
    let sudoPassword = body.sudoPassword || '';
    let profileId = body.profileId || null;

    if (profileId) {
      const saved = getProfileById(profileId);
      if (!saved) {
        return res.status(404).json({ error: 'SSH profile not found' });
      }
      host = host || saved.host;
      port = body.port || saved.port;
      username = username || saved.username;
      authType = body.authType || saved.authType;
      password = password || saved.password;
      privateKey = privateKey || saved.privateKey;
      passphrase = passphrase || saved.passphrase;
      sudoPassword = sudoPassword || saved.sudoPassword;
    }

    const session = await createSession({
      host,
      port,
      username,
      authType,
      password,
      privateKey,
      passphrase,
      sudoPassword,
      profileId,
    });

    const capabilities = await detectCapabilities(session, true);

    let savedProfileId = profileId;
    if (body.saveProfile) {
      savedProfileId = upsertProfile({
        id: profileId || undefined,
        label: body.profileLabel || `${username}@${host}`,
        host,
        port,
        username,
        authType,
        password: authType === 'password' ? password : '',
        privateKey: authType === 'key' ? privateKey : '',
        passphrase,
        sudoPassword,
        color: body.color || '#f97316',
      });
      session.profileId = savedProfileId;
    } else if (profileId) {
      upsertProfile({ id: profileId, host, port, username, authType });
    }

    res.json({
      token: session.token,
      session: {
        host: session.host,
        port: session.port,
        username: session.username,
        authType: session.authType,
        isRoot: session.isRoot,
        connectedAt: session.connectedAt,
        profileId: savedProfileId,
      },
      capabilities,
    });
  })
);

// Session status + heartbeat ping
router.get(
  '/session',
  wrap(async (req, res) => {
    const token = extractToken(req);
    const session = getSession(token);
    if (!session) {
      return res.status(401).json({
        error: 'SSH session is inactive or disconnected',
        code: 'SSH_DISCONNECTED',
      });
    }
    const alive = await sshPing(session);
    if (!alive) {
      destroySession(token);
      return res.status(503).json({
        error: 'SSH connection to the server was lost',
        code: 'SSH_DISCONNECTED',
      });
    }
    const capabilities = await detectCapabilities(session, req.query.refresh === '1');
    res.json({
      ok: true,
      session: {
        host: session.host,
        port: session.port,
        username: session.username,
        authType: session.authType,
        isRoot: session.isRoot,
        connectedAt: session.connectedAt,
        profileId: session.profileId,
      },
      capabilities,
    });
  })
);

// Logout and close SSH connection
router.post('/logout', (req, res) => {
  const token = extractToken(req);
  if (token) destroySession(token);
  res.json({ ok: true, message: 'SSH connection closed' });
});

// Check remote install command preview / dry-run
router.post(
  '/engine-check',
  requireAuth,
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh, true);
    const check = await sshExec(
      req.ssh,
      'free -m | awk "/^Mem:/{print $2}"; df -BG / | tail -1 | awk "{print $4}"',
      { timeoutMs: 8000 }
    );
    const lines = check.stdout.trim().split('\n');
    res.json({
      capabilities: caps,
      ramMb: Number(lines[0]) || 0,
      freeDisk: lines[1] || '',
      supported: caps.engineSupportedOs,
    });
  })
);

export default router;
