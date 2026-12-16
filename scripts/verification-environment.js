import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';

const secret = () => randomBytes(32).toString('hex');

export async function until(label, check, timeout = 15_000) {
  const end = Date.now() + timeout;
  let lastError;
  while (Date.now() < end) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await sleep(100);
  }
  throw new Error(`Timed out: ${label}`, { cause: lastError });
}

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server.address().port;
}

async function findPorts(count) {
  const servers = Array.from({ length: count }, () => createServer());
  const ports = await Promise.all(servers.map(listen));
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  return ports;
}

export async function verificationEnvironment() {
  const directory = mkdtempSync(join(tmpdir(), 'branches-verification-'));
  const name = `branches-verify-${randomBytes(6).toString('hex')}`;
  const password = secret();
  const tokens = { A: secret(), B: secret() };
  const services = new Map();
  const logs = [];
  let pool;
  let proxy;
  let containerStarted = false;

  function docker(...args) {
    return execFileSync('docker', args, { encoding: 'utf8' }).trim();
  }

  function run(file, profile, env) {
    execFileSync(process.execPath, [file, profile], { env: { ...process.env, ...env }, stdio: 'inherit' });
  }

  function start(service, args, env) {
    const child = spawn(process.execPath, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (data) => {
        logs.push(`[${service}] ${data.toString().trim()}`);
        if (logs.length > 30) logs.shift();
      });
    }
    services.set(service, child);
  }

  async function stop(service) {
    const child = services.get(service);
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    const timer = setTimeout(() => child.kill('SIGKILL'), 3500);
    try {
      await exited;
    } finally {
      clearTimeout(timer);
    }
  }

  async function close() {
    await Promise.all([...services.keys()].map(stop));
    proxy?.closeAllConnections();
    if (proxy?.listening) await new Promise((resolve) => proxy.close(resolve));
    await pool?.end();
    if (containerStarted) docker('rm', '-f', '-v', name);
    rmSync(directory, { recursive: true, force: true });
  }

  try {
    const [port, centralPort, aPort, bPort] = await findPorts(4);
    docker('run', '-d', '--name', name, '-e', `POSTGRES_PASSWORD=${password}`, '-e', 'POSTGRES_USER=rental',
      '-e', 'POSTGRES_DB=company_reporting', '-p', `127.0.0.1:${port}:5432`, 'postgres:15-alpine');
    containerStarted = true;
    const DATABASE_URL = `postgresql://rental:${password}@127.0.0.1:${port}/company_reporting`;
    pool = new pg.Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 1000 });
    pool.on('error', () => {}); // The suite deliberately stops PostgreSQL with idle clients.
    await until('isolated PostgreSQL is ready', () => pool.query('SELECT 1'));

    const url = (port) => `http://127.0.0.1:${port}`;
    const origins = { central: url(centralPort), A: url(aPort), B: url(bPort) };
    const centralEnv = {
      APP_ORIGIN: origins.central,
      DATABASE_URL,
      SESSION_SECRET: secret(),
      BRANCH_A_WORKER_TOKEN: tokens.A,
      BRANCH_B_WORKER_TOKEN: tokens.B,
      DEMO_CONNECTION_CONTROL: 'true',
      BRANCH_A_OFFLINE_FILE: join(directory, 'branch_a.offline'),
      BRANCH_B_OFFLINE_FILE: join(directory, 'branch_b.offline'),
    };
    const branches = Object.fromEntries(['A', 'B'].map((id) => [id, {
      APP_ORIGIN: origins[id],
      BRANCH_ID: id,
      BRANCH_DB: join(directory, `branch_${id.toLowerCase()}.sqlite`),
      SESSION_SECRET: secret(),
      WORKER_TOKEN: tokens[id],
      WORKER_OFFLINE_FILE: join(directory, `branch_${id.toLowerCase()}.offline`),
    }]));
    const fault = { commandHold: false, eventId: null, delivery: null, duplicateAcknowledgements: 0 };
    proxy = createServer(async (request, response) => {
      try {
        const path = request.url;
        const buffers = [];
        for await (const chunk of request) buffers.push(chunk);
        const body = buffers.length ? Buffer.concat(buffers) : undefined;
        if (fault.commandHold && path === '/api/worker/commands') {
          response.writeHead(200, { 'content-type': 'application/json' }).end('{"branch":"A","commands":[]}');
          return;
        }
        const target = path === '/api/worker/events' && JSON.parse(body).eventId === fault.eventId;
        if (target && fault.delivery === 'before') {
          response.writeHead(503).end();
          return;
        }
        const headers = { authorization: request.headers.authorization, 'content-type': 'application/json' };
        const upstream = await fetch(new URL(path, origins.central), {
          method: request.method, headers, body, signal: AbortSignal.timeout(2000),
        });
        const payload = await upstream.text();
        if (target && upstream.ok && JSON.parse(payload).duplicate) fault.duplicateAcknowledgements++;
        if (target && fault.delivery === 'after' && upstream.ok) response.destroy();
        else response.writeHead(upstream.status, { 'content-type': 'application/json' }).end(payload);
      } catch {
        if (!response.destroyed) response.writeHead(502).end();
      }
    });
    const proxyPort = await listen(proxy);
    branches.A.CENTRAL_URL = url(proxyPort);
    branches.B.CENTRAL_URL = origins.central;

    const startApp = (site) => start(site, ['node_modules/next/dist/bin/next', 'start',
      site === 'central' ? 'apps/central' : 'apps/branch', '-H', '127.0.0.1', '-p', new URL(origins[site]).port],
    site === 'central' ? centralEnv : branches[site]);
    const startWorker = (branch) => start(`worker-${branch}`, ['scripts/worker.js'], branches[branch]);

    for (const [site, env] of Object.entries({ central: centralEnv, ...branches })) {
      run('scripts/migrate.js', site, env);
      run('scripts/seed.js', site, env);
    }

    return {
      branches, close, fault, logs, origins, pool, startApp, startWorker, stop, tokens,
      stopPostgres: () => docker('stop', '--time', '2', name),
      startPostgres: () => docker('start', name),
    };
  } catch (error) {
    await close();
    throw error;
  }
}
