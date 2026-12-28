"""The words the engine knows and which word tends to follow which, read straight from disk.

The files are sorted numpy arrays, opened without loading them, so the engine is awake in a moment.
``train/build.py`` writes them.
"""

from __future__ import annotations

from bisect import bisect_left
from functools import lru_cache
from hashlib import blake2b
from pathlib import Path

import numpy as np

from .sounds import sound_key

IN_DICTIONARY, TWO_ACCENTS, NAME = 1, 2, 4
MARKS = ("<start>", "<end>", ",", "<number>", "<english>", "<new>")
MARK_CHANCE = (1e-9, 0.12, 0.05, 0.01, 0.02, 1e-9)


def hashed(key: str) -> int:
    return int.from_bytes(blake2b(key.encode(), digest_size=8).digest(), "little")


class Words:
    def __init__(self, folder: Path) -> None:
        def read(name: str) -> np.ndarray:
            return np.load(folder / f"{name}.npy", mmap_mode="r")

        self._text, self._at = memoryview(read("word_text")), memoryview(read("word_at"))
        self._kind = memoryview(read("word_kind"))
        self.logp = read("word_logp")
        self._sounds, self._first = memoryview(read("sound")), memoryview(read("sound_at"))
        self._pair, self._pair_chance = read("pair"), read("pair_chance")
        self._rest = read("pair_rest")
        self.count = len(self.logp)
        self.start, self.end, self.comma, self.number, self.english, self.new = range(self.count, self.count + len(MARKS))
        self.never = float(np.load(folder / "word_never.npy"))
        self._alone = np.concatenate([0.8 * np.exp(np.maximum(self.logp, self.never)), np.array(MARK_CHANCE)])

    def text(self, word: int) -> str:
        return bytes(self._text[self._at[word] : self._at[word + 1]]).decode()

    def kind(self, word: int) -> int:
        return self._kind[word]

    def sounding(self, key: str) -> range:
        """Every known word with this sound key, the most common first."""
        h = hashed(key)
        i = bisect_left(self._sounds, h)
        return range(self._first[i], self._first[i + 1]) if i < len(self._sounds) and self._sounds[i] == h else range(0)

    @lru_cache(maxsize=4096)  # noqa: B019 (there is only ever one of these)
    def find(self, text: str) -> int | None:
        return next((w for w in self.sounding(sound_key(text)) if self.text(w) == text), None)

    def follows(self, before: np.ndarray, after: np.ndarray) -> np.ndarray:
        """log P(after | before) for every pairing."""
        keys = (before.astype(np.uint64)[:, None] << np.uint64(32)) | after.astype(np.uint64)
        spot = np.minimum(np.searchsorted(self._pair, keys), len(self._pair) - 1)
        seen = np.where(self._pair[spot] == keys, self._pair_chance[spot], 0.0)
        return np.log(seen + self._rest[before][:, None] * self._alone[after])
