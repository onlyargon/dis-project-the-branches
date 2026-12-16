import { branchConfig, openBranch } from './branch-db.js';
import { verifyPassword } from './passwords.js';
import { sessionSubject } from './session.js';

export async function authenticateStaff(username, password) {
  const config = branchConfig();
  const db = openBranch(config);
  let staff;
  try {
    staff = db.prepare('SELECT id, password_hash FROM staff WHERE branch_id = ? AND username = ?')
      .get(config.id, username);
  } finally {
    db.close();
  }
  return await verifyPassword(password, staff?.password_hash) ? { id: staff.id } : null;
}

export async function staffActor() {
  const config = branchConfig();
  const id = await sessionSubject(config.id);
  if (!id) return null;
  const db = openBranch(config);
  try {
    const row = db.prepare('SELECT id, display_name, branch_id FROM staff WHERE branch_id = ? AND id = ?')
      .get(config.id, id);
    return row ? { ...row, role: 'staff' } : null;
  } finally {
    db.close();
  }
}
