import express from 'express';
import { sshExec, mustExec, shellQuote } from '../ssh/pool.js';
import { detectCapabilities } from '../adapters/detect.js';
import { readStore, writeStore, nowStamp } from '../adapters/kucit-store.js';
import { requireAuth, wrap } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get(
  '/',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    const meta = caps.hasEngine ? await readStore(req.ssh, 'db', {}) : {};
    const dbs = [];
    if (caps.hasMysql) {
      const r = await sshExec(
        req.ssh,
        `mysql -N -e "SHOW DATABASES;" 2>/dev/null || mariadb -N -e "SHOW DATABASES;" 2>/dev/null || true`,
        { useSudo: true }
      );
      r.stdout
        .trim()
        .split('\n')
        .filter((x) => x && !['information_schema', 'performance_schema', 'sys', 'mysql'].includes(x))
        .forEach((name) => {
          const m = meta[name] || {};
          dbs.push({
            database: name,
            DBUSER: m.DBUSER || '-',
            HOST: m.HOST || 'localhost',
            TYPE: 'mysql',
            CHARSET: m.CHARSET || 'utf8mb4',
            U_DISK: '-',
            SUSPENDED: 'no',
          });
        });
    }
    if (caps.hasPgsql) {
      const r = await sshExec(
        req.ssh,
        `su - postgres -c "psql -Atc 'SELECT datname FROM pg_database WHERE NOT datistemplate;'" 2>/dev/null || true`,
        { useSudo: true }
      );
      r.stdout
        .trim()
        .split('\n')
        .filter(Boolean)
        .forEach((name) => {
          const m = meta[name] || {};
          dbs.push({
            database: name,
            DBUSER: m.DBUSER || 'postgres',
            HOST: m.HOST || 'localhost',
            TYPE: 'pgsql',
            CHARSET: m.CHARSET || 'UTF8',
            U_DISK: '-',
            SUSPENDED: 'no',
          });
        });
    }
    res.json({ mode: caps.hasEngine ? 'kucit' : 'linux', databases: dbs });
  })
);

router.get(
  '/meta',
  wrap(async (req, res) => {
    const caps = await detectCapabilities(req.ssh);
    const types = [];
    if (caps.hasMysql) types.push('mysql');
    if (caps.hasPgsql) types.push('pgsql');
    res.json({ types: types.length ? types : ['mysql'], hosts: ['localhost'] });
  })
);

router.get(
  '/:database',
  wrap(async (req, res) => {
    const name = req.params.database.replace(/[^a-zA-Z0-9_]/g, '');
    const meta = await readStore(req.ssh, 'db', {});
    res.json({
      database: {
        database: name,
        DBUSER: meta[name]?.DBUSER || '',
        HOST: meta[name]?.HOST || 'localhost',
        TYPE: meta[name]?.TYPE || 'mysql',
        CHARSET: meta[name]?.CHARSET || 'utf8mb4',
      },
    });
  })
);

router.post(
  '/',
  wrap(async (req, res) => {
    const {
      database,
      dbuser,
      dbpass,
      type = 'mysql',
      host = 'localhost',
      charset = 'utf8mb4',
    } = req.body || {};
    if (!database || !dbuser || !dbpass) {
      throw new Error('Database name, DB user, and password are required');
    }
    const safeDb = database.replace(/[^a-zA-Z0-9_]/g, '');
    const safeUser = dbuser.replace(/[^a-zA-Z0-9_]/g, '');
    if (!safeDb || !safeUser) throw new Error('Database/user names may only contain letters, numbers, and underscores');

    if (type === 'pgsql') {
      const sql = `CREATE USER "${safeUser}" WITH PASSWORD '${dbpass.replace(/'/g, "''")}'; CREATE DATABASE "${safeDb}" OWNER "${safeUser}";`;
      await mustExec(req.ssh, `su - postgres -c psql`, { useSudo: true, stdinData: sql + '\n' }, 'Failed to create PostgreSQL database');
    } else {
      const sql = `CREATE DATABASE \`${safeDb}\` CHARACTER SET ${charset}; CREATE USER IF NOT EXISTS '${safeUser}'@'${host}' IDENTIFIED BY '${dbpass.replace(/'/g, "\\'")}'; GRANT ALL PRIVILEGES ON \`${safeDb}\`.* TO '${safeUser}'@'${host}'; FLUSH PRIVILEGES;`;
      await mustExec(req.ssh, `mysql`, { useSudo: true, stdinData: sql + '\n' }, 'Failed to create MySQL database');
    }
    const caps = await detectCapabilities(req.ssh);
    if (caps.hasEngine) {
      const meta = await readStore(req.ssh, 'db', {});
      meta[safeDb] = { DBUSER: safeUser, HOST: host, TYPE: type, CHARSET: charset, ...nowStamp() };
      await writeStore(req.ssh, 'db', meta);
    }
    res.json({ ok: true, message: `Database ${safeDb} created successfully` });
  })
);

router.put(
  '/:database',
  wrap(async (req, res) => {
    const safeDb = req.params.database.replace(/[^a-zA-Z0-9_]/g, '');
    const { dbuser, dbpass } = req.body || {};
    const meta = await readStore(req.ssh, 'db', {});
    const targetUser = (dbuser || meta[safeDb]?.DBUSER || '').replace(/[^a-zA-Z0-9_]/g, '');
    const targetType = meta[safeDb]?.TYPE || 'mysql';
    const targetHost = meta[safeDb]?.HOST || 'localhost';
    if (dbpass && targetUser) {
      if (targetType === 'pgsql') {
        const sql = `ALTER USER "${targetUser}" WITH PASSWORD '${dbpass.replace(/'/g, "''")}';`;
        await mustExec(req.ssh, `su - postgres -c psql`, { useSudo: true, stdinData: sql + '\n' }, 'Failed to update PostgreSQL password');
      } else {
        const sql = `ALTER USER '${targetUser}'@'${targetHost}' IDENTIFIED BY '${dbpass.replace(/'/g, "\\'")}'; FLUSH PRIVILEGES;`;
        await mustExec(req.ssh, `mysql`, { useSudo: true, stdinData: sql + '\n' }, 'Failed to update MySQL password');
      }
    }
    meta[safeDb] = { ...(meta[safeDb] || {}), DBUSER: targetUser, HOST: targetHost, TYPE: targetType };
    await writeStore(req.ssh, 'db', meta);
    res.json({ ok: true, message: `Database ${safeDb} updated successfully` });
  })
);

router.delete(
  '/:database',
  wrap(async (req, res) => {
    const safeDb = req.params.database.replace(/[^a-zA-Z0-9_]/g, '');
    const caps = await detectCapabilities(req.ssh);
    const meta = caps.hasEngine ? await readStore(req.ssh, 'db', {}) : {};
    if (meta[safeDb]?.TYPE === 'pgsql') {
      await mustExec(req.ssh, `su - postgres -c psql`, { useSudo: true, stdinData: `DROP DATABASE IF EXISTS "${safeDb}";\n` }, 'Failed to delete PostgreSQL database');
    } else {
      await mustExec(req.ssh, `mysql -e ${shellQuote(`DROP DATABASE IF EXISTS \`${safeDb}\`;`)}`, { useSudo: true }, 'Failed to delete database');
    }
    if (caps.hasEngine) {
      delete meta[safeDb];
      await writeStore(req.ssh, 'db', meta);
    }
    res.json({ ok: true, message: `Database ${safeDb} deleted` });
  })
);

export default router;
