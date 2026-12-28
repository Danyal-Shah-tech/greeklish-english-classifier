import Link from 'next/link';
import type { ReactNode } from 'react';

import { PORTFOLIO, REPO } from '@/lib/site';

import { AccountLinks } from './Account';
import { Logo } from './Logo';
import { MyWordsLink } from './MyWords';

export function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="top">
        <Link href="/" className="brand" aria-label="Tonos">
          <Logo />
        </Link>
        <nav aria-label="Site">
          <a href={REPO} className="wide-only">
            The code
          </a>
          <MyWordsLink />
          <AccountLinks />
        </nav>
      </header>
      {children}
      <footer className="bottom">
        <div className="wrap">
          <p>
            In Greek, <strong lang="el">τόνος</strong> is the accent on a word. It also means tuna. Made by <a href={PORTFOLIO}>Danyal Shah</a>, a software engineer in Islamabad.{' '}
            <a href={REPO}>Read the code</a>.
          </p>
          <p className="credits">
            Tonos learned Greek from open word lists and texts: <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a>,{' '}
            <a href="https://el.wikipedia.org">Greek Wikipedia</a>, <a href="https://github.com/common-voice/common-voice">Common Voice</a>,{' '}
            <a href="http://elspell.math.upatras.gr">elspell</a> and the <a href="https://github.com/nlpaueb/greeklish">AUEB Greeklish data</a>. The{' '}
            <a href={`${REPO}/blob/main/DATA.md`}>full list</a> has their licences.
          </p>
        </div>
      </footer>
    </>
  );
}
