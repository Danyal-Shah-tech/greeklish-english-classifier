'use client';

import Link from 'next/link';
import { useState } from 'react';

import { useAccount } from './Account';

/** Puts a message with the ones someone kept. */
export function Keep({ typed, greek, say }: { typed: string; greek: string; say: (note: string) => void }) {
  const { available, signedIn, ask } = useAccount();
  const [state, setState] = useState<'ready' | 'saving' | 'kept'>('ready');
  if (!available) return null;

  async function keep() {
    if (!signedIn && !(await ask('Make a free account to keep this message. It takes ten seconds.'))) return;
    setState('saving');
    try {
      const response = await fetch('/api/kept', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ typed, greek }) });
      if (response.ok) return setState('kept');
      say((await response.json()).message);
    } catch {
      say('It couldn’t be kept. Check your connection and try again.');
    }
    setState('ready');
  }

  if (state === 'kept') return <Link href="/kept">Kept. See it</Link>;
  return (
    <button type="button" onClick={() => void keep()} disabled={state === 'saving'}>
      {state === 'saving' ? 'Keeping' : 'Keep'}
    </button>
  );
}
