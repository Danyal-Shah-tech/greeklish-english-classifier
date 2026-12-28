"""How Greek sounds, and the many ways people type it with Latin letters.

A word and everything someone might type for it share a sound key: a short string where letters that
get mixed up count as one. ``skhnh``, ``skini`` and ``σκηνή`` all have the key ``SKINI``. Finding the
candidates for a typed word is then a lookup, however many words the engine knows.
"""

from __future__ import annotations

import re
import unicodedata

GREEK = "α-ωάέήίόύώϊϋΐΰ"
PLAIN = str.maketrans("άέήίόύώΐΰϊϋΆΈΉΊΌΎΏΪΫ", "αεηιουωιυιυΑΕΗΙΟΥΩΙΥ")
ACUTE = "\u0301"

_PAIRS = {
    **dict.fromkeys(("ει", "οι", "υι"), "I"),
    **dict(ου="U", αυ="AV", ευ="EV", ηυ="IV", αι="E", μπ="V", ντ="D", γκ="G", γγ="G", ψ="PS"),
}
_SINGLE = dict(zip("αβγδεζηθικλμνξοπρστυφχω", "AVGDESIQIKLMNXOPRSTIVXO", strict=True))
_SOUND = {**_SINGLE, **_PAIRS}
EVERY_SOUND = "".join(sorted(set("".join(_SOUND.values()))))
_ACCENTED = frozenset("άέήίόύώΐΰ")
_GLIDE = re.compile(r"(?:ει|οι|[ιυ])(?=[αεηοωάέήόώ])")
_BEAT = re.compile("[οό][υύ]|[αεο][ιί]|[εέ][ιί]|[αεη][υύ]|[αεηιουωάέήίόύώϊϋΐΰ]")
_SOUNDS = re.compile("|".join(_PAIRS) + "|.")

# What a typed letter, or pair of letters, may stand for. The likeliest reading comes first. "-" is silent.
_ONE = dict(
    a="A", b="V", c="K S X PS", d="D", e="E", f="V", g="G", h="I X -", i="I", j="X S I G", k="K", l="L", m="M",
    n="N", o="O", p="P", q="Q K", r="R", s="S", t="T", u="U I V Q", v="V O N", w="O V S", x="X", y="I G GI", z="S",
)  # fmt: skip
_ONE |= {"0": "O", "3": "X E", "4": "PS", "6": "S", "8": "Q", "9": "Q", "@": "A", "$": "S"}
_TWO = dict(
    ai="E AI", ay="AV E AI", au="AV AI", ey="EV I EI", eu="EV", ei="I EI", oi="I", oy="U I", ou="U", ui="I",
    yi="I GI", uy="I", ee="I E", oo="U O", mp="V", mb="V MV", nt="D NT", nd="D ND", ng="G NG", gk="G", gg="G",
    nk="G NK", gh="G GX GI", nx="NX GX", th="Q TI TX", dh="D DI", kh="X KI", ch="X KI SI TS", sh="S SI X SX",
    ks="X", cs="X", xs="X", ps="PS", ph="V PI PX", tz="TS", ts="TS", dz="TS DS", tj="TS",
)  # fmt: skip
_READINGS = {k: [x.strip("-") for x in v.split()] for k, v in {**_ONE, **_TWO}.items()}


def plain(word: str) -> str:
    """The word in small letters with no accents, and σ for ς."""
    return word.lower().translate(PLAIN).replace("ς", "σ")


def one_slip_away(key: str) -> set[str]:
    """Keys that differ by one sound: one missing, one extra or one wrong."""
    halves = [(key[:i], key[i:]) for i in range(len(key) + 1)]
    out = {a + b[1:] for a, b in halves if b}
    for sound in EVERY_SOUND:
        out |= {a + sound + b for a, b in halves} | {a + sound + b[1:] for a, b in halves if b}
    return {squeeze(k) for k in out} - {key}


def accents(word: str) -> int:
    return unicodedata.normalize("NFD", word).count(ACUTE)


def beats(text: str) -> int:
    """How many syllables. An ι that glides into the next vowel, as in για, makes none of its own."""
    return len(_BEAT.findall(_GLIDE.sub("", text)))


def well_accented(word: str) -> bool:
    """Greek allows one accent, on one of the last three syllables, and a word of one syllable goes without."""
    at = next((i for i, c in enumerate(word) if c in _ACCENTED), None)
    return beats(word) <= 1 if at is None else beats(word[at + 1 :]) <= 2


def squeeze(text: str) -> str:
    return re.sub(r"(.)\1+", r"\1", text)


def sound_key(greek: str) -> str:
    return squeeze("".join(_SOUND.get(s, "") for s in _SOUNDS.findall(plain(greek))))


def sound_keys(latin: str, most: int = 600) -> list[str]:
    """Every sound key a typed word could have, likeliest first."""
    reached: list[dict[str, float]] = [{} for _ in range(len(latin) + 1)]
    reached[0][""] = 0.0
    for i in range(len(latin)):
        sofar = sorted(reached[i].items(), key=lambda item: item[1])[:most]
        for size in (2, 1):
            typed = latin[i : i + size]
            if len(typed) < size:
                continue
            onward = reached[i + size]
            for rank, sound in enumerate(_READINGS.get(typed, ())):
                for key, cost in sofar:
                    new = squeeze(key + sound)
                    if cost + rank < onward.get(new, float("inf")):
                        onward[new] = cost + rank
    return sorted(reached[-1], key=reached[-1].get)[:most]
