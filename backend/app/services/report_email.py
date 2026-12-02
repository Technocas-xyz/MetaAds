"""HTML (inline-styled, table-based for email clients) and plain-text
renderings of automated reports and alert emails."""
from html import escape

from app.services.report_builder import KPI, STATUS_LABELS, fmt, money

BLUE, NAVY, TEXT, MUTED, BORDER, BG = "#2563eb", "#0b2a6f", "#0f172a", "#64748b", "#e2e8f0", "#f8fafc"
FONT = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"
STATUS_STYLE = {
    "excellent": ("#dcfce7", "#15803d"), "good": ("#dcfce7", "#166534"),
    "monitor": ("#fef9c3", "#a16207"), "needs_attention": ("#fee2e2", "#b91c1c"),
    "low_data": ("#f1f5f9", "#475569"),
}
TREND_STYLE = {"improving": ("#dcfce7", "#15803d", "&#8593;"), "declining": ("#fee2e2", "#b91c1c", "&#8595;"),
               "stable": ("#e0e7ff", "#3730a3", "&#8596;"), "insufficient": ("#f1f5f9", "#475569", "")}


def _pill(text: str, bg: str, fg: str) -> str:
    return (f'<span style="display:inline-block;padding:3px 10px;border-radius:999px;background:{bg};'
            f'color:{fg};font-size:12px;font-weight:600;white-space:nowrap">{text}</span>')


def _status(key: str) -> str:
    bg, fg = STATUS_STYLE.get(key, STATUS_STYLE["good"])
    return _pill(STATUS_LABELS.get(key, key), bg, fg)


def _change(k: dict) -> str:
    if k["key"] == "ctr" and k.get("change_pp") is not None:
        v, txt = k["change_pp"], f"{k['change_pp']:+.2f} pp"
    elif k.get("change_pct") is not None:
        v, txt = k["change_pct"], f"{k['change_pct']:+.1f}%"
    else:
        return f'<span style="color:{MUTED}">no previous data</span>'
    arrow = "&#8593;" if v > 0 else "&#8595;" if v < 0 else ""
    color = MUTED if k.get("good") is None else ("#15803d" if k["good"] else "#b91c1c")
    return f'<span style="color:{color};font-weight:600">{arrow} {txt}</span>'


def _kpi_grid(report: dict) -> str:
    cur = report["currency"]
    cells = []
    for k in report["kpis"]:
        hist = ""
        if k.get("historical_change_pct") is not None:
            hist = (f'<div style="color:{MUTED};font-size:11px;margin-top:2px">'
                    f'{k["historical_change_pct"]:+.0f}% vs 7-day avg</div>')
        cells.append(
            f'<td width="33%" valign="top" style="padding:6px">'
            f'<div style="border:1px solid {BORDER};border-radius:10px;padding:12px 14px">'
            f'<div style="color:{MUTED};font-size:12px">{escape(k["label"])}</div>'
            f'<div style="color:{TEXT};font-size:20px;font-weight:700;margin:2px 0">{fmt(k["key"], k["value"], cur)}</div>'
            f'<div style="font-size:12px">{_change(k)}</div>{hist}</div></td>'
        )
    rows = ["".join(cells[i:i + 3]) + "<td></td>" * (3 - len(cells[i:i + 3])) for i in range(0, len(cells), 3)]
    return f'<table width="100%" cellpadding="0" cellspacing="0" style="margin:4px -6px">{"".join(f"<tr>{r}</tr>" for r in rows)}</table>'


def _table_cols(report: dict) -> list:
    wanted = set(report["metrics"])
    cols = [c for c in ("spend", "ctr", "cpc") if c in wanted]
    if "results" in wanted:
        cols.append("results")
    if "cpl" in wanted:
        cols.append("cpl")
    return cols


def _cell(key: str, m: dict, cur: str) -> str:
    if key == "results":
        return f"{m['results']:,.0f}"
    return fmt(key, m.get(key), cur)


def _campaign_table(report: dict) -> str:
    cur, cols = report["currency"], _table_cols(report)
    th = f'style="text-align:left;padding:8px 10px;color:{MUTED};font-size:11px;font-weight:600;background:{BG}"'
    head = "".join(f"<th {th}>{'Results' if c == 'results' else KPI[c][0]}</th>" for c in cols)
    body = ""
    for c in report["campaigns"]:
        tds = "".join(f'<td style="padding:8px 10px;font-size:13px;color:{TEXT}">{_cell(k, c["metrics"], cur)}</td>' for k in cols)
        body += (f'<tr style="border-top:1px solid {BORDER}"><td style="padding:8px 10px;font-size:13px;font-weight:600;color:{TEXT}">'
                 f'{escape(c["name"])}</td>{tds}<td style="padding:8px 10px">{_status(c["status"])}</td></tr>')
    return (f'<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid {BORDER};border-radius:8px">'
            f'<tr><th {th}>Campaign</th>{head}<th {th}>Status</th></tr>{body}</table>')


def _ad_line(a: dict, report: dict) -> str:
    cur, m, ch, wanted = report["currency"], a["metrics"], a["changes"], set(report["metrics"])
    bits = []
    for key in ("spend", "impressions", "clicks", "ctr", "cpc", "cpm", "results", "cpl"):
        if key not in wanted:
            continue
        if key == "results":
            bits.append(f"Leads {m['leads']:,.0f}")
            bits.append(f"Messages {m['messages']:,.0f}")
            continue
        c = ch.get(key)
        bits.append(f"{KPI[key][0]} {fmt(key, m.get(key), cur)}" + (f" ({c:+.0f}%)" if c is not None else ""))
    return " &middot; ".join(bits)


def _ads_section(report: dict) -> str:
    out = ""
    for a in report["ads"]:
        note = ""
        if a.get("note"):
            note = f'<div style="font-size:13px;color:{TEXT};margin-top:6px">{escape(a["note"])}</div>'
        if a.get("action"):
            note += f'<div style="font-size:12px;color:{BLUE};margin-top:3px"><b>Recommendation:</b> {escape(a["action"])}</div>'
        out += (f'<div style="border:1px solid {BORDER};border-radius:10px;padding:12px 14px;margin-bottom:8px">'
                f'<table width="100%" cellpadding="0" cellspacing="0"><tr>'
                f'<td style="font-size:14px;font-weight:700;color:{TEXT}">{escape(a["name"])}'
                f'<div style="font-size:12px;font-weight:400;color:{MUTED}">{escape(a["campaign_name"])}</div></td>'
                f'<td align="right" valign="top">{_status(a["status"])}</td></tr></table>'
                f'<div style="font-size:12px;color:{MUTED};margin-top:6px">{_ad_line(a, report)}</div>{note}</div>')
    return out


def _shell(inner: str, badge: str) -> str:
    return (
        f'<!doctype html><html><body style="margin:0;padding:24px 0;background:#eef2f7;{FONT}">'
        f'<table align="center" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#fff;border-radius:14px;overflow:hidden;border:1px solid {BORDER}">'
        f'<tr><td style="background:{NAVY};padding:20px 24px"><table width="100%" cellpadding="0" cellspacing="0"><tr>'
        f'<td><div style="color:#fff;font-size:22px;font-weight:800">Decoinks</div>'
        f'<div style="color:#c7d2fe;font-size:13px">Ad Intelligence Report</div></td>'
        f'<td align="right">{_pill(escape(badge), "rgba(255,255,255,0.15)", "#fff")}</td></tr></table></td></tr>'
        f'<tr><td style="padding:20px 24px">{inner}</td></tr>'
        f'<tr><td style="padding:14px 24px;background:{BG};color:{MUTED};font-size:11px;line-height:1.5">'
        f'AI notes are recommendations only &mdash; no ads or campaigns were changed. '
        f'Meta can revise recent hourly figures for up to 48 hours.</td></tr>'
        f'</table></body></html>'
    )


def render_report(report: dict, test: bool = False) -> tuple[str, str, str]:
    """Returns (subject, html, text)."""
    subject = f"{'[Test] ' if test else ''}{report['report_name']} · {report['period']['label']}"
    bg, fg, arrow = TREND_STYLE[report["trend"]["key"]]
    trend_pill = _pill(f"{arrow} {report['trend']['label']}", bg, fg)
    inner = (
        f'<table width="100%" cellpadding="0" cellspacing="0"><tr><td>'
        f'<div style="font-size:20px;font-weight:800;color:{TEXT}">{escape(report["title"])}</div>'
        f'<div style="font-size:13px;color:{MUTED};margin-top:2px">{escape(report["period"]["label"])} '
        f'&middot; compared with the {escape(report["compare_label"])}</div></td>'
        f'<td align="right" valign="top">{trend_pill}</td></tr></table>'
    )
    for n in report.get("notes", []):
        inner += (f'<div style="margin-top:12px;padding:10px 12px;border-radius:8px;background:#fffbeb;'
                  f'color:#92400e;font-size:12px">{escape(n)}</div>')
    inner += f'<div style="margin-top:14px">{_kpi_grid(report)}</div>'
    if report.get("historical"):
        inner += f'<div style="font-size:11px;color:{MUTED};margin-top:2px">Baseline: {escape(report["historical_label"])}.</div>'
    inner += (f'<div style="font-size:15px;font-weight:700;color:{TEXT};margin:20px 0 8px">Campaign Performance</div>'
              + _campaign_table(report))
    ai = report.get("ai")
    if ai:
        inner += (f'<div style="margin-top:20px;padding:16px;border-radius:12px;background:#eff6ff;border:1px solid #bfdbfe">'
                  f'<div style="font-size:15px;font-weight:700;color:{TEXT}">&#10022; AI Performance Summary</div>'
                  f'<div style="font-size:13px;color:{TEXT};margin-top:6px;line-height:1.55">{escape(ai["summary"])}</div>')
        if ai.get("recommended_action"):
            inner += (f'<div style="font-size:13px;color:{TEXT};margin-top:10px;line-height:1.55">'
                      f'<b style="color:{BLUE}">Recommended Action:</b> {escape(ai["recommended_action"])}</div>')
        inner += "</div>"
    if report.get("template") != "compact" and report["ads"]:
        inner += (f'<div style="font-size:15px;font-weight:700;color:{TEXT};margin:20px 0 8px">Ad Performance</div>'
                  + _ads_section(report))
    if report.get("stopped_ads"):
        inner += (f'<div style="font-size:12px;color:{MUTED};margin-top:8px">No delivery this period (delivered in the '
                  f'{escape(report["compare_label"])}): {escape(", ".join(report["stopped_ads"][:10]))}</div>')

    return subject, _shell(inner, report["badge"]), render_text(report)


def render_text(report: dict) -> str:
    cur = report["currency"]
    lines = [report["title"], report["period"]["label"], report["trend"]["label"], ""]
    lines += report.get("notes", [])
    for k in report["kpis"]:
        ch = f" ({k['change_pct']:+.1f}%)" if k.get("change_pct") is not None else ""
        lines.append(f"{k['label']}: {fmt(k['key'], k['value'], cur)}{ch}")
    lines += ["", "Campaigns:"]
    for c in report["campaigns"]:
        lines.append(f"- {c['name']}: spend {money(c['metrics']['spend'], cur)}, "
                     f"results {c['metrics']['results']:.0f} — {STATUS_LABELS[c['status']]}")
    if report.get("ai"):
        lines += ["", "AI summary: " + report["ai"]["summary"]]
        if report["ai"].get("recommended_action"):
            lines.append("Recommended action: " + report["ai"]["recommended_action"])
    if report.get("template") != "compact":
        lines += ["", "Ads:"]
        for a in report["ads"]:
            lines.append(f"- {a['name']} ({STATUS_LABELS[a['status']]})" + (f": {a['note']}" if a.get("note") else ""))
    lines += ["", "AI notes are recommendations only — no ads or campaigns were changed."]
    return "\n".join(lines)


def render_alert(triggers: list, period_label: str) -> tuple[str, str, str]:
    """triggers: [{rule, entity, level, metric_label, value_text, condition_text}]"""
    subject = f"Ad alert: {len(triggers)} rule{'s' if len(triggers) != 1 else ''} triggered · {period_label}"
    rows = "".join(
        f'<tr style="border-top:1px solid {BORDER}"><td style="padding:8px 10px;font-size:13px;font-weight:600">{escape(t["rule"])}</td>'
        f'<td style="padding:8px 10px;font-size:13px">{escape(t["entity"])}<div style="color:{MUTED};font-size:11px">{escape(t["level"])}</div></td>'
        f'<td style="padding:8px 10px;font-size:13px">{escape(t["metric_label"])}: <b>{escape(t["value_text"])}</b>'
        f'<div style="color:{MUTED};font-size:11px">{escape(t["condition_text"])}</div></td></tr>'
        for t in triggers
    )
    th = f'style="text-align:left;padding:8px 10px;color:{MUTED};font-size:11px;background:{BG}"'
    inner = (f'<div style="font-size:20px;font-weight:800;color:{TEXT}">Smart Alert</div>'
             f'<div style="font-size:13px;color:{MUTED};margin:2px 0 14px">{escape(period_label)}</div>'
             f'<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid {BORDER}">'
             f'<tr><th {th}>Rule</th><th {th}>Where</th><th {th}>Value</th></tr>{rows}</table>')
    text = "\n".join([subject, ""] + [f"- {t['rule']}: {t['entity']} — {t['metric_label']} {t['value_text']} ({t['condition_text']})" for t in triggers])
    return subject, _shell(inner, "Alert"), text
