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

export async function centralTransaction(operation, pool = centralDb()) {
  const client = await pool.connect();
  let releaseError;
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      releaseError = rollbackError;
    }
    throw error;
  } finally {
    client.release(releaseError);
  }
}
