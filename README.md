# Greeklish vs English sentence classifier

Detects whether a short sentence is **Greeklish** (Greek written in Latin characters, e.g. *"den eixa ellinika sto kinito mou"*) or **English**. Built as a technical assessment for an AI developer role: scrape real forum text, clean it, train a classifier and evaluate it.

Greeklish is a *romanised* language, the same kind of problem as **Roman Urdu**: there is no standard spelling, numbers stand in for letters (`8` for θ) and writers mix in English. That makes it a useful testbed for my research interest in NLP for code-mixed and romanised text.

![Confusion matrix](results/confusion_matrix.png)

## Results

Reproduced with `python evaluate.py` (stratified 80/20 split, seed 42).

| | Precision | Recall | F1 |
|---|---:|---:|---:|
| English | 0.897 | 1.000 | 0.945 |
| Greeklish | 1.000 | 0.909 | 0.952 |
| **Overall** | | | **Accuracy 0.949 · macro F1 0.949** |

Test set: 177 sentences (78 English, 99 Greeklish), from 885 cleaned sentences in total.

## Error analysis

All 9 errors are Greeklish sentences predicted as English ([`results/errors.csv`](results/errors.csv)). They fall into three groups:

- **Very short or slang Greeklish:** `fantazese pragmata`, `ponai e`, `karkinaki`, `omfg paiiiiiiin`. Two or three words give word-level TF-IDF too little signal, and stretched spellings like *paiiiiiiin* are unseen tokens.
- **Code-mixed text:** `pliz mathe anaptuksh paragrafwn` mixes an English-style word (*pliz*) with Greeklish.
- **Label noise from scraping:** `jpeg`, `httpspreview`, `itaiedpmcpfa` and `great legal mind` are not Greeklish at all. They were labelled Greeklish because of the forum they came from.

**What I would change next:** keep digits (in Greeklish `8` often means θ, so deleting it loses signal and turns URLs into tokens like *httpspreview*), character n-grams (more robust to creative spelling), filtering URLs, file names and non-words before labelling, and a human-checked test set so noisy labels don't distort the scores.

## How it works

1. **Data collection** (`main.ipynb`): scrape Greek forum posts (Greeklish) and English text, then split them into sentences.
2. **Preprocessing:** lowercase, remove every non-letter character (punctuation, digits, URL symbols), remove English stopwords. Output: `preprocessed_dataset.csv`.
3. **Model:** TF-IDF (5,000 word features) + logistic regression.
4. **Evaluation:** `evaluate.py` retrains the same pipeline and writes metrics, a confusion matrix and the misclassified sentences.

## Repository

| File | Contents |
|---|---|
| `main.ipynb` | Full pipeline: scraping, preprocessing, training, evaluation (original Colab notebook) |
| `evaluate.py` | Reproducible training + evaluation script |
| `Raw_dataset.csv` | Scraped sentences before cleaning |
| `preprocessed_dataset.csv` | Cleaned sentences with labels (885 rows) |
| `model/` | Saved classifier and TF-IDF vectorizer from the notebook |
| `results/` | Metrics, confusion matrix and errors from `evaluate.py` |
| `Documentation.pdf` | Write-up submitted with the assessment |

## Run

```sh
python -m pip install -r requirements.txt
python evaluate.py
```

The notebook was written for Google Colab and reads files from `/content/`. Change those paths to run it locally.

## Data note

Text was scraped from public forums for this assessment. Scraped labels are noisy (see error analysis), so treat the scores as indicative rather than a benchmark.
