"""Spells a word that isn't in any list, one letter at a time.

Names and slang never run out, so when no known word fits, the engine asks which Greek letters usually
follow each other and writes the word itself, accent included. ``mourinio`` becomes ``μουρίνιο``.
"""

from __future__ import annotations

import math
from bisect import bisect_left
from functools import lru_cache
from pathlib import Path

import numpy as np

from .habits import REPEAT, Habits
from .sounds import well_accented

ALPHABET = "^$αβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ"
CODE = {c: i + 1 for i, c in enumerate(ALPHABET)}
WITH_ACCENT = dict(zip("αεηιουω", "άέήίόύώ", strict=True))
FLOOR = math.log(1 / 45)


def packed(text: str) -> int:
    n = 0
    for c in text:
        n = n << 6 | CODE[c]
    return n


class Letters:
    def __init__(self, folder: Path) -> None:
        self._run, self._run_logp = (memoryview(np.load(folder / f"{n}.npy", mmap_mode="r")) for n in ("run", "run_logp"))
        self._back, self._back_logp = (memoryview(np.load(folder / f"{n}.npy", mmap_mode="r")) for n in ("back", "back_logp"))
        self.order = int(np.load(folder / "run_order.npy"))
        self.after = lru_cache(maxsize=200_000)(self._after)

    def _after(self, before: str, letter: str) -> float:
        """log P(letter | the letters before it), falling back to a shorter look behind when a run is new."""
        spent = 0.0
        while True:
            i = bisect_left(self._run, key := packed(before + letter))
            if i < len(self._run) and self._run[i] == key:
                return spent + self._run_logp[i]
            j = bisect_left(self._back, key := packed(before))
            if j < len(self._back) and self._back[j] == key:
                spent += self._back_logp[j]
            if not before:
                return spent + FLOOR
            before = before[1:]

    def spell(self, latin: str, habits: Habits, most: int = 2, width: int = 120) -> list[tuple[float, str]]:
        look = self.order - 1
        reached: list[dict[tuple[str, bool], float]] = [{} for _ in range(len(latin) + 1)]
        reached[0]["^", False] = 0.0
        for i in range(len(latin)):
            for (word, done), score in sorted(reached[i].items(), key=lambda item: -item[1])[:width]:
                for size in (1, 2, 3):
                    end = i + size
                    if end > len(latin):
                        break
                    for greek, cost in habits.reads.get(latin[i:end], ()):
                        for letters in (greek,) if done else (greek, accented(greek)):
                            if not letters:
                                continue
                            new = word + (letters[:-1] + "ς" if end == len(latin) and letters.endswith("σ") else letters)
                            total = score + cost + sum(self.after(new[max(0, k - look) : k], new[k]) for k in range(len(word), len(new)))
                            state = (new, done or letters != greek)
                            if state[1] and not well_accented(new[1:]):
                                continue
                            if total > reached[end].get(state, -math.inf):
                                reached[end][state] = total
                if i and latin[i] == latin[i - 1] and score + REPEAT > reached[i + 1].get((word, done), -math.inf):
                    reached[i + 1][word, done] = score + REPEAT
        ends = [(score + self.after(word[-look:], "$"), word[1:]) for (word, _), score in reached[-1].items()]
        return sorted((e for e in ends if well_accented(e[1])), reverse=True)[:most]


def accented(greek: str) -> str:
    """The letters with an accent on the last vowel, or nothing if there is no vowel."""
    for i in range(len(greek) - 1, -1, -1):
        if greek[i] in WITH_ACCENT:
            return greek[:i] + WITH_ACCENT[greek[i]] + greek[i + 1 :]
    return ""
