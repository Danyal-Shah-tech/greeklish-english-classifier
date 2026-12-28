from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_ready():
    assert client.get("/api/greek").json() == {"ready": True}


def test_answer():
    reply = client.post("/api/greek", json={"text": "kalhmera, ti kaneis?"})
    assert reply.status_code == 200
    body = reply.json()
    assert body["text"] == "Καλημέρα, τι κάνεις;"
    assert body["habit"] == "look"
    assert "".join(p if isinstance(p, str) else p["text"] for p in body["pieces"]) == body["text"]
    assert body["pieces"][0] == {"text": "Καλημέρα", "typed": "kalhmera", "kept": False, "check": False, "others": body["pieces"][0]["others"]}


def test_words_worth_checking_are_marked():
    words = {p["typed"]: p for p in client.post("/api/greek", json={"text": "o kafedopoulos einai edw"}).json()["pieces"] if isinstance(p, dict)}
    assert words["kafedopoulos"]["check"]
    assert not words["einai"]["check"]


def test_my_spelling():
    reply = client.post("/api/greek", json={"text": "o Dani", "mine": {"DANI": "Ντάνι"}})
    assert reply.json()["text"] == "Ο Ντάνι"


def test_too_long():
    reply = client.post("/api/greek", json={"text": "a" * 2001})
    assert reply.status_code == 413
    assert "2,000" in reply.json()["message"]


def test_nonsense_is_refused():
    assert client.post("/api/greek", json={"text": 5}).status_code == 422
    assert client.post("/api/greek", json={"text": "a", "extra": 1}).status_code == 422
