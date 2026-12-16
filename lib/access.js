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
  if (origin && origin !== (process.env.APP_ORIGIN ?? new URL(request.url).origin)) {
    throw new AccessError(403, 'Invalid request origin');
  }
}

export function accessResponse(error) {
  if (!(error instanceof AccessError)) throw error;
  return Response.json({ error: error.message }, { status: error.status });
}
