import { existsSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { branchConfig, openBranch } from '../lib/branch-db.js';

const config = branchConfig();
const db = openBranch(config);
let running = true;
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { running = false; });

let previous;
try {
  while (running) {
    let status = 'offline';
    try {
      if (!existsSync(process.env.WORKER_OFFLINE_FILE)) {
        const response = await fetch(new URL('/api/health', process.env.CENTRAL_URL), {
          signal: AbortSignal.timeout(2500),
        });
        if (response.ok) status = 'connected';
        await response.body?.cancel();
      }
    } catch {
      status = 'offline';
    }
    if (status !== previous) console.log(`Branch ${config.id} worker: ${status}`);
    previous = status;
    if (running) await sleep(1000);
  }
} finally {
  db.close();
}
