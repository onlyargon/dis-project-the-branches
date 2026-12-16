import { accessResponse, assertOrigin } from '../../../../../lib/access.js';
import { centralActor } from '../../../../../lib/central-auth.js';
import { ownRequests, submitRequest } from '../../../../../lib/central-requests.js';

export async function GET(request) {
  try {
    return Response.json(await ownRequests(await centralActor(), new URL(request.url).searchParams.get('id')));
  } catch (error) {
    return accessResponse(error);
  }
}

export async function POST(request) {
  try {
    assertOrigin(request);
    const value = await request.json().catch(() => null);
    const result = await submitRequest(await centralActor(), value);
    return Response.json(result, { status: result.status === 'processing' ? 202 : 200 });
  } catch (error) {
    return accessResponse(error);
  }
}
