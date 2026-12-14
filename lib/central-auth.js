import { centralDb } from './central-db.js';
import { verifyPassword } from './passwords.js';
import { sessionSubject } from './session.js';

export async function authenticateAccount(username, password) {
  const { rows: [account] } = await centralDb()
    .query('SELECT id, password_hash FROM accounts WHERE username = $1', [username]);
  return await verifyPassword(password, account?.password_hash) ? { id: account.id } : null;
}

export async function centralActor() {
  const id = await sessionSubject('central');
  if (!id) return null;
  const { rows: [account] } = await centralDb()
    .query('SELECT id, display_name, role FROM accounts WHERE id = $1', [id]);
  return account ?? null;
}
