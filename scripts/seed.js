import { demoPassword, fixtureTime, branchItems, branchStaff, customers, customerId } from './fixtures.js';
import { hashPassword } from '../lib/passwords.js';
import { appendEvent, snapshotColumns } from '../lib/outbox.js';

const reset = process.argv[3] === 'reset';
const passwordHash = reset ? null : await hashPassword(demoPassword);

if (process.argv[2] === 'central') {
  const { centralDb, centralTransaction } = await import('../lib/central-db.js');
  const pool = centralDb();
  try {
    await centralTransaction(async (db) => {
      if (reset) {
        const { rows: [database] } = await db.query('SELECT current_database() AS name, current_user AS owner');
        if (database.name !== 'company_reporting' || database.owner !== 'rental') {
          throw new Error('Reset is limited to the local Compose database');
        }
        await db.query(`TRUNCATE event_receipts, rental_projection, reservation_projection,
          equipment_projection, booking_requests, staff_references, accounts, branches`);
        return;
      }
      for (const id of ['A', 'B']) {
        await db.query('INSERT INTO branches (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING', [id, `Branch ${id}`]);
        for (const { id: staffId, name } of branchStaff(id)) {
          await db.query('INSERT INTO staff_references VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [staffId, id, name]);
        }
      }
      for (const { id, username, name } of customers) {
        await db.query("INSERT INTO accounts VALUES ($1, $2, $3, $4, 'customer') ON CONFLICT DO NOTHING",
          [id, username, name, passwordHash]);
      }
      await db.query("INSERT INTO accounts VALUES ('M-001', 'manager', 'Samu Saar', $1, 'manager') ON CONFLICT DO NOTHING",
        [passwordHash]);
    });
  } finally {
    await pool.end();
  }
} else {
  const { branchConfig, openBranch } = await import('../lib/branch-db.js');
  const { resolve } = await import('node:path');
  const config = branchConfig();
  const { id } = config;
  if (reset && config.path !== resolve('.data', `branch_${id.toLowerCase()}.sqlite`)) {
    throw new Error('Reset is limited to the default local branch paths');
  }
  const db = openBranch(config);
  db.exec('BEGIN IMMEDIATE');
  try {
    const eventId = `${id}-E-seed-1`;
    if (reset) {
      db.exec(`UPDATE sync_health SET last_successful_sync_at = NULL, last_contact_at = NULL,
          last_attempt_at = NULL, last_error = NULL;
        DELETE FROM outbox; DELETE FROM command_outcomes; DELETE FROM rentals;
        DELETE FROM reservations; DELETE FROM equipment; DELETE FROM staff; DELETE FROM customer_references;`);
    } else if (!db.prepare('SELECT 1 FROM outbox WHERE event_id = ?').get(eventId)) {
      const staff = branchStaff(id);
      const items = branchItems(id);
      const insertStaff = db.prepare('INSERT INTO staff (id, branch_id, username, display_name, password_hash) VALUES (?, ?, ?, ?, ?)');
      const insertCustomer = db.prepare('INSERT INTO customer_references VALUES (?, ?)');
      const insertItem = db.prepare('INSERT INTO equipment VALUES (?, ?, ?, ?, ?, 1, ?)');
      const insertReservation = db.prepare('INSERT INTO reservations VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)');
      const insertRental = db.prepare('INSERT INTO rentals VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)');
      for (const member of staff) insertStaff.run(member.id, id, member.username, member.name, passwordHash);
      for (const customer of customers) insertCustomer.run(customer.id, customer.name);
      for (const item of items) insertItem.run(item.id, id, item.name, item.name, item.status, fixtureTime);
      for (let index = 0; index < 50; index++) {
        const item = items[index % items.length];
        const suffix = String(index + 1).padStart(3, '0');
        const reservation = `${id}-R-H${suffix}`;
        const start = new Date(Date.UTC(2026, 5, 1 + index, 9)).toISOString();
        const finish = new Date(Date.UTC(2026, 5, 1 + index, 16)).toISOString();
        insertReservation.run(reservation, id, item.id, customerId(index % 25), 'fulfilled', start, start, start);
        insertRental.run(`${id}-L-H${suffix}`, id, reservation, item.id, staff[0].id, start, staff[1].id, finish, finish);
      }
      for (const [index, item] of items.entries()) {
        if (item.status === 'available') continue;
        const reservation = `${id}-R${item.id.slice(2)}`;
        const rented = item.status === 'rented';
        insertReservation.run(reservation, id, item.id, customerId(index % 25),
          rented ? 'fulfilled' : 'active', fixtureTime, rented ? fixtureTime : null, fixtureTime);
        if (rented) {
          insertRental.run(`${id}-L${item.id.slice(2)}`, id, reservation, item.id, staff[0].id, fixtureTime, null, null, fixtureTime);
        }
      }
      const changes = Object.entries(snapshotColumns).flatMap(([table, columns]) =>
        db.prepare(`SELECT ${columns} FROM ${table} ORDER BY id`).all().map((record) => ({ table, record })),
      );
      appendEvent(db, { eventId, branchId: id, changes, createdAt: fixtureTime });
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.close();
  }
}
