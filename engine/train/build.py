"""Counts words, word pairs and letter runs in open Greek text, and packs them for the engine.

    python -m train.build SOURCES        (SOURCES is a folder; missing texts are fetched into it from GitHub and npm)

What it reads and who made it is listed in ../DATA.md. Only counts leave this file, never sentences.
"""

from __future__ import annotations

import math
import re
import subprocess
import sys
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Iterator
from pathlib import Path

import numpy as np

from tonos.letters import CODE, packed
from tonos.sounds import GREEK, accents, plain, sound_key
from tonos.words import IN_DICTIONARY, MARKS, NAME, TWO_ACCENTS, hashed

DATA = Path(__file__).parents[1] / "data"
WORD = re.compile(f"[{GREEK}]+$")
TOKEN = re.compile(rf"[Α-ΩΆ-ΏΪΫ{GREEK}A-Za-z]+(?:['’](?=[{GREEK}]))?|[.!;?…,]|\d+")
REPOS = {
    "subtitle-words": ("https://github.com/hermitdave/FrequencyWords", "content/2018/el"),
    "greeklish": ("https://github.com/nlpaueb/greeklish", "data"),
    "common-voice": ("https://github.com/common-voice/common-voice", "server/data/el"),
    "wikipedia": ("https://github.com/StergiosChatzikyriakidis/Greek_dialect_corpus", "SMG"),
    "treebank": ("https://github.com/UniversalDependencies/UD_Greek-GUD", ""),
}
BEAT = re.compile("ου|αι|ει|οι|υι|αυ|ευ|[αεηιουω]")
LONGEST_RUN = 7
STICKS = 4.0  # how much a word pair seen once still leaves to chance
SMALL = 1e-9


def fetch(sources: Path) -> None:
    for name, (address, folder) in REPOS.items():
        if not (sources / name).exists():
            subprocess.run(["git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--sparse", address, name], cwd=sources, check=True)
            subprocess.run(["git", "sparse-checkout", "set", *([folder] if folder else ["."])], cwd=sources / name, check=True)
    if not (sources / "package").exists():
        archive = subprocess.run(["npm", "pack", "-s", "dictionary-el@4.0.0"], cwd=sources, check=True, capture_output=True, text=True).stdout.strip()
        subprocess.run(["tar", "xzf", archive], cwd=sources, check=True)


def sentences(sources: Path) -> Iterator[tuple[str, float]]:
    """Every line of running text, with how much it counts. Talk counts more than parliament."""
    talk = sources / "greeklish/data/artificial/greek"
    for file, weight in (
        (talk / "greek_para5.txt", 4),
        (talk / "greek_friends.txt", 4),
        (sources / "common-voice/server/data/el/sentence-collector.txt", 2),
        (talk / "greek_europarl_training_100k.txt", 0.5),
    ):
        for line in file.open(encoding="utf-8"):
            yield line, weight
    for part in ("train", "test"):
        for line in (sources / f"treebank/el_gud-ud-{part}.conllu").open(encoding="utf-8"):
            if line.startswith("# text = "):
                yield line[9:], 2
    for file in sorted((sources / "wikipedia/SMG").glob("wiki_*")):
        for line in file.open(encoding="utf-8", errors="replace"):
            if len(line.strip()) >= 40 and line[0] != "<":
                yield line, 0.3


def count_pairs(sources: Path) -> tuple[Counter, Counter, dict[str, list[int]]]:
    pairs, seen, capitals = Counter(), Counter(), defaultdict(lambda: [0, 0])
    for line, weight in sentences(sources):
        line = unicodedata.normalize("NFC", line.strip().replace("΄", "'"))
        if line.upper() == line:
            continue
        before = "<start>"
        for token in [*TOKEN.findall(line), "."]:
            if token in ".!;?…":
                if before != "<start>":
                    pairs[before, "<end>"] += weight
                before = "<start>"
                continue
            if token == ",":
                word = token
            elif token[0].isdigit():
                word = "<number>"
            elif token[0].isascii():
                word = "<english>"
            else:
                word = token.lower()
                seen[word] += weight
                if before != "<start>":
                    capitals[word][token[0].isupper()] += 1
            pairs[before, word] += weight
            before = word
    return Counter({pair: n for pair, n in pairs.items() if n > 0.31}), seen, capitals


def dictionary(sources: Path) -> tuple[set[str], set[str]]:
    """The spell checker's words, and the ones it only knows with a capital."""
    small, capital = set(), set()
    for line in (sources / "package/index.dic").open(encoding="utf-8"):
        word = line.strip().split("/")[0]
        if WORD.match(word.lower()):
            (capital if word[0].isupper() else small).add(word.lower())
    return small | capital, capital - small


def choose_words(sources: Path, seen: Counter, known: set[str]) -> tuple[dict[str, float], float]:
    counts: Counter = Counter()
    for line in (sources / "subtitle-words/content/2018/el/el_full.txt").open(encoding="utf-8"):
        word, _, n = unicodedata.normalize("NFC", line.strip()).partition(" ")
        if WORD.match(word) and n.isdigit():
            counts[word] += int(n)
    for word, n in seen.items():
        if WORD.match(word):
            counts[word] += n * 15
    spellings = defaultdict(list)
    for word in counts:
        spellings[plain(word)].append(word)
    total = {}
    for same in spellings.values():
        # People leave accents out. Those counts belong to the proper spelling.
        proper = [w for w in same if w in known] or [w for w in same if len(BEAT.findall(plain(w))) <= 1 or accents(w) == 1]
        if not proper:
            total |= {w: counts[w] * 0.05 for w in same}
            continue
        share, spare = sum(counts[w] for w in proper), sum(counts[w] for w in same if w not in proper)
        total |= {w: counts[w] + spare * counts[w] / share for w in proper}
    kept = {w: n for w, n in total.items() if n >= 60 or (w in known and n >= 1) or (n >= 12 and seen[w] >= 0.6) or seen[w] >= 1.2}
    everything = sum(kept.values())
    for word in kept:
        if word not in known:
            kept[word] *= 0.12 if len(word) < 4 else 0.4
        if accents(word) > 1:
            kept[word] *= 0.6
    return kept, everything


def save(name: str, values, kind: str) -> None:
    np.save(DATA / f"{name}.npy", np.asarray(values, dtype=kind))


def pack_words(words: dict[str, float], everything: float, known: set[str], names: set[str], capitals: dict[str, list[int]]) -> dict[str, int]:
    keys = {w: hashed(sound_key(w)) for w in words}
    order = sorted(words, key=lambda w: (keys[w], -words[w], w))
    text = [w.encode() for w in order]
    kinds = []
    for w in order:
        small, capital = capitals.get(w, (0, 0))
        name = (w in names and small <= capital) or (capital >= 3 and capital > 4 * small)
        kinds.append((w in known) * IN_DICTIONARY | (accents(w) > 1) * TWO_ACCENTS | name * NAME)
    save("word_text", np.frombuffer(b"".join(text), np.uint8), "u1")
    save("word_at", np.cumsum([0, *map(len, text)]), "u4")
    save("word_kind", kinds, "u1")
    save("word_logp", [math.log(words[w] / everything) for w in order], "f4")
    save("word_never", math.log(0.3 / everything), "f8")
    sounds, first = np.unique(np.array([keys[w] for w in order], np.uint64), return_index=True)
    save("sound", sounds, "u8")
    save("sound_at", [*first, len(order)], "u4")
    return {w: i for i, w in enumerate(order)}


def pack_pairs(pairs: Counter, number: dict[str, int]) -> None:
    number = number | {mark: len(number) + i for i, mark in enumerate(MARKS)}
    total, kinds = Counter(), Counter()
    for (before, _), n in pairs.items():
        total[before] += n
        kinds[before] += 1
    left = {w: STICKS * kinds[w] / (n + STICKS * kinds[w]) for w, n in total.items()}
    rows = sorted((number[a] << 32 | number[b], (1 - left[a]) * n / total[a]) for (a, b), n in pairs.items() if a in number and b in number)
    save("pair", [k for k, _ in rows], "u8")
    save("pair_chance", [p for _, p in rows], "f4")
    save("pair_rest", [left.get(w, 1.0) for w in number], "f4")


def pack_letters(words: dict[str, float]) -> None:
    counts = [Counter() for _ in range(LONGEST_RUN)]
    for word, n in words.items():
        framed, weight = f"^{word}$", math.log(1 + n)
        for i in range(1, len(framed)):
            for size in range(min(i, LONGEST_RUN - 1) + 1):
                counts[size][framed[i - size : i], framed[i]] += weight
    run, back, chance = {}, {}, {}
    for size, table in enumerate(counts):
        if size >= 4:
            table = {k: n for k, n in table.items() if n > RARE}
        total, kinds = Counter(), Counter()
        for (before, _), n in table.items():
            total[before] += n
            kinds[before] += 1
        for (before, letter), n in table.items():
            spare = 2.0 * kinds[before]
            shorter = chance.get((before[1:], letter), 1 / 45) if before else 1 / 45
            chance[before, letter] = p = (n + spare * shorter) / (total[before] + spare)
            run[packed(before + letter)] = math.log(p)
        for before, n in total.items():
            back[packed(before)] = math.log(2.0 * kinds[before] / (n + 2.0 * kinds[before]))
    for name, table in (("run", run), ("back", back)):
        save(name, sorted(table), "u8")
        save(f"{name}_logp", [table[k] for k in sorted(table)], "f4")
    save("run_order", LONGEST_RUN, "i8")


RARE = 6.0


def pack_english() -> None:
    from wordfreq import get_frequency_dict

    words = [(w, math.log(p)) for w, p in get_frequency_dict("en", "large").items() if re.fullmatch("[a-z']+", w)]
    words.sort(key=lambda item: -item[1])
    (DATA / "english.txt").write_text("".join(f"{w} {p:.2f}\n" for w, p in words[:80_000]))


def main(folder: str) -> None:
    sources = Path(folder)
    fetch(sources)
    known, names = dictionary(sources)
    pairs, seen, capitals = count_pairs(sources)
    words, everything = choose_words(sources, seen, known)
    words = {w: n for w, n in words.items() if all(c in CODE for c in w)}
    number = pack_words(words, everything, known, names, capitals)
    pack_pairs(pairs, number)
    pack_letters(words)
    pack_english()
    print(f"{len(words):,} words, {len(pairs):,} pairs, {sum(f.stat().st_size for f in DATA.iterdir()) / 1e6:.1f} MB")


if __name__ == "__main__":
    main(sys.argv[1])
