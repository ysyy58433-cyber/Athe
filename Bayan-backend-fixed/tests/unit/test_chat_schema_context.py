"""Regression tests for the chat context trust boundary."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from presentation.api.schemas.chat_schema import ChatSendIn


def test_legacy_system_prompt_field_is_accepted_as_bounded_context() -> None:
    body = ChatSendIn(message="hello", system_prompt="Use a patient teaching style.")
    assert body.system_prompt == "Use a patient teaching style."


def test_legacy_system_prompt_context_is_length_limited() -> None:
    with pytest.raises(ValidationError):
        ChatSendIn(message="hello", system_prompt="x" * 4001)
