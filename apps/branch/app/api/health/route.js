import { branchConfig, openBranch } from '../../../../../lib/branch-db.js';

export const dynamic = 'force-dynamic';

export function GET() {
  const config = branchConfig();
  const db = openBranch(config);
  try {
    db.prepare('SELECT 1').get();
    return Response.json({ service: 'branch', branch: config.id, database: 'ready' });
  } finally {
    db.close();
  }
}
