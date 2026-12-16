CREATE TABLE branches (
  id text PRIMARY KEY CHECK (id IN ('A', 'B')),
  name text NOT NULL,
  last_contact_at timestamptz,
  last_applied_at timestamptz,
  pending_events integer CHECK (pending_events >= 0)
);

CREATE TABLE accounts (
  id text PRIMARY KEY,
  username text NOT NULL UNIQUE CHECK (username = lower(username)),
  display_name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('customer', 'manager')),
  UNIQUE (id, role),
  CHECK ((role = 'customer' AND id LIKE 'C-%') OR (role = 'manager' AND id LIKE 'M-%'))
);

CREATE TABLE staff_references (
  id text PRIMARY KEY,
  branch_id text NOT NULL REFERENCES branches(id),
  display_name text NOT NULL,
  UNIQUE (branch_id, id),
  CHECK (left(id, 2) = branch_id || '-')
);

CREATE TABLE booking_requests (
  id uuid PRIMARY KEY,
  branch_id text NOT NULL REFERENCES branches(id),
  customer_id text NOT NULL REFERENCES accounts(id),
  kind text NOT NULL CHECK (kind IN ('reserve', 'cancel')),
  target_id text NOT NULL CHECK (left(target_id, 2) = branch_id || '-'),
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'confirmed', 'rejected')),
  outcome jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  resolved_at timestamptz,
  CHECK ((status = 'processing') = (resolved_at IS NULL)),
  CHECK ((status = 'processing') = (outcome IS NULL))
);
CREATE INDEX branch_command_queue ON booking_requests (branch_id, created_at, id) WHERE status = 'processing';
CREATE INDEX customer_request_history ON booking_requests (customer_id, created_at DESC);

CREATE TABLE equipment_projection (
  id text PRIMARY KEY,
  branch_id text NOT NULL REFERENCES branches(id),
  name text NOT NULL,
  tool_type text NOT NULL,
  status text NOT NULL CHECK (status IN ('available', 'reserved', 'rented')),
  version integer NOT NULL CHECK (version > 0),
  changed_at timestamptz NOT NULL,
  applied_at timestamptz NOT NULL,
  CHECK (left(id, 2) = branch_id || '-')
);

CREATE TABLE reservation_projection (
  id text PRIMARY KEY,
  branch_id text NOT NULL REFERENCES branches(id),
  item_id text NOT NULL CHECK (left(item_id, 2) = branch_id || '-'),
  customer_id text NOT NULL REFERENCES accounts(id),
  status text NOT NULL CHECK (status IN ('active', 'fulfilled', 'cancelled')),
  created_at timestamptz NOT NULL,
  closed_at timestamptz,
  version integer NOT NULL CHECK (version > 0),
  changed_at timestamptz NOT NULL,
  applied_at timestamptz NOT NULL,
  CHECK (left(id, 2) = branch_id || '-'),
  CHECK ((status = 'active') = (closed_at IS NULL))
);
CREATE INDEX customer_reservations ON reservation_projection (customer_id, created_at DESC);

CREATE TABLE rental_projection (
  id text PRIMARY KEY,
  branch_id text NOT NULL REFERENCES branches(id),
  reservation_id text NOT NULL CHECK (left(reservation_id, 2) = branch_id || '-'),
  item_id text NOT NULL CHECK (left(item_id, 2) = branch_id || '-'),
  collected_by text NOT NULL,
  collected_at timestamptz NOT NULL,
  returned_by text,
  returned_at timestamptz,
  version integer NOT NULL CHECK (version > 0),
  changed_at timestamptz NOT NULL,
  applied_at timestamptz NOT NULL,
  FOREIGN KEY (branch_id, collected_by) REFERENCES staff_references(branch_id, id),
  FOREIGN KEY (branch_id, returned_by) REFERENCES staff_references(branch_id, id),
  CHECK (left(id, 2) = branch_id || '-'),
  CHECK ((returned_at IS NULL) = (returned_by IS NULL))
);

CREATE TABLE event_receipts (
  branch_id text NOT NULL REFERENCES branches(id),
  event_id text NOT NULL CHECK (left(event_id, 2) = branch_id || '-'),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (branch_id, event_id)
);
