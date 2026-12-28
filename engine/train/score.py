"""Scores the engine on the real messages of "Still All Greeklish to Me" (Toumazatos et al., LREC-COLING 2024).

    python -m train.score SOURCES

Three sets of real Greeklish, each written out in Greek by several people. The errors are counted the way
the paper counts them: against every person's version, capitals, accents and punctuation included.
``gazzetta_rejected`` was used for tuning. The other two were only ever used to take the score.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from tonos.sentence import Engine

HERE = Path(__file__).parents[1]
SETS = {"gazzetta_accepted": "unseen", "survivorbot_msc": "unseen", "gazzetta_rejected": "tuning"}
# Word and letter errors from the paper's Table 5.
PAPER = {
    "gazzetta_accepted": {"All Greek to Me": (24.54, 9.71), "ByT5-90s": (25.98, 11.17), "GPT-4": (18.36, 8.02)},
    "survivorbot_msc": {"All Greek to Me": (30.48, 14.66), "ByT5-90s": (38.22, 16.41), "GPT-4": (22.74, 9.44)},
    "gazzetta_rejected": {"All Greek to Me": (28.94, 11.17), "ByT5-90s": (29.61, 17.69), "GPT-4": (21.76, 10.80)},
}


def changes(a: list[str] | str, b: list[str] | str) -> int:
    """How many words (or letters) must be added, removed or replaced to turn one into the other."""
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        corner, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            corner, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, corner + (x != y))
    return row[-1]


def errors(pairs: list[tuple[str, str]]) -> tuple[float, float]:
    """Word errors and letter errors, as a share of what the people wrote."""
    pairs = [(right, given) for right, given in pairs if right.strip()]
    words = sum(changes(r.split(), g.split()) for r, g in pairs) / sum(len(r.split()) for r, _ in pairs)
    letters = sum(changes(r.strip(), g.strip()) for r, g in pairs) / sum(len(r.strip()) for r, _ in pairs)
    return round(100 * words, 2), round(100 * letters, 2)


def read(path: Path) -> list[str]:
    lines = path.read_text("utf-8").split("\n")
    return lines[:-1] if not lines[-1] else lines


def main(folder: str) -> None:
    data, engine, report = Path(folder) / "greeklish/data/real_world", Engine(HERE / "data"), {}
    for name, use in SETS.items():
        typed = read(data / f"greeklish/greeklish_{name}.txt")
        right = read(data / f"greek/greek_{name}.txt")
        people = [right[i : i + len(typed)] for i in range(0, len(right), len(typed))]
        began = time.perf_counter()
        given = [engine.convert(line).text for line in typed]
        took = 1000 * (time.perf_counter() - began) / len(typed)
        wrong_words, wrong_letters = errors([(r, g) for person in people for r, g in zip(person, given, strict=True)])
        apart = [errors([(r, g) for j, other in enumerate(people) if j != i for r, g in zip(other, one, strict=True)])[0] for i, one in enumerate(people)]
        report[name] = {
            "use": use, "messages": len(typed), "words": wrong_words, "letters": wrong_letters, "ms_per_message": round(took, 1),
            "people_differ": [min(apart), max(apart)], "paper": {k: {"words": w, "letters": c} for k, (w, c) in PAPER[name].items()},
        }  # fmt: skip
        print(name, use, report[name])
    (HERE / "train/scores.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
