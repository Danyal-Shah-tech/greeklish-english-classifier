"""How likely someone is to type a Greek word a certain way.

There is no single Greeklish. The engine keeps three sets of habits, learned from real forum posts:
people who type by sound (``thelo``), by look (``8elw``) and by where the keys are (``uelv``).
"""

from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path

from .sounds import plain

NAMES = ("sound", "look", "keys")
# Pairs that make one sound are read as one, so αι is never counted as an α and then an ι.
WHOLE = frozenset("ου αυ ευ αι ει οι υι μπ ντ γκ γγ λλ σσ ττ ππ μμ νν κκ ρρ ββ γι".split())
SLIP = math.log(2e-4)  # a letter that is missing, added or wrong
REPEAT = -2.5  # a letter typed twice

Table = dict[str, dict[str, float]]


class Habits:
    def __init__(self, table: Table) -> None:
        self.table = table
        self.cost = {g: {typed: math.log(p) for typed, p in ways.items()} for g, ways in table.items()}
        self.cost.setdefault("ς", self.cost["σ"])
        self.reads: dict[str, list[tuple[str, float]]] = defaultdict(list)
        for greek, ways in self.cost.items():
            for typed, cost in ways.items():
                self.reads[typed].append((greek, cost))

    def chance(self, greek: str, latin: str) -> float:
        """log P(typing ``latin`` for ``greek``), along the best way to line the two up."""
        return self._line_up(greek, latin)[0][-1][-1]

    def steps(self, greek: str, latin: str) -> list[tuple[str, str]]:
        """The best way to line them up, as (Greek letters, what was typed for them)."""
        _, came = self._line_up(greek, latin)
        at, out = (len(greek), len(latin)), []
        while at != (0, 0):
            i, j, letters, typed = came[at]
            out.append((letters, typed))
            at = (i, j)
        return out[::-1]

    def _line_up(self, greek: str, latin: str):
        word, n, m = plain(greek), len(greek), len(latin)
        if greek.endswith("ς"):
            word = word[:-1] + "ς"
        best = [[-math.inf] * (m + 1) for _ in range(n + 1)]
        best[0][0], came = 0.0, {}

        def reach(i: int, j: int, score: float, why: tuple) -> None:
            if score > best[i][j]:
                best[i][j], came[i, j] = score, why

        for i in range(n + 1):
            for j in range(m + 1):
                here = best[i][j]
                if here == -math.inf:
                    continue
                if i < n:
                    for size in (2,) if word[i : i + 2] in WHOLE else (2, 1):
                        letters = word[i : i + size]
                        for typed, cost in self.cost.get(letters, {}).items() if len(letters) == size else ():
                            if latin.startswith(typed, j):
                                reach(i + size, j + len(typed), here + cost, (i, j, letters, typed))
                    reach(i + 1, j, here + SLIP, (i, j, word[i], ""))
                    if j < m:
                        reach(i + 1, j + 1, here + SLIP, (i, j, word[i], ""))
                if j < m:
                    again = j > 0 and latin[j] == latin[j - 1]
                    reach(i, j + 1, here + (REPEAT if again else SLIP), (i, j, "", latin[j]))
        return best, came


def load(folder: Path) -> list[Habits]:
    return [Habits(table) for table in json.loads((folder / "habits.json").read_text("utf-8"))]
