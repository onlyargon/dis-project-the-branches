import { readdirSync, readFileSync } from 'node:fs';
import { centralDb, centralTransaction } from './central-db.js';

const directory = new URL('../db/central/', import.meta.url);

export function migrateCentral(pool = centralDb()) {
  return centralTransaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(44210326)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)');
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map(({ name }) => name));
    for (const name of readdirSync(directory).filter((file) => file.endsWith('.sql')).sort()) {
      if (applied.has(name)) continue;
      await client.query(readFileSync(new URL(name, directory), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    }
  }, pool);
}
