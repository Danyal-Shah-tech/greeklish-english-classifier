"""Greeklish vs English from letter patterns instead of whole words.

Usage:
    python letters.py                      # test, then write results/letters.json
    python letters.py --export model.json  # also write a small model file that a browser can run

Greeklish has no fixed spelling, so whole words are often new to the model. Runs of one to four letters
("th", "ous", "ksi") repeat across spellings. Digits stay in, because 8 often stands for theta.

The scraped English is mostly encyclopedia prose, so a model trained on it alone calls "i love pizza" Greek.
Training therefore also gets short made-up phrases of common words in both languages (words/), with the Greek
words written in Latin letters the ways people really type them. Test sentences are never touched.
"""

import argparse
import json
import random
import re
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedKFold, train_test_split
from sklearn.pipeline import make_pipeline

SEED = 42
PHRASES = 8000
LINK = re.compile(r"https?://\S+|www\.\S+|\S+\.(?:com|org|gr|net)\S*|/?wiki/\S+")


def clean(text: str) -> str:
    """Lower-case letters and digits with single spaces. Links go first: they are in neither language."""
    return " ".join(re.sub(r"[^a-z0-9]+", " ", LINK.sub(" ", str(text).lower())).split())


def load(path: str) -> pd.DataFrame:
    """Cleaned sentences with at least one real word, each kept once so none is in both train and test."""
    df = pd.read_csv(path).dropna(subset=["text", "label"])
    df["text"] = df.text.map(clean)
    df = df[df.text.str.contains(r"[a-z]{2}")]
    return df.drop_duplicates("text").reset_index(drop=True)


# How people type Greek on a Latin keyboard. The most common choice comes first and is drawn most often.
PAIRS = {
    "ου": ["ou", "ou", "u"],
    "αι": ["ai", "ai", "e"],
    "ει": ["ei", "ei", "i"],
    "οι": ["oi", "oi", "i"],
    "μπ": ["mp", "b"],
    "ντ": ["nt", "d"],
    "γκ": ["gk", "g"],
    "γγ": ["gg", "ng"],
    "αυ": ["au", "af", "av"],
    "ευ": ["eu", "ef", "ev"],
    "τσ": ["ts"],
    "τζ": ["tz"],
}
LETTERS = {
    "α": "a",
    "β": "bv",
    "γ": "g",
    "δ": "d",
    "ε": "e",
    "ζ": "z",
    "η": "ih",
    "ι": "i",
    "κ": "k",
    "λ": "l",
    "μ": "m",
    "ν": "n",
    "ο": "o",
    "π": "p",
    "ρ": "r",
    "σ": "s",
    "ς": "s",
    "τ": "t",
    "υ": "yui",
    "φ": "f",
    "ω": "ow",
    "ϊ": "i",
    "ϋ": "y",
    "θ": ["th", "th", "8"],
    "ξ": ["ks", "x", "3"],
    "χ": ["x", "h", "ch"],
    "ψ": ["ps"],
}


def latin(word: str, rng: random.Random) -> str:
    """One plausible Greeklish spelling: "θελω" becomes "thelo", "thelw" or "8elo"."""
    out, i = [], 0
    while i < len(word):
        pair = PAIRS.get(word[i : i + 2])
        out.append(rng.choice(pair or list(LETTERS[word[i]])))
        i += 2 if pair else 1
    return "".join(out)


def everyday(count: int, seed: int = SEED) -> pd.DataFrame:
    """Every common word once, then `count` made-up phrases of one to six of them, common ones more often."""
    rng = random.Random(seed)
    rows = []
    for label, name in (("English", "english"), ("greeklish", "greek")):
        words = Path(f"words/{name}.txt").read_text(encoding="utf-8").split()
        weights = [1 / (rank + 60) for rank in range(len(words))]
        phrases = [[word] for word in words]
        phrases += [rng.choices(words, weights, k=rng.randint(1, 6)) for _ in range(count)]
        for phrase in phrases:
            rows.append(
                (clean(" ".join(phrase if name == "english" else [latin(w, rng) for w in phrase])), label)
            )
    return pd.DataFrame(rows, columns=["text", "label"]).drop_duplicates("text")


class Letters:
    """The model: letter patterns weighted by TF-IDF, then logistic regression."""

    def __init__(self, phrases: int = PHRASES):
        self.phrases = phrases
        self.pipe = make_pipeline(
            TfidfVectorizer(analyzer="char_wb", ngram_range=(1, 4), sublinear_tf=True, min_df=4),
            LogisticRegression(C=10, max_iter=3000),
        )

    def fit(self, text: pd.Series, label: pd.Series) -> "Letters":
        extra = everyday(self.phrases) if self.phrases else pd.DataFrame({"text": [], "label": []})
        self.pipe.fit(pd.concat([text, extra.text]), pd.concat([label, extra.label]))
        return self

    def predict(self, text: pd.Series):
        return self.pipe.predict(text)


def evaluate(df: pd.DataFrame) -> tuple[dict, pd.DataFrame]:
    x_train, x_test, y_train, y_test = train_test_split(
        df.text, df.label, test_size=0.2, random_state=SEED, stratify=df.label
    )
    model = Letters().fit(x_train, y_train)
    pred = model.predict(x_test)
    folds = StratifiedKFold(5, shuffle=True, random_state=SEED).split(df.text, df.label)
    scores = [
        accuracy_score(
            df.label.iloc[held],
            Letters().fit(df.text.iloc[seen], df.label.iloc[seen]).predict(df.text.iloc[held]),
        )
        for seen, held in folds
    ]
    chat = pd.read_csv("words/chat.csv")
    chat_pred = model.predict(chat.text.map(clean))
    labels = ["English", "greeklish"]
    metrics = {
        "rows": len(df),
        "test_rows": len(x_test),
        "right": int((pred == y_test).sum()),
        "accuracy": round(accuracy_score(y_test, pred), 4),
        "macro_f1": round(f1_score(y_test, pred, average="macro"), 4),
        "confusion": confusion_matrix(y_test, pred, labels=labels).tolist(),
        "five_fold_accuracy": [round(s, 4) for s in scores],
        "five_fold_mean": round(float(np.mean(scores)), 4),
        "chat_rows": len(chat),
        "chat_right": int((chat_pred == chat.label).sum()),
    }
    errors = pd.DataFrame({"sentence": x_test, "actual": y_test, "predicted": pred})
    return metrics, errors[errors.actual != errors.predicted]


def export(df: pd.DataFrame, path: str) -> int:
    """Train on every sentence and write {"bias", "patterns": {pattern: [idf, weight]}}."""
    vectorizer, model = (step for _, step in Letters().fit(df.text, df.label).pipe.steps)
    assert list(model.classes_) == ["English", "greeklish"]
    names = vectorizer.get_feature_names_out()
    rows = {
        n: [round(float(i), 3), round(float(w), 3)]
        for n, i, w in zip(names, vectorizer.idf_, model.coef_[0], strict=True)
    }
    Path(path).write_text(
        json.dumps({"bias": round(float(model.intercept_[0]), 4), "patterns": rows}, separators=(",", ":"))
    )
    return len(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", default="Raw_dataset.csv")
    parser.add_argument("--export", metavar="FILE")
    args = parser.parse_args()
    data = load(args.data)
    result, wrong = evaluate(data)
    Path("results/letters.json").write_text(json.dumps(result, indent=2) + "\n")
    wrong.to_csv("results/letters_errors.csv", index=False)
    print(json.dumps(result, indent=2))
    print(wrong.to_string(index=False))
    if args.export:
        print(export(data, args.export), "patterns written to", args.export)
