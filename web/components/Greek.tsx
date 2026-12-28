'use client';

import { useLayoutEffect, useRef, type MouseEvent } from 'react';

import { bare, type Answer, type Word } from '@/lib/greek';

import { Fish } from './Fish';

/** A word with a fish for its accent. The real accented letter is there too, unseen, so copying and reading aloud work. */
export function Letters({ text }: { text: string }) {
  const parts: (string | { letter: string; under: string })[] = [''];
  for (const letter of text) {
    const under = bare(letter);
    if (under) parts.push({ letter, under }, '');
    else parts[parts.length - 1] += letter;
  }
  return parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <span key={i} className={part.under === part.under.toLowerCase() ? 'accent' : 'accent accent-big'}>
        <span className="real">{part.letter}</span>
        <span className="shown" aria-hidden="true">
          {part.under}
          <Fish />
        </span>
      </span>
    ),
  );
}

interface Props {
  answer: Answer;
  open: number | null;
  onWord: (index: number, word: Word, button: HTMLElement) => void;
}

/** The answer, word by word. New accents swim in from the side. */
export function Greek({ answer, open, onWord }: Props) {
  const box = useRef<HTMLParagraphElement>(null);
  const before = useRef<string[]>([]);

  useLayoutEffect(() => {
    const now = answer.pieces.map((piece) => (typeof piece === 'string' ? piece : piece.text));
    const old = before.current;
    before.current = now;
    if (!box.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fresh = [...box.current.querySelectorAll<HTMLElement>('[data-i]')].filter((word) => old[Number(word.dataset.i)] !== now[Number(word.dataset.i)]);
    const fish = fresh.flatMap((word) => [...word.querySelectorAll<SVGElement>('.fish')]).slice(0, 40);
    const size = parseFloat(getComputedStyle(box.current).fontSize);
    fish.forEach((one, i) => {
      const from = { x: size * (5 + ((i * 7) % 5)), y: size * (1.6 + ((i * 5) % 3)) };
      const swim = one.animate(
        [
          { translate: `${from.x}px ${from.y}px`, rotate: '150deg', scale: 2.1, opacity: 0 },
          { translate: `${from.x * 0.45}px ${from.y * 0.75}px`, rotate: '125deg', scale: 1.9, opacity: 1, offset: 0.45 },
          { translate: '0 0', rotate: '0deg', scale: 1, opacity: 1 },
        ],
        { duration: 720, delay: Math.min(i * 45, 700), easing: 'cubic-bezier(.3,.1,.2,1)', fill: 'backwards' },
      );
      one.classList.add('swims');
      swim.finished.then(
        () => one.classList.remove('swims'),
        () => {},
      );
    });
  }, [answer]);

  return (
    <p ref={box} className={`greek ${sizeFor(answer.text)}`} lang="el">
      {answer.pieces.map((piece, i) => {
        if (typeof piece === 'string') return <span key={i}>{piece}</span>;
        return (
          <button
            key={i}
            type="button"
            data-i={i}
            className={`word${piece.check ? ' check' : ''}${piece.kept ? ' kept-word' : ''}`}
            aria-expanded={open === i}
            aria-haspopup="dialog"
            onClick={(event: MouseEvent<HTMLButtonElement>) => onWord(i, piece, event.currentTarget)}
          >
            <Letters text={piece.text} />
            {piece.check && <span className="unseen">, check this one</span>}
          </button>
        );
      })}
    </p>
  );
}

const sizeFor = (text: string) => (text.length <= 34 ? 'greek-big' : text.length <= 150 ? 'greek-middle' : 'greek-small');
