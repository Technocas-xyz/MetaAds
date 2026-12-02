"""Automated Reports & Alerts API.

Viewing needs the "reports.view" feature; creating, editing, sending test
emails and managing alert rules need "reports.export".
"""
import re
import uuid
from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.dependencies import get_current_user
from app.models.automated_report import AlertRule, AutomatedReport, ReportDelivery
from app.models.facebook_owned_ad import FacebookOwnedAd
from app.models.user import User
from app.services import email_service
from app.services import facebook_ads_client as fb
from app.services.access import effective_permissions
from app.services.automation_service import ALERT_METRICS, OPERATORS, deliver, evaluate_alerts, next_run_after
from app.services.meta_hourly import MetaDataError, account_info
from app.services.report_builder import FREQUENCIES, METRICS, TEMPLATES, ReportConfig, _zone, build_report

router = APIRouter(prefix="/automated-reports", tags=["automated-reports"])

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def require_perm(perm: str):
    def dep(user: User = Depends(get_current_user)) -> User:
        if user.role != "admin" and perm not in effective_permissions(user.role, user.permissions):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You don't have access to this feature")
        return user
    return dep


can_view = require_perm("reports.view")
can_manage = require_perm("reports.export")


# ─── Schemas ─────────────────────────────────────────────────────────────────

class ReportIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    enabled: bool = True
    frequency: Literal["hourly", "every_3_hours", "every_6_hours", "every_12_hours", "daily"] = "hourly"
    timezone: str = "UTC"
    recipients: list[str] = Field(default_factory=list, max_length=50)
    campaign_scope: Literal["all", "specific"] = "all"
    campaign_ids: list[str] = Field(default_factory=list)
    ad_ids: list[str] = Field(default_factory=list)
    metrics: list[str] = Field(default_factory=lambda: list(METRICS))
    ai_enabled: bool = True
    alerts_enabled: bool = True
    template: Literal["professional", "compact"] = "professional"

    @field_validator("recipients")
    @classmethod
    def _emails(cls, v):
        out = []
        for e in v:
            e = e.strip().lower()
            if not EMAIL_RE.match(e):
                raise ValueError(f"'{e}' is not a valid email address")
            if e not in out:
                out.append(e)
        return out

    @field_validator("metrics")
    @classmethod
    def _metrics(cls, v):
        v = [m for m in METRICS if m in v]
        if not v:
            raise ValueError("Select at least one metric")
        return v

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v):
        if _zone(v).key != v and v != "UTC":
            raise ValueError("Unknown time zone")
        return v


class ReportOut(ReportIn):
    id: str
    next_run_at: Optional[datetime]
    last_run_at: Optional[datetime]
    created_at: Optional[datetime]


class DeliveryOut(BaseModel):
    id: str
    report_id: Optional[str]
    report_name: str
    kind: str
    status: str
    period_start: Optional[datetime]
    period_end: Optional[datetime]
    recipients: list[str]
    subject: Optional[str]
    summary: Optional[dict]
    error: Optional[str]
    created_at: datetime


class DeliveryDetail(DeliveryOut):
    html: Optional[str]


class AlertRuleIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    enabled: bool = True
    metric: Literal["spend", "impressions", "clicks", "ctr", "cpc", "cpm", "leads", "messages", "results", "cpl"]
    operator: Literal["gt", "lt", "rise_pct", "drop_pct"]
    threshold: float = Field(ge=0)
    level: Literal["account", "campaign", "ad"] = "ad"
    min_spend: float = Field(default=0, ge=0)
    cooldown_hours: int = Field(default=6, ge=1, le=168)


class AlertRuleOut(AlertRuleIn):
    id: str
    last_triggered_at: Optional[datetime]
    created_at: Optional[datetime]


def report_out(r: AutomatedReport) -> ReportOut:
    return ReportOut(
        id=str(r.id), name=r.name, enabled=r.enabled, frequency=r.frequency, timezone=r.timezone,
        recipients=r.recipients or [], campaign_scope=r.campaign_scope, campaign_ids=r.campaign_ids or [],
        ad_ids=r.ad_ids or [], metrics=r.metrics or list(METRICS), ai_enabled=r.ai_enabled,
        alerts_enabled=r.alerts_enabled, template=r.template, next_run_at=r.next_run_at,
        last_run_at=r.last_run_at, created_at=r.created_at,
    )


def delivery_out(d: ReportDelivery, detail: bool = False):
    data = dict(
        id=str(d.id), report_id=str(d.report_id) if d.report_id else None, report_name=d.report_name,
        kind=d.kind, status=d.status, period_start=d.period_start, period_end=d.period_end,
        recipients=d.recipients or [], subject=d.subject, summary=d.summary, error=d.error, created_at=d.created_at,
    )
    return DeliveryDetail(**data, html=d.html) if detail else DeliveryOut(**data)


def rule_out(r: AlertRule) -> AlertRuleOut:
    times = [datetime.fromisoformat(t) for t in (r.last_triggered or {}).values()]
    return AlertRuleOut(
        id=str(r.id), name=r.name, enabled=r.enabled, metric=r.metric, operator=r.operator,
        threshold=r.threshold, level=r.level, min_spend=r.min_spend, cooldown_hours=r.cooldown_hours,
        last_triggered_at=max(times) if times else None, created_at=r.created_at,
    )


async def _get(db: AsyncSession, model, item_id: str):
    try:
        obj = await db.get(model, uuid.UUID(item_id))
    except ValueError:
        obj = None
    if not obj:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    return obj


def _check_ready_to_save(body: ReportIn):
    if body.enabled and not body.recipients:
        raise HTTPException(422, "Add at least one recipient")
    if body.campaign_scope == "specific" and not (body.campaign_ids or body.ad_ids):
        raise HTTPException(422, "Select at least one campaign or ad")


# ─── Status & options ────────────────────────────────────────────────────────

@router.get("/status")
async def get_status(_: User = Depends(can_view)):
    """What's set up on the server, so the page can explain anything missing."""
    meta = fb.is_configured() and bool(settings.FB_AD_ACCOUNT_ID)
    account = None
    if meta:
        try:
            info = await account_info()
            account = {"name": info.name, "timezone": info.timezone, "currency": info.currency}
        except MetaDataError:
            account = None
    return {
        "email_configured": email_service.is_configured(),
        "meta_configured": meta,
        "ai_configured": bool(settings.XAI_API_KEY or settings.GROQ_API_KEY),
        "account": account,
        "send_minute": settings.REPORT_SEND_MINUTE,
        "frequencies": [{"value": k, "label": v["label"]} for k, v in FREQUENCIES.items()],
        "templates": [{"value": k, "label": v} for k, v in TEMPLATES.items()],
        "alert_metrics": [{"value": k, "label": v} for k, v in ALERT_METRICS.items()],
        "alert_operators": [{"value": k, "label": v} for k, v in OPERATORS.items()],
    }


@router.get("/campaigns")
async def list_campaigns(db: AsyncSession = Depends(get_db), _: User = Depends(can_view)):
    """Campaigns and their ads from the last Meta sync (for the campaign picker)."""
    rows = (await db.execute(
        select(FacebookOwnedAd).where(FacebookOwnedAd.campaign_id.is_not(None))
        .order_by(FacebookOwnedAd.campaign_name, FacebookOwnedAd.ad_name)
    )).scalars().all()
    camps: dict = {}
    for ad in rows:
        c = camps.setdefault(ad.campaign_id, {
            "id": ad.campaign_id, "name": ad.campaign_name or ad.campaign_id,
            "status": ad.campaign_status, "active": False, "ads": [],
        })
        active = (ad.effective_status or "").upper() == "ACTIVE"
        c["active"] = c["active"] or active
        c["ads"].append({"id": ad.meta_ad_id, "name": ad.ad_name or ad.meta_ad_id,
                         "status": ad.effective_status, "active": active})
    items = sorted(camps.values(), key=lambda c: (not c["active"], (c["name"] or "").lower()))
    return {"campaigns": items, "active_count": sum(1 for c in items if c["active"])}


# ─── Reports ─────────────────────────────────────────────────────────────────

@router.get("", response_model=list[ReportOut])
async def list_reports(db: AsyncSession = Depends(get_db), _: User = Depends(can_view)):
    rows = (await db.execute(select(AutomatedReport).order_by(AutomatedReport.created_at))).scalars().all()
    return [report_out(r) for r in rows]


@router.post("", response_model=ReportOut, status_code=201)
async def create_report(body: ReportIn, db: AsyncSession = Depends(get_db), user: User = Depends(can_manage)):
    _check_ready_to_save(body)
    rep = AutomatedReport(**body.model_dump(), created_by=user.id)
    rep.next_run_at = next_run_after(body.frequency, body.timezone, datetime.now(timezone.utc)) if body.enabled else None
    db.add(rep)
    await db.commit()
    await db.refresh(rep)
    return report_out(rep)


@router.put("/{report_id}", response_model=ReportOut)
async def update_report(report_id: str, body: ReportIn, db: AsyncSession = Depends(get_db),
                        _: User = Depends(can_manage)):
    _check_ready_to_save(body)
    rep = await _get(db, AutomatedReport, report_id)
    for k, v in body.model_dump().items():
        setattr(rep, k, v)
    rep.next_run_at = next_run_after(body.frequency, body.timezone, datetime.now(timezone.utc)) if body.enabled else None
    await db.commit()
    await db.refresh(rep)
    return report_out(rep)


@router.delete("/{report_id}")
async def delete_report(report_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(can_manage)):
    rep = await _get(db, AutomatedReport, report_id)
    await db.delete(rep)
    await db.commit()
    return {"id": report_id, "deleted": True}


@router.post("/preview")
async def preview_report(body: ReportIn, _: User = Depends(can_view)):
    """Build the report from live Meta data without sending it."""
    try:
        return await build_report(ReportConfig(**body.model_dump(exclude={"enabled", "recipients", "alerts_enabled"})),
                                  fallback_latest=True)
    except MetaDataError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc))


class TestIn(ReportIn):
    report_id: Optional[str] = None


@router.post("/test", response_model=DeliveryOut)
async def send_test(body: TestIn, db: AsyncSession = Depends(get_db), _: User = Depends(can_manage)):
    if not body.recipients:
        raise HTTPException(422, "Add at least one recipient")
    cfg = ReportConfig(**body.model_dump(exclude={"enabled", "recipients", "alerts_enabled", "report_id"}))
    rid = None
    if body.report_id:
        try:
            rid = uuid.UUID(body.report_id)
        except ValueError:
            rid = None
    d = await deliver(db, cfg, body.recipients, report_id=rid, kind="test")
    return delivery_out(d)


# ─── History ─────────────────────────────────────────────────────────────────

@router.get("/history")
async def list_history(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(can_view),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    kind: Optional[Literal["report", "test", "alert"]] = None,
    status_filter: Optional[Literal["sent", "failed", "skipped"]] = Query(None, alias="status"),
    report_id: Optional[str] = None,
):
    q = select(ReportDelivery)
    if kind:
        q = q.where(ReportDelivery.kind == kind)
    if status_filter:
        q = q.where(ReportDelivery.status == status_filter)
    if report_id:
        try:
            rid = uuid.UUID(report_id)
        except ValueError:
            raise HTTPException(404, "Not found")
        q = q.where(or_(ReportDelivery.report_id == rid))
    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    rows = (await db.execute(q.order_by(ReportDelivery.created_at.desc()).offset(offset).limit(limit))).scalars().all()
    return {"items": [delivery_out(d) for d in rows], "total": total}


@router.get("/history/{delivery_id}", response_model=DeliveryDetail)
async def get_delivery(delivery_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(can_view)):
    return delivery_out(await _get(db, ReportDelivery, delivery_id), detail=True)


# ─── Alert rules ─────────────────────────────────────────────────────────────

@router.get("/alert-rules", response_model=list[AlertRuleOut])
async def list_rules(db: AsyncSession = Depends(get_db), _: User = Depends(can_view)):
    rows = (await db.execute(select(AlertRule).order_by(AlertRule.created_at))).scalars().all()
    return [rule_out(r) for r in rows]


@router.post("/alert-rules", response_model=AlertRuleOut, status_code=201)
async def create_rule(body: AlertRuleIn, db: AsyncSession = Depends(get_db), user: User = Depends(can_manage)):
    rule = AlertRule(**body.model_dump(), last_triggered={}, created_by=user.id)
    db.add(rule)
    await db.commit()
    await db.refresh(rule)
    return rule_out(rule)


@router.put("/alert-rules/{rule_id}", response_model=AlertRuleOut)
async def update_rule(rule_id: str, body: AlertRuleIn, db: AsyncSession = Depends(get_db),
                      _: User = Depends(can_manage)):
    rule = await _get(db, AlertRule, rule_id)
    for k, v in body.model_dump().items():
        setattr(rule, k, v)
    await db.commit()
    await db.refresh(rule)
    return rule_out(rule)


@router.delete("/alert-rules/{rule_id}")
async def delete_rule(rule_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(can_manage)):
    rule = await _get(db, AlertRule, rule_id)
    await db.delete(rule)
    await db.commit()
    return {"id": rule_id, "deleted": True}


@router.post("/alert-rules/check", response_model=Optional[DeliveryOut])
async def check_rules_now(_: User = Depends(can_manage)):
    """Evaluate alert rules against the last complete hour right now."""
    try:
        d = await evaluate_alerts(force=True)
    except MetaDataError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(exc))
    return delivery_out(d) if d else None
