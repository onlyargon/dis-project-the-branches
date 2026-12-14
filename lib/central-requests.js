import { z } from 'zod';
import { AccessError, requireRole } from './access.js';
import { centralDb, centralTransaction } from './central-db.js';
import { recentlyConnected } from './freshness.js';
import { branchRecordId, onlineKind, requestId } from './protocol.js';

const submission = z.strictObject({ id: requestId, kind: onlineKind, target: branchRecordId });

function sameRequest(request, actor, kind, target) {
  if (request.customer_id !== actor.id || request.kind !== kind || request.target_id !== target) {
    throw new AccessError(409, 'Request ID is already in use');
  }
  return request;
}

export async function submitRequest(actor, value) {
  requireRole(actor, 'customer');
  const parsed = submission.safeParse(value);
  if (!parsed.success) throw new AccessError(400, 'Invalid booking request');
  const { id, kind, target } = parsed.data;
  const branch = target[0];
  return centralTransaction(async (db) => {
    const { rows: [previous] } = await db.query('SELECT * FROM booking_requests WHERE id = $1', [id]);
    if (previous) return sameRequest(previous, actor, kind, target);

    const { rows: [destination] } = await db.query('SELECT last_contact_at FROM branches WHERE id = $1 FOR UPDATE', [branch]);
    // A concurrent retry may have inserted the command while this transaction waited for the branch.
    const { rows: [saved] } = await db.query('SELECT * FROM booking_requests WHERE id = $1', [id]);
    if (saved) return sameRequest(saved, actor, kind, target);

    if (kind === 'reserve') {
      const equipment = await db.query('SELECT 1 FROM equipment_projection WHERE id = $1 AND branch_id = $2', [target, branch]);
      if (!equipment.rowCount) throw new AccessError(404, 'Equipment was not found');
    } else {
      const reservation = await db.query(
        'SELECT 1 FROM reservation_projection WHERE id = $1 AND customer_id = $2 AND branch_id = $3', [target, actor.id, branch],
      );
      if (!reservation.rowCount) throw new AccessError(404, 'Reservation was not found');
    }
    if (!recentlyConnected(destination?.last_contact_at)) throw new AccessError(503, 'This branch is offline. Try again when it reconnects.');

    const { rows: [created] } = await db.query(`
      INSERT INTO booking_requests (id, branch_id, customer_id, kind, target_id) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (id) DO NOTHING RETURNING *
    `, [id, branch, actor.id, kind, target]);
    if (created) return created;
    const { rows: [concurrent] } = await db.query('SELECT * FROM booking_requests WHERE id = $1', [id]);
    return sameRequest(concurrent, actor, kind, target);
  });
}

export async function ownRequests(actor, id = null) {
  requireRole(actor, 'customer');
  if (id !== null) {
    if (!requestId.safeParse(id).success) throw new AccessError(404, 'Request was not found');
    const { rows: [request] } = await centralDb().query(
      'SELECT * FROM booking_requests WHERE customer_id = $1 AND id = $2', [actor.id, id],
    );
    if (!request) throw new AccessError(404, 'Request was not found');
    return request;
  }
  const { rows } = await centralDb().query(
    'SELECT * FROM booking_requests WHERE customer_id = $1 ORDER BY created_at DESC, id', [actor.id],
  );
  return rows;
}

export async function pendingCommands(branch) {
  const { rows } = await centralDb().query(`
    SELECT id, kind, target_id AS target, customer_id AS "customerId" FROM booking_requests
    WHERE branch_id = $1 AND status = 'processing' ORDER BY created_at, id LIMIT 8
  `, [branch]);
  return rows;
}
