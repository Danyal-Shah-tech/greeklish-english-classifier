'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="plain">
      <h1>The tin is stuck</h1>
      <p>That’s on Tonos, not on you.</p>
      <button type="button" className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
