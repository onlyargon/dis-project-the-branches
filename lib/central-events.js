import { setTimeout as sleep } from 'node:timers/promises';
import { AccessError } from './access.js';
import { centralDb, centralTransaction } from './central-db.js';
import { snapshotColumns } from './outbox.js';
import { branchEvent } from './protocol.js';
import { enforceWorkerBranch } from './worker-access.js';

const projectionTables = {
  equipment: 'equipment_projection',
  reservations: 'reservation_projection',
  rentals: 'rental_projection',
};
const ownershipKeys = ['id', 'item_id', 'reservation_id', 'collected_by', 'returned_by'];

function validateBranchEvent(value, branch) {
  const validated = branchEvent.safeParse(value);
  if (!validated.success) throw new AccessError(400, 'Invalid branch event');
  const event = validated.data;
  enforceWorkerBranch(branch, event.branchId);
  const relatedIds = [event.eventId];
  for (const { record } of event.changes) {
    enforceWorkerBranch(branch, record.branch_id);
    for (const key of ownershipKeys) {
      if (record[key]) relatedIds.push(record[key]);
    }
  }
  if (event.request) {
    relatedIds.push(event.request.target);
    if (event.request.outcome.reference) relatedIds.push(event.request.outcome.reference);
  }
  if (relatedIds.some((id) => !id.startsWith(branch + '-'))) {
    throw new AccessError(403, 'Event includes a record from another branch');
  }
  return event;
}

async function applySnapshot(client, { table, record }) {
  const projection = projectionTables[table];
  const columns = snapshotColumns[table].split(', ');
  const placeholders = columns.map((_, index) => '$' + (index + 1));
  const assignments = columns.slice(2).map((column) => `${column} = EXCLUDED.${column}`);
  const result = await client.query(`
    INSERT INTO ${projection} (${columns.join(', ')}, applied_at)
    VALUES (${placeholders.join(', ')}, clock_timestamp())
    ON CONFLICT (id) DO UPDATE SET ${assignments.join(', ')}, applied_at = EXCLUDED.applied_at
    WHERE ${projection}.branch_id = EXCLUDED.branch_id AND ${projection}.version < EXCLUDED.version
  `, columns.map((column) => record[column]));
  return result.rowCount;
}

async function applyRequest(client, branch, request) {
  const { rows: [saved] } = await client.query(
    'SELECT * FROM booking_requests WHERE id = $1 AND branch_id = $2 FOR UPDATE', [request.id, branch],
  );
  if (!saved || saved.kind !== request.kind || saved.target_id !== request.target || saved.customer_id !== request.customerId) {
    throw new AccessError(422, 'Event outcome does not match an accepted command');
  }
  if (saved.status !== 'processing') {
    const { outcome } = request;
    if (saved.status !== outcome.status || saved.outcome?.reference !== outcome.reference ||
        saved.outcome?.reason !== outcome.reason) throw new AccessError(409, 'Command has a different saved outcome');
    return;
  }
  await client.query(`UPDATE booking_requests SET status = $2, outcome = $3, resolved_at = clock_timestamp()
    WHERE id = $1`, [request.id, request.outcome.status, request.outcome]);
}

export async function applyBranchEvent(branch, value, pool = centralDb()) {
  const event = validateBranchEvent(value, branch);
  for (let attempt = 0; ; attempt++) {
    try {
      return await centralTransaction(async (client) => {
        const branchUpdate = await client.query('UPDATE branches SET last_contact_at = clock_timestamp() WHERE id = $1', [branch]);
        if (!branchUpdate.rowCount) throw new AccessError(422, 'Worker branch has not been configured');
        const receipt = await client.query(`
          INSERT INTO event_receipts (branch_id, event_id) VALUES ($1, $2) ON CONFLICT DO NOTHING
        `, [branch, event.eventId]);
        if (!receipt.rowCount) return { eventId: event.eventId, duplicate: true };

        let changes = 0;
        for (const snapshot of event.changes) changes += await applySnapshot(client, snapshot);
        if (event.request) await applyRequest(client, branch, event.request);
        if (changes) await client.query('UPDATE branches SET last_applied_at = clock_timestamp() WHERE id = $1', [branch]);
        return { eventId: event.eventId, duplicate: false };
      }, pool);
    } catch (error) {
      if (!['40001', '40P01'].includes(error.code)) throw error;
      if (attempt === 2) throw new AccessError(503, 'Event temporarily unavailable. Retry the same event.');
      await sleep(30 * 2 ** attempt);
    }
  }
}
