import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseEnv } from 'node:util';

const [profile, action = 'dev'] = process.argv.slice(2);
const envFile = '.env.local';
if (profile === 'setup') {
  if (existsSync(envFile)) {
    console.log(`${envFile} already exists`);
  } else {
    const example = readFileSync('.env.example', 'utf8');
    const config = example.replace(/^((?:POSTGRES_PASSWORD|BRANCH_[AB]_WORKER_TOKEN)=)$/gm,
      (_, key) => key + randomBytes(32).toString('hex'));
    writeFileSync(envFile, config, { flag: 'wx', mode: 0o600 });
    console.log(`Created ${envFile}`);
  }
} else {
  const local = parseEnv(readFileSync(envFile, 'utf8'));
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
      ...(central ? {
        DATABASE_URL: `postgresql://rental:${encodeURIComponent(local.POSTGRES_PASSWORD)}@127.0.0.1:${local.POSTGRES_PORT}/company_reporting`,
        BRANCH_A_WORKER_TOKEN: local.BRANCH_A_WORKER_TOKEN,
        BRANCH_B_WORKER_TOKEN: local.BRANCH_B_WORKER_TOKEN,
      } : {
        BRANCH_ID: branch,
        BRANCH_DB: resolve(local[branchKey + '_DB']),
        CENTRAL_URL: `http://127.0.0.1:${local.CENTRAL_PORT}`,
        WORKER_TOKEN: local[branchKey + '_WORKER_TOKEN'],
        WORKER_OFFLINE_FILE: offlineFile,
      }),
    };
    let args;
    if (action === 'migrate' && !central) {
      args = ['scripts/migrate.js', profile];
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
