'use client';

import { createContext, use, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';

import type { Spellings } from '@/lib/greek';
import { useRemembered } from '@/lib/remember';
import { cleanTyped, cleanWritten, read } from '@/lib/spellings';

import { useAccount } from './Account';
import { Modal } from './Modal';

interface MyWords {
  words: Spellings;
  /** Remembers a spelling, or forgets it when `written` is null. */
  change: (typed: string, written: string | null) => void;
  show: () => void;
}
const Context = createContext<MyWords>({ words: {}, change: () => {}, show: () => {} });
export const useMyWords = () => use(Context);

/** Someone's own spellings. They live in this browser, and in the account too once there is one. */
export function MyWordsProvider({ children }: { children: ReactNode }) {
  const { signedIn } = useAccount();
  const [saved, save] = useRemembered('tonos-words');
  const [open, setOpen] = useState(false);
  const words = useMemo(() => read(saved), [saved]);
  const latest = useRef(words);
  useEffect(() => {
    latest.current = words;
  }, [words]);

  // After signing in, this browser and the account learn each other's words.
  const together = useRef(false);
  const store = useRef(save);
  useEffect(() => {
    store.current = save;
  });
  useEffect(() => {
    if (!signedIn) {
      together.current = false;
      return;
    }
    if (together.current) return;
    together.current = true;
    fetch('/api/words', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(latest.current) })
      .then((reply) => (reply.ok ? reply.json() : null))
      .then((all: unknown) => all && store.current(JSON.stringify(read(JSON.stringify(all)))))
      .catch(() => {}); // it tries again on the next visit
  }, [signedIn]);

  const change = (typed: string, written: string | null) => {
    const next = { ...latest.current };
    if (written === null) delete next[typed];
    else next[typed] = written;
    latest.current = next;
    save(JSON.stringify(next));
    if (signedIn) {
      fetch('/api/words', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ typed, written }) }).catch(() => {});
    }
  };

  return (
    <Context value={{ words, change, show: () => setOpen(true) }}>
      {children}
      <Modal open={open} onClose={() => setOpen(false)} label="Your words">
        <List words={words} change={change} signedIn={signedIn} />
      </Modal>
    </Context>
  );
}

function List({ words, change, signedIn }: Pick<MyWords, 'words' | 'change'> & { signedIn: boolean }) {
  const [problem, setProblem] = useState<string | null>(null);
  const all = Object.entries(words).sort(([a], [b]) => a.localeCompare(b));

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const typed = cleanTyped(data.get('typed'));
    const written = cleanWritten(data.get('written'));
    if (!typed) return setProblem('The first box takes one word in English letters, like dani.');
    if (!written) return setProblem('Say how it should be written, like Ντάνι.');
    setProblem(null);
    change(typed, written);
    form.reset();
    form.querySelector('input')?.focus();
  }

  return (
    <div className="my-words">
      <h2>Your words</h2>
      <p>Names, nicknames and slang that Tonos should always write your way.</p>
      <form onSubmit={add} noValidate>
        <label>
          When I type
          <input name="typed" type="text" autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={40} placeholder="dani" />
        </label>
        <label>
          write
          <input name="written" type="text" autoComplete="off" spellCheck={false} maxLength={60} placeholder="Ντάνι" />
        </label>
        <button type="submit" className="button">
          Add
        </button>
      </form>
      <p className="problem" role="alert">
        {problem}
      </p>
      {all.length > 0 && (
        <ul>
          {all.map(([typed, written]) => (
            <li key={typed}>
              <span>
                {typed} <span className="unseen">becomes</span>
                <strong lang="el">{written}</strong>
              </span>
              <button type="button" className="as-link" onClick={() => change(typed, null)} aria-label={`Forget ${typed}`}>
                Forget
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="small">{signedIn ? 'Saved in your account.' : 'Saved in this browser only. Sign in to have them everywhere.'}</p>
    </div>
  );
}

export function MyWordsLink() {
  const { show } = useMyWords();
  return (
    <button type="button" onClick={show}>
      Your words
    </button>
  );
}
