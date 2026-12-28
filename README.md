<img src="docs/logo.svg" width="72" alt="">

# Tonos

Type Greek with English letters, get it back in proper Greek, with every accent.

**[Try it: tonos-greek.vercel.app](https://tonos-greek.vercel.app)** · [How it reads, in plain words](https://danyal-shah.vercel.app/tonos.html)

![A message in Greeklish on a sheet of paper, next to an open tin with the same message in Greek](docs/home.webp)

*Tonos* (τόνος) is the Greek word for the accent on a word. It also means tuna, which is why the accents are fish.

Greeks often text in **Greeklish**, Greek written with Latin letters. There is no agreed spelling. "I want", θέλω, can be `thelo` by sound, `8elw` by look or `uelv` by where the keys are. Going back to proper Greek means working out the letters, the spelling (five ways to write the sound "i"), the accents and which words are really English.

## How good is it?

Researchers at the Athens University of Economics and Business collected real Greeklish and had several people write out each message in Greek ([Toumazatos et al., 2024](https://aclanthology.org/2024.lrec-main.1330/)). This is the share of words that come out differently from what those people wrote. A wrong accent, capital or full stop counts as a wrong word. Lower is better.

| | Comments on a sports site (100) | Messages to a TV show's chatbot (126) |
|---|---:|---:|
| **Tonos** | **13.6%** | **16.2%** |
| GPT-4, shown 6 examples | 18.4% | 22.7% |
| All Greek to Me, the best-known converter | 24.5% | 30.5% |
| ByT5, the paper's best fine-tuned model | 26.0% | 38.2% |
| One person against the others | 13 to 16% | 9 to 11% |

- The other scores come from the paper, so GPT-4 is the 2024 one. Newer models may do better.
- None of these 226 messages were used to build or tune Tonos. A third set from the same paper was used for tuning, and there it gets 16.6%.
- My scoring gives the paper's own numbers back for the systems whose answers they published.
- It is still wrong about one word in seven by this strict count. It marks the words it is unsure of, and any word can be changed with a tap.

## How it works

Everything in `engine/tonos/` is written from scratch in Python and NumPy. There is no neural network.

1. **Sounds** (`sounds.py`). A Greek word and everything people might type for it share a sound key: `skhnh`, `skini` and σκηνή are all `SKINI`. Finding the candidates among 318,000 words is one lookup.
2. **Habits** (`habits.py`). How likely is someone to type ω as `w`, `o` or `v`? The engine keeps three sets of habits (by sound, by look, by keys) and learned them from 504 forum posts without any translations, by reading them, counting, and reading them again.
3. **Neighbours** (`words.py`). Which word tends to follow which, from 926,000 word pairs. That's how `ti` becomes τι in one place and τη in another.
4. **The best path** (`sentence.py`). An exact search over all readings of the sentence, once per habit. Running it forwards and backwards also gives a chance for every single word.
5. **New words** (`letters.py`). A name no list has is spelled letter by letter from what usually follows what in Greek, keeping the rule that the accent falls on one of the last three syllables.

A typical message takes about 40 ms. The words it is least sure of get a red fish: one word in ten on the test messages, and those hold two thirds of its mistakes.

## What's in the repo

| Folder | |
|---|---|
| `engine/` | The Python service: `tonos/` is the engine, `train/` rebuilds its data and takes the scores, `data/` is what it learned |
| `web/` | The site: Next.js, TypeScript, Postgres for the optional accounts |
| `web/art/` | Builds the tin, the lemon and the rest in three.js and saves them as pictures, so visitors don't download a 3D engine |
| `classifier/` | Where this began: [a model that tells Greeklish from English](classifier/README.md), first built as a technical assessment |

Messages are worked out in memory and not stored, unless someone signs in and presses Keep.

## Run it

You need Python 3.13 and Node 24.

```sh
cd engine
pip install -r requirements-dev.txt
uvicorn main:app --port 8000

cd ../web
npm install
npm run build && npm start      # http://localhost:3000
```

For accounts, copy `web/.env.example` to `web/.env.local` and point it at any Postgres.

```sh
cd engine && pytest                       # the engine
cd web && npm test && npm run e2e         # the site, on a desktop and a phone

cd engine
python -m train.build ../sources          # count words and pairs again (fetches the texts first)
python -m train.learn                     # learn people's typing habits again
python -m train.score ../sources          # take the scores above again
```

## Licence

The code is MIT. The files in `engine/data/` are counts from open texts and are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [DATA.md](DATA.md) lists every source. Typeface: [Commissioner](https://github.com/kosbarts/Commissioner), OFL.
