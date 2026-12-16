import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'zod';
import { accessResponse, assertOrigin, requireRole, AccessError } from '../../../../../../lib/access.js';
import { centralActor } from '../../../../../../lib/central-auth.js';

const requestSchema = z.strictObject({ branch: z.enum(['A', 'B']), online: z.boolean() });

export async function POST(request) {
  try {
    if (process.env.DEMO_CONNECTION_CONTROL !== 'true') {
      throw new AccessError(404, 'Demo connection controls are not enabled');
    }
    assertOrigin(request);
    requireRole(await centralActor(), 'manager');
    const body = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) throw new AccessError(400, 'Invalid demo connection request');

    const { branch, online } = parsed.data;
    const marker = process.env[`BRANCH_${branch}_OFFLINE_FILE`];
    if (!marker) throw new Error(`Missing offline marker path for Branch ${branch}`);
    if (online) {
      await rm(marker, { force: true });
    } else {
      await mkdir(dirname(marker), { recursive: true });
      await writeFile(marker, '');
    }
    return Response.json({ branch, online });
  } catch (error) {
    return accessResponse(error);
  }
}
