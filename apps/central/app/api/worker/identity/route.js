import { accessResponse } from '../../../../../../lib/access.js';
import { workerBranch } from '../../../../../../lib/worker-access.js';

export function GET(request) {
  try {
    return Response.json({ branch: workerBranch(request) });
  } catch (error) {
    return accessResponse(error);
  }
}
