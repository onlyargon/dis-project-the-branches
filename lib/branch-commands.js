import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { AccessError } from './access.js';
import { appendEvent, snapshotColumns } from './outbox.js';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const localId = /^[AB]-[A-Za-z0-9-]{1,80}$/;
const branchRecordId = (id) => typeof id === 'string' && localId.test(id);
export const commandId = (id) => typeof id === 'string' && uuid.test(id);

const rejected = (reason) => ({ status: 'rejected', reason });
const confirmed = (reference) => ({ status: 'confirmed', reference });

function commandResult(db, branch, actor, kind, target, time, changed) {
  function changeEquipment(id, status) {
    db.prepare('UPDATE equipment SET status = ?, version = version + 1, changed_at = ? WHERE id = ?')
      .run(status, time, id);
    changed.push(['equipment', id]);
  }

  function closeReservation(id, status) {
    db.prepare('UPDATE reservations SET status = ?, closed_at = ?, version = version + 1, changed_at = ? WHERE id = ?')
      .run(status, time, time, id);
    changed.push(['reservations', id]);
  }

  if (kind === 'reserve') {
    const item = db.prepare('SELECT status FROM equipment WHERE id = ? AND branch_id = ?').get(target, branch);
    if (!item || item.status !== 'available') return rejected('unavailable');
    if (!db.prepare('SELECT 1 FROM customer_references WHERE id = ?').get(actor.id)) return rejected('unknown_customer');
    const id = `${branch}-R-${randomUUID()}`;
    db.prepare(`INSERT INTO reservations (id, branch_id, item_id, customer_id, status, created_at, changed_at)
      VALUES (?, ?, ?, ?, 'active', ?, ?)`).run(id, branch, target, actor.id, time, time);
    changed.push(['reservations', id]);
    changeEquipment(target, 'reserved');
    return confirmed(id);
  }

  if (kind === 'return') {
    const rental = db.prepare('SELECT item_id, returned_at FROM rentals WHERE id = ? AND branch_id = ?').get(target, branch);
    if (!rental || rental.returned_at) return rejected('not_open');
    db.prepare('UPDATE rentals SET returned_by = ?, returned_at = ?, changed_at = ?, version = version + 1 WHERE id = ?')
      .run(actor.id, time, time, target);
    changed.push(['rentals', target]);
    changeEquipment(rental.item_id, 'available');
    return confirmed(target);
  }

  const reservation = db.prepare('SELECT item_id, customer_id, status FROM reservations WHERE id = ? AND branch_id = ?')
    .get(target, branch);
  if (!reservation || (kind === 'cancel' && reservation.customer_id !== actor.id)) return rejected('not_found');
  if (reservation.status !== 'active') return rejected('not_active');

  if (kind === 'cancel') {
    closeReservation(target, 'cancelled');
    changeEquipment(reservation.item_id, 'available');
    return confirmed(target);
  }

  const id = `${branch}-L-${randomUUID()}`;
  closeReservation(target, 'fulfilled');
  db.prepare(`INSERT INTO rentals (id, branch_id, reservation_id, item_id, collected_by, collected_at, changed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, branch, target, reservation.item_id, actor.id, time, time);
  changed.push(['rentals', id]);
  changeEquipment(reservation.item_id, 'rented');
  return confirmed(id);
}

export async function executeCommand(db, branch, actor, { id, kind, target }) {
  const role = { reserve: 'customer', cancel: 'customer', collect: 'staff', return: 'staff' };
  const expectedRole = Object.hasOwn(role, kind) ? role[kind] : null;
  if (!commandId(id) || !branchRecordId(target) || !expectedRole) throw new AccessError(400, 'Invalid command');
  if (!target.startsWith(branch + '-') || actor?.role !== expectedRole ||
      (expectedRole === 'staff' && actor.branch_id !== branch)) {
    throw new AccessError(403, 'Command is outside your role or branch');
  }
  const customer = expectedRole === 'customer';
  const request = JSON.stringify([actor.id, actor.role, kind, target]);
  const key = id.toLowerCase();
  for (let attempt = 0; ; attempt++) {
    try {
      db.exec('BEGIN IMMEDIATE');
      const saved = db.prepare('SELECT request_json, outcome_json FROM command_outcomes WHERE command_id = ?').get(key);
      if (saved) {
        if (saved.request_json !== request) throw new AccessError(409, 'Command ID is already in use');
        db.exec('COMMIT');
        return JSON.parse(saved.outcome_json);
      }
      const changed = [];
      const createdAt = new Date().toISOString();
      const outcome = commandResult(db, branch, actor, kind, target, createdAt, changed);
      db.prepare('INSERT INTO command_outcomes VALUES (?, ?, ?, ?)').run(key, request, JSON.stringify(outcome), createdAt);
      if (changed.length || customer) {
        const changes = changed.map(([table, recordId]) => ({
          table, record: db.prepare(`SELECT ${snapshotColumns[table]} FROM ${table} WHERE id = ?`).get(recordId),
        }));
        appendEvent(db, {
          eventId: `${branch}-E-${key}`, branchId: branch, changes, createdAt,
          request: customer ? { id: key, kind, target, customerId: actor.id, outcome } : null,
        });
      }
      db.exec('COMMIT');
      return outcome;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      if (![5, 6].includes(error.errcode & 255)) throw error;
      if (attempt === 2) throw new AccessError(503, 'Branch database is busy. Retry the same command.');
      await sleep(30 * 2 ** attempt);
    }
  }
}
