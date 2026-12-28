"""The engine's front door. Every message is worked out in memory and nothing is kept."""

from __future__ import annotations

from pathlib import Path
from typing import Annotated

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from tonos.sentence import Engine, Piece

SURE = 0.75
engine = Engine(Path(__file__).parent / "data")
app = FastAPI(title="Tonos engine", docs_url=None, redoc_url=None, openapi_url=None)

Typed = Annotated[str, StringConstraints(min_length=1, max_length=40, to_lower=True)]
Written = Annotated[str, StringConstraints(min_length=1, max_length=60)]


class Ask(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: Annotated[str, Field(max_length=2000)]
    mine: Annotated[dict[Typed, Written], Field(max_length=500)] = {}


@app.get("/api/greek")
def ready() -> dict[str, bool]:
    """The page calls this when it opens, so the engine is awake by the time someone types."""
    return {"ready": True}


@app.post("/api/greek")
def greek(ask: Ask) -> JSONResponse:
    answer = engine.convert(ask.text, ask.mine)
    return JSONResponse({"text": answer.text, "habit": answer.habit, "tells": answer.tells, "pieces": [_shown(p) for p in answer.pieces]})


def _shown(piece: Piece) -> str | dict:
    """Spaces and marks go out as plain text. A word also says what was typed, what else it could be and whether to check it."""
    if piece.kind != "latin":
        return piece.text
    return {"text": piece.text, "typed": piece.typed, "kept": piece.kept, "check": piece.sure < SURE or not piece.listed, "others": piece.others}


@app.exception_handler(RequestValidationError)
async def not_understood(_, error: RequestValidationError) -> JSONResponse:
    long = any(e["type"] == "string_too_long" and e["loc"][-1] == "text" for e in error.errors())
    message = "That’s more than 2,000 letters. Try it in parts." if long else "That request wasn’t understood."
    return JSONResponse({"message": message}, 413 if long else 422)
