"""Who is calling. Every /api/* route except the public ones needs a signed-in user.

The browser sends the Firebase ID token it got at sign-in; this checks Google's signature
on it with Google's public keys. No Firebase Admin credentials are involved, so it
behaves the same on a laptop and on Cloud Run.
"""
import ssl
from dataclasses import dataclass

import certifi
import jwt
from fastapi import Header, HTTPException

from .config import FIREBASE_PROJECT_ID

# Fetched once, then cached and refreshed by PyJWKClient.
# The download uses certifi's list of trusted certificates, the same list httpx uses for
# the MCP and LLM calls. Some Python installs (python.org's on macOS, for one) have no
# list of their own, and then every signed-in request failed with a 401.
_KEYS = jwt.PyJWKClient(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    ssl_context=ssl.create_default_context(cafile=certifi.where()))


@dataclass(frozen=True)
class User:
    uid: str
    email: str
    first_name: str
    last_initial: str = ""     # "R" for "Sam Rivera"; tells two Sams apart in one exchange


def first_name_from(name: str | None, email: str | None) -> str:
    """The first word of the Google name, else the start of the email, at most 20 characters."""
    words = (name or "").split()
    first = words[0] if words else (email or "").split("@")[0]
    return (first or "Friend")[:20]


def last_initial_from(name: str | None) -> str:
    """The first letter of the last word of a Google name with two or more words, else ""."""
    words = (name or "").split()
    letter = words[-1][0] if len(words) > 1 else ""
    return letter.upper() if letter.isalpha() else ""


def require_user(authorization: str = Header(default="")) -> User:
    """The signed-in Google user, or 401 with the reason."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in first — no Firebase ID token in Authorization")
    token = authorization.removeprefix("Bearer ")
    try:
        claims = jwt.decode(
            token, _KEYS.get_signing_key_from_jwt(token).key, algorithms=["RS256"],
            audience=FIREBASE_PROJECT_ID,
            issuer=f"https://securetoken.google.com/{FIREBASE_PROJECT_ID}")
    except jwt.PyJWTError as e:
        # Wrong audience/issuer means the token is from a different Firebase project
        # than FIREBASE_PROJECT_ID — the usual cause after switching projects.
        raise HTTPException(401, f"Firebase ID token rejected: {e}")
    # Google sign-in is the only way in (PRD A1); other providers would make free accounts.
    if (claims.get("firebase") or {}).get("sign_in_provider") != "google.com":
        raise HTTPException(401, "Please sign in with Google.")
    return User(uid=claims["sub"], email=claims.get("email", ""),
                first_name=first_name_from(claims.get("name"), claims.get("email")),
                last_initial=last_initial_from(claims.get("name")))
