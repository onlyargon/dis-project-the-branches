import { authHandlers } from '../../../lib/auth-http.js';
import { authenticateStaff } from '../../../lib/branch-auth.js';
import { branchConfig } from '../../../lib/branch-db.js';
export const auth = authHandlers(() => branchConfig().id, authenticateStaff);
