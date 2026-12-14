import { accessResponse, assertOrigin, requireRole } from '../../../../../lib/access.js';
import { staffActor } from '../../../../../lib/branch-auth.js';
import { executeCommand } from '../../../../../lib/branch-commands.js';
import { openBranch } from '../../../../../lib/branch-db.js';

export async function POST(request) {
  try {
    assertOrigin(request);
    const actor = requireRole(await staffActor(), 'staff');
    const body = await request.json().catch(() => null);
    const db = openBranch();
    try {
      const result = await executeCommand(db, actor.branch_id, actor, body ?? {});
      return Response.json(result);
    } finally {
      db.close();
    }
  } catch (error) {
    return accessResponse(error);
  }
}
