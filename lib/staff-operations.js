import { requireRole } from './access.js';
import { branchConfig, openBranch } from './branch-db.js';
import { syncHealth } from './sync-health.js';

const activeReservations = `
  SELECT reservation.id, item.id AS item_id, item.name, customer.display_name
  FROM reservations reservation
  JOIN equipment item ON item.id = reservation.item_id
  JOIN customer_references customer ON customer.id = reservation.customer_id
  WHERE reservation.branch_id = ? AND reservation.status = 'active'`;
const openRentals = `
  SELECT rental.id, item.id AS item_id, item.name, customer.display_name
  FROM rentals rental
  JOIN reservations reservation ON reservation.id = rental.reservation_id
  JOIN equipment item ON item.id = rental.item_id
  JOIN customer_references customer ON customer.id = reservation.customer_id
  WHERE rental.branch_id = ? AND rental.returned_at IS NULL`;

function lookup(db, sql, alias, branch, reference) {
  if (reference) {
    const row = db.prepare(`${sql} AND ${alias}.id = ?`).get(branch, reference);
    return { selected: row ? { ...row } : null, sample: [] };
  }
  return {
    selected: null,
    sample: db.prepare(`${sql} ORDER BY ${alias}.id LIMIT 3`).all(branch).map((row) => ({ ...row })),
  };
}

export function staffOperations(actor, reservation, rental) {
  requireRole(actor, 'staff');
  const config = branchConfig();
  const db = openBranch(config);
  try {
    return {
      health: syncHealth(db),
      reservations: lookup(db, activeReservations, 'reservation', config.id, reservation),
      rentals: lookup(db, openRentals, 'rental', config.id, rental),
    };
  } finally {
    db.close();
  }
}
