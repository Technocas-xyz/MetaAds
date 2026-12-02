"""Feature access model shared by the users API and the login response.

A user's access is a list of "module.action" keys. ``None`` on the user row
means "use the role's defaults". Administrators always have everything.

Keep MODULES and ROLE_DEFAULTS in sync with src/lib/access.js.
"""
from typing import Iterable, Optional

MODULES: dict[str, list[str]] = {
    "dashboard": ["view"],
    "my_ads": ["view", "edit", "delete"],
    "competitor_ads": ["view", "edit"],
    "competitors": ["view", "edit"],
    "analytics": ["view"],
    "reports": ["view", "export"],
    "ai": ["view", "run"],
    "libraries": ["view"],
    "review_queue": ["view", "review"],
    "settings": ["view", "edit"],
}

ALL_PERMISSIONS: list[str] = [f"{m}.{a}" for m, actions in MODULES.items() for a in actions]

ROLES: list[str] = ["admin", "analyst", "campaign_manager", "researcher", "viewer"]

ROLE_DEFAULTS: dict[str, list[str]] = {
    "admin": ALL_PERMISSIONS,
    "analyst": [
        "dashboard.view", "analytics.view", "reports.view", "reports.export",
        "ai.view", "ai.run", "competitor_ads.view", "competitors.view", "libraries.view",
    ],
    "campaign_manager": [
        "dashboard.view", "my_ads.view", "my_ads.edit", "my_ads.delete",
        "analytics.view", "reports.view", "reports.export",
    ],
    "researcher": [
        "dashboard.view", "competitor_ads.view", "competitor_ads.edit",
        "competitors.view", "competitors.edit", "libraries.view", "ai.view",
        "review_queue.view", "review_queue.review",
    ],
    "viewer": ["dashboard.view", "reports.view"],
}


def normalize_permissions(perms: Iterable[str]) -> list[str]:
    """Drop unknown keys, add the module's view action for any other action,
    and return them in a stable order."""
    granted = {p for p in perms if p in ALL_PERMISSIONS}
    granted |= {f"{p.split('.')[0]}.view" for p in granted}
    return [p for p in ALL_PERMISSIONS if p in granted]


def effective_permissions(role: str, permissions: Optional[list[str]]) -> list[str]:
    """What the user can actually do."""
    if role == "admin":
        return list(ALL_PERMISSIONS)
    if permissions is None:
        return list(ROLE_DEFAULTS.get(role, ROLE_DEFAULTS["viewer"]))
    return normalize_permissions(permissions)
