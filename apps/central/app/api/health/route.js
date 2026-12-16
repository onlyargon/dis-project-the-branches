import { centralDb } from '../../../../../lib/central-db.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await centralDb().query('SELECT 1');
    return Response.json({ service: 'central', database: 'ready' });
  } catch {
    return Response.json({ service: 'central', database: 'unavailable' }, { status: 503 });
  }
}
