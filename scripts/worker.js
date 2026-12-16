import { existsSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { branchConfig, openBranch } from '../lib/branch-db.js';
import { executeCommand } from '../lib/branch-commands.js';
import { onlineCommand } from '../lib/protocol.js';
import { pendingEvents } from '../lib/sync-health.js';

const config = branchConfig();
const { CENTRAL_URL, WORKER_TOKEN, WORKER_OFFLINE_FILE } = process.env;
if (!CENTRAL_URL || !WORKER_TOKEN) throw new Error('Set CENTRAL_URL and WORKER_TOKEN');
const db = openBranch(config);
let running = true;
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { running = false; });

async function centralCall(path, body) {
  if (WORKER_OFFLINE_FILE && existsSync(WORKER_OFFLINE_FILE)) throw new Error('Worker disconnected for demo');
  const response = await fetch(new URL(path, CENTRAL_URL), {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${WORKER_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(2500),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Central service returned HTTP ${response.status} for ${path}`);
  }
  return response.json();
}

async function flushOutbox() {
  const batch = db.prepare(`SELECT sequence, event_id, payload_json FROM outbox
    WHERE sent_at IS NULL ORDER BY sequence LIMIT 20`).all();
  for (const event of batch) {
    if (!running) break;
    const acknowledgement = await centralCall('/api/worker/events', JSON.parse(event.payload_json));
    if (acknowledgement.eventId !== event.event_id) throw new Error('Central acknowledgement did not match the event');
    const now = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('UPDATE outbox SET sent_at = ? WHERE sequence = ? AND sent_at IS NULL').run(now, event.sequence);
      db.prepare('UPDATE sync_health SET last_successful_sync_at = ? WHERE singleton = 1').run(now);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
}

async function handleCommands() {
  const { branch, commands } = await centralCall('/api/worker/commands');
  if (branch !== config.id || !Array.isArray(commands)) throw new Error('Invalid branch command queue');
  for (const value of commands) {
    if (!running || (WORKER_OFFLINE_FILE && existsSync(WORKER_OFFLINE_FILE))) break;
    const { customerId, ...command } = onlineCommand.parse(value);
    await executeCommand(db, config.id, { id: customerId, role: 'customer' }, command);
  }
  if (commands.length) await flushOutbox();
}

let previous;
let delay = 1000;
try {
  while (running) {
    let failure = null;
    try {
      const contact = await centralCall('/api/worker/contact', { pending: pendingEvents(db) });
      if (contact.branch !== config.id) throw new Error('Worker credential belongs to another branch');
      db.prepare('UPDATE sync_health SET last_contact_at = ? WHERE singleton = 1').run(new Date().toISOString());
      await flushOutbox();
      if (running) await handleCommands();
    } catch (error) {
      failure = error.message;
    }
    try {
      db.prepare('UPDATE sync_health SET last_attempt_at = ?, last_error = ? WHERE singleton = 1')
        .run(new Date().toISOString(), failure);
    } catch (error) {
      failure = error.message;
    }
    if (failure !== previous) console.log(`Branch ${config.id} worker: ${failure ?? 'connected'}`);
    previous = failure;
    if (running) await sleep(delay);
    delay = failure ? Math.min(delay * 2, 4000) : 1000;
  }
} finally {
  db.close();
}
