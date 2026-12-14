import { authHandlers } from '../../../lib/auth-http.js';
import { authenticateAccount } from '../../../lib/central-auth.js';
export const auth = authHandlers(() => 'central', authenticateAccount);
