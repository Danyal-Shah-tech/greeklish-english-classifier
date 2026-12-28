import math

import pytest

from main import engine
from tonos.letters import accented
from tonos.sounds import accents, beats, one_slip_away, plain, sound_key, sound_keys, squeeze, well_accented


@pytest.mark.parametrize(
    ("greek", "ways"),
    [
        ("σκηνή", ["skhnh", "skini", "skhni"]),
        ("ευχαριστώ", ["euxaristw", "efharisto", "eyxaristv", "efcharisto"]),
        ("ξέρω", ["ksero", "xerw", "3erw", "jerv"]),
        ("θέλω", ["thelo", "8elw", "uelv"]),
        ("μπαμπάς", ["mpampas", "babas"]),
        ("ψωμί", ["pswmi", "psomi", "4wmi"]),
        ("άγγελος", ["aggelos", "angelos"]),
        ("ντομάτα", ["ntomata", "domata"]),
    ],
)
def test_a_word_and_its_spellings_share_a_key(greek, ways):
    assert all(sound_key(greek) in sound_keys(way) for way in ways)


def test_plain_and_accents():
    assert plain("Θάλασσας") == "θαλασσασ"
    assert plain("προϊόν") == "προιον"
    assert [accents(w) for w in ("και", "καλή", "αυτοκίνητό")] == [0, 1, 2]
    assert squeeze("AABBA") == "ABA"


def test_one_slip_away():
    near = one_slip_away("KALO")
    assert {"KAL", "KALOS", "KAPO", "ALO"} <= near
    assert "KALO" not in near


def test_every_known_word_can_be_found_again():
    words = engine.words
    for w in range(0, words.count, 9973):
        assert words.find(words.text(w)) == w


def test_habits_add_up_to_one():
    for habits in engine.habits:
        for ways in habits.table.values():
            assert math.isclose(sum(ways.values()), 1, abs_tol=1e-6)


def test_lining_up_letters():
    sound, look, _ = engine.habits
    assert sound.steps("θέλω", "thelo") == [("θ", "th"), ("ε", "e"), ("λ", "l"), ("ω", "o")]
    assert look.steps("είναι", "einai") == [("ει", "ei"), ("ν", "n"), ("αι", "ai")]
    assert sound.chance("θέλω", "thelo") > sound.chance("θέλω", "tlo")


def test_letters_know_greek():
    letters = engine.letters
    assert letters.after("^κα", "ι") > letters.after("^κα", "ξ")
    assert letters.after("^", "ς") < -5
    assert math.isclose(sum(math.exp(letters.after("^κα", c)) for c in "$αβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ"), 1, abs_tol=0.05)


def test_accented():
    assert accented("ου") == "ού"
    assert accented("γι") == "γί"
    assert accented("ντ") == ""


def test_words_that_follow_each_other():
    import numpy as np

    words = engine.words
    to, spiti = words.find("το"), words.find("σπίτι")
    i = words.find("η")
    near, far = words.follows(np.array([to, i]), np.array([spiti]))[:, 0]
    assert near > far


def test_beats():
    assert [beats(w) for w in ("και", "για", "θάλασσα", "ευχαριστώ", "ρολόι", "ποιος", "αυτοκίνητο")] == [1, 1, 3, 4, 3, 1, 5]


def test_the_accent_stays_near_the_end():
    assert all(well_accented(w) for w in ("θάλασσα", "και", "ευχαριστώ", "γιαννόπουλος"))
    assert not any(well_accented(w) for w in ("γιάννοπουλος", "θαλασσα"))
