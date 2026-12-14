import { accessResponse } from '../../../../../../lib/access.js';
import { applyBranchEvent } from '../../../../../../lib/central-events.js';
import { workerBranch } from '../../../../../../lib/worker-access.js';

export async function POST(request) {
  try {
    const branch = workerBranch(request);
    const event = await request.json().catch(() => null);
    return Response.json(await applyBranchEvent(branch, event));
  } catch (error) {
    return accessResponse(error);
  }
}
