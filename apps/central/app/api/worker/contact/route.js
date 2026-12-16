import { AccessError, accessResponse } from '../../../../../../lib/access.js';
import { centralDb } from '../../../../../../lib/central-db.js';
import { workerBranch } from '../../../../../../lib/worker-access.js';

export async function POST(request) {
  try {
    const branch = workerBranch(request);
    const body = await request.json().catch(() => null);
    if (!Number.isInteger(body?.pending) || body.pending < 0 || body.pending > 2147483647) {
      throw new AccessError(400, 'Invalid queue count');
    }
    const result = await centralDb().query(
      'UPDATE branches SET last_contact_at = clock_timestamp(), pending_events = $2 WHERE id = $1', [branch, body.pending],
    );
    if (!result.rowCount) throw new AccessError(422, 'Worker branch has not been configured');
    return Response.json({ branch });
  } catch (error) {
    return accessResponse(error);
  }
}
