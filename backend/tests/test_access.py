"""Feature access rules used by the Users & Access page. Pure logic, no database."""

from app.services.access import (
    ALL_PERMISSIONS,
    MODULES,
    ROLE_DEFAULTS,
    ROLES,
    effective_permissions,
    normalize_permissions,
)


def test_every_role_has_defaults_made_of_known_keys():
    assert set(ROLE_DEFAULTS) == set(ROLES)
    for perms in ROLE_DEFAULTS.values():
        assert set(perms) <= set(ALL_PERMISSIONS)


def test_every_module_has_a_view_action():
    for actions in MODULES.values():
        assert actions[0] == "view"


def test_admin_always_has_everything():
    assert effective_permissions("admin", []) == ALL_PERMISSIONS
    assert effective_permissions("admin", None) == ALL_PERMISSIONS


def test_null_permissions_use_role_defaults():
    assert effective_permissions("viewer", None) == ROLE_DEFAULTS["viewer"]


def test_unknown_role_falls_back_to_viewer():
    assert effective_permissions("mystery", None) == ROLE_DEFAULTS["viewer"]


def test_custom_permissions_are_normalized():
    # An action implies its module's view; unknown keys are dropped.
    got = effective_permissions("analyst", ["my_ads.edit", "bogus.view", "reports.view"])
    assert got == ["my_ads.view", "my_ads.edit", "reports.view"]


def test_empty_custom_list_means_no_access():
    assert effective_permissions("analyst", []) == []


def test_normalize_keeps_stable_order():
    assert normalize_permissions(["settings.view", "dashboard.view"]) == ["dashboard.view", "settings.view"]
