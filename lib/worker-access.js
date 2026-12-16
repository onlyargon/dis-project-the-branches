import { createHash, timingSafeEqual } from 'node:crypto';
import { AccessError } from './access.js';

const digest = (token) => createHash('sha256').update(token).digest();

export function workerBranch(request) {
  const tokens = { A: process.env.BRANCH_A_WORKER_TOKEN, B: process.env.BRANCH_B_WORKER_TOKEN };
  if (!tokens.A || !tokens.B || tokens.A === tokens.B) {
    throw new Error('Configure distinct worker credentials for Branch A and Branch B');
  }
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) throw new AccessError(401, 'Worker authentication required');
  const provided = digest(header.slice(7));
  const matches = Object.entries(tokens).filter(([, token]) => timingSafeEqual(provided, digest(token)));
  if (matches.length !== 1) throw new AccessError(401, 'Invalid worker credential');
  return matches[0][0];
}

export function enforceWorkerBranch(branch, claimedBranch) {
  if (branch !== claimedBranch) throw new AccessError(403, 'Worker belongs to another branch');
}
