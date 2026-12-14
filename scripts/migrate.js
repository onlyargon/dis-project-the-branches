if (process.argv[2] === 'central') {
  const { centralDb } = await import('../lib/central-db.js');
  const { migrateCentral } = await import('../lib/central-migrate.js');
  const pool = centralDb();
  try {
    await migrateCentral(pool);
    console.log('Central schema is up to date');
  } finally {
    await pool.end();
  }
} else {
  const { branchConfig, openBranch } = await import('../lib/branch-db.js');
  const { migrateBranch } = await import('../lib/branch-migrate.js');
  const config = branchConfig();
  const db = openBranch(config);
  try {
    migrateBranch(db);
    console.log(`Branch ${config.id} schema is up to date`);
  } finally {
    db.close();
  }
}
