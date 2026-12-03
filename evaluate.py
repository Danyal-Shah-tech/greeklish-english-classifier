"""Reproduce the Greeklish vs English classifier and write an error analysis.

Usage:
    python evaluate.py                # uses preprocessed_dataset.csv
    python evaluate.py --data my.csv  # any CSV with `sentence` and `label` columns

Writes results/metrics.json, results/confusion_matrix.png and results/errors.csv.
"""
import argparse
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline


def main(data_path: str, out_dir: str = "results", seed: int = 42) -> dict:
    df = pd.read_csv(data_path).dropna(subset=["sentence", "label"])
    x_train, x_test, y_train, y_test = train_test_split(
        df.sentence, df.label, test_size=0.2, random_state=seed, stratify=df.label)

    # Same configuration as main.ipynb: TF-IDF (5,000 word features) + logistic regression.
    model = make_pipeline(TfidfVectorizer(max_features=5000),
                          LogisticRegression(max_iter=1000, random_state=seed))
    model.fit(x_train, y_train)
    pred = model.predict(x_test)

    out = Path(out_dir)
    out.mkdir(exist_ok=True)
    labels = list(model.classes_)
    report = classification_report(y_test, pred, output_dict=True, zero_division=0)
    metrics = {
        "rows": int(len(df)), "train_rows": int(len(x_train)), "test_rows": int(len(x_test)),
        "seed": seed, "accuracy": round(accuracy_score(y_test, pred), 4),
        "macro_f1": round(report["macro avg"]["f1-score"], 4),
        "per_class": {k: {m: round(v[m], 4) for m in ("precision", "recall", "f1-score")}
                      for k, v in report.items() if k in labels},
    }
    (out / "metrics.json").write_text(json.dumps(metrics, indent=2))

    cm = confusion_matrix(y_test, pred, labels=labels)
    fig, ax = plt.subplots(figsize=(4.2, 3.6))
    ax.imshow(cm, cmap="Blues")
    ax.set_xticks(range(len(labels)), labels)
    ax.set_yticks(range(len(labels)), labels)
    ax.set_xlabel("Predicted"); ax.set_ylabel("Actual")
    for i in range(len(labels)):
        for j in range(len(labels)):
            ax.text(j, i, cm[i, j], ha="center", va="center",
                    color="white" if cm[i, j] > cm.max() / 2 else "black", fontsize=13)
    ax.set_title(f"Test set (n={len(y_test)}), accuracy {metrics['accuracy']:.3f}")
    fig.tight_layout()
    fig.savefig(out / "confusion_matrix.png", dpi=160)

    errors = pd.DataFrame({"sentence": x_test, "actual": y_test, "predicted": pred})
    errors[errors.actual != errors.predicted].to_csv(out / "errors.csv", index=False)
    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", default="preprocessed_dataset.csv")
    parser.add_argument("--out", default="results")
    args = parser.parse_args()
    print(json.dumps(main(args.data, args.out), indent=2))
