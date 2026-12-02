"""Runs automated reports on schedule and evaluates alert rules every hour.

A background loop wakes every minute. Each due report is claimed atomically
(UPDATE ... WHERE next_run_at = <old>) so a report is never sent twice even
if more than one server process runs. When Meta hasn't published the hour
yet, hourly reports retry 15 and 30 minutes later before being logged as
skipped. Nothing here modifies ads: AI output is advice in an email.
"""
import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import select, update

from app.config import settings
from app.database import AsyncSessionLocal
from app.models.automated_report import AlertRule, AutomatedReport, ReportDelivery
from app.services import email_service
from app.services.meta_hourly import MetaDataError, account_info, day_span, fetch_hourly
from app.services.report_builder import (
    DAILY_SEND_HOUR, FREQUENCIES, KPI, ReportConfig, _group, _slice, _zone, build_report,
    delivery_summary, fmt, pct_change, period_label, totals,
)
from app.services.report_email import render_alert, render_report

logger = logging.getLogger(__name__)

RETRY_MINUTES = 15
RETRY_WINDOW_MINUTES = 45   # stop waiting for Meta data this long after the hour
ALERT_CHECK_MINUTES = (25, 35, 45)  # retries when Meta is late with the hour

_task: Optional[asyncio.Task] = None
_alerts_done_for: set = set()   # hour-end timestamps already evaluated


# ─── Schedule ────────────────────────────────────────────────────────────────

def next_run_after(frequency: str, tz: str, after: datetime) -> datetime:
    """Next send time strictly after `after` (UTC)."""
    zone = _zone(tz)
    local = after.astimezone(zone)
    if frequency == "daily":
        cand = local.replace(hour=DAILY_SEND_HOUR, minute=0, second=0, microsecond=0)
        if cand <= local:
            cand += timedelta(days=1)
        return cand.astimezone(timezone.utc)
    step = FREQUENCIES.get(frequency, FREQUENCIES["hourly"])["hours"]
    cand = local.replace(minute=settings.REPORT_SEND_MINUTE, second=0, microsecond=0)
    if cand <= local:
        cand += timedelta(hours=1)
    while cand.hour % step:
        cand += timedelta(hours=1)
    return cand.astimezone(timezone.utc)


# ─── Delivery ────────────────────────────────────────────────────────────────

async def _log(db, **values) -> ReportDelivery:
    d = ReportDelivery(**values)
    db.add(d)
    await db.commit()
    await db.refresh(d)
    return d


async def deliver(db, cfg: ReportConfig, recipients: list, *, report_id=None, kind: str = "report",
                  now: Optional[datetime] = None, report: Optional[dict] = None) -> ReportDelivery:
    """Build (unless given), email and log one report. Never raises."""
    common = {"report_id": report_id, "report_name": cfg.name, "kind": kind, "recipients": recipients}
    try:
        if report is None:
            report = await build_report(cfg, now, fallback_latest=(kind == "test"))
    except MetaDataError as exc:
        return await _log(db, status="failed", error=str(exc), **common)
    except Exception as exc:  # noqa: BLE001
        logger.exception("[reports] build failed")
        return await _log(db, status="failed", error=f"Could not build the report: {str(exc)[:200]}", **common)

    period = {"period_start": report["period"]["start"], "period_end": report["period"]["end"]}
    period = {k: datetime.fromisoformat(v) for k, v in period.items()}
    if report["status"] != "ok":
        return await _log(db, status="skipped", error=report.get("message"), summary=delivery_summary(report),
                          **period, **common)

    subject, html, text = render_report(report, test=(kind == "test"))
    try:
        await email_service.send_email(recipients, subject, html, text)
        status, error = "sent", None
    except Exception as exc:  # noqa: BLE001 — message is user-safe
        status, error = "failed", str(exc)
    return await _log(db, status=status, error=error, subject=subject, html=html,
                      summary=delivery_summary(report), **period, **common)


async def run_due_reports(now: Optional[datetime] = None) -> int:
    now = now or datetime.now(timezone.utc)
    sent = 0
    async with AsyncSessionLocal() as db:
        due = (await db.execute(
            select(AutomatedReport).where(AutomatedReport.enabled.is_(True), AutomatedReport.next_run_at <= now)
        )).scalars().all()
        for rep in due:
            old = rep.next_run_at
            new = next_run_after(rep.frequency, rep.timezone, now)
            claimed = await db.execute(
                update(AutomatedReport)
                .where(AutomatedReport.id == rep.id, AutomatedReport.next_run_at == old)
                .values(next_run_at=new, last_run_at=now)
            )
            await db.commit()
            if claimed.rowcount != 1:
                continue
            cfg = ReportConfig.from_obj(rep)
            try:
                report = await build_report(cfg, now)
            except Exception as exc:  # noqa: BLE001 — logged as a failed delivery below
                report, error = None, exc
            else:
                error = None
            # Meta hasn't published the hour yet: try again shortly instead of skipping.
            if report and report["status"] == "no_data" and rep.frequency != "daily":
                hour_end = datetime.fromisoformat(report["period"]["end"])
                if now - hour_end < timedelta(minutes=RETRY_WINDOW_MINUTES):
                    retry = min(now + timedelta(minutes=RETRY_MINUTES), new)
                    await db.execute(update(AutomatedReport).where(AutomatedReport.id == rep.id).values(next_run_at=retry))
                    await db.commit()
                    continue
            if error is not None:
                msg = str(error) if isinstance(error, MetaDataError) else f"Could not build the report: {str(error)[:200]}"
                await _log(db, report_id=rep.id, report_name=rep.name, kind="report", recipients=rep.recipients,
                           status="failed", error=msg)
                continue
            d = await deliver(db, cfg, rep.recipients, report_id=rep.id, now=now, report=report)
            sent += d.status == "sent"
    return sent


# ─── Alerts ──────────────────────────────────────────────────────────────────

OPERATORS = {"gt": "above", "lt": "below", "rise_pct": "rose by at least", "drop_pct": "dropped by at least"}
RATE_METRICS = {"ctr", "cpc", "cpm", "cpl"}
ALERT_METRICS = dict({k: v[0] for k, v in KPI.items()}, results="Results (Leads + Messages)")


def _value_text(metric: str, v, currency: str) -> str:
    if metric == "results":
        return "—" if v is None else f"{v:,.0f}"
    return fmt(metric, v, currency)


def check_rule(rule, cur: dict, prev: Optional[dict]) -> Optional[str]:
    """Condition text when `rule` fires for one entity, else None."""
    if cur["spend"] < (rule.min_spend or 0):
        return None
    if rule.metric in RATE_METRICS and cur["impressions"] < 100:
        return None
    v = cur.get(rule.metric)
    thr = rule.threshold
    if rule.operator == "gt":
        if v is None and rule.metric == "cpl" and cur["spend"] > thr:
            return f"spent more than {thr:g} with no results"
        return f"above {thr:g}" if v is not None and v > thr else None
    if rule.operator == "lt":
        return f"below {thr:g}" if v is not None and v < thr else None
    if not prev or prev.get("impressions", 0) < 100:
        return None
    ch = pct_change(v, prev.get(rule.metric))
    if ch is None:
        return None
    if rule.operator == "rise_pct" and ch >= thr:
        return f"up {ch:.0f}% vs the previous hour"
    if rule.operator == "drop_pct" and ch <= -thr:
        return f"down {abs(ch):.0f}% vs the previous hour"
    return None


def _entities(level: str, cur_rows, prev_rows):
    if level == "account":
        return [("account", "All campaigns", totals(cur_rows), totals(prev_rows) if prev_rows else None)]
    attr, name_attr = ("campaign_id", "campaign_name") if level == "campaign" else ("ad_id", "ad_name")
    prev_g = _group(prev_rows, attr)
    out = []
    for key, rows in _group(cur_rows, attr).items():
        label = getattr(rows[0], name_attr) or key
        if level == "ad" and rows[0].campaign_name:
            label = f"{label} ({rows[0].campaign_name})"
        out.append((key, label, totals(rows), totals(prev_g[key]) if key in prev_g else None))
    return out


async def evaluate_alerts(now: Optional[datetime] = None, force: bool = False) -> Optional[ReportDelivery]:
    """Check every enabled rule against the last complete hour; email any triggers."""
    now = now or datetime.now(timezone.utc)
    async with AsyncSessionLocal() as db:
        rules = (await db.execute(select(AlertRule).where(AlertRule.enabled.is_(True)))).scalars().all()
        reports = (await db.execute(select(AutomatedReport).where(
            AutomatedReport.enabled.is_(True), AutomatedReport.alerts_enabled.is_(True)))).scalars().all()
        recipients = sorted({r for rep in reports for r in (rep.recipients or [])})
        if not rules or not recipients:
            return None

        info = await account_info()
        zone = _zone(info.timezone)
        end = now.astimezone(zone).replace(minute=0, second=0, microsecond=0)
        if not force and end.isoformat() in _alerts_done_for:
            return None
        start, prev_start = end - timedelta(hours=1), end - timedelta(hours=2)
        rows = await fetch_hourly("ad", *day_span(prev_start, end), info.timezone)
        cur_rows, prev_rows = _slice(rows, start, end), _slice(rows, prev_start, start)
        if not cur_rows:
            return None  # Meta hasn't published this hour yet; check again later
        _alerts_done_for.add(end.isoformat())
        if len(_alerts_done_for) > 48:
            _alerts_done_for.discard(min(_alerts_done_for))

        report_tz = _zone(reports[0].timezone)
        label = period_label(start, end, "hourly", report_tz)
        triggers = []
        for rule in rules:
            fired = dict(rule.last_triggered or {})
            for key, name, cur, prev in _entities(rule.level, cur_rows, prev_rows):
                last = fired.get(key)
                if last and now - datetime.fromisoformat(last) < timedelta(hours=rule.cooldown_hours):
                    continue
                cond = check_rule(rule, cur, prev)
                if not cond:
                    continue
                fired[key] = now.isoformat()
                triggers.append({
                    "rule": rule.name, "entity": name, "level": rule.level.capitalize(),
                    "metric_label": ALERT_METRICS.get(rule.metric, rule.metric),
                    "value_text": _value_text(rule.metric, cur.get(rule.metric), info.currency),
                    "condition_text": cond,
                })
            rule.last_triggered = fired
        if not triggers:
            await db.commit()
            return None
        subject, html, text = render_alert(triggers, label)
        try:
            await email_service.send_email(recipients, subject, html, text)
            status, error = "sent", None
        except Exception as exc:  # noqa: BLE001
            status, error = "failed", str(exc)
        await db.commit()
        return await _log(db, report_name=f"Smart Alert ({len(triggers)})", kind="alert", status=status,
                          error=error, recipients=recipients, subject=subject, html=html,
                          period_start=start, period_end=end,
                          summary={"period_label": label, "triggers": len(triggers)})


# ─── Loop ────────────────────────────────────────────────────────────────────

async def _loop():
    while True:
        await asyncio.sleep(60)
        try:
            await run_due_reports()
        except Exception as exc:  # noqa: BLE001
            logger.error(f"[reports] scheduler error: {exc}")
        if datetime.now(timezone.utc).minute in ALERT_CHECK_MINUTES:
            try:
                await evaluate_alerts()
            except Exception as exc:  # noqa: BLE001
                logger.error(f"[alerts] evaluation error: {exc}")


async def start_automation():
    global _task
    if settings.AUTOMATED_REPORTS_ENABLED and (not _task or _task.done()):
        _task = asyncio.create_task(_loop())
        logger.info("[reports] Automated reports scheduler started")


async def stop_automation():
    if _task and not _task.done():
        _task.cancel()
