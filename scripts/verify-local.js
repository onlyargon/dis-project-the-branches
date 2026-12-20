import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { demoPassword } from './fixtures.js';
import { until, verificationEnvironment } from './verification-environment.js';

for (const app of ['central', 'branch']) {
  if (!existsSync(`apps/${app}/.next/BUILD_ID`)) throw new Error('Run npm run build before npm run verify');
}

const env = await verificationEnvironment();
const locals = Object.fromEntries(['A', 'B'].map((branch) => [branch, new DatabaseSync(env.branches[branch].BRANCH_DB, { readOnly: true })]));
const { pool, origins, tokens, fault } = env;

async function response(site, path, { cookie, branch, body, status = 200, base = origins[site], origin } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (branch) headers.authorization = `Bearer ${tokens[branch]}`;
  if (origin) headers.origin = origin;
  const isForm = body instanceof URLSearchParams;
  if (body && !isForm) headers['content-type'] = 'application/json';
  const reply = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers, body: isForm || body === undefined ? body : JSON.stringify(body),
    redirect: 'manual', signal: AbortSignal.timeout(3500),
  });
  assert.equal(reply.status, status, `${site} ${path}`);
  return reply;
}

async function signIn(site, username, location = '/', base = origins[site]) {
  const res = await response(site, '/api/login', {
    body: new URLSearchParams({ username, password: demoPassword }), status: 303, base, origin: base,
  });
  assert.equal(res.headers.get('location'), location);
  return res.headers.get('set-cookie')?.split(';')[0];
}

async function readRequest(cookie, id, status = 200) {
  return (await response('central', `/api/requests?id=${id}`, { cookie, status })).json();
}

async function request(cookie, command, status = 202) {
  return (await response('central', '/api/requests', { cookie, body: command, status })).json();
}

async function operation(branch, cookie, command, status = 200) {
  return (await response(branch, '/api/operations', { cookie, body: command, status })).json();
}

async function health(site, status = 200) {
  return response(site, '/api/health', { status });
}

async function pgRow(sql, params) {
  return (await pool.query(sql, params)).rows[0];
}

const uid = (kind, target) => ({ id: randomUUID(), kind, target });
const item = (id) => pgRow('SELECT * FROM equipment_projection WHERE id = $1', [id]);
const receipt = (id) => pgRow('SELECT count(*)::int AS count FROM event_receipts WHERE event_id = $1', [id]);
const localItem = (branch, id) => locals[branch].prepare('SELECT * FROM equipment WHERE id = ?').get(id);
const localEvent = (branch, id) => locals[branch].prepare('SELECT * FROM outbox WHERE event_id = ?').get(id);
const eventId = (branch, command) => `${branch}-E-${command.id}`;
const terminal = (cookie, command) => until('saved request outcome', async () => {
  const row = await readRequest(cookie, command.id);
  return row.status !== 'processing' && row;
});
const html = async (site, path, cookie, status = 200) => ((await (await response(site, path, { cookie, status })).text())
  .split('</main>')[0].replaceAll('<!-- -->', ''));

try {
  assert.equal((await pgRow('SELECT count(*)::int AS count FROM equipment_projection')).count, 0);
  for (const branch of ['A', 'B']) {
    assert.equal(locals[branch].prepare('SELECT count(*) AS count FROM equipment').get().count, 30);
    assert.equal(locals[branch].prepare('SELECT count(*) AS count FROM rentals WHERE returned_at IS NOT NULL').get().count, 50);
    assert.equal(locals[branch].prepare('SELECT count(*) AS count FROM equipment WHERE branch_id <> ?').get(branch).count, 0);
  }
  for (const site of ['central', 'A', 'B']) env.startApp(site);
  await Promise.all(['central', 'A', 'B'].map((site) => until(`${site} app starts`, () => health(site))));
  for (const branch of ['A', 'B']) env.startWorker(branch);
  await until('all fixture records replicated', async () =>
    (await pgRow('SELECT count(*)::int AS count FROM equipment_projection')).count === 60);
  assert.equal((await pgRow('SELECT count(*)::int AS count FROM event_receipts')).count, 2);
  assert.equal((await pgRow('SELECT count(*)::int AS count FROM rental_projection WHERE returned_at IS NOT NULL')).count, 100);
  console.log('PASS Fresh seed partitions and replicated reporting fixtures');

  const [customer, other, manager, staffA] = await Promise.all([
    signIn('central', 'customer01'), signIn('central', 'customer02'),
    signIn('central', 'manager'), signIn('A', 'staff-a1'),
  ]);
  const localhost = origins.central.replace('127.0.0.1', 'localhost');
  assert.ok(await signIn('central', 'customer01', '/', localhost));
  for (const origin of [localhost, origins.A, 'https://example.com']) {
    const rejected = await response('central', '/api/login', {
      body: new URLSearchParams({ username: 'customer01', password: demoPassword }), origin, status: 403,
    });
    assert.deepEqual(await rejected.json(), { error: 'Invalid request origin' });
  }
  console.log('PASS Browser sign-in on both loopback addresses and rejection of mismatched origins');
  assert.equal(await signIn('B', 'staff-a1', '/?login=failed'), undefined);
  assert.ok((await html('A', '/?reservation=B-R001', staffA)).includes('No active reservation'));
  await operation('A', staffA, uid('collect', 'B-R001'), 403);
  await request(manager, uid('reserve', 'A-013'), 403);
  await html('central', '/reports', customer, 404);
  assert.ok((await html('central', '/reports', manager)).includes('60 equipment items'));
  assert.ok((await html('central', '/?tool=Cordless+drill&branch=A', customer)).includes('View Cordless drill A-013'));
  assert.ok((await html('central', '/equipment/A-013', customer)).includes('Request reservation'));
  assert.ok((await html('central', '/bookings', customer)).includes('My bookings'));

  fault.commandHold = true;
  const one = uid('reserve', 'A-013');
  const two = uid('reserve', 'A-013');
  const accepted = await Promise.all([request(customer, one), request(other, two)]);
  assert.deepEqual(accepted.map((value) => value.status), ['processing', 'processing']);
  const queueA = await (await response('central', '/api/worker/commands', { branch: 'A' })).json();
  const queueB = await (await response('central', '/api/worker/commands', { branch: 'B' })).json();
  assert.deepEqual(new Set(queueA.commands.map(({ id }) => id)), new Set([one.id, two.id]));
  assert.deepEqual(queueB, { branch: 'B', commands: [] });
  fault.commandHold = false;
  const outcomes = await Promise.all([terminal(customer, one), terminal(other, two)]);
  assert.deepEqual(outcomes.map((value) => value.status).sort(), ['confirmed', 'rejected']);
  const winnerIndex = outcomes.findIndex((value) => value.status === 'confirmed');
  const winner = outcomes[winnerIndex];
  const winnerCookie = [customer, other][winnerIndex];
  const stranger = [other, customer][winnerIndex];
  await readRequest(stranger, winner.id, 404);
  await request(stranger, uid('cancel', winner.outcome.reference), 404);
  assert.equal(locals.A.prepare("SELECT count(*) AS count FROM reservations WHERE item_id = ? AND status = 'active'").get('A-013').count, 1);
  const originalCommand = [one, two][winnerIndex];
  const localCommit = locals.A.prepare('SELECT committed_at FROM command_outcomes WHERE command_id = ?').get(originalCommand.id);
  const centralReceipt = await pgRow('SELECT received_at FROM event_receipts WHERE event_id = $1', [eventId('A', originalCommand)]);
  const lag = centralReceipt.received_at.getTime() - Date.parse(localCommit.committed_at);
  assert.ok(lag >= 0 && lag <= 10_000, `Healthy replication took ${lag} ms`);
  console.log(`PASS Concurrent booking, role isolation and healthy replication (${lag} ms from branch commit to central receipt)`);

  const cancellation = uid('cancel', winner.outcome.reference);
  await request(winnerCookie, cancellation);
  assert.equal((await terminal(winnerCookie, cancellation)).status, 'confirmed');
  assert.equal((await operation('A', staffA, uid('collect', winner.outcome.reference))).reason, 'not_active');
  fault.commandHold = true;
  const lateCancellation = uid('cancel', 'A-R001');
  await request(customer, lateCancellation);
  assert.equal((await readRequest(customer, lateCancellation.id)).status, 'processing');
  const collection = uid('collect', 'A-R001');
  const rental = await operation('A', staffA, collection);
  assert.equal(rental.status, 'confirmed');
  assert.deepEqual(await operation('A', staffA, collection), rental);
  fault.commandHold = false;
  assert.equal((await terminal(customer, lateCancellation)).outcome.reason, 'not_active');
  assert.equal(locals.A.prepare('SELECT count(*) AS count FROM rentals WHERE reservation_id = ?').get('A-R001').count, 1);
  console.log('PASS Cancellation versus collection in both commit orders and staff command replay');

  env.stopPostgres();
  await until('central database outage detected', () => health('central', 503));
  const offlineStaff = await signIn('A', 'staff-a2');
  const offlineCollection = await operation('A', offlineStaff, uid('collect', 'A-R002'));
  assert.equal(offlineCollection.status, 'confirmed');
  assert.equal((await operation('A', offlineStaff, uid('return', offlineCollection.reference))).status, 'confirmed');
  assert.equal(localItem('A', 'A-002').status, 'available');
  assert.ok(locals.A.prepare('SELECT count(*) AS count FROM outbox WHERE sent_at IS NULL').get().count >= 2);
  env.startPostgres();
  await until('PostgreSQL recovery', () => health('central'));
  await until('outbox catches up after PostgreSQL outage', async () => (await item('A-002')).status === 'available');

  const marker = env.branches.A.WORKER_OFFLINE_FILE;
  writeFileSync(marker, '');
  try {
    await until('report flags stale Branch A', async () => (await html('central', '/reports', manager)).includes('Branch A is offline'));
    const offline = uid('reserve', 'A-025');
    await request(customer, offline, 503);
    assert.equal(await pgRow('SELECT 1 FROM booking_requests WHERE id = $1', [offline.id]), undefined);
    const b = uid('reserve', 'B-019');
    await request(other, b);
    assert.equal((await terminal(other, b)).status, 'confirmed');
    const staffChange = uid('collect', 'A-R003');
    assert.equal((await operation('A', offlineStaff, staffChange)).status, 'confirmed');
    assert.equal(localItem('A', 'A-003').status, 'rented');
    assert.equal((await item('A-003')).status, 'reserved');
    assert.equal(localEvent('A', eventId('A', staffChange)).sent_at, null);
  } finally {
    rmSync(marker);
  }
  await until('Branch A catches up independently', async () => (await item('A-003')).status === 'rented');
  console.log('PASS Central outage, offline staff collection and return, branch isolation and report recovery');

  const interrupted = uid('reserve', 'A-019');
  fault.eventId = eventId('A', interrupted);
  fault.delivery = 'before';
  await request(customer, interrupted);
  await until('commit locally before losing response', () => localEvent('A', fault.eventId));
  assert.equal((await readRequest(customer, interrupted.id)).status, 'processing');
  assert.equal((await item('A-019')).status, 'available');
  assert.equal(localItem('A', 'A-019').status, 'reserved');
  assert.equal((await receipt(fault.eventId)).count, 0);
  const pendingHtml = await html('central', `/requests/${interrupted.id}`, customer);
  assert.ok(pendingHtml.includes('Processing'));

  await env.stop('central');
  await env.stop('worker-A');
  env.startApp('central');
  env.startWorker('A');
  await until('central restarts with saved request', () => health('central'));
  assert.equal((await request(customer, interrupted)).id, interrupted.id);
  fault.delivery = 'after';
  assert.equal((await terminal(customer, interrupted)).status, 'confirmed');
  assert.equal((await receipt(fault.eventId)).count, 1);
  assert.equal(localEvent('A', fault.eventId).sent_at, null);
  await env.stop('worker-A');
  fault.delivery = null;
  env.startWorker('A');
  await until('replayed event acknowledged after restart', () => localEvent('A', fault.eventId).sent_at);
  assert.ok(fault.duplicateAcknowledgements > 0);
  assert.equal((await receipt(fault.eventId)).count, 1);
  assert.equal(locals.A.prepare("SELECT count(*) AS count FROM reservations WHERE item_id = 'A-019' AND status = 'active'").get().count, 1);
  assert.equal(locals.A.prepare('SELECT count(*) AS count FROM command_outcomes WHERE command_id = ?').get(interrupted.id).count, 1);
  console.log('PASS Pending request survives lost result, central restart and lost acknowledgement');

  const original = JSON.parse(localEvent('A', fault.eventId).payload_json);
  const snapshot = original.changes.find(({ table }) => table === 'equipment');
  const before = await item('A-019');
  const stale = { ...original, request: null, eventId: 'A-E-stale-verification',
    changes: [{ ...snapshot, record: { ...snapshot.record, status: 'available', version: before.version - 1 } }] };
  await response('central', '/api/worker/events', { branch: 'B', body: stale, status: 403 });
  const result = await response('central', '/api/worker/events', { branch: 'A', body: stale });
  assert.equal((await result.json()).duplicate, false);
  assert.deepEqual(await item('A-019'), before);

  const invalid = { ...original, eventId: 'A-E-rollback-verification',
    changes: [{ ...snapshot, record: { ...snapshot.record, status: 'available', version: before.version + 1 } }],
    request: { ...original.request, id: randomUUID() } };
  await response('central', '/api/worker/events', { branch: 'A', body: invalid, status: 422 });
  assert.equal((await receipt(invalid.eventId)).count, 0);
  assert.deepEqual(await item('A-019'), before);
  await pool.query(`
    CREATE SEQUENCE retry_probe;
    CREATE FUNCTION fail_first_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF nextval('retry_probe') = 1 THEN RAISE EXCEPTION 'Verification retry' USING ERRCODE = '40001'; END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER verification_retry BEFORE INSERT ON event_receipts
      FOR EACH ROW EXECUTE FUNCTION fail_first_receipt();
  `);
  const retry = { ...stale, eventId: 'A-E-retry-verification' };
  const retryResult = await response('central', '/api/worker/events', { branch: 'A', body: retry });
  assert.equal((await retryResult.json()).duplicate, false);
  assert.equal((await receipt(retry.eventId)).count, 1);
  assert.deepEqual(await item('A-019'), before);
  for (const branch of ['A', 'B']) assert.equal(locals[branch].prepare('PRAGMA foreign_key_check').all().length, 0);
  console.log('PASS Stale replay, wrong-branch event, failed apply rollback and central transaction retry');
} catch (error) {
  console.error(env.logs.join('\n'));
  throw error;
} finally {
  for (const db of Object.values(locals)) db.close();
  await env.close();
}
