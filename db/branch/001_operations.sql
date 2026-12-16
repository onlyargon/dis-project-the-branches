CREATE TABLE staff (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branch_identity(branch_id),
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  UNIQUE (branch_id, id),
  CHECK (substr(id, 1, 2) = branch_id || '-')
) STRICT;

CREATE TABLE customer_references (
  id TEXT PRIMARY KEY CHECK (substr(id, 1, 2) = 'C-'),
  display_name TEXT NOT NULL
) STRICT;

CREATE TABLE equipment (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branch_identity(branch_id),
  name TEXT NOT NULL,
  tool_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('available', 'reserved', 'rented')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  changed_at TEXT NOT NULL,
  UNIQUE (branch_id, id),
  CHECK (substr(id, 1, 2) = branch_id || '-')
) STRICT;

CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branch_identity(branch_id),
  item_id TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customer_references(id),
  status TEXT NOT NULL CHECK (status IN ('active', 'fulfilled', 'cancelled')),
  created_at TEXT NOT NULL,
  closed_at TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  changed_at TEXT NOT NULL,
  FOREIGN KEY (branch_id, item_id) REFERENCES equipment(branch_id, id),
  UNIQUE (branch_id, id, item_id),
  CHECK (substr(id, 1, 2) = branch_id || '-'),
  CHECK ((status = 'active') = (closed_at IS NULL))
) STRICT;

CREATE UNIQUE INDEX one_active_reservation_per_item ON reservations(item_id) WHERE status = 'active';

CREATE TABLE rentals (
  id TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branch_identity(branch_id),
  reservation_id TEXT NOT NULL UNIQUE,
  item_id TEXT NOT NULL,
  collected_by TEXT NOT NULL,
  collected_at TEXT NOT NULL,
  returned_by TEXT,
  returned_at TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  changed_at TEXT NOT NULL,
  FOREIGN KEY (branch_id, reservation_id, item_id) REFERENCES reservations(branch_id, id, item_id),
  FOREIGN KEY (branch_id, collected_by) REFERENCES staff(branch_id, id),
  FOREIGN KEY (branch_id, returned_by) REFERENCES staff(branch_id, id),
  CHECK (substr(id, 1, 2) = branch_id || '-'),
  CHECK ((returned_at IS NULL) = (returned_by IS NULL))
) STRICT;

CREATE UNIQUE INDEX one_open_rental_per_item ON rentals(item_id) WHERE returned_at IS NULL;

CREATE TRIGGER reserve_unrented_item_insert BEFORE INSERT ON reservations
WHEN NEW.status = 'active' AND EXISTS (SELECT 1 FROM rentals WHERE item_id = NEW.item_id AND returned_at IS NULL)
BEGIN
  SELECT RAISE(ABORT, 'item has an open rental');
END;

CREATE TRIGGER validate_reservation_update BEFORE UPDATE OF status, item_id ON reservations
WHEN (NEW.status = 'active' AND EXISTS (SELECT 1 FROM rentals WHERE item_id = NEW.item_id AND returned_at IS NULL))
  OR (NEW.status <> 'fulfilled' AND EXISTS (SELECT 1 FROM rentals WHERE reservation_id = OLD.id))
BEGIN
  SELECT RAISE(ABORT, 'reservation conflicts with rental');
END;

CREATE TRIGGER validate_rental_insert BEFORE INSERT ON rentals
WHEN (SELECT status FROM reservations WHERE id = NEW.reservation_id) <> 'fulfilled'
  OR (NEW.returned_at IS NULL AND EXISTS (SELECT 1 FROM reservations WHERE item_id = NEW.item_id AND status = 'active'))
BEGIN
  SELECT RAISE(ABORT, 'rental requires a fulfilled reservation and no active reservation');
END;

CREATE TRIGGER validate_rental_update BEFORE UPDATE OF reservation_id, item_id, returned_at ON rentals
WHEN (SELECT status FROM reservations WHERE id = NEW.reservation_id) <> 'fulfilled'
  OR (NEW.returned_at IS NULL AND EXISTS (SELECT 1 FROM reservations WHERE item_id = NEW.item_id AND status = 'active'))
BEGIN
  SELECT RAISE(ABORT, 'rental requires a fulfilled reservation and no active reservation');
END;

CREATE TABLE command_outcomes (
  command_id TEXT PRIMARY KEY,
  request_json TEXT NOT NULL CHECK (json_valid(request_json)),
  outcome_json TEXT NOT NULL CHECK (json_valid(outcome_json)),
  committed_at TEXT NOT NULL
) STRICT;

CREATE TABLE outbox (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL UNIQUE,
  branch_id TEXT NOT NULL REFERENCES branch_identity(branch_id),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  created_at TEXT NOT NULL,
  sent_at TEXT,
  CHECK (substr(event_id, 1, 2) = branch_id || '-')
) STRICT;

CREATE INDEX awaiting_acknowledgement ON outbox(sequence) WHERE sent_at IS NULL;
