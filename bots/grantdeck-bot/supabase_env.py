"""Resolve shared Japan Quest Hub Supabase credentials for bots / Actions."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv


def load_bot_env() -> None:
    """Load nearest .env then repo-root .env.local (local dev conveniences)."""
    load_dotenv()
    # bots/grantdeck-bot → repo root
    root = Path(__file__).resolve().parents[2]
    local = root / ".env.local"
    if local.is_file():
        load_dotenv(local, override=False)


def supabase_credentials() -> tuple[str, str] | None:
    """Return (url, service_role_key) or None when Actions/local env is incomplete."""
    load_bot_env()
    url = (
        os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
        or os.environ.get("SUPABASE_URL")
        or ""
    ).strip()
    key = (os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not url or not key:
        return None
    return url, key


def missing_supabase_message(script: str) -> str:
    return (
        f"[{script}] missing Supabase env "
        "(need NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL, "
        "and SUPABASE_SERVICE_ROLE_KEY). "
        "Set GitHub Actions secrets to enable scheduled crawls."
    )
