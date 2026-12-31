"""Supabase access-token verification for Portify AI."""
import os
from functools import lru_cache

import jwt
import requests
from fastapi import HTTPException, Request


def _supabase_url() -> str:
    return os.environ.get("SUPABASE_URL", "").strip().rstrip("/")


@lru_cache(maxsize=4)
def _jwks_client(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{url}/auth/v1/.well-known/jwks.json", cache_keys=True, lifespan=3600, timeout=10)


def verify_access_token(token: str) -> dict:
    url = _supabase_url()
    if not url:
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")
    try:
        signing_key = _jwks_client(url).get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=f"{url}/auth/v1",
            leeway=10,
            options={"require": ["exp", "sub", "iss", "aud"]},
        )
    except (jwt.PyJWTError, ValueError, OSError):
        # Older Supabase projects may still use a symmetric JWT signing secret.
        # In that case, let Supabase Auth validate the bearer token directly.
        api_key = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "").strip()
        if not api_key:
            raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.")
        try:
            response = requests.get(
                f"{url}/auth/v1/user",
                headers={"apikey": api_key, "Authorization": f"Bearer {token}"},
                timeout=10,
            )
            response.raise_for_status()
            profile = response.json()
            claims = {
                "sub": profile.get("id"),
                "email": profile.get("email"),
                "user_metadata": profile.get("user_metadata") or {},
                "aud": "authenticated",
                "iss": f"{url}/auth/v1",
            }
        except (requests.RequestException, ValueError):
            raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.")
    if not claims.get("sub") or not claims.get("email") or claims.get("is_anonymous") is True:
        raise HTTPException(status_code=401, detail="A confirmed account is required")
    return claims


def require_user(request: Request) -> dict:
    auth = request.headers.get("authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in")
    claims = verify_access_token(token)
    metadata = claims.get("user_metadata") or {}
    name = metadata.get("full_name") or metadata.get("name") or ""
    return {
        "user_id": claims["sub"],
        "email": claims["email"].lower(),
        "full_name": name,
        "session_id": claims.get("session_id"),
        "claims": claims,
    }
