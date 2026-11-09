"""GET /api/team/stats: the numbers behind /team, for the team's own Google accounts only."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from .. import config
from ..auth import User, require_user
from ..team_stats import team_stats

router = APIRouter()


def require_team(user: User = Depends(require_user)) -> User:
    """A signed-in team member (TEAM_EMAILS), else 403. With no list set, nobody gets in."""
    if not config.TEAM_EMAILS:
        raise HTTPException(403, "The team list (TEAM_EMAILS) isn't set on this server.")
    if user.email.lower() not in config.TEAM_EMAILS:
        raise HTTPException(403, "This page is for the Corgift team.")
    return user


@router.get("/api/team/stats")
def stats(request: Request, user: User = Depends(require_team)) -> dict:
    return team_stats(request.app.state)
