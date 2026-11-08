"""Lofi's endpoints. Every route needs sign-in (hard rule 4).

Routes that wait on Lofi are async and reach the store through run_in_threadpool; routes
with nothing to wait on are plain def, so FastAPI runs them in its thread pool."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..agent import quiz
from ..auth import require_user
from ..schemas import QuizAnswerIn, QuizOut

router = APIRouter(prefix="/api")


@router.post("/exchanges/{exchange_id}/quiz", response_model=QuizOut)
async def post_quiz(exchange_id: str, body: QuizAnswerIn, request: Request,
                    user=Depends(require_user)):
    """Step 0 loads or resumes the quiz (there is no GET quiz route); steps 1-8 answer."""
    s = request.app.state
    return await quiz.answer(s.store, s.llm, s.clock, exchange_id, user.uid, body)
