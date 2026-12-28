import type { ReactNode } from 'react';

import { Letters } from './Greek';

const WAYS: { name: string; typed: string; why: ReactNode; people: number }[] = [
  { name: 'By sound', typed: 'thelo', why: 'th sounds like θ, and o sounds like ω.', people: 209 },
  { name: 'By look', typed: '8elw', why: '8 looks like θ, and w looks like ω.', people: 292 },
  { name: 'By keys', typed: 'uelv', why: 'On a Greek keyboard, θ is on the U key and ω is on the V.', people: 3 },
];

/** One Greek word and the three habits people have for typing it. */
export function Ways() {
  return (
    <section className="ways" aria-labelledby="ways">
      <div className="wrap">
        <h2 id="ways">Three people type “I want”</h2>
        <ul>
          {WAYS.map(({ name, typed, why, people }) => (
            <li key={name}>
              <b className="typed">{typed}</b>
              <h3>{name}</h3>
              <p>{why}</p>
              <p className="small">{people} of 504 forum posts</p>
            </li>
          ))}
        </ul>
        <div className="all-become">
          <p className="greek" lang="el">
            <Letters text="θέλω" />
          </p>
          <p>Tonos works out which habit you have from a single message, then reads the rest of it that way.</p>
        </div>
      </div>
    </section>
  );
}
