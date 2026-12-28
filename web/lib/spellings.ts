import type { Spellings } from './greek.ts';

export const MOST_WORDS = 500;

/** What someone types is compared in small letters, without the spaces around it. */
export const asTyped = (text: string) => text.trim().toLowerCase();

/** One word in Latin letters, or null if the engine would never see it as one. */
export function cleanTyped(text: unknown): string | null {
  const typed = typeof text === 'string' ? asTyped(text) : '';
  return /^[a-z0-9@$]{1,40}$/.test(typed) && /[a-z]/.test(typed) ? typed : null;
}
export function cleanWritten(text: unknown): string | null {
  const written = typeof text === 'string' ? text.trim().normalize('NFC') : '';
  return written.length >= 1 && written.length <= 60 && !/[\u0000-\u001f<>]/.test(written) ? written : null;
}

/** Reads what this browser remembered, dropping anything that isn't a spelling. */
export function read(text: string): Spellings {
  let found: unknown;
  try {
    found = JSON.parse(text);
  } catch {
    return {};
  }
  if (typeof found !== 'object' || found === null || Array.isArray(found)) return {};
  const pairs = Object.entries(found).flatMap(([typed, written]) => {
    const pair = [cleanTyped(typed), cleanWritten(written)];
    return pair[0] && pair[1] ? [pair as [string, string]] : [];
  });
  return Object.fromEntries(pairs.slice(0, MOST_WORDS));
}
