import { readdirSync, readFileSync } from 'node:fs';

const directory = new URL('../db/branch/', import.meta.url);

export function migrateBranch(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY) STRICT;');
    const applied = db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?');
    const record = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)');
    for (const name of readdirSync(directory).filter((file) => file.endsWith('.sql')).sort()) {
      if (applied.get(name)) continue;
      db.exec(readFileSync(new URL(name, directory), 'utf8'));
      record.run(name);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
