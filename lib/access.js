export class AccessError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function requireRole(actor, role) {
  if (!actor) throw new AccessError(401, 'Sign in to continue');
  if (actor.role !== role) throw new AccessError(403, 'This action is unavailable for your role');
  return actor;
}

export function assertOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return;

  const configuredOrigin = process.env.APP_ORIGIN;
  const target = new URL(configuredOrigin ?? request.url);
  if (configuredOrigin && target.protocol === 'http:' && target.hostname === '127.0.0.1') {
    const localhost = new URL(target);
    localhost.hostname = 'localhost';
    const host = request.headers.get('host');
    if ([target, localhost].some((allowed) => allowed.host === host && allowed.origin === origin)) return;
  } else if (origin === target.origin) {
    return;
  }
  throw new AccessError(403, 'Invalid request origin');
}

export function accessResponse(error) {
  if (!(error instanceof AccessError)) throw error;
  return Response.json({ error: error.message }, { status: error.status });
}
