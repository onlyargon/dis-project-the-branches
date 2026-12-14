import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function branchConfig() {
  const { BRANCH_ID: id, BRANCH_DB: path } = process.env;
  if (!['A', 'B'].includes(id) || !path || path === ':memory:') {
    throw new Error('Set BRANCH_ID to A or B and BRANCH_DB to a persistent file');
  }
  return { id, path: resolve(path) };
}

export function openBranch({ id, path } = branchConfig()) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout = 500; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    db.exec(`CREATE TABLE IF NOT EXISTS branch_identity (
      singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
      branch_id TEXT NOT NULL UNIQUE CHECK (branch_id IN ('A', 'B'))
    ) STRICT;`);
    const identity = db.prepare('SELECT branch_id FROM branch_identity WHERE singleton = 1');
    if (!identity.get()) {
      db.prepare('INSERT OR IGNORE INTO branch_identity VALUES (1, ?)').run(id);
    }
    if (identity.get()?.branch_id !== id) throw new Error('SQLite file belongs to another branch');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
