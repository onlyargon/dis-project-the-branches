import pg from 'pg';

let pool;

export function centralDb() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL for the central service');
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2500 });
    pool.on('error', (error) => console.error('Idle PostgreSQL connection failed', error.message));
  }
  return pool;
}
