import 'server-only';

import type { Spellings } from '../greek.ts';
import { MOST_WORDS } from '../spellings.ts';
import { pool } from './db.ts';

// Every query names the owner.

export async function listWords(userId: string): Promise<Spellings> {
  const { rows } = await pool.query<{ typed: string; written: string }>('select typed, written from own_word where user_id = $1 order by typed limit $2', [userId, MOST_WORDS]);
  return Object.fromEntries(rows.map(({ typed, written }) => [typed, written]));
}

/** Adds spellings. What the account already has stays, unless `replace` says otherwise. */
export async function addWords(userId: string, words: Spellings, replace: boolean): Promise<void> {
  const typed = Object.keys(words);
  await pool.query(
    `insert into own_word (user_id, typed, written)
     select $1, t.typed, t.written from unnest($2::text[], $3::text[]) as t (typed, written)
     limit greatest(0, $4 - (select count(*) from own_word where user_id = $1 and typed <> all ($2::text[])))
     on conflict (user_id, typed) do ${replace ? 'update set written = excluded.written, changed_at = now()' : 'nothing'}`,
    [userId, typed, typed.map((t) => words[t]), MOST_WORDS],
  );
}

export async function dropWord(userId: string, typed: string): Promise<void> {
  await pool.query('delete from own_word where user_id = $1 and typed = $2', [userId, typed]);
}
