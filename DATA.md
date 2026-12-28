# Where the data comes from

`engine/data/` holds what the engine learned: which words exist, how common they are, which follow which, and which letters follow which. These are counts. The texts themselves are not in this repo. `engine/train/build.py` fetches them.

| Source | Used for | Licence |
|---|---|---|
| [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave, from OpenSubtitles | How common each word is | CC BY-SA 4.0 |
| [elspell](http://elspell.math.upatras.gr) Greek dictionary, through [dictionary-el](https://www.npmjs.com/package/dictionary-el) | Which spellings are right, which words are names | MPL 1.1, GPL 2.0 or LGPL 2.1 |
| [Greek Wikipedia](https://el.wikipedia.org), the part in [Greek_dialect_corpus](https://github.com/StergiosChatzikyriakidis/Greek_dialect_corpus) | Word pairs, names | CC BY-SA |
| [AUEB Greeklish data](https://github.com/nlpaueb/greeklish) by Toumazatos, Pavlopoulos, Androutsopoulos and Vassos | Word pairs from its Greek training texts. Its real messages are the test, and one of the three sets was used for tuning | Apache 2.0 |
| [Common Voice](https://github.com/common-voice/common-voice) Greek sentences | Word pairs | CC0 |
| [UD Greek GUD](https://github.com/UniversalDependencies/UD_Greek-GUD) treebank | Word pairs | CC BY-SA 4.0 |
| [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer | Common English words, so they can be left alone | CC BY-SA 4.0 |
| 504 sentences from Greek forums in `classifier/Raw_dataset.csv` | How people type Greek with Latin letters | Scraped from public posts for the original classifier |

Because several sources ask for it, the files in `engine/data/` are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

The test comes from:

> Anastasios Toumazatos, John Pavlopoulos, Ion Androutsopoulos and Stavros Vassos. 2024. *Still All Greeklish to Me: Greeklish to Greek Transliteration.* LREC-COLING 2024, pages 15309–15319.
