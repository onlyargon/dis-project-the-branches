import { requireRole } from './access.js';
import { centralDb } from './central-db.js';
import { recentlyConnected } from './freshness.js';

const countColumns = ['available', 'reserved', 'rented', 'active_reservations', 'open_rentals', 'total'];

export async function companyReport(actor, branch) {
  requireRole(actor, 'manager');
  const { rows } = await centralDb().query(`
    SELECT branch.id, branch.name, branch.last_contact_at, branch.last_applied_at,
      statement_timestamp() AS snapshot_at, counts.*,
      (SELECT count(*)::int FROM reservation_projection reservation
        WHERE reservation.branch_id = branch.id AND status = 'active') AS active_reservations,
      (SELECT count(*)::int FROM rental_projection rental
        WHERE rental.branch_id = branch.id AND returned_at IS NULL) AS open_rentals
    FROM branches branch
    CROSS JOIN LATERAL (
      SELECT count(*) FILTER (WHERE status = 'available')::int AS available,
        count(*) FILTER (WHERE status = 'reserved')::int AS reserved,
        count(*) FILTER (WHERE status = 'rented')::int AS rented,
        count(*)::int AS total
      FROM equipment_projection WHERE branch_id = branch.id
    ) counts
    WHERE ($1::text = '' OR branch.id = $1)
    ORDER BY branch.id
  `, [branch]);
  return {
    branches: rows.map((row) => ({ ...row, connected: recentlyConnected(row.last_contact_at) })),
    totals: Object.fromEntries(countColumns.map((key) => [key, rows.reduce((sum, row) => sum + row[key], 0)])),
    snapshotAt: rows[0]?.snapshot_at,
  };
}
