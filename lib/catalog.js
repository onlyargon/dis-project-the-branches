import { requireRole } from './access.js';
import { centralDb } from './central-db.js';
import { recentlyConnected } from './freshness.js';

const itemFields = `
  SELECT item.*, branch.name AS branch_name, branch.last_contact_at
  FROM equipment_projection item JOIN branches branch ON branch.id = item.branch_id
`;

export function markConnection(row) {
  return { ...row, connected: recentlyConnected(row.last_contact_at) };
}

export async function catalog(actor, { branch, tool }) {
  requireRole(actor, 'customer');
  const db = centralDb();
  const [results, branches, types] = await Promise.all([
    db.query(`${itemFields}
      WHERE ($1::text = '' OR item.branch_id = $1) AND ($2::text = '' OR item.tool_type = $2)
      ORDER BY item.branch_id, item.id`, [branch, tool]),
    db.query('SELECT id, name, last_contact_at FROM branches ORDER BY id'),
    db.query('SELECT DISTINCT tool_type FROM equipment_projection ORDER BY tool_type'),
  ]);
  return { items: results.rows.map(markConnection), branches: branches.rows.map(markConnection), types: types.rows };
}

export async function itemDetails(actor, id) {
  requireRole(actor, 'customer');
  const db = centralDb();
  const [item, pending] = await Promise.all([
    db.query(`${itemFields} WHERE item.id = $1`, [id]),
    db.query(`SELECT id FROM booking_requests WHERE customer_id = $1 AND target_id = $2 AND kind = 'reserve'
      AND status = 'processing' ORDER BY created_at DESC LIMIT 1`, [actor.id, id]),
  ]);
  return { item: item.rows[0] ? markConnection(item.rows[0]) : null, pending: pending.rows[0] };
}

export async function ownReservations(actor) {
  requireRole(actor, 'customer');
  const { rows } = await centralDb().query(`
    SELECT reservation.*, item.name, branch.name AS branch_name, branch.last_contact_at,
      (SELECT id FROM booking_requests WHERE customer_id = $1 AND target_id = reservation.id
        AND kind = 'cancel' AND status = 'processing' ORDER BY created_at DESC LIMIT 1) AS pending
    FROM reservation_projection reservation
    JOIN branches branch ON branch.id = reservation.branch_id
    LEFT JOIN equipment_projection item ON item.id = reservation.item_id
    WHERE reservation.customer_id = $1
    ORDER BY reservation.created_at DESC, reservation.id
  `, [actor.id]);
  return rows.map(markConnection);
}
