"""Lofi's endpoints. Every route needs sign-in (hard rule 4).

Routes that wait on Lofi are async and reach the store through run_in_threadpool; routes
with nothing to wait on are plain def, so FastAPI runs them in its thread pool."""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from starlette.concurrency import run_in_threadpool

from ..agent import ask, favorites, gifts, quiz, reuse
from ..auth import require_user
from ..i18n import get_lang
from ..schemas import (ErrorEvent, FavoriteIn, MyCardOut, QuestionIn, QuestionOut, QuizAnswerIn,
                       QuizOut, ReuseCardIn, RoundIn, RoundOut)

log = logging.getLogger("corgift.lofi")
router = APIRouter(prefix="/api")


@router.post("/exchanges/{exchange_id}/quiz", response_model=QuizOut)
async def post_quiz(exchange_id: str, body: QuizAnswerIn, request: Request,
                    user=Depends(require_user)):
    """Step 0 loads or resumes the quiz (there is no GET quiz route); steps 1-8 answer.
    Questions and Lofi's words come in the X-Lang language; answers are stored the same way."""
    s = request.app.state
    return await quiz.answer(s.store, s.llm, s.clock, exchange_id, user.uid, body,
                             get_lang(request))


@router.get("/exchanges/{exchange_id}/rounds", response_model=list[RoundOut])
def get_rounds(exchange_id: str, request: Request, user=Depends(require_user)):
    return gifts.list_rounds(request.app.state.store, exchange_id, user.uid)


@router.post("/exchanges/{exchange_id}/rounds")
async def post_round(exchange_id: str, request: Request, body: RoundIn | None = None,
                     user=Depends(require_user)):
    """An event stream: StepEvents, then one DoneEvent or ErrorEvent, one JSON per data line.
    Refusals (no ticket yet, a round already running) are normal JSON errors. Rounds never run out."""
    s = request.app.state
    key = (exchange_id, user.uid)
    if not gifts.ROUNDS_BUSY.try_start(key):
        raise gifts.RoundBusy("Lofi is still searching. Hang on a few seconds!")
    try:
        ctx = await run_in_threadpool(gifts.start_round, s.store, s.llm, s.mcp, s.clock,
                                      exchange_id, user.uid, body.feedback if body else None,
                                      lang=get_lang(request))
    except BaseException:
        gifts.ROUNDS_BUSY.done(key)
        raise
    return StreamingResponse(_events(ctx, key), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


async def _events(ctx: gifts.RoundContext, key: tuple):
    try:
        async for event in gifts.run_round(ctx):
            yield f"data: {event.model_dump_json()}\n\n"
    except Exception as e:
        log.warning("lofi round failed (%s)", type(e).__name__)
        error = ErrorEvent(code="LOFI_UNAVAILABLE", message="Something went wrong on Lofi's "
                           "side. Try again: this didn't use up a round.")
        yield f"data: {error.model_dump_json()}\n\n"
    finally:
        gifts.ROUNDS_BUSY.done(key)


@router.post("/exchanges/{exchange_id}/questions", response_model=QuestionOut)
async def post_question(exchange_id: str, body: QuestionIn, request: Request,
                        user=Depends(require_user)):
    s = request.app.state
    return await ask.ask_lofi(s.store, s.llm, s.clock, exchange_id, user.uid, body.question,
                              get_lang(request))


@router.post("/exchanges/{exchange_id}/favorites", response_model=list[str])
def post_favorite(exchange_id: str, body: FavoriteIn, request: Request,
                  user=Depends(require_user)):
    return favorites.set_favorite(request.app.state.store, exchange_id, user.uid, body.p_key,
                                  body.saved)


@router.get("/exchanges/{exchange_id}/favorites", response_model=list[str])
def get_favorites(exchange_id: str, request: Request, user=Depends(require_user)):
    return favorites.list_favorites(request.app.state.store, exchange_id, user.uid)


@router.get("/me/card", response_model=MyCardOut | None)
def get_my_card(request: Request, user=Depends(require_user)):
    return reuse.latest_card(request.app.state.store, user.uid)


@router.post("/exchanges/{exchange_id}/quiz/reuse", response_model=QuizOut)
def post_quiz_reuse(exchange_id: str, body: ReuseCardIn, request: Request,
                    user=Depends(require_user)):
    return reuse.reuse_card(request.app.state.store, exchange_id, user.uid,
                            body.from_exchange_id, get_lang(request))
