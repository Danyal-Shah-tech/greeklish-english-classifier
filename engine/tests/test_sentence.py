import csv
from pathlib import Path

import pytest

from main import engine

MESSAGES = list(csv.DictReader((Path(__file__).parent / "messages.csv").open(encoding="utf-8")))


@pytest.mark.parametrize("message", MESSAGES, ids=lambda m: m["typed"][:30])
def test_everyday_messages(message):
    assert engine.convert(message["typed"]).text == message["greek"]


def test_each_way_of_typing_is_recognised():
    assert engine.convert("thelo na fame psomi to vradi").habit == "sound"
    assert engine.convert("8elw na fame pswmi shmera").habit == "look"
    assert engine.convert("uelv na paijv ejv").habit == "keys"
    assert engine.convert("uelv na paijv ejv").tells == {"ω": "v", "θ": "u", "ξ": "j"}


def test_english_is_left_alone():
    text = "How are you? I don't know what to do."
    answer = engine.convert(text)
    assert answer.text == text
    assert all(p.kept for p in answer.pieces if p.kind == "latin")


def test_greek_is_left_alone():
    assert engine.convert("Καλημέρα, τι κάνεις;").text == "Καλημέρα, τι κάνεις;"
    assert engine.convert("Καλημέρα, ti kaneis?").text == "Καλημέρα, τι κάνεις;"


@pytest.mark.parametrize("same", ["https://example.com/ti-kaneis?a=1", "maria@example.gr", "@maria", "#athina", ":D", "<3", "10:30", "2026"])
def test_links_names_and_numbers_are_left_alone(same):
    assert engine.convert(f"kalimera {same}").text == f"Καλημέρα {same}"


@pytest.mark.parametrize("text", ["", " ", "?", "...", "\n\n", "123", "🙂", "a", "'", "8", "@", "$$$", "ǅ", "x" * 60, "8" * 200, "a@" * 40])
def test_odd_input_is_safe(text):
    assert isinstance(engine.convert(text).text, str)


def test_line_breaks_and_spaces_survive():
    assert engine.convert("kalimera\n\n  ti  kaneis?").text == "Καλημέρα\n\n  Τι  κάνεις;"


def test_a_word_no_list_has_is_spelled_from_its_letters():
    for typed, spelled in (("mourinopoulos", "Μουρινόπουλος"), ("kafedopoulos", "Καφεδόπουλος"), ("elafrogatos", "Ελαφρόγατος")):
        word = engine.convert(typed).pieces[0]
        assert engine.words.find(spelled.lower()) is None
        assert (word.text, word.listed, word.kept) == (spelled, False, False)


def test_my_own_spelling_wins():
    text = "o dani kai o danis einai filoi"
    assert engine.convert(text, {"dani": "Ντάνι", "danis": "Ντάνης"}).text == "Ο Ντάνι και ο Ντάνης είναι φίλοι"


def test_other_readings_are_offered_and_cased_like_the_answer():
    word = engine.convert("Pos").pieces[0]
    assert {word.text, *word.others} >= {"Πως", "Πώς"}


def test_confidence_is_a_share():
    for p in engine.convert("den ksero an tha erthei o kwstas h oxi").pieces:
        assert 0 <= p.sure <= 1


def test_a_second_accent_needs_a_small_word_after_it():
    assert "ό" not in engine.convert("to aytokinhto xalase").text.split()[1][6:]
