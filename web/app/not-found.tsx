import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="plain">
      <h1>Nothing on this plate</h1>
      <p>The page you were looking for isn’t here.</p>
      <Link className="button" href="/">
        Go to the table
      </Link>
    </main>
  );
}
