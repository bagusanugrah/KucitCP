import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import usersRoutes from './routes/users.js';
import webRoutes from './routes/web.js';
import dnsRoutes from './routes/dns.js';
import mailRoutes from './routes/mail.js';
import dbRoutes from './routes/db.js';
import cronRoutes from './routes/cron.js';
import backupsRoutes from './routes/backups.js';
import firewallRoutes from './routes/firewall.js';
import filesRoutes from './routes/files.js';
import serverRoutes from './routes/server.js';
import { attachTerminalWs } from './ws/terminal.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.KUCITCP_PORT || process.env.PORT || 47831);
const HOST = process.env.KUCITCP_HOST || '127.0.0.1';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'KucitCP',
    version: '1.0.2',
    port: PORT,
    uptime: process.uptime(),
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/web', webRoutes);
app.use('/api/dns', dnsRoutes);
app.use('/api/mail', mailRoutes);
app.use('/api/db', dbRoutes);
app.use('/api/cron', cronRoutes);
app.use('/api/backups', backupsRoutes);
app.use('/api/firewall', firewallRoutes);
app.use('/api/files', filesRoutes);
app.use('/api/server', serverRoutes);

// Serve built React frontend
const distDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/ws/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const server = http.createServer(app);
attachTerminalWs(server);

server.listen(PORT, HOST, () => {
  console.log(`\n  🚀 KucitCP running at http://${HOST}:${PORT}\n`);
});

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
  server.close(() => process.exit(0));
});
