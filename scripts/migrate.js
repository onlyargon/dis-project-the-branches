import { branchConfig, openBranch } from '../lib/branch-db.js';
import { migrateBranch } from '../lib/branch-migrate.js';

const config = branchConfig();
const db = openBranch(config);
try {
  migrateBranch(db);
  console.log(`Branch ${config.id} schema is up to date`);
} finally {
  db.close();
}
