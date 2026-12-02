"""Builds an automated performance report from live Meta hourly data.

Flow: pick the reporting window (last complete hour(s) or yesterday, in the ad
account's time zone) -> fetch hourly ad-level rows for this and the previous
window -> fetch campaign-level rows for the same window on the previous 7
days (historical baseline) -> aggregate per ad / campaign / account -> rate
each ad -> optional AI notes. AI only recommends; nothing here changes ads.
"""
import json
import logging
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.services import ai_client
from app.services.meta_hourly import HourRow, account_info, day_span, fetch_hourly

logger = logging.getLogger(__name__)

FREQUENCIES = {
    "hourly":         {"hours": 1,  "label": "Every Hour",     "badge": "Hourly Report",
                       "title": "Hourly Ads Performance Report",   "prev": "previous hour"},
    "every_3_hours":  {"hours": 3,  "label": "Every 3 Hours",  "badge": "3-Hour Report",
                       "title": "3-Hour Ads Performance Report",   "prev": "previous 3 hours"},
    "every_6_hours":  {"hours": 6,  "label": "Every 6 Hours",  "badge": "6-Hour Report",
                       "title": "6-Hour Ads Performance Report",   "prev": "previous 6 hours"},
    "every_12_hours": {"hours": 12, "label": "Every 12 Hours", "badge": "12-Hour Report",
                       "title": "12-Hour Ads Performance Report",  "prev": "previous 12 hours"},
    "daily":          {"hours": 24, "label": "Daily (9:00 AM)", "badge": "Daily Report",
                       "title": "Daily Ads Performance Summary",   "prev": "previous day"},
}
DAILY_SEND_HOUR = 9

# Selectable metrics. "results" shows Leads and Messages separately.
METRICS = ["spend", "impressions", "clicks", "ctr", "cpc", "cpm", "results", "cpl"]
DEFAULT_METRICS = list(METRICS)
KPI = {
    # key: (label, kind, better)
    "spend":       ("Ad Spend",    "money", None),
    "impressions": ("Impressions", "int",   "up"),
    "clicks":      ("Clicks",      "int",   "up"),
    "ctr":         ("CTR",         "pct",   "up"),
    "cpc":         ("CPC",         "money", "down"),
    "cpm":         ("CPM",         "money", "down"),
    "leads":       ("Leads",       "int",   "up"),
    "messages":    ("Messages",    "int",   "up"),
    "cpl":         ("CPL",         "money", "down"),
}
STATUS_LABELS = {
    "excellent": "Excellent", "good": "Good", "monitor": "Monitor",
    "needs_attention": "Needs Attention", "low_data": "Low Data",
}
MIN_IMPRESSIONS = 100   # below this an ad/hour is "Low Data" and not judged
AI_MAX_ADS = 25
TEMPLATES = {"professional": "Professional (Recommended)", "compact": "Compact"}


@dataclass
class ReportConfig:
    name: str = "Hourly Ads Performance Report"
    frequency: str = "hourly"
    timezone: str = "UTC"
    campaign_scope: str = "all"
    campaign_ids: list = field(default_factory=list)
    ad_ids: list = field(default_factory=list)
    metrics: list = field(default_factory=lambda: list(DEFAULT_METRICS))
    ai_enabled: bool = True
    template: str = "professional"

    @classmethod
    def from_obj(cls, obj) -> "ReportConfig":
        return cls(**{k: getattr(obj, k) for k in cls.__dataclass_fields__ if getattr(obj, k, None) is not None})


# ─── Numbers ─────────────────────────────────────────────────────────────────

def _zone(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


def totals(rows) -> dict:
    t = {"spend": 0.0, "impressions": 0, "clicks": 0, "leads": 0.0, "messages": 0.0}
    for r in rows:
        t["spend"] += r.spend
        t["impressions"] += r.impressions
        t["clicks"] += r.clicks
        t["leads"] += r.leads
        t["messages"] += r.messages
    return derive(t)


def derive(t: dict) -> dict:
    t = dict(t)
    t["results"] = t["leads"] + t["messages"]
    t["ctr"] = t["clicks"] / t["impressions"] * 100 if t["impressions"] else None
    t["cpc"] = t["spend"] / t["clicks"] if t["clicks"] else None
    t["cpm"] = t["spend"] / t["impressions"] * 1000 if t["impressions"] else None
    t["cpl"] = t["spend"] / t["results"] if t["results"] else None
    return t


def pct_change(cur, prev) -> Optional[float]:
    if cur is None or prev in (None, 0):
        return None
    return (cur - prev) / prev * 100


def changes(cur: dict, prev: Optional[dict]) -> dict:
    if not prev or not prev.get("impressions"):
        return {}
    out = {k: pct_change(cur.get(k), prev.get(k)) for k in KPI}
    if cur.get("ctr") is not None and prev.get("ctr") is not None:
        out["ctr_pp"] = cur["ctr"] - prev["ctr"]
    return out


def rate(m: dict, base: dict) -> str:
    """Excellent / Good / Monitor / Needs Attention vs the account average."""
    if m["impressions"] < MIN_IMPRESSIONS:
        return "low_data"
    ratios = []
    if base.get("ctr") and m.get("ctr") is not None:
        ratios.append(m["ctr"] / base["ctr"])
    if base.get("results"):
        if m["results"]:
            ratios.append(base["cpl"] / m["cpl"])
        elif base.get("cpl") and m["spend"] >= 1.5 * base["cpl"]:
            return "needs_attention"  # spent 1.5x the average cost per result with none
    elif base.get("cpc") and m.get("cpc"):
        ratios.append(base["cpc"] / m["cpc"])
    if not ratios:
        return "good"
    score = sum(min(r, 2.0) for r in ratios) / len(ratios)
    if score >= 1.15:
        return "excellent"
    if score >= 0.95:
        return "good"
    if score >= 0.75:
        return "monitor"
    return "needs_attention"


def trend(cur: dict, ref: Optional[dict]) -> dict:
    if not ref or ref.get("impressions", 0) < MIN_IMPRESSIONS or cur["impressions"] < MIN_IMPRESSIONS:
        return {"key": "insufficient", "label": "Not Enough Data"}
    signals = []
    for key, sign in (("ctr", 1), ("cpc", -1)):
        c = pct_change(cur.get(key), ref.get(key))
        if c is not None:
            signals.append(max(-50, min(50, c)) * sign)
    if ref.get("results") or cur.get("results"):
        c = pct_change(cur.get("cpl"), ref.get("cpl"))
        if c is not None:
            signals.append(max(-50, min(50, c)) * -1)
        elif cur.get("results") and not ref.get("results"):
            signals.append(25)
        elif ref.get("results") and not cur.get("results"):
            signals.append(-25)
    score = sum(signals) / len(signals) if signals else 0
    if score > 5:
        return {"key": "improving", "label": "Performance Improving"}
    if score < -5:
        return {"key": "declining", "label": "Performance Declining"}
    return {"key": "stable", "label": "Performance Stable"}


# ─── Formatting ──────────────────────────────────────────────────────────────

CURRENCY_SYMBOLS = {"USD": "$", "EUR": "€", "GBP": "£", "INR": "₹", "PKR": "Rs ", "AUD": "A$",
                    "CAD": "C$", "JPY": "¥", "AED": "AED ", "SAR": "SAR ", "BDT": "৳"}


def money(v, currency: str) -> str:
    if v is None:
        return "—"
    return f"{CURRENCY_SYMBOLS.get(currency, currency + ' ')}{v:,.2f}"


def fmt(key: str, v, currency: str) -> str:
    if v is None:
        return "—"
    kind = KPI[key][1]
    if kind == "money":
        return money(v, currency)
    if kind == "pct":
        return f"{v:.2f}%"
    return f"{v:,.0f}"


def _time(dt: datetime) -> str:
    return dt.strftime("%I:%M %p").lstrip("0")


def _day(dt: datetime, year=True) -> str:
    return f"{dt:%b} {dt.day}, {dt.year}" if year else f"{dt:%b} {dt.day}"


def period_label(start: datetime, end: datetime, frequency: str, zone: ZoneInfo) -> str:
    s, e = start.astimezone(zone), end.astimezone(zone)
    if frequency == "daily" and s.hour == 0 and e - s == timedelta(days=1):
        return _day(s)
    if s.date() == (e - timedelta(seconds=1)).date():
        return f"{_day(s)} • {_time(s)} – {_time(e)}"
    return f"{_day(s, year=False)}, {_time(s)} – {_day(e, year=False)}, {_time(e)}"


# ─── Window ──────────────────────────────────────────────────────────────────

def period_end(frequency: str, now: datetime, acc_zone: ZoneInfo) -> datetime:
    local = now.astimezone(acc_zone)
    if frequency == "daily":
        return local.replace(hour=0, minute=0, second=0, microsecond=0)
    return local.replace(minute=0, second=0, microsecond=0)


def _slice(rows, start, end):
    return [r for r in rows if start <= r.hour_start < end]


def _in_scope(cfg: ReportConfig):
    if cfg.campaign_scope != "specific":
        return lambda r: True
    camps, ads = set(map(str, cfg.campaign_ids or [])), set(map(str, cfg.ad_ids or []))
    return lambda r: (r.campaign_id in camps) or (r.ad_id is not None and r.ad_id in ads)


def _group(rows, key_attr: str):
    groups: dict = {}
    for r in rows:
        groups.setdefault(getattr(r, key_attr), []).append(r)
    return groups


# ─── AI ──────────────────────────────────────────────────────────────────────

def _round(m: dict) -> dict:
    return {k: (round(v, 2) if isinstance(v, float) else v) for k, v in m.items() if v is not None}


async def ai_notes(report: dict) -> Optional[dict]:
    """AI summary + a note per ad. Returns None if AI is unavailable."""
    ctx = {
        "period": report["period"]["label"],
        "compared_with": report["compare_label"],
        "currency": report["currency"],
        "account": {
            "current": _round(report["totals"]),
            "previous": _round(report["previous"] or {}),
            "seven_day_average_same_period": _round(report["historical"] or {}),
        },
        "campaigns": [
            {"id": c["id"], "name": c["name"], "status": c["status"], "metrics": _round(c["metrics"]),
             "change_pct_vs_previous": _round(c["changes"])}
            for c in report["campaigns"]
        ],
        "ads": [
            {"id": a["id"], "name": a["name"], "campaign": a["campaign_name"], "status": a["status"],
             "metrics": _round(a["metrics"]), "change_pct_vs_previous": _round(a["changes"])}
            for a in report["ads"][:AI_MAX_ADS]
        ],
        "stopped_delivering": report.get("stopped_ads", [])[:10],
    }
    system = (
        "You are a senior Meta Ads performance analyst writing a short email report for the advertiser. "
        "Use only the numbers given. 'results' = leads + messaging conversations; CPL = spend / results. "
        "Ads with status low_data (under 100 impressions) have too little data to judge: say so instead of judging. "
        "Hourly numbers are noisy: don't overreact to one hour; mention the 7-day average when it helps. "
        "You only RECOMMEND actions for a human to take. Never say you changed, paused or edited anything. "
        "Reply with JSON only."
    )
    user = (
        "Data:\n" + json.dumps(ctx, default=str) + "\n\n"
        "Return JSON exactly like:\n"
        '{"summary": "2-4 sentences: overall performance, what improved or declined vs the previous period '
        'and vs the 7-day average, which campaigns lead or lag",\n'
        ' "recommended_action": "1-2 sentences, the most useful next step",\n'
        ' "ads": [{"id": "<ad id>", "note": "1-2 sentences: performing well or poorly and why, what changed", '
        '"action": "short recommendation"}]}\n'
        "Include every ad from the data in \"ads\"."
    )
    try:
        raw = await ai_client.chat_completion(
            [{"role": "system", "content": system}, {"role": "user", "content": user}],
            temperature=0.3, max_tokens=2500, json_mode=True,
        )
        data = json.loads(raw[raw.find("{"): raw.rfind("}") + 1])
    except Exception as exc:  # noqa: BLE001 — any AI failure falls back to automatic notes
        logger.warning(f"[reports] AI notes unavailable: {str(exc)[:200]}")
        return None
    ads = {}
    for item in data.get("ads") or []:
        if isinstance(item, dict) and item.get("id"):
            ads[str(item["id"])] = {"note": str(item.get("note") or "")[:600], "action": str(item.get("action") or "")[:300]}
    return {
        "summary": str(data.get("summary") or "")[:1500],
        "recommended_action": str(data.get("recommended_action") or "")[:600],
        "ads": ads,
    }


def _signed(v: Optional[float]) -> str:
    return "" if v is None else f"{v:+.1f}%"


def auto_notes(report: dict) -> dict:
    """Plain rule-based notes used when AI is unavailable."""
    t, cur = report["totals"], report["currency"]
    ch = report["totals_changes"]
    parts = [f"Spend {money(t['spend'], cur)}"
             + (f" ({_signed(ch.get('spend'))} vs {report['compare_label']})" if ch.get("spend") is not None else "")]
    if t.get("ctr") is not None:
        parts.append(f"CTR {t['ctr']:.2f}%" + (f" ({ch['ctr_pp']:+.2f} pp)" if ch.get("ctr_pp") is not None else ""))
    if t["results"]:
        parts.append(f"{t['results']:.0f} results at {money(t['cpl'], cur)} each")
    best = next((c for c in report["campaigns"] if c["status"] == "excellent"), None)
    worst = next((c for c in report["campaigns"] if c["status"] == "needs_attention"), None)
    summary = ". ".join(parts) + "."
    if best:
        summary += f" {best['name']} is the strongest campaign."
    if worst:
        summary += f" {worst['name']} needs attention."
    ads = {}
    for a in report["ads"]:
        m, c = a["metrics"], a["changes"]
        if a["status"] == "low_data":
            note = "Not enough delivery in this period to judge yet."
        else:
            note = (f"{STATUS_LABELS[a['status']]}: CTR {m['ctr']:.2f}%"
                    + (f" ({_signed(c.get('ctr'))})" if c.get("ctr") is not None else "")
                    + (f", CPL {money(m['cpl'], cur)}" if m.get("cpl") is not None else f", CPC {money(m['cpc'], cur)}" if m.get("cpc") else "")
                    + ".")
        action = {"excellent": "Keep running; consider more budget.", "good": "Keep running.",
                  "monitor": "Watch over the next few hours.",
                  "needs_attention": "Review the audience or creative.", "low_data": "Wait for more data."}[a["status"]]
        ads[a["id"]] = {"note": note, "action": action}
    return {"summary": summary, "recommended_action": "", "ads": ads}


# ─── Build ───────────────────────────────────────────────────────────────────

def _entity(rows_cur, rows_prev, base) -> dict:
    m, p = totals(rows_cur), (totals(rows_prev) if rows_prev else None)
    return {"metrics": m, "previous": p, "changes": changes(m, p), "status": rate(m, base)}


def _kpis(cfg: ReportConfig, t: dict, prev, hist) -> list:
    keys = []
    for k in cfg.metrics or DEFAULT_METRICS:
        keys += ["leads", "messages"] if k == "results" else [k]
    out = []
    for k in [k for k in KPI if k in keys]:
        label, kind, better = KPI[k]
        ch = pct_change(t.get(k), (prev or {}).get(k)) if prev and prev.get("impressions") else None
        hch = pct_change(t.get(k), (hist or {}).get(k)) if hist else None
        pp = (t["ctr"] - prev["ctr"]) if k == "ctr" and prev and prev.get("ctr") is not None and t.get("ctr") is not None else None
        good = None
        if better and ch is not None and abs(ch) >= 0.5:
            good = (ch > 0) == (better == "up")
        out.append({"key": k, "label": label, "kind": kind, "value": t.get(k), "previous": (prev or {}).get(k),
                    "change_pct": ch, "change_pp": pp, "historical": (hist or {}).get(k),
                    "historical_change_pct": hch, "good": good})
    return out


async def build_report(cfg: ReportConfig, now: Optional[datetime] = None, *,
                       use_ai: bool = True, fallback_latest: bool = False) -> dict:
    """Report data as a dict (see keys below). Raises MetaDataError on API problems.

    fallback_latest: when the scheduled window has no data yet (Meta delay or
    no delivery), use the latest window that has data. For previews and tests.
    """
    freq = FREQUENCIES.get(cfg.frequency, FREQUENCIES["hourly"])
    hours = freq["hours"]
    info = await account_info()
    acc_zone, rep_zone = _zone(info.timezone), _zone(cfg.timezone)
    now = now or datetime.now(timezone.utc)

    end = period_end(cfg.frequency, now, acc_zone)
    start, prev_start = end - timedelta(hours=hours), end - timedelta(hours=2 * hours)
    lookback = prev_start - timedelta(days=2) if fallback_latest else prev_start
    d0, d1 = day_span(lookback, end)
    in_scope = _in_scope(cfg)
    ad_rows = [r for r in await fetch_hourly("ad", d0, d1, info.timezone) if in_scope(r) and r.hour_start < end]

    notes = []
    latest_end = max((r.hour_start for r in ad_rows), default=None)
    latest_end = latest_end + timedelta(hours=1) if latest_end else None
    scheduled_label = period_label(start, end, cfg.frequency, rep_zone)

    if not _slice(ad_rows, start, end) and fallback_latest and latest_end:
        if cfg.frequency == "daily":  # the last calendar day that has data
            end = (latest_end - timedelta(hours=1)).replace(hour=0) + timedelta(days=1)
        else:
            end = latest_end
        start, prev_start = end - timedelta(hours=hours), end - timedelta(hours=2 * hours)
        notes.append(f"Meta has no data for {scheduled_label} yet, so this shows the latest available period.")

    base = {
        "report_name": cfg.name, "frequency": cfg.frequency, "frequency_label": freq["label"],
        "badge": freq["badge"], "title": freq["title"], "template": cfg.template,
        "currency": info.currency, "account_name": info.name, "account_timezone": info.timezone,
        "compare_label": freq["prev"], "metrics": cfg.metrics or DEFAULT_METRICS,
        "period": {"start": start.isoformat(), "end": end.isoformat(),
                   "label": period_label(start, end, cfg.frequency, rep_zone), "timezone": cfg.timezone},
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }

    cur_rows, prev_rows = _slice(ad_rows, start, end), _slice(ad_rows, prev_start, start)
    if cfg.campaign_scope == "specific" and not (cfg.campaign_ids or cfg.ad_ids):
        return {**base, "status": "no_data", "message": "Select at least one campaign or ad for this report."}
    if not cur_rows:
        if latest_end and latest_end <= start:
            msg = (f"Meta hasn't published data for {base['period']['label']} yet (latest data ends "
                   f"{_time(latest_end.astimezone(rep_zone))}). Hourly figures usually appear within 1–3 hours.")
        else:
            msg = f"No ad delivery for {base['period']['label']}, or Meta hasn't published it yet."
        return {**base, "status": "no_data", "message": msg}
    if latest_end and latest_end < end:
        notes.append(f"Meta hasn't published data after {_time(latest_end.astimezone(rep_zone))} yet; "
                     "the last part of this period may be incomplete.")

    # Historical baseline: the same window on each of the previous 7 days.
    camp_ids = {r.campaign_id for r in ad_rows}
    h0, h1 = day_span(start - timedelta(days=7), start)
    hist_rows = [r for r in await fetch_hourly("campaign", h0, h1, info.timezone)
                 if cfg.campaign_scope != "specific" or r.campaign_id in camp_ids]
    days = [totals(_slice(hist_rows, start - timedelta(days=k), end - timedelta(days=k))) for k in range(1, 8)]
    days = [d for d in days if d["impressions"]]
    historical = None
    if days:
        avg = {k: sum(d[k] for d in days) / len(days) for k in ("spend", "impressions", "clicks", "leads", "messages")}
        historical = derive(avg)
        historical["days"] = len(days)

    t = totals(cur_rows)
    prev = totals(prev_rows) if prev_rows else None

    campaigns = []
    prev_by_camp = _group(prev_rows, "campaign_id")
    for cid, rows in _group(cur_rows, "campaign_id").items():
        campaigns.append({"id": cid, "name": rows[0].campaign_name or cid,
                          **_entity(rows, prev_by_camp.get(cid), t)})
    campaigns.sort(key=lambda c: -c["metrics"]["spend"])

    ads = []
    prev_by_ad = _group(prev_rows, "ad_id")
    for aid, rows in _group(cur_rows, "ad_id").items():
        ads.append({"id": aid, "name": rows[0].ad_name or aid, "campaign_id": rows[0].campaign_id,
                    "campaign_name": rows[0].campaign_name or "", **_entity(rows, prev_by_ad.get(aid), t)})
    ads.sort(key=lambda a: -a["metrics"]["spend"])
    stopped = sorted({r.ad_name or r.ad_id for r in prev_rows if r.ad_id not in {a["id"] for a in ads}})

    if t["impressions"] < MIN_IMPRESSIONS:
        notes.append("Very little delivery in this period, so changes may not be meaningful yet.")

    report = {
        **base, "status": "ok", "notes": notes,
        "totals": t, "previous": prev, "historical": historical,
        "totals_changes": changes(t, prev),
        "historical_label": f"7-day average for this {'day' if cfg.frequency == 'daily' else 'time'}"
                            + (f" ({historical['days']} days with data)" if historical and historical["days"] < 7 else ""),
        "trend": trend(t, prev if prev and prev["impressions"] >= MIN_IMPRESSIONS else historical),
        "kpis": _kpis(cfg, t, prev, historical),
        "campaigns": campaigns, "ads": ads, "stopped_ads": stopped,
        "ai": None,
    }

    if cfg.ai_enabled and use_ai:
        notes_ai = await ai_notes(report)
        used = notes_ai is not None
        notes_ai = notes_ai or auto_notes(report)
        fallback = auto_notes(report)["ads"]
        for a in ads:
            n = notes_ai["ads"].get(a["id"]) or fallback.get(a["id"])
            a["note"], a["action"] = n["note"], n["action"]
        report["ai"] = {"used": used, "summary": notes_ai["summary"],
                        "recommended_action": notes_ai["recommended_action"]}
        if not used:
            report["notes"].append("The AI summary was unavailable this time, so automatic notes are shown.")
    return report


def delivery_summary(report: dict) -> dict:
    """Small summary stored with each delivery for the history list."""
    if report.get("status") != "ok":
        return {"period_label": report.get("period", {}).get("label"), "message": report.get("message")}
    t = report["totals"]
    return {
        "period_label": report["period"]["label"], "trend": report["trend"]["label"],
        "spend": t["spend"], "results": t["results"], "currency": report["currency"],
        "ads": len(report["ads"]), "campaigns": len(report["campaigns"]),
    }
