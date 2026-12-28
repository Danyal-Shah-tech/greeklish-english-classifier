# Greeklish vs English sentence classifier

This is where [Tonos](../README.md) began. Everything below still works on its own.

Detects whether a short sentence is **Greeklish** (Greek written in Latin characters, e.g. *"den eixa ellinika sto kinito mou"*) or **English**. Built as a technical assessment for an AI developer role: scrape real forum text, clean it, train a classifier and evaluate it.

Greeklish is a *romanised* language, the same kind of problem as **Roman Urdu**: there is no standard spelling, numbers stand in for letters (`8` for θ) and writers mix in English. That makes it a useful testbed for my research interest in NLP for code-mixed and romanised text.

**[Try it in your browser](https://danyal-shah-tech.github.io/greek-or-english.html)**: the second model below is small enough to run on the page itself, so nothing you type is sent anywhere.

## Results

Two models, same sentences, same 80/20 split (seed 42).

| | Looks at | Forum sentences it had never seen | Five-fold mean | 60 everyday messages |
|---|---|---:|---:|---:|
| `evaluate.py` | whole words | 168 of 177 (94.9%) | | |
| `letters.py` | runs of 1 to 4 letters | 170 of 176 (96.6%) | 97.3% | 60 of 60 |

The second model reads letter patterns (`th`, `ous`, `ksi`) instead of whole words, keeps digits (`8` often means θ) and drops links. The counts differ by one because it also removes duplicates after cleaning.

**What the first test hid.** The scraped English comes mostly from encyclopedia pages, so a letter model trained on it alone called "i love pizza" Greek. It now also trains on common words of both languages and on made-up phrases of them, with the Greek words spelled in Latin letters the ways people type them (`thelo`, `thelw`, `8elo`). Those phrases never enter the test. `words/chat.csv` holds 60 everyday messages, 30 in each language, written only to check this.

![Confusion matrix](results/confusion_matrix.png)

The matrix shows the first model.

## Error analysis

**`letters.py`:** all 6 errors are labelled Greeklish and predicted English, and none of them is really Greek: `true that`, `ummm`, `org`, `omfg the paiiiiiiin`, another line of English slang and a piece of an image link ([`results/letters_errors.csv`](results/letters_errors.csv)). What is left is label noise.

**`evaluate.py`:** all 9 errors are Greeklish sentences predicted as English ([`results/errors.csv`](results/errors.csv)). They fall into three groups:

- **Very short or slang Greeklish:** `fantazese pragmata`, `ponai e`, `karkinaki`, `omfg paiiiiiiin`. Two or three words give word-level TF-IDF too little signal, and stretched spellings like *paiiiiiiin* are unseen tokens.
- **Code-mixed text:** `pliz mathe anaptuksh paragrafwn` mixes an English-style word (*pliz*) with Greeklish.
- **Label noise from scraping:** `jpeg`, `httpspreview`, `itaiedpmcpfa` and `great legal mind` are not Greeklish at all. They were labelled Greeklish because of the forum they came from.

**What came out of this:** the first three ideas from this list (keep digits, use letter patterns, remove links before labelling) became `letters.py`. Still to do: a test set checked by hand, so noisy labels don't distort the scores.

## How it works

1. **Data collection** (`main.ipynb`): scrape Greek forum posts (Greeklish) and English text, then split them into sentences.
2. **Preprocessing:** lowercase, remove every non-letter character (punctuation, digits, URL symbols), remove English stopwords. Output: `preprocessed_dataset.csv`.
3. **Model:** TF-IDF (5,000 word features) + logistic regression.
4. **Evaluation:** `evaluate.py` retrains the same pipeline and writes metrics, a confusion matrix and the misclassified sentences.
5. **Letter model:** `letters.py` trains, tests and exports the smaller model that runs in the browser.

## Repository

| File | Contents |
|---|---|
| `main.ipynb` | Full pipeline: scraping, preprocessing, training, evaluation (original Colab notebook) |
| `evaluate.py` | Reproducible training + evaluation script |
| `letters.py` | Letter-pattern model: training, evaluation and export for the browser |
| `words/` | Common English and Greek words, and the 60 everyday test messages |
| `Raw_dataset.csv` | Scraped sentences before cleaning |
| `preprocessed_dataset.csv` | Cleaned sentences with labels (885 rows) |
| `model/` | Saved classifier and TF-IDF vectorizer from the notebook |
| `results/` | Metrics, confusion matrix and errors from `evaluate.py` |
| `Documentation.pdf` | Write-up submitted with the assessment |

## Run

```sh
cd classifier
python -m pip install -r requirements.txt
python evaluate.py
python letters.py --export model.json
```

The notebook was written for Google Colab and reads files from `/content/`. Change those paths to run it locally.

## Data note

Text was scraped from public forums for this assessment. Scraped labels are noisy (see error analysis), so treat the scores as indicative rather than a benchmark.

The word lists in `words/` come from [wordfreq](https://github.com/rspeer/wordfreq) by Robyn Speer, shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). I kept the 4,000 most common words of each language and removed offensive ones.
