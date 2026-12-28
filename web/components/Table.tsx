'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { habitLine, LONGEST, Problem, toGreek, words as countWords, type Answer, type Spellings, type Word } from '@/lib/greek';
import { asTyped } from '@/lib/spellings';

import { Fish } from './Fish';
import { Greek } from './Greek';
import { Keep } from './Keep';
import { useMyWords } from './MyWords';
import { WordMenu } from './WordMenu';

const EXAMPLES = [
  ['By sound', 'kalimera! pos eisai? tha pame gia kafe simera?'],
  ['By look', '8a er8w stis 9, fere kai to laptop sou!'],
  ['By keys', 'mporv na eruv ki egv? ti ua fame?'],
] as const;

/** The table: you write on the paper, and the tin rolls open with the Greek inside. */
export function Table({ heading }: { heading: ReactNode }) {
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [picks, setPicks] = useState<Spellings>({});
  const [menu, setMenu] = useState<{ index: number; word: Word; button: HTMLElement } | null>(null);
  const [note, setNote] = useState<{ said: string; typed?: string; written?: string } | null>(null);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const paper = useRef<HTMLTextAreaElement>(null);
  const { words: mine, change } = useMyWords();
  const open = text.trim() !== '' && answer !== null;

  // Wake the engine, open a shared message, and see if this device can speak Greek.
  useEffect(() => {
    fetch('/api/greek').catch(() => {});
    const take = () => {
      const shared = /^#t=(.+)/.exec(location.hash)?.[1];
      if (!shared) return;
      try {
        setText(decodeURIComponent(shared).slice(0, LONGEST));
        setPicks({});
      } catch {
        // a link that was cut short
      }
      history.replaceState(null, '', location.pathname);
    };
    take();
    addEventListener('hashchange', take);
    const speech = window.speechSynthesis as SpeechSynthesis | undefined;
    const listen = () => setVoice(speech?.getVoices().find((v) => v.lang.toLowerCase().startsWith('el')) ?? null);
    listen();
    speech?.addEventListener?.('voiceschanged', listen);
    return () => {
      removeEventListener('hashchange', take);
      speech?.removeEventListener?.('voiceschanged', listen);
      speech?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!text.trim()) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const next = await toGreek(text, { ...mine, ...picks }, stop.signal);
        setAnswer(next);
        setProblem(null);
      } catch (error) {
        if (!stop.signal.aborted) setProblem(error instanceof Problem ? error.message : 'Something went wrong. Reload the page and try again.');
      }
    }, 200);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [text, mine, picks]);

  function write(next: string) {
    setText(next);
    setMenu(null);
    setNote(null);
    if (!next.trim()) {
      setAnswer(null);
      setProblem(null);
      setPicks({});
    }
  }
  function pick(written: string) {
    if (!menu) return;
    const typed = asTyped(menu.word.typed);
    setPicks((all) => ({ ...all, [typed]: written }));
    setMenu(null);
    setNote({ said: `Changed to ${written}.`, typed, written });
    menu.button.focus();
  }
  async function copy(what: string, said: string) {
    try {
      await navigator.clipboard.writeText(what);
      setNote({ said });
    } catch {
      setNote({ said: 'This browser won’t let Tonos copy. Select the text and copy it yourself.' });
    }
  }
  async function share() {
    const url = `${location.origin}/#t=${encodeURIComponent(text)}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return void navigator.share({ text: answer?.text, url }).catch(() => {});
    await copy(url, 'Link copied. Whoever opens it sees this message.');
  }
  function speak() {
    if (!answer || !voice) return;
    const words = new SpeechSynthesisUtterance(answer.text);
    words.voice = voice;
    words.lang = voice.lang;
    words.rate = 0.92;
    speechSynthesis.cancel();
    speechSynthesis.speak(words);
  }

  const checks = answer?.pieces.filter((p): p is Word => typeof p !== 'string' && p.check).length ?? 0;
  const greekWords = answer?.pieces.filter((p): p is Word => typeof p !== 'string') ?? [];
  const already = open && greekWords.length > 0 && greekWords.every((w) => w.kept);
  const habit = open && answer ? habitLine(answer) : null;

  return (
    <section className="table" aria-label="Greeklish to Greek">
      {heading}
      <div className="places">
        <div className="paper-place">
          <div className="paper-shade">
            <div className="paper">
              <label htmlFor="message">Your message in Greeklish</label>
              <textarea
                id="message"
                ref={paper}
                value={text}
                onChange={(event) => write(event.target.value)}
                maxLength={LONGEST}
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Write it the way you text it"
                aria-describedby="habit"
              />
              <div className="paper-foot">
                <p id="habit" aria-live="polite">
                  {habit ?? (text ? '' : 'Or try one:')}
                </p>
                {text ? (
                  <button
                    type="button"
                    className="as-link"
                    onClick={() => {
                      write('');
                      paper.current?.focus();
                    }}
                  >
                    Clear
                  </button>
                ) : (
                  <div className="examples">
                    {EXAMPLES.map(([name, message]) => (
                      <button key={name} type="button" onClick={() => write(message)}>
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <img className="olives" src="/table/olives.webp" alt="" width={230} height={170} />
        </div>

        <div className="tin-place">
          <div className={open ? 'tin open' : 'tin'}>
            <div className="inside" inert={!open}>
              {answer && (
                <>
                  <div className="greek-box">
                    <Greek answer={answer} open={menu?.index ?? null} onWord={(index, word, button) => setMenu(menu?.index === index ? null : { index, word, button })} />
                    {menu && <WordMenu key={`${menu.index} ${menu.word.text}`} word={menu.word} button={menu.button} onPick={pick} onClose={() => setMenu(null)} />}
                  </div>
                  <div className="tin-actions">
                    <button type="button" className="button" onClick={() => void copy(answer.text, 'Copied, with normal accents.')}>
                      Copy
                    </button>
                    {voice && (
                      <button type="button" onClick={speak}>
                        Listen
                      </button>
                    )}
                    <a
                      href={`https://translate.google.com/?sl=el&tl=en&op=translate&text=${encodeURIComponent(answer.text)}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Opens Google Translate"
                    >
                      In English
                    </a>
                    <button type="button" onClick={() => void share()}>
                      Share
                    </button>
                    <Keep key={`${text}\n${answer.text}`} typed={text.trim()} greek={answer.text.trim()} say={(said) => setNote({ said })} />
                  </div>
                </>
              )}
            </div>
            <div className="lid" aria-hidden={open}>
              <div className="lid-print">
                <span className="lid-name" lang="el" aria-hidden="true">
                  Τ
                  <span className="lid-o">
                    ο<Fish />
                  </span>
                  νος
                </span>
                <p>Proper Greek, accents and all. Write on the paper to open the tin.</p>
              </div>
            </div>
            <div className="roll" aria-hidden="true" />
          </div>
          <img className="lemon" src="/table/lemon.webp" alt="" width={330} height={330} />
          <p className="under-tin" role="status">
            {problem ??
              (note ? (
                <>
                  {note.said}{' '}
                  {note.typed && note.written && mine[note.typed] !== note.written && (
                    <button
                      type="button"
                      className="as-link"
                      onClick={() => {
                        change(note.typed!, note.written!);
                        setNote({ said: `From now on, ${note.typed} is always ${note.written}.` });
                      }}
                    >
                      Always do this
                    </button>
                  )}
                </>
              ) : already ? (
                'This looks like English, so it stays as it is.'
              ) : open && checks > 0 ? (
                <>
                  <span className="red-fish">
                    <Fish />
                  </span>
                  {countWords(checks)} to check. Tap any word to change it.
                </>
              ) : open ? (
                'Tap any word to change it.'
              ) : (
                ''
              ))}
          </p>
        </div>
      </div>
    </section>
  );
}
