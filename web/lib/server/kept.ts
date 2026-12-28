import 'server-only';

import { pool } from './db.ts';

export const MOST_KEPT = 200;

export interface Kept {
  id: string;
  typed: string;
  greek: string;
  keptOn: string;
}

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

// Every query names the owner, so a guessed id never reaches someone else's messages.

export async function listKept(userId: string): Promise<Kept[]> {
  const { rows } = await pool.query<Kept>(
    `select id, typed, greek, to_char(created_at at time zone 'utc', 'YYYY-MM-DD') as "keptOn" from kept where user_id = $1 order by created_at desc`,
    [userId],
  );
  return rows;
}

/** False when there is no room left. */
export async function keep(userId: string, typed: string, greek: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `insert into kept (user_id, typed, greek)
     select $1, $2, $3 where (select count(*) from kept where user_id = $1) < $4`,
    [userId, typed, greek, MOST_KEPT],
  );
  return rowCount === 1;
}

export async function drop(userId: string, id: string): Promise<boolean> {
  if (!isId(id)) return false;
  const { rowCount } = await pool.query('delete from kept where user_id = $1 and id = $2', [userId, id]);
  return rowCount === 1;
}
