import { LONGEST } from '@/lib/greek';

/** Once Tonos is on someone's phone, text shared from another app arrives here and moves on to the page. */
export async function POST(request: Request): Promise<Response> {
  const form = await request.formData().catch(() => null);
  const text = ['title', 'text', 'url'].map((name) => form?.get(name)).filter((part): part is string => typeof part === 'string' && part.trim() !== '');
  const message = text.join('\n').slice(0, LONGEST);
  // What follows a # stays in the browser, so the message is never part of an address a server sees.
  return new Response(null, { status: 303, headers: { Location: message ? `/#t=${encodeURIComponent(message)}` : '/' } });
}

export const GET = () => new Response(null, { status: 303, headers: { Location: '/' } });
