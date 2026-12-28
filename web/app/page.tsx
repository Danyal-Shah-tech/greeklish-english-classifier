import { preload } from 'react-dom';

import { Scores } from '@/components/Scores';
import { Table } from '@/components/Table';
import { Ways } from '@/components/Ways';

export default function Home() {
  // The styles name these pictures, and browsers read styles late. Asking early means the tin is there from the start.
  for (const name of ['tin', 'lid', 'roll']) preload(`/table/${name}.webp`, { as: 'image', fetchPriority: name === 'roll' ? 'low' : 'high' });
  return (
    <main>
      <Table heading={<h1>Write Greeklish. Get proper Greek.</h1>} />
      <Ways />
      <Scores />
      <section className="phone" aria-labelledby="phone">
        <div className="wrap">
          <h2 id="phone">Keep it on your phone</h2>
          <p>
            Open your browser’s menu and choose “Add to Home screen”. On Android you can then share a message from any app to Tonos and read it in Greek. Nothing you write is
            stored unless you press Keep.
          </p>
        </div>
      </section>
    </main>
  );
}
