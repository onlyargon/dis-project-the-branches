import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const digest = await derive(password, salt, 64);
  return `scrypt:${salt.toString('hex')}:${digest.toString('hex')}`;
}

export async function verifyPassword(password, hash) {
  const valid = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(hash ?? '');
  const salt = valid ? Buffer.from(valid[1], 'hex') : Buffer.alloc(16);
  const expected = valid ? Buffer.from(valid[2], 'hex') : Buffer.alloc(64);
  const actual = await derive(password, salt, 64);
  return timingSafeEqual(actual, expected) && Boolean(valid);
}
