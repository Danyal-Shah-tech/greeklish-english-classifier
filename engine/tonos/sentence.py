"""Turns a whole message into Greek: finds the candidates for each word, then the best path through them.

Each typed word has several possible readings. A reading scores well when people often type that word this
way (``habits``) and when it fits the words around it (``words``). The best path is exact, and running it
forwards and backwards also says how sure the engine is of every single word.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from functools import lru_cache
from itertools import compress, pairwise
from pathlib import Path

import numpy as np

from . import habits
from .letters import Letters
from .sounds import GREEK, one_slip_away, sound_keys
from .words import IN_DICTIONARY, NAME, TWO_ACCENTS, Words

SPELLING = 0.9  # how much the way it was typed counts against how well it fits
OPEN_ENGLISH, TO_ENGLISH, STAY_ENGLISH = math.log(0.05), math.log(0.01), math.log(0.5)
FROM_ENGLISH = math.log(0.5)
INVENTED = -7.0  # what it costs to spell a word no list has
SMALL_NAME = -2.0  # a name from abroad typed without its capital is less likely
MISTYPED = -7.0  # what it costs to read a word as a slip of the finger
UNKNOWN_LATIN, PER_LETTER = -10.0, -2.5
WEAK = -15.0  # below this, no known word fits and the engine tries spelling one
NEAR = 14.0  # readings this much worse than the best are dropped
MOST = 14
WARMTH = 2.0  # evens out the engine's confidence so that 80% sure is right 80% of the time
SMALL_WORD = -6.0  # log share of words like το, για and δεν
EVERYDAY = -13.0  # log share of a word met about twice in a million
STRAY = -7.0  # a second accent with no small word after it
ASKING = frozenset({"πως", "που"})  # how and where take an accent when they open a question
UNASKED = -8.0

LEANS = frozenset("μου σου του της μας σας τους το τα τον την τη τες τις με σε".split())
SHORT = {
    "k": "και", "ke": "και", "ki": "και κι", "dn": "δεν", "den": "δεν", "dld": "δηλαδή", "tpt": "τίποτα", "m": "μου με", "s": "σου σε",
    "t": "του το", "tn": "την τον", "ts": "της τις", "n": "να", "8a": "θα", "kn": "καν", "gt": "γιατί", "g": "για", "p": "που", "mn": "μην",
    "st": "στο", "twr": "τώρα", "klm": "καλημέρα", "klnxt": "καληνύχτα", "tlk": "τελικά", "epd": "επειδή", "oti": "ότι ό,τι", "kt": "κάτι",
    "klp": "κλπ", "ktl": "κτλ", "pc": "pc", "sagapo": "σ'αγαπώ", "sagapw": "σ'αγαπώ", "sagapaw": "σ'αγαπάω",
}  # fmt: skip
CUT = {
    "s": "σ", "t": "τ", "m": "μ", "ap": "απ", "gi": "γι", "k": "κ", "th": "θ", "8": "θ", "n": "ν", "ki": "κι", "par": "παρ", "kat": "κατ",
    "met": "μετ", "ol": "όλ", "a": "α", "p": "π", "d": "δ",
}  # fmt: skip

TOKEN = re.compile(
    rf"""(?P<leave>https?://\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.]+|[@\#]\w+|[:;=]-?[()DPpOo3*/|]+(?!\w)|<3|\bx[dD]+\b|\bI(?=\ [a-z]+['’]t\b))
    |(?P<number>\d+(?:[.,:/-]\d+)*(?![A-Za-z@$]))
    |(?P<cut>[A-Za-z8]{{1,3}}['’´`](?=[A-Za-z]{{2}}))
    |(?P<latin>[A-Za-zÀ-ÿ0-9@$]+(?:['’](?:t|s|m|re|ve|ll|d)\b)?)
    |(?P<greek>[Α-ΩΆ-ΏΪΫ{GREEK}]+)
    |(?P<space>\s+)
    |(?P<mark>.)""",
    re.X | re.S,
)
CONTRACTION = re.compile(r"[A-Za-z]+['’](t|s|m|re|ve|ll|d)$")
LAUGH = re.compile(r"a?(?:[xh]a*){2,}[xh]?$")
COUNTED = re.compile(r"(\d+)([a-z]{1,5})$")
CAPITALS = str.maketrans("ΆΈΉΊΌΎΏΪΫ", "ΑΕΗΙΟΥΩΙΥ")
TELLS = "ωηθχξυ"


@dataclass(frozen=True, slots=True)
class Reading:
    text: str
    word: int
    cost: float  # log chance of typing it like this
    free: bool = False  # not a counted word, so its neighbours say nothing about it
    kept: bool = False  # left in Latin letters


@dataclass(slots=True)
class Piece:
    typed: str
    kind: str
    text: str = ""
    sure: float = 1.0
    others: list[str] = field(default_factory=list)
    kept: bool = False
    listed: bool = True  # a dictionary has it, or it was never meant to be looked up


@dataclass(slots=True)
class Answer:
    pieces: list[Piece]
    habit: str
    tells: dict[str, str]

    @property
    def text(self) -> str:
        return "".join(p.text for p in self.pieces)


class Engine:
    def __init__(self, folder: Path) -> None:
        self.words, self.letters, self.habits = Words(folder), Letters(folder), habits.load(folder)
        lines = (line.rsplit(" ", 1) for line in (folder / "english.txt").read_text("utf-8").splitlines())
        self.english = {word: float(logp) for word, logp in lines}
        self.readings = lru_cache(maxsize=60_000)(self._readings)

    # -- one word -------------------------------------------------------------------------------------------

    def _readings(self, typed: str, habit: int) -> tuple[Reading, ...]:
        words, how = self.words, self.habits[habit]
        small = typed.lower()
        if len(small) > 3 and LAUGH.match(small):
            return (Reading(re.sub("[xh]", "χ", small).replace("a", "α"), words.new, -1.0, free=True),)
        bare = "".join(c for c in unicodedata.normalize("NFD", small) if c.isalnum() or c in "@$")
        bare = re.sub(r"(.)\1{2,}", r"\1\1", bare)[:40]

        def score(found: Iterable[int]) -> list[tuple[float, int]]:
            common = sorted(found, key=lambda w: -words.logp[w])[:160]
            odd = [SMALL_NAME * (typed[0].islower() and words.kind(w) & (NAME | IN_DICTIONARY) == NAME) for w in common]
            return sorted(((SPELLING * how.chance(words.text(w), bare) + float(words.logp[w]) + o, w) for w, o in zip(common, odd, strict=True)), reverse=True)

        keys = sound_keys(bare)
        scored = score({w for key in keys for w in words.sounding(key)})
        if len(bare) >= 5 and (not scored or scored[0][0] < WEAK):
            slips = {k for key in keys[:10] for k in one_slip_away(key)}
            near = score({w for key in slips for w in words.sounding(key)} - {w for _, w in scored})
            scored = sorted(scored + [(total + MISTYPED, w) for total, w in near], reverse=True)
        best = scored[0][0] if scored else -math.inf
        out = [Reading(words.text(w), w, total - float(words.logp[w])) for total, w in scored[:MOST] if total > best - NEAR]
        for text in SHORT.get(bare, "").split():
            word = words.find(text)
            out.append(Reading(text, words.new if word is None else word, math.log(0.35) if word is not None else -8.0, free=word is None))
        if len(bare) > 1 and best < WEAK:
            for total, text in self.letters.spell(bare, how):
                if words.find(text) is None:
                    out.append(Reading(text, words.new, SPELLING * total + INVENTED, free=True))
        if (m := COUNTED.match(small)) and m[1] != "8":
            for r in [r for r in self.readings(m[2], habit) if not r.free and not r.kept][:3]:
                out.append(Reading(m[1] + r.text, words.new, r.cost - 2 + 0.3 * float(words.logp[r.word]), free=True))
        latin = self.english.get(small.replace("’", "'"), UNKNOWN_LATIN + PER_LETTER * len(bare))
        out.append(Reading(typed, words.english, latin, free=True, kept=True))
        return tuple(out)

    # -- one sentence ---------------------------------------------------------------------------------------

    def _paths(self, slots: list[tuple[Reading, ...]], question: bool) -> tuple[float, list[int], list[np.ndarray]]:
        """The best path's score, the reading it picks in each slot, and how sure each reading is."""
        words = self.words
        steps = [self._step((Reading("", words.start, 0.0),), slots[0])]
        if question and len(slots) > 1:
            steps[0] += np.fromiter((UNASKED if r.text in ASKING else 0.0 for r in slots[0]), float, len(slots[0]))[None, :]
        steps += [self._step(a, b) for a, b in pairwise(slots)]
        steps.append(self._step(slots[-1], (Reading("", words.end, 0.0),)))
        best, back = np.zeros(1), []
        for step in steps:
            total = best[:, None] + step
            back.append(total.argmax(0))
            best = total.max(0)
        path, at = [], 0
        for came in back[:0:-1]:
            at = int(came[at])
            path.append(at)
        ahead, behind = [np.zeros(1)], [np.zeros(1)]
        for step in steps:
            ahead.append(_logsum(ahead[-1][:, None] + step / WARMTH, 0))
        for step in reversed(steps):
            behind.append(_logsum(step / WARMTH + behind[-1][None, :], 1))
        everything = float(ahead[-1][0])
        sure = [np.exp(a + b - everything) for a, b in zip(ahead[1:-1], behind[-2:0:-1], strict=True)]
        return float(best[0]), path[::-1], sure

    def _step(self, a: tuple[Reading, ...], b: tuple[Reading, ...]) -> np.ndarray:
        words = self.words
        before, after = (np.fromiter((r.word for r in side), np.int64, len(side)) for side in (a, b))
        step = words.follows(before, after)
        kept_a, kept_b, free = (np.fromiter(flags, bool) for flags in ((r.kept for r in a), (r.kept for r in b), (r.free for r in b)))
        step[:, free] = 0.0
        step += np.where(
            kept_b[None, :],
            np.where(kept_a[:, None], STAY_ENGLISH, OPEN_ENGLISH if a[0].word == words.start else TO_ENGLISH),
            np.where(kept_a[:, None], FROM_ENGLISH, 0.0),
        )
        double = np.fromiter((r.word < words.count and bool(words.kind(r.word) & TWO_ACCENTS) for r in a), bool, len(a))
        if double.any():
            loose = np.fromiter((r.text not in LEANS for r in b), bool, len(b))
            step += STRAY * (double[:, None] & loose[None, :])
        return step + np.fromiter((r.cost for r in b), float, len(b))[None, :]

    # -- a whole message ------------------------------------------------------------------------------------

    def convert(self, text: str, mine: Mapping[str, str] | None = None) -> Answer:
        """``mine`` holds the visitor's own spellings: what they type, in small letters, and what it should become."""
        mine = mine or {}
        pieces = [Piece(m[0], m.lastgroup or "mark") for m in TOKEN.finditer(text)]
        for p in pieces:
            letters = re.sub("[^A-Za-zÀ-ÿ]", "", p.typed)
            if p.kind == "latin" and (not letters or 2 * len(letters) < len(p.typed)) and p.typed.lower() not in mine:
                p.kind = "leave"
        sentences: list[list[int]] = [[]]
        questions = [False]
        for i, p in enumerate(pieces):
            if (p.kind == "mark" and p.typed in ".!?;…") or (p.kind == "space" and "\n" in p.typed):
                questions[-1] |= p.typed in "?;" and sentences[-1] != []
                sentences.append([])
                questions.append(False)
            elif p.kind in ("latin", "cut", "greek", "number") or p.typed == ",":
                sentences[-1].append(i)
        kept = [any(pieces[i].kind in ("latin", "cut") for i in s) for s in sentences]
        sentences, questions = list(compress(sentences, kept)), list(compress(questions, kept))

        tries = []
        for habit in range(len(self.habits)):
            slots = [[self._slot(pieces[i], habit, mine) for i in s] for s in sentences]
            paths = [self._paths(s, q) for s, q in zip(slots, questions, strict=True)]
            tries.append((sum(score for score, *_ in paths), -habit, slots, paths))
        _, habit, slots, paths = max(tries, key=lambda t: t[:2])
        chosen: dict[int, Reading] = {}
        for where, slot, (_, path, sure) in zip(sentences, slots, paths, strict=True):
            for i, readings, pick, chances in zip(where, slot, path, sure, strict=True):
                self._settle(pieces[i], readings, pick, chances)
                chosen[i] = readings[pick]
        self._write(pieces, chosen)
        return Answer(pieces, habits.NAMES[-habit], self._tells(pieces, chosen, -habit))

    def _slot(self, piece: Piece, habit: int, mine: Mapping[str, str]) -> tuple[Reading, ...]:
        words = self.words
        if piece.kind == "number":
            return (Reading(piece.typed, words.number, 0.0),)
        if piece.kind == "mark":
            return (Reading(",", words.comma, 0.0),)
        known = mine.get(piece.typed.lower())
        if piece.kind == "greek" or known:
            text = known or piece.typed
            word = words.find(text.lower())
            return (Reading(text, words.new if word is None else word, 0.0, free=word is None, kept=text.isascii()),)
        if piece.kind == "cut":
            start = CUT.get(piece.typed[:-1].lower())
            word = words.find(start) if start else None
            return (Reading(f"{start}'" if start else piece.typed, words.new if word is None else word, 0.0, free=True, kept=not start),)
        if CONTRACTION.match(piece.typed):
            return (Reading(piece.typed, words.english, -8.0, free=True, kept=True),)
        return self.readings(piece.typed, habit)

    def _settle(self, piece: Piece, readings: tuple[Reading, ...], pick: int, chances: np.ndarray) -> None:
        together: Counter[str] = Counter()
        for r, p in zip(readings, chances, strict=True):
            together[r.text] += float(p)
        best = readings[pick]
        piece.text, piece.kept = best.text, best.kept
        piece.sure = min(1.0, together[piece.text])
        if not best.kept and best.word < self.words.count and self.words.logp[best.word] > SMALL_WORD:
            # "to" could always be English. For the commonest Greek words that alone is no reason for doubt.
            piece.sure = min(1.0, piece.sure / max(1e-9, 1 - together[piece.typed]))
        if piece.kind == "latin":
            piece.listed = best.kept or bool(LAUGH.match(piece.typed.lower())) or self._everyday(best.word)
            piece.others = [t for t, p in together.most_common(7) if t != piece.text and t != piece.typed and p > 1e-4][:5]

    def _everyday(self, word: int) -> bool:
        """In the dictionary, or used so often that it hardly matters, like λάπτοπ."""
        return word < self.words.count and (bool(self.words.kind(word) & IN_DICTIONARY) or bool(self.words.logp[word] > EVERYDAY))

    def _write(self, pieces: list[Piece], chosen: dict[int, Reading]) -> None:
        """Capitals, and the Greek question mark."""
        opening, greek_so_far = True, False
        for i, p in enumerate(pieces):
            if i in chosen and p.kind in ("latin", "cut", "greek"):
                reading = chosen[i]
                if p.kind != "greek":
                    name = reading.word < self.words.count and bool(self.words.kind(reading.word) & NAME)
                    p.others = [self._case(t, p.typed, opening, self._is_name(t)) for t in p.others]
                    p.text = self._case(p.text, p.typed, opening, name)
                greek_so_far |= not p.kept
                opening = False
                continue
            p.text = p.text or p.typed
            if p.kind == "leave" or p.kind == "number":
                opening = False
            elif p.kind == "space":
                opening |= "\n" in p.typed
            elif p.typed in ".!?;…":
                trailing = p.typed == "…" or (p.typed == "." and i > 0 and pieces[i - 1].typed in (".", "…"))
                opening = not trailing
                if p.typed == "?" and (greek_so_far or (i > 0 and pieces[i - 1].text == ";")):
                    p.text = ";"
                if not (i + 1 < len(pieces) and pieces[i + 1].typed in ".!?;…"):
                    greek_so_far = False

    def _is_name(self, text: str) -> bool:
        word = self.words.find(text)
        return word is not None and bool(self.words.kind(word) & NAME)

    @staticmethod
    def _case(text: str, typed: str, opening: bool, name: bool) -> str:
        if text == typed and text.isascii():
            return text[0].upper() + text[1:] if opening and text.islower() else text
        letters = re.sub("[^A-Za-zÀ-ÿ]", "", typed)
        if len(letters) > 1 and letters.isupper():
            return text.upper().translate(CAPITALS)
        return text[0].upper() + text[1:] if name or opening or typed[0].isupper() else text

    def _tells(self, pieces: list[Piece], chosen: dict[int, Reading], habit: int) -> dict[str, str]:
        """For the letters people disagree on most, what this person types for them."""
        seen: dict[str, Counter[str]] = {g: Counter() for g in TELLS}
        for i, r in chosen.items():
            if pieces[i].kind == "latin" and r.word < self.words.count:
                for greek, typed in self.habits[habit].steps(r.text, pieces[i].typed.lower()):
                    if greek in seen and typed:
                        seen[greek][typed] += 1
        return {g: c.most_common(1)[0][0] for g, c in seen.items() if c}


def _logsum(x: np.ndarray, axis: int) -> np.ndarray:
    top = x.max(axis=axis, keepdims=True)
    return np.squeeze(top, axis) + np.log(np.exp(x - top).sum(axis=axis))
