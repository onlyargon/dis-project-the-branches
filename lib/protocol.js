import { z } from 'zod';

export const branchId = z.enum(['A', 'B']);
export const branchRecordId = z.string().regex(/^[AB]-[A-Za-z0-9-]{1,80}$/);
export const customerId = z.string().regex(/^C-[A-Za-z0-9-]{1,80}$/);
export const requestId = z.uuid();
export const onlineKind = z.enum(['reserve', 'cancel']);
const timestamp = z.iso.datetime();
const record = {
  id: branchRecordId,
  branch_id: branchId,
  changed_at: timestamp,
  version: z.int().positive().max(2147483647),
};
const equipment = z.strictObject({
  ...record,
  name: z.string().min(1).max(200),
  tool_type: z.string().min(1).max(120),
  status: z.enum(['available', 'reserved', 'rented']),
});
const reservation = z.strictObject({
  ...record,
  item_id: branchRecordId,
  customer_id: customerId,
  status: z.enum(['active', 'fulfilled', 'cancelled']),
  created_at: timestamp,
  closed_at: timestamp.nullable(),
}).refine((value) => (value.status === 'active') === (value.closed_at === null));
const rental = z.strictObject({
  ...record,
  reservation_id: branchRecordId,
  item_id: branchRecordId,
  collected_by: branchRecordId,
  collected_at: timestamp,
  returned_by: branchRecordId.nullable(),
  returned_at: timestamp.nullable(),
}).refine((value) => (value.returned_by === null) === (value.returned_at === null));
const outcome = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('confirmed'), reference: branchRecordId }),
  z.strictObject({ status: z.literal('rejected'), reason: z.enum(['unavailable', 'unknown_customer', 'not_found', 'not_active']) }),
]);
const commandFields = { id: requestId, kind: onlineKind, target: branchRecordId, customerId };
export const onlineCommand = z.strictObject(commandFields);
export const branchEvent = z.strictObject({
  eventId: branchRecordId,
  branchId,
  createdAt: timestamp,
  changes: z.array(z.discriminatedUnion('table', [
    z.strictObject({ table: z.literal('equipment'), record: equipment }),
    z.strictObject({ table: z.literal('reservations'), record: reservation }),
    z.strictObject({ table: z.literal('rentals'), record: rental }),
  ])).max(600),
  request: z.strictObject({ ...commandFields, outcome }).nullable(),
}).refine((event) => event.changes.length > 0 || event.request !== null);
