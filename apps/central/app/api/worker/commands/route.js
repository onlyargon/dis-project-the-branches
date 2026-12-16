import { accessResponse } from '../../../../../../lib/access.js';
import { pendingCommands } from '../../../../../../lib/central-requests.js';
import { workerBranch } from '../../../../../../lib/worker-access.js';

export async function GET(request) {
  try {
    const branch = workerBranch(request);
    return Response.json({ branch, commands: await pendingCommands(branch) });
  } catch (error) {
    return accessResponse(error);
  }
}
