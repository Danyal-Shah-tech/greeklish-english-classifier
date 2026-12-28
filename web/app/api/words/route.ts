import { z } from 'zod';

import { currentUser } from '@/lib/server/auth';
import { problem, sent } from '@/lib/server/body';
import { fromThisSite } from '@/lib/server/same-origin';
import { addWords, dropWord, listWords } from '@/lib/server/words';
import { cleanTyped, cleanWritten, read } from '@/lib/spellings';

/** The words this browser remembers go in, everything the account knows comes back. Used once after signing in. */
export async function POST(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Tonos and try from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in first.', 401);
  const words = read(JSON.stringify(await sent(request, 80_000)));
  if (Object.keys(words).length) await addWords(user.id, words, false);
  return Response.json(await listWords(user.id));
}

const change = z.strictObject({ typed: z.string(), written: z.string().nullable() });

/** Sets one spelling, or forgets it when `written` is null. */
export async function PUT(request: Request): Promise<Response> {
  if (!fromThisSite(request)) return problem('Open Tonos and try from there.', 403);
  const user = await currentUser();
  if (!user) return problem('Sign in first.', 401);
  const parsed = change.safeParse(await sent(request, 1000));
  const typed = parsed.success ? cleanTyped(parsed.data.typed) : null;
  const written = parsed.success && parsed.data.written !== null ? cleanWritten(parsed.data.written) : null;
  if (!parsed.success || !typed || (parsed.data.written !== null && !written)) return problem('That isn’t one word.', 400);
  if (written) await addWords(user.id, { [typed]: written }, true);
  else await dropWord(user.id, typed);
  return new Response(null, { status: 204 });
}
