"""Automated reports: windows, aggregation, ratings, data delays, email, schedule, alerts."""
import asyncio
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest

from app.services import report_builder as rb
from app.services.automation_service import check_rule, next_run_after
from app.services.meta_hourly import AccountInfo, HourRow
from app.services.report_email import render_alert, render_report

TZ = "Asia/Karachi"
ZONE = ZoneInfo(TZ)
NOW = datetime(2026, 12, 2, 10, 20, tzinfo=timezone.utc)  # 15:20 in Karachi


def hour(h, day=2):
    """Dec 1-2, or November for day >= 3."""
    return datetime(2026, 12 if day <= 2 else 11, day, h, tzinfo=ZONE)


def row(h, ad="a1", camp="c1", spend=10.0, impr=1000, clicks=30, leads=1, msgs=2, day=2):
    return HourRow(hour_start=hour(h, day), ad_id=ad, ad_name=f"Ad {ad}", campaign_id=camp,
                   campaign_name=f"Campaign {camp}", spend=spend, impressions=impr, clicks=clicks,
                   leads=leads, messages=msgs)


def setup_meta(monkeypatch, ad_rows, camp_rows=None, ai=None):
    async def info():
        return AccountInfo(timezone=TZ, currency="USD", name="Test")

    async def fetch(level, since, until, tz):
        rows = ad_rows if level == "ad" else (camp_rows or [])
        return [r for r in rows if since <= r.hour_start.date() <= until]

    async def notes(report):
        return ai

    monkeypatch.setattr(rb, "account_info", info)
    monkeypatch.setattr(rb, "fetch_hourly", fetch)
    monkeypatch.setattr(rb, "ai_notes", notes)


def build(cfg=None, **kw):
    return asyncio.run(rb.build_report(cfg or rb.ReportConfig(timezone=TZ), NOW, **kw))


def test_hourly_report_totals_changes_and_ratings(monkeypatch):
    rows = [
        row(14, "a1", spend=10, impr=1000, clicks=40, leads=2, msgs=2),   # current hour
        row(14, "a2", spend=10, impr=1000, clicks=10, leads=0, msgs=0),
        row(13, "a1", spend=8, impr=1000, clicks=20, leads=1, msgs=1),    # previous hour
        row(15, "a1", spend=99, impr=9999),                                # in progress: ignored
    ]
    hist = [row(14, "x", camp="c1", spend=5, impr=500, clicks=10, day=d) for d in (1, 20)]
    setup_meta(monkeypatch, rows, hist)
    r = build()
    assert r["status"] == "ok"
    assert r["period"]["label"] == "Dec 2, 2026 • 2:00 PM – 3:00 PM"
    t = r["totals"]
    assert (t["spend"], t["impressions"], t["clicks"], t["results"]) == (20, 2000, 50, 4)
    assert t["ctr"] == pytest.approx(2.5) and t["cpl"] == pytest.approx(5)
    ads = {a["id"]: a for a in r["ads"]}
    assert ads["a1"]["status"] == "excellent"
    assert ads["a2"]["status"] == "needs_attention"     # spent 2x avg CPL, no results
    assert ads["a1"]["changes"]["clicks"] == pytest.approx(100)
    assert r["historical"]["days"] == 1                 # only Dec 1 is inside the 7-day window
    keys = [k["key"] for k in r["kpis"]]
    assert keys == ["spend", "impressions", "clicks", "ctr", "cpc", "cpm", "leads", "messages", "cpl"]
    assert r["ai"]["used"] is False and ads["a1"]["note"]  # AI down -> automatic notes


def test_ai_notes_are_used_when_available(monkeypatch):
    ai = {"summary": "Good hour.", "recommended_action": "Keep going.",
          "ads": {"a1": {"note": "Strong CTR.", "action": "Scale."}}}
    setup_meta(monkeypatch, [row(14), row(13)], ai=ai)
    r = build()
    assert r["ai"] == {"used": True, "summary": "Good hour.", "recommended_action": "Keep going."}
    assert r["ads"][0]["note"] == "Strong CTR."


def test_ai_disabled_has_no_notes(monkeypatch):
    setup_meta(monkeypatch, [row(14)])
    r = build(rb.ReportConfig(timezone=TZ, ai_enabled=False))
    assert r["ai"] is None and "note" not in r["ads"][0]


def test_data_delay_reports_no_data_or_falls_back(monkeypatch):
    setup_meta(monkeypatch, [row(12), row(11)])  # Meta has nothing after 1 PM yet
    r = build()
    assert r["status"] == "no_data" and "hasn't published" in r["message"]
    r = build(fallback_latest=True)
    assert r["status"] == "ok"
    assert r["period"]["label"] == "Dec 2, 2026 • 12:00 PM – 1:00 PM"
    assert "latest available" in r["notes"][0]


def test_specific_scope_filters_campaigns_and_ads(monkeypatch):
    setup_meta(monkeypatch, [row(14, "a1", "c1"), row(14, "a2", "c2"), row(14, "a3", "c3")])
    cfg = rb.ReportConfig(timezone=TZ, campaign_scope="specific", campaign_ids=["c1"], ad_ids=["a3"])
    r = build(cfg)
    assert sorted(a["id"] for a in r["ads"]) == ["a1", "a3"]
    r = build(rb.ReportConfig(timezone=TZ, campaign_scope="specific"))
    assert r["status"] == "no_data" and "Select at least one" in r["message"]


def test_daily_report_covers_yesterday(monkeypatch):
    rows = [row(h, day=1) for h in (3, 9, 20)] + [row(9, day=30)]
    setup_meta(monkeypatch, rows)
    r = build(rb.ReportConfig(timezone=TZ, frequency="daily"))
    assert r["period"]["label"] == "Dec 1, 2026"
    assert r["totals"]["spend"] == 30


def test_low_delivery_is_not_judged(monkeypatch):
    setup_meta(monkeypatch, [row(14, impr=40, clicks=1)])
    r = build()
    assert r["ads"][0]["status"] == "low_data"
    assert r["trend"]["key"] == "insufficient"


def test_email_renders_selected_metrics(monkeypatch):
    setup_meta(monkeypatch, [row(14), row(13)], ai={"summary": "S <b>", "recommended_action": "R", "ads": {}})
    r = build(rb.ReportConfig(timezone=TZ, name="My Report", metrics=["spend", "ctr", "results"]))
    subject, html, text = render_report(r, test=True)
    assert subject.startswith("[Test] My Report")
    assert "AI Performance Summary" in html and "S &lt;b&gt;" in html   # escaped
    assert "Leads" in html and "CPM" not in html
    assert "no ads or campaigns were changed" in html
    assert "Campaign c1" in text
    compact = render_report({**r, "template": "compact"})[1]
    assert "Ad Performance" not in compact and "Ad Performance" in html


def test_next_run_schedule():
    after = datetime(2026, 12, 2, 10, 5, tzinfo=timezone.utc)   # 15:05 Karachi
    assert next_run_after("hourly", TZ, after).astimezone(ZONE).strftime("%H:%M") == "15:20"
    assert next_run_after("every_6_hours", TZ, after).astimezone(ZONE).strftime("%H:%M") == "18:20"
    nxt = next_run_after("daily", TZ, after).astimezone(ZONE)
    assert (nxt.day, nxt.hour) == (3, 9)
    assert next_run_after("hourly", TZ, datetime(2026, 12, 2, 10, 20, tzinfo=timezone.utc)) > \
        datetime(2026, 12, 2, 10, 20, tzinfo=timezone.utc)


def rule(**kw):
    return SimpleNamespace(**{"metric": "cpc", "operator": "gt", "threshold": 1.0, "min_spend": 0, **kw})


def test_alert_conditions():
    cur = rb.totals([row(14, spend=60, impr=1000, clicks=30, leads=0, msgs=0)])   # CPC 2.00, no results
    prev = rb.totals([row(13, spend=20, impr=1000, clicks=40)])
    assert check_rule(rule(), cur, prev) == "above 1"
    assert check_rule(rule(threshold=5), cur, prev) is None
    assert check_rule(rule(min_spend=100), cur, prev) is None
    assert check_rule(rule(metric="cpl", threshold=50), cur, prev) == "spent more than 50 with no results"
    assert check_rule(rule(metric="ctr", operator="drop_pct", threshold=20), cur, prev) == "down 25% vs the previous hour"
    assert check_rule(rule(metric="spend", operator="rise_pct", threshold=100), cur, prev) == "up 200% vs the previous hour"
    tiny = rb.totals([row(14, impr=50, clicks=1, spend=5)])
    assert check_rule(rule(threshold=0.5), tiny, prev) is None   # rate metric needs 100+ impressions
    subject, html, _ = render_alert([{"rule": "High CPC", "entity": "Ad 1", "level": "Ad",
                                      "metric_label": "CPC", "value_text": "$2.00", "condition_text": "above 1"}],
                                    "Dec 2, 2026 • 2:00 PM – 3:00 PM")
    assert "1 rule triggered" in subject and "High CPC" in html
