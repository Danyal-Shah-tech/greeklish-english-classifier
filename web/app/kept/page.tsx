import type { Metadata } from 'next';
import Link from 'next/link';

import { SignOut } from '@/components/Account';
import { DeleteAccount, DropKept } from '@/components/Delete';
import { SignInHere } from '@/components/SignInHere';
import { currentUser } from '@/lib/server/auth';
import { listKept } from '@/lib/server/kept';

export const metadata: Metadata = { title: 'Kept messages', robots: { index: false } };

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const short = (text: string) => (text.length > 40 ? `${text.slice(0, 40).trimEnd()}…` : text);

export default async function KeptPage() {
  const user = await currentUser();
  if (!user) return <SignInHere title="Kept messages" text="Sign in to see the messages you kept." />;
  const kept = await listKept(user.id);

  return (
    <main className="plain">
      <h1>Kept messages</h1>
      <p>
        Signed in as {user.email}. <SignOut />
      </p>
      {kept.length === 0 ? (
        <div className="nothing">
          <p>Nothing yet. Write a message, then press Keep.</p>
          <Link className="button" href="/">
            Go to the table
          </Link>
        </div>
      ) : (
        <ul className="kept-list">
          {kept.map(({ id, typed, greek, keptOn }) => (
            <li key={id}>
              <p className="kept-greek" lang="el">
                {greek}
              </p>
              <p className="kept-typed">{typed}</p>
              <p className="small">
                {day(keptOn)}{' '}
                <Link href={`/#t=${encodeURIComponent(typed)}`} aria-label={`Open ${short(greek)}`}>
                  Open
                </Link>
                <DropKept id={id} name={short(greek)} />
              </p>
            </li>
          ))}
        </ul>
      )}
      <DeleteAccount />
    </main>
  );
}
