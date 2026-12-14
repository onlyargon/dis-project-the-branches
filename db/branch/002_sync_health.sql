CREATE TABLE sync_health (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  last_successful_sync_at TEXT,
  last_contact_at TEXT,
  last_attempt_at TEXT,
  last_error TEXT
) STRICT;
INSERT INTO sync_health (singleton) VALUES (1);
