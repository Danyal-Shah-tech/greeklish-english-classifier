"""Learns how people spell Greek with Latin letters, from 504 real forum sentences that nobody has translated.

    python -m train.learn

It starts from three rough guesses at people's habits: by sound, by look and by where the keys are. Then it
goes round: read every sentence with the current habits, see which letters people used for which sounds, and
update the habits from that. The sentences are the ones the classifier in this repo was trained on.
"""

from __future__ import annotations

import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

from tonos.habits import NAMES, Habits, Table
from tonos.sentence import Engine

HERE = Path(__file__).parents[1]
ROUNDS = 4
TRUST = (12, 12, 40)  # how many sightings each first guess is worth; hardly anyone here types by keys

COMMON = {
    "α": "a", "β": "v b", "γ": "g y", "δ": "d", "ε": "e", "ζ": "z", "η": "i h", "θ": "th 8 u 9 q", "ι": "i", "κ": "k c", "λ": "l", "μ": "m",
    "ν": "n v", "ξ": "ks x 3 j xs", "ο": "o 0", "π": "p", "ρ": "r p", "σ": "s w c", "τ": "t", "υ": "y u i", "φ": "f ph", "χ": "x h ch kh",
    "ψ": "ps 4 c y", "ω": "o w v", "ου": "ou u oy ow oo", "αυ": "au af av ay", "ευ": "eu ef ev ey", "αι": "ai e", "ει": "ei i", "οι": "oi i",
    "υι": "ui i yi", "μπ": "mp b mb", "ντ": "nt d nd", "γκ": "gk g ng nk", "γγ": "gg ng g", "τζ": "tz j", "τσ": "ts tz", "γχ": "gx nx gh",
    "κσ": "ks x", "λλ": "l ll", "σσ": "s ss", "ττ": "t tt", "ππ": "p pp", "μμ": "m mm", "νν": "n nn", "κκ": "k kk", "ρρ": "r rr", "ββ": "v vv",
    "γι": "gi gh y yi ghi j gy",
}  # fmt: skip
GUESSES: dict[str, dict[str, dict[str, float]]] = {
    "sound": {
        "η": {"i": 0.9, "h": 0.1}, "θ": {"th": 0.97, "8": 0.03}, "ξ": {"x": 0.4, "ks": 0.58, "3": 0.02},
        "χ": {"h": 0.55, "x": 0.25, "ch": 0.15, "kh": 0.05}, "ω": {"o": 0.93, "w": 0.07}, "υ": {"i": 0.5, "y": 0.45, "u": 0.05},
    },
    "look": {
        "η": {"h": 0.85, "i": 0.15}, "θ": {"8": 0.45, "th": 0.55}, "ξ": {"ks": 0.55, "3": 0.25, "x": 0.2},
        "χ": {"x": 0.97, "h": 0.03}, "ω": {"w": 0.88, "o": 0.12}, "υ": {"y": 0.6, "u": 0.35, "i": 0.05},
    },
    "keys": {
        "η": {"h": 0.99, "i": 0.01}, "θ": {"u": 0.9, "th": 0.1}, "ξ": {"j": 0.95, "ks": 0.05}, "χ": {"x": 0.99, "h": 0.01},
        "ω": {"v": 0.95, "w": 0.05}, "υ": {"y": 0.98, "u": 0.02}, "ψ": {"c": 0.95, "ps": 0.05}, "ς": {"w": 0.5, "s": 0.5},
        "β": {"b": 0.98, "v": 0.02}, "σ": {"s": 0.97, "w": 0.03},
    },
}  # fmt: skip


def first_guess(name: str) -> Table:
    table = {}
    for greek, ways in COMMON.items():
        shares = {typed: 2.2**-i for i, typed in enumerate(ways.split())}
        table[greek] = {typed: s / sum(shares.values()) for typed, s in shares.items()}
    return table | GUESSES[name]


def main() -> None:
    engine = Engine(HERE / "data")
    with (HERE.parent / "classifier/Raw_dataset.csv").open(encoding="utf-8", errors="replace") as file:
        sentences = [re.sub(r"https?\S+", "", row[0]) for row in csv.reader(file) if row[-1] == "greeklish"]
    guesses = [first_guess(name) for name in NAMES]
    tables = guesses
    for turn in range(ROUNDS):
        engine.habits = [Habits(t) for t in tables]
        engine.readings.cache_clear()
        seen = [defaultdict(Counter) for _ in NAMES]
        people = Counter()
        for sentence in sentences:
            answer = engine.convert(sentence)
            habit = NAMES.index(answer.habit)
            people[answer.habit] += 1
            for piece in answer.pieces:
                if piece.kind != "latin" or piece.kept or not piece.listed:
                    continue
                typed = re.sub(r"(.)\1{2,}", r"\1\1", "".join(c for c in piece.typed.lower() if c.isalnum() or c in "@$"))
                if engine.habits[habit].chance(piece.text.lower(), typed) < -14:
                    continue
                for greek, used in engine.habits[habit].steps(piece.text.lower(), typed):
                    if used in guesses[habit].get(greek, {}):
                        seen[habit][greek][used] += 1
        tables = [
            {
                greek: {typed: (seen[i][greek][typed] + trust * p) / (seen[i][greek].total() + trust) for typed, p in ways.items()}
                for greek, ways in guess.items()
            }
            for i, (guess, trust) in enumerate(zip(guesses, TRUST, strict=True))
        ]
        print(f"round {turn + 1}:", dict(people))
    (HERE / "data/habits.json").write_text(json.dumps(tables, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")


if __name__ == "__main__":
    main()
