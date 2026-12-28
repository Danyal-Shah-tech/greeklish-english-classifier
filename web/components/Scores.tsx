import scores from '@/data/scores.json';
import { REPO } from '@/lib/site';

const PAPER = 'https://aclanthology.org/2024.lrec-main.1330/';
const SETS = [
  { key: 'gazzetta_accepted', name: 'Comments on a sports site' },
  { key: 'survivorbot_msc', name: 'Messages to a TV show’s chatbot' },
] as const;
const MOST = 32;

/** How many words out of 100 each one gets wrong, on messages Tonos had never seen. */
export function Scores() {
  return (
    <section className="scores" aria-labelledby="scores">
      <div className="wrap">
        <div>
          <h2 id="scores">How often is it wrong?</h2>
          <p>
            Researchers in Athens collected real Greeklish and asked several people to write each message in Greek. Here is how many words out of 100 come out differently from what
            those people wrote. A missing accent or capital counts as wrong too.
          </p>
          <p>People don’t fully agree with each other either, so nobody gets to zero.</p>
          <p className="small">
            The scores for GPT-4 and All Greek to Me are from <a href={PAPER}>the 2024 study</a> that made this test. Newer models may do better. None of these 226 messages were
            used to build or tune Tonos, and <a href={`${REPO}#how-good-is-it`}>you can run the test yourself</a>.
          </p>
        </div>
        <div className="charts">
          {SETS.map(({ key, name }) => {
            const set = scores[key];
            const bars = [
              { who: 'Tonos', value: set.words, ours: true },
              { who: 'GPT-4', value: set.paper['GPT-4'].words },
              { who: 'All Greek to Me', value: set.paper['All Greek to Me'].words },
            ];
            const [low, high] = set.people_differ.map(Math.round);
            return (
              <table key={key} className="chart">
                <caption>{name}</caption>
                <thead className="unseen">
                  <tr>
                    <th scope="col">Who</th>
                    <th scope="col">Words wrong out of 100</th>
                  </tr>
                </thead>
                <tbody>
                  {bars.map(({ who, value, ours }) => (
                    <tr key={who} className={ours ? 'ours' : undefined}>
                      <th scope="row">{who}</th>
                      <td>
                        <i style={{ width: `${(value / MOST) * 100}%` }} aria-hidden="true" />
                        <span>{Math.round(value)}</span>
                      </td>
                    </tr>
                  ))}
                  <tr className="people">
                    <th scope="row">One person against the others</th>
                    <td>
                      <i style={{ marginLeft: `${(low / MOST) * 100}%`, width: `${((high - low) / MOST) * 100}%` }} aria-hidden="true" />
                      <span>
                        {low} to {high}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            );
          })}
        </div>
      </div>
    </section>
  );
}
