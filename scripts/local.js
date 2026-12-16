import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseEnv } from 'node:util';

const [profile, action = 'dev', confirmation] = process.argv.slice(2);
const envFile = '.env.local';
if (profile === 'setup') {
  const example = readFileSync('.env.example', 'utf8');
  const generated = example.replace(/^((?:POSTGRES_PASSWORD|BRANCH_[AB]_WORKER_TOKEN|(?:CENTRAL|BRANCH_[AB])_SESSION_SECRET)=)$/gm,
    (_, key) => key + randomBytes(32).toString('hex'));
  if (!existsSync(envFile)) {
    writeFileSync(envFile, generated, { flag: 'wx', mode: 0o600 });
  } else {
    const existing = parseEnv(readFileSync(envFile, 'utf8'));
    const additions = Object.entries(parseEnv(generated)).filter(([key]) => !(key in existing));
    if (additions.length) appendFileSync(envFile, '\n' + additions.map(([key, value]) => `${key}=${value}\n`).join(''));
  }
  console.log(`Local configuration ready in ${envFile}`);
} else {
  const local = parseEnv(readFileSync(envFile, 'utf8'));
  if (profile === 'seed' || profile === 'reset') {
    if (profile === 'reset' && (action !== '--confirm-local' ||
        resolve(local.BRANCH_A_DB) !== resolve('.data/branch_a.sqlite') ||
        resolve(local.BRANCH_B_DB) !== resolve('.data/branch_b.sqlite'))) {
      throw new Error('Use npm run reset -- --confirm-local with the default branch database paths');
    }
    const { spawnSync } = await import('node:child_process');
    for (const command of profile === 'seed' ? ['migrate', 'seed'] : ['migrate', 'reset', 'seed']) {
      for (const site of ['central', 'a', 'b']) {
        const child = spawnSync(process.execPath, ['scripts/local.js', site, command, '--local-run'], { stdio: 'inherit' });
        if (child.status !== 0) process.exit(child.status ?? 1);
      }
    }
    console.log('Demo data is ready');
    process.exit(0);
  }
  const central = profile === 'central';
  if (!central && !['a', 'b'].includes(profile)) throw new Error('Choose central, a, or b');
  const branch = profile.toUpperCase();
  const branchKey = `BRANCH_${branch}`;
  const offlineFile = resolve('.data', `branch_${profile}.offline`);
  if (!central && (action === 'offline' || action === 'online')) {
    if (action === 'offline') {
      mkdirSync(dirname(offlineFile), { recursive: true });
      writeFileSync(offlineFile, '');
    } else {
      rmSync(offlineFile, { force: true });
    }
    console.log(`Branch ${branch} worker is ${action}`);
  } else {
    const port = central ? local.CENTRAL_PORT : local[branchKey + '_PORT'];
    const env = {
      ...process.env,
      APP_ORIGIN: `http://127.0.0.1:${port}`,
      ...(central ? {
        DATABASE_URL: `postgresql://rental:${encodeURIComponent(local.POSTGRES_PASSWORD)}@127.0.0.1:${local.POSTGRES_PORT}/company_reporting`,
        SESSION_SECRET: local.CENTRAL_SESSION_SECRET,
        BRANCH_A_WORKER_TOKEN: local.BRANCH_A_WORKER_TOKEN,
        BRANCH_B_WORKER_TOKEN: local.BRANCH_B_WORKER_TOKEN,
        DEMO_CONNECTION_CONTROL: 'true',
        BRANCH_A_OFFLINE_FILE: resolve('.data', 'branch_a.offline'),
        BRANCH_B_OFFLINE_FILE: resolve('.data', 'branch_b.offline'),
      } : {
        BRANCH_ID: branch,
        BRANCH_DB: resolve(local[branchKey + '_DB']),
        SESSION_SECRET: local[branchKey + '_SESSION_SECRET'],
        CENTRAL_URL: `http://127.0.0.1:${local.CENTRAL_PORT}`,
        WORKER_TOKEN: local[branchKey + '_WORKER_TOKEN'],
        WORKER_OFFLINE_FILE: offlineFile,
      }),
    };
    let args;
    if (action === 'migrate') {
      args = ['scripts/migrate.js', profile];
    } else if (['seed', 'reset'].includes(action) && confirmation === '--local-run') {
      args = ['scripts/seed.js', profile, action];
    } else if (action === 'worker' && !central) {
      args = ['scripts/worker.js'];
    } else if (['dev', 'start'].includes(action)) {
      args = ['node_modules/next/dist/bin/next', action, central ? 'apps/central' : 'apps/branch', '-H', '127.0.0.1', '-p', port];
    } else {
      throw new Error(`Unknown action: ${action}`);
    }
    const child = spawn(process.execPath, args, { env, stdio: 'inherit' });
    child.on('exit', (code) => { process.exitCode = code ?? 1; });
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => child.kill(signal));
    }
  }
}
