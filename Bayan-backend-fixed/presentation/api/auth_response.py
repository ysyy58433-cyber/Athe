"""Authentication response transport policy."""

from __future__ import annotations

from config.settings import get_settings


def refresh_token_response_value(refresh_token: str) -> str | None:
    """Expose refresh-token JSON material only in explicit legacy mode.

    The default cookie mode keeps the refresh token inside the httpOnly cookie,
    never in a JSON response accessible to browser JavaScript.
    """
    return None if get_settings().AUTH_REFRESH_COOKIE_MODE else refresh_token
