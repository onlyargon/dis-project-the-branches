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

export function openBranch({ path } = branchConfig()) {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA busy_timeout = 500; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
