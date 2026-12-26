"""Password hashing and signed login tokens, using only the standard library."""
from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import time

from . import config

_ITERATIONS = 200_000


def hash_password(password: str, salt: bytes | None = None) -> str:
    """Return 'salt$hash'. PBKDF2 makes each guess slow for anyone holding the database."""
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _ITERATIONS)
    return f"{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, _ = stored.split("$", 1)
        expected = hash_password(password, bytes.fromhex(salt_hex))
    except ValueError:
        return False
    return hmac.compare_digest(expected, stored)


def _sign(payload: str) -> str:
    return hmac.new(config.SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()


def create_token(user_id: int, ttl_seconds: int | None = None) -> str:
    """A token is 'base64(user_id:expiry).signature'. It cannot be altered without the secret key."""
    ttl = config.TOKEN_TTL_SECONDS if ttl_seconds is None else ttl_seconds
    payload = f"{user_id}:{int(time.time()) + ttl}"
    encoded = base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")
    return f"{encoded}.{_sign(payload)}"


def read_token(token: str) -> int | None:
    """Return the user id for a valid, unexpired token, otherwise None."""
    try:
        encoded, signature = token.split(".", 1)
        payload = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)).decode()
        user_id, expiry = payload.split(":", 1)
        if not hmac.compare_digest(signature, _sign(payload)) or int(expiry) < time.time():
            return None
        return int(user_id)
    except (ValueError, UnicodeDecodeError):
        return None
