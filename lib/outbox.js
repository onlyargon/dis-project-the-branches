export function appendEvent(db, { eventId, branchId, changes, request = null, createdAt }) {
  const event = { eventId, branchId, changes, request, createdAt };
  db.prepare('INSERT INTO outbox (event_id, branch_id, payload_json, created_at) VALUES (?, ?, ?, ?)')
    .run(eventId, branchId, JSON.stringify(event), createdAt);
}

export const snapshotColumns = {
  equipment: 'id, branch_id, name, tool_type, status, version, changed_at',
  reservations: 'id, branch_id, item_id, customer_id, status, created_at, closed_at, version, changed_at',
  rentals: 'id, branch_id, reservation_id, item_id, collected_by, collected_at, returned_by, returned_at, version, changed_at',
};
