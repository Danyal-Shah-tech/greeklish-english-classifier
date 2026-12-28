export type Habit = 'sound' | 'look' | 'keys';

/** One word of the answer. Spaces and marks come as plain text instead. */
export interface Word {
  text: string;
  typed: string;
  /** Left in Latin letters, because it looks like English or a name from abroad. */
  kept: boolean;
  /** The engine isn't sure about this one. */
  check: boolean;
  others: string[];
}

export interface Answer {
  text: string;
  habit: Habit;
  /** For the letters people disagree on, what this person types: { ω: 'w' }. */
  tells: Record<string, string>;
  pieces: (string | Word)[];
}

export type Spellings = Record<string, string>;

export const LONGEST = 2000;

/** Something went wrong that the visitor can do something about, in words the page can show. */
export class Problem extends Error {}
const OFFLINE = 'Tonos can’t be reached. Check your connection, then type one more letter to try again.';

export async function toGreek(text: string, mine: Spellings, signal: AbortSignal): Promise<Answer> {
  let reply: Response;
  try {
    reply = await fetch('/api/greek', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, mine }), signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Problem(OFFLINE);
  }
  if (reply.ok) return reply.json();
  const said = reply.status === 413 ? ((await reply.json().catch(() => null)) as { message?: string } | null)?.message : null;
  throw new Problem(said ?? 'Something went wrong here, not with your message. Try again in a minute.');
}

const ACCENTED = 'άέήίόύώΐΰΆΈΉΊΌΎΏ';
const BARE = 'αεηιουωϊϋΑΕΗΙΟΥΩ';

/** The same letter without its accent, or null if it has none. */
export function bare(letter: string): string | null {
  const i = ACCENTED.indexOf(letter);
  return i < 0 ? null : BARE[i];
}

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
export const words = (n: number) => `${COUNT[n] ?? n} ${n === 1 ? 'word' : 'words'}`;

const HOW: Record<Habit, string> = { sound: 'You type by sound', look: 'You type by look', keys: 'You type by where the keys are' };

// Only what sets a habit apart is worth saying. Everyone types th now and then.
const GIVEAWAYS: Record<Habit, Record<string, string>> = {
  sound: { ω: 'o', η: 'i', θ: 'th', χ: 'h ch kh', ξ: 'x', υ: 'i' },
  look: { ω: 'w', η: 'h', θ: '8 9', χ: 'x', ξ: '3', υ: 'y u' },
  keys: { ω: 'v', θ: 'u', ξ: 'j', η: 'h', χ: 'x' },
};

/** "You type by look: w for ω, h for η." Nothing when the message doesn't give it away. */
export function habitLine({ habit, tells }: Pick<Answer, 'habit' | 'tells'>): string | null {
  const telling = Object.entries(GIVEAWAYS[habit])
    .filter(([greek, ways]) => ways.split(' ').includes(tells[greek]))
    .map(([greek]) => [greek, tells[greek]])
    .slice(0, 3);
  if (!telling.length) return null;
  return `${HOW[habit]}: ${telling.map(([greek, typed]) => `${typed} for ${greek}`).join(', ')}.`;
}
