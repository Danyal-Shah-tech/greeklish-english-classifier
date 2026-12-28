'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';

import type { Word } from '@/lib/greek';
import { cleanWritten } from '@/lib/spellings';

interface Props {
  word: Word;
  button: HTMLElement;
  onPick: (written: string) => void;
  onClose: () => void;
}

/** What else a word could be. Sits under the word on a wide screen, and at the bottom on a phone. */
export function WordMenu({ word, button, onPick, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const choices = [...new Set([word.text, ...word.others, word.typed])];

  useLayoutEffect(() => {
    const place = () => {
      if (!box.current) return;
      const parent = box.current.offsetParent;
      if (!parent) return setAt({ left: 0, top: 0 }); // on a phone it's pinned to the bottom, and the styles place it
      const [inside, under] = [parent.getBoundingClientRect(), button.getBoundingClientRect()];
      setAt({ left: Math.max(8, Math.min(under.left - inside.left - 12, inside.width - box.current.offsetWidth - 8)), top: under.bottom - inside.top + 8 });
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [button]);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: matchMedia('(width < 760px)').matches });
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target) && !button.contains(event.target)) close.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close.current();
      button.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [button]);

  function own(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const written = cleanWritten(new FormData(event.currentTarget).get('own'));
    if (written) onPick(written);
  }

  return (
    <div ref={box} className="word-menu" role="dialog" aria-label={`Change ${word.text}`} style={at ?? { visibility: 'hidden' }}>
      <p>
        You typed <b>{word.typed}</b>
      </p>
      <ul>
        {choices.map((choice) => (
          <li key={choice}>
            <button
              type="button"
              lang={choice === word.typed ? undefined : 'el'}
              aria-current={choice === word.text ? 'true' : undefined}
              onClick={() => (choice === word.text ? onClose() : onPick(choice))}
            >
              {choice}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={own}>
        <input name="own" type="text" lang="el" aria-label="Or write it yourself" placeholder="Or write it yourself" autoComplete="off" spellCheck={false} maxLength={60} />
        <button type="submit">Use it</button>
      </form>
    </div>
  );
}
