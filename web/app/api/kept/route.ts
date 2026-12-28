import { z } from 'zod';

import { currentUser } from '@/lib/server/auth';
import { problem, sent } from '@/lib/server/body';
import { keep, MOST_KEPT } from '@/lib/server/kept';
import { fromThisSite } from '@/lib/server/same-origin';

const body = z.strictObject({ typed: z.string().trim().min(1).max(2000), greek: z.string().trim().min(1).max(4000) });

export async function POST(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Tonos and keep it from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in to keep this.', 401);
  const parsed = body.safeParse(await sent(request, 20_000));
  if (!parsed.success) return problem('That couldn’t be kept. Change the message and try again.', 400);
  const done = await keep(user.id, parsed.data.typed, parsed.data.greek);
  return done ? Response.json({ kept: true }, { status: 201 }) : problem(`You’ve kept ${MOST_KEPT} messages, which is the most. Delete one first.`, 409);
}
