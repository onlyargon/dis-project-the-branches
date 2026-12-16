import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const issuer = 'the-branches';
const maxAge = 8 * 60 * 60;
const cookieName = (scope) => `rental_session_${scope.toLowerCase()}`;

function sessionKey() {
  const key = Buffer.from(process.env.SESSION_SECRET ?? '', 'hex');
  if (key.length < 32) throw new Error('Configure SESSION_SECRET with at least 32 random bytes in hex');
  return key;
}

export async function sessionSubject(scope) {
  const token = (await cookies()).get(cookieName(scope))?.value;
  if (!token) return null;
  const key = sessionKey();
  try {
    const { payload } = await jwtVerify(token, key, {
      issuer, audience: scope, algorithms: ['HS256'], requiredClaims: ['sub', 'exp'],
    });
    return payload.sub;
  } catch {
    return null;
  }
}

export async function signIn(scope, subject) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(subject)
    .setIssuer(issuer)
    .setAudience(scope)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + maxAge)
    .sign(sessionKey());
  (await cookies()).set(cookieName(scope), token, {
    httpOnly: true, sameSite: 'strict', path: '/', maxAge,
    secure: process.env.APP_ORIGIN?.startsWith('https:') ?? false,
  });
}

export async function signOut(scope) {
  (await cookies()).delete(cookieName(scope));
}
