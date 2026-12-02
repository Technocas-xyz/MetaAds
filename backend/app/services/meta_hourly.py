"""Hourly Meta Ads Insights for automated reports and alerts.

Uses the account-level Insights endpoint with the
`hourly_stats_aggregated_by_advertiser_time_zone` breakdown, one call (plus
paging) per level, instead of one call per ad.
"""
import asyncio
import json
import logging
import time
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Optional
from zoneinfo import ZoneInfo

import httpx

from app.config import settings
from app.services import facebook_ads_client as fb

logger = logging.getLogger(__name__)

HOUR_BREAKDOWN = "hourly_stats_aggregated_by_advertiser_time_zone"
BASE_FIELDS = ["spend", "impressions", "clicks", "actions"]
LEVEL_FIELDS = {
    "account": [],
    "campaign": ["campaign_id", "campaign_name"],
    "ad": ["ad_id", "ad_name", "adset_id", "campaign_id", "campaign_name"],
}
MAX_PAGES = 60
RATE_LIMIT_CODES = {4, 17, 32, 613, 80000, 80004}

LEAD_TYPES = ("lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead")
MESSAGE_TYPE = "onsite_conversion.messaging_conversation_started_7d"


class MetaDataError(RuntimeError):
    """Meta API problem with a message that is safe to show to users."""


@dataclass
class AccountInfo:
    timezone: str
    currency: str
    name: str


@dataclass
class HourRow:
    hour_start: datetime  # aware, account time zone
    ad_id: Optional[str] = None
    ad_name: Optional[str] = None
    campaign_id: Optional[str] = None
    campaign_name: Optional[str] = None
    spend: float = 0.0
    impressions: int = 0
    clicks: int = 0
    leads: float = 0.0
    messages: float = 0.0
    extra: dict = field(default_factory=dict)


_account_cache: dict = {}


def _num(v) -> float:
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _actions(row: dict) -> tuple[float, float]:
    acts = {a.get("action_type"): _num(a.get("value")) for a in (row.get("actions") or [])}
    # "lead" is Meta's total across lead sources; fall back to the parts.
    leads = acts.get("lead") or (acts.get("onsite_conversion.lead_grouped", 0) + acts.get("offsite_conversion.fb_pixel_lead", 0))
    return leads, acts.get(MESSAGE_TYPE, 0.0)


async def _get(client: httpx.AsyncClient, url: str, params: Optional[dict]) -> dict:
    for attempt in range(3):
        resp = await client.get(url, headers={"Authorization": f"Bearer {settings.FB_ACCESS_TOKEN}"}, params=params)
        if resp.status_code == 200:
            return resp.json()
        try:
            err = resp.json().get("error", {})
        except ValueError:
            err = {}
        if err.get("code") in RATE_LIMIT_CODES and attempt < 2:
            await asyncio.sleep(20 * (attempt + 1))
            continue
        raise MetaDataError(f"Meta API error: {err.get('message') or resp.status_code}")
    raise MetaDataError("Meta API rate limit — try again in a few minutes")


async def account_info() -> AccountInfo:
    """Time zone and currency of the ad account (cached for 6 hours)."""
    cached = _account_cache.get("info")
    if cached and cached[0] > time.time():
        return cached[1]
    ensure_configured()
    async with httpx.AsyncClient(timeout=30.0) as client:
        data = await _get(client, fb._api_url(settings.FB_AD_ACCOUNT_ID), {"fields": "name,currency,timezone_name"})
    info = AccountInfo(
        timezone=data.get("timezone_name") or "UTC",
        currency=data.get("currency") or "USD",
        name=data.get("name") or "",
    )
    _account_cache["info"] = (time.time() + 6 * 3600, info)
    return info


def ensure_configured() -> None:
    if not fb.is_configured() or not settings.FB_AD_ACCOUNT_ID:
        raise MetaDataError("Meta Ads isn't connected on the server (FB_ACCESS_TOKEN / FB_AD_ACCOUNT_ID missing).")


async def fetch_hourly(level: str, since: date, until: date, tz: str) -> list[HourRow]:
    """Hourly rows for every day in [since, until] at account/campaign/ad level."""
    ensure_configured()
    zone = ZoneInfo(tz)
    params = {
        "level": level,
        "fields": ",".join(BASE_FIELDS + LEVEL_FIELDS[level]),
        "breakdowns": HOUR_BREAKDOWN,
        "time_range": json.dumps({"since": since.isoformat(), "until": until.isoformat()}),
        "time_increment": "1",
        "limit": "500",
    }
    rows: list[HourRow] = []
    url: Optional[str] = fb._api_url(f"{settings.FB_AD_ACCOUNT_ID}/insights")
    async with httpx.AsyncClient(timeout=90.0) as client:
        for _ in range(MAX_PAGES):
            data = await _get(client, url, params)
            for raw in data.get("data", []):
                bucket = raw.get(HOUR_BREAKDOWN) or ""
                try:
                    day = date.fromisoformat(raw.get("date_start"))
                    hour = int(bucket.split(":")[0])
                except (TypeError, ValueError):
                    continue
                leads, messages = _actions(raw)
                rows.append(HourRow(
                    hour_start=datetime(day.year, day.month, day.day, hour, tzinfo=zone),
                    ad_id=raw.get("ad_id"),
                    ad_name=raw.get("ad_name"),
                    campaign_id=raw.get("campaign_id"),
                    campaign_name=raw.get("campaign_name"),
                    spend=_num(raw.get("spend")),
                    impressions=int(_num(raw.get("impressions"))),
                    clicks=int(_num(raw.get("clicks"))),
                    leads=leads,
                    messages=messages,
                ))
            url = (data.get("paging") or {}).get("next")
            params = None  # the "next" URL carries every parameter
            if not url:
                break
    return rows


def day_span(start: datetime, end: datetime) -> tuple[date, date]:
    """Calendar days (account time zone) touched by [start, end)."""
    return start.date(), (end - timedelta(seconds=1)).date()
