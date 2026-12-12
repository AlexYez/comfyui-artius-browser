from __future__ import annotations

import re
from dataclasses import dataclass
from functools import partial
from typing import Any, Callable

from .ts_config import TSCoerceConfigBoolean
from .ts_settings import TS_DEFAULT_PREVIEW_SIZE, TS_PREVIEW_SIZE_MAX, TS_PREVIEW_SIZE_MIN
from .ts_utils import TSParsePositiveDuration

TS_BROWSER_SECTIONS = {"assets", "workflows"}
TS_VIEW_MODES = {"flat", "tree"}
TS_ASSET_SORT_KEYS = {"created_at", "mtime", "filename", "size_bytes"}
TS_WORKFLOW_SORT_KEYS = {"created_at", "filename", "folder_path"}
TS_SORT_DIRECTIONS = {"asc", "desc"}
TS_ASSET_TYPES = {"image", "video", "audio", "3d"}
TS_SEARCH_SCOPES = {"filename", "all"}

# Assets larger than any real render but small enough to stay a plausible pixel
# dimension — bounds the persisted resolution filter so a garbage value cannot
# be stored.
TS_FILTER_DIMENSION_MAX = 100_000
_TS_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")

# Free-text settings values are persisted verbatim to config.json and echoed
# back on every settings GET; without bounds a client could grow the file up
# to the request-size cap. Generous for real values, hard stop for abuse.
TS_SETTINGS_STRING_MAX_LENGTH = 512
TS_SETTINGS_LIST_MAX_ENTRIES = 1000


def TSBoundedString(ts_value: Any, ts_default: str = "") -> str:
    return str(ts_value or ts_default)[:TS_SETTINGS_STRING_MAX_LENGTH]


def TSNormalizeFolderPath(ts_value: Any) -> str:
    return str(ts_value or "").replace("\\", "/").strip("/")


def TSNormalizeFilterDate(ts_value: Any) -> str:
    # Empty string = no filter. Otherwise must be an ISO YYYY-MM-DD date; any
    # other shape is discarded rather than stored.
    ts_text = str(ts_value or "").strip()
    return ts_text if _TS_DATE_PATTERN.match(ts_text) else ""


def TSNormalizeFilterDimension(ts_value: Any) -> int:
    # 0 = no filter. Negatives and junk collapse to 0; huge values are clamped.
    ts_parsed = TSParseClampedInt(ts_value, 0, TS_FILTER_DIMENSION_MAX)
    return ts_parsed if ts_parsed is not None else 0


def TSParseClampedInt(ts_value: Any, ts_minimum: int, ts_maximum: int) -> int | None:
    try:
        return max(ts_minimum, min(ts_maximum, int(ts_value)))
    except (TypeError, ValueError, OverflowError):
        # OverflowError: json.loads("1e400") yields inf, and int(inf) raises.
        # Without it one junk value aborts the whole settings POST and silently
        # discards every other valid key sent with it.
        return None


def TSParseClampedFloat(ts_value: Any, ts_minimum: float, ts_maximum: float) -> float | None:
    try:
        return max(ts_minimum, min(ts_maximum, float(ts_value)))
    except (TypeError, ValueError):
        return None


def TSNormalizeChoice(ts_value: Any, ts_allowed_values: set[str], ts_default: str) -> str:
    ts_text_value = str(ts_value or ts_default)
    return ts_text_value if ts_text_value in ts_allowed_values else ts_default


def TSNormalizeStringSequence(ts_value: Any) -> list[str]:
    if not isinstance(ts_value, (list, tuple, set)):
        return []
    ts_items = [str(ts_item)[:TS_SETTINGS_STRING_MAX_LENGTH] for ts_item in ts_value if str(ts_item)]
    return ts_items[:TS_SETTINGS_LIST_MAX_ENTRIES]


@dataclass(frozen=True)
class _TSUISetting:
    ts_normalize: Callable[[Any], Any]
    ts_default: Any = None
    # Stored zero/empty sizes use the existing read default. On update zero
    # is still clamped, while an invalid number leaves the previous value alone.
    ts_default_for_empty: bool = False

    def TSRead(self, ts_value: Any) -> Any:
        if self.ts_default_for_empty and not ts_value:
            return self.ts_default
        ts_normalized = self.ts_normalize(ts_value)
        if ts_normalized is not None:
            return ts_normalized
        return list(self.ts_default) if isinstance(self.ts_default, list) else self.ts_default


def _TSNormalizeAssetTypes(ts_value: Any) -> list[str] | None:
    ts_values = ts_value or []
    if not isinstance(ts_values, (list, tuple, set)):
        return None
    return [ts_type for ts_type in TSNormalizeStringSequence(ts_values) if ts_type in TS_ASSET_TYPES]


def _TSNormalizeBoundedFolder(ts_value: Any) -> str:
    return TSBoundedString(TSNormalizeFolderPath(ts_value))


def _TSIntegerSetting(ts_minimum: int, ts_maximum: int, ts_default: int) -> _TSUISetting:
    return _TSUISetting(partial(TSParseClampedInt, ts_minimum=ts_minimum, ts_maximum=ts_maximum), ts_default, True)


_TS_PREVIEW_SIZE = _TSIntegerSetting(TS_PREVIEW_SIZE_MIN, TS_PREVIEW_SIZE_MAX, TS_DEFAULT_PREVIEW_SIZE)
_TS_TREE_WIDTH = _TSIntegerSetting(120, 700, 220)
_TS_VIEW_MODE = _TSUISetting(partial(TSNormalizeChoice, ts_allowed_values=TS_VIEW_MODES, ts_default="flat"))
_TS_SORT_DIRECTION = _TSUISetting(partial(TSNormalizeChoice, ts_allowed_values=TS_SORT_DIRECTIONS, ts_default="desc"))
_TS_FILTER_DATE = _TSUISetting(TSNormalizeFilterDate)
_TS_FILTER_DIMENSION = _TSUISetting(TSNormalizeFilterDimension)
_TS_FILTER_DURATION = _TSUISetting(lambda ts_value: TSParsePositiveDuration(ts_value) or 0)
_TS_FOLDER = _TSUISetting(_TSNormalizeBoundedFolder)

_TS_UI_SETTINGS = {
    "language": _TSUISetting(partial(TSBoundedString, ts_default="en")),
    "autoscan": _TSUISetting(partial(TSCoerceConfigBoolean, ts_default=True)),
    "browser_section": _TSUISetting(partial(TSNormalizeChoice, ts_allowed_values=TS_BROWSER_SECTIONS, ts_default="assets")),
    "asset_view_mode": _TS_VIEW_MODE,
    "workflow_view_mode": _TS_VIEW_MODE,
    "asset_sort_key": _TSUISetting(partial(TSNormalizeChoice, ts_allowed_values=TS_ASSET_SORT_KEYS, ts_default="created_at")),
    "asset_sort_direction": _TS_SORT_DIRECTION,
    "asset_preview_size": _TS_PREVIEW_SIZE,
    "asset_search": _TSUISetting(TSBoundedString),
    "asset_search_scope": _TSUISetting(partial(TSNormalizeChoice, ts_allowed_values=TS_SEARCH_SCOPES, ts_default="filename")),
    "asset_favorites_only": _TSUISetting(partial(TSCoerceConfigBoolean, ts_default=False)),
    "asset_include_subfolders": _TSUISetting(partial(TSCoerceConfigBoolean, ts_default=True)),
    "asset_show_filenames": _TSUISetting(partial(TSCoerceConfigBoolean, ts_default=False)),
    "workflow_sort_key": _TSUISetting(partial(TSNormalizeChoice, ts_allowed_values=TS_WORKFLOW_SORT_KEYS, ts_default="created_at")),
    "workflow_sort_direction": _TS_SORT_DIRECTION,
    "workflow_preview_size": _TS_PREVIEW_SIZE,
    "workflow_search": _TSUISetting(TSBoundedString),
    "asset_types": _TSUISetting(_TSNormalizeAssetTypes, []),
    "asset_date_from": _TS_FILTER_DATE,
    "asset_date_to": _TS_FILTER_DATE,
    "asset_min_width": _TS_FILTER_DIMENSION,
    "asset_max_width": _TS_FILTER_DIMENSION,
    "asset_min_height": _TS_FILTER_DIMENSION,
    "asset_max_height": _TS_FILTER_DIMENSION,
    "asset_min_duration": _TS_FILTER_DURATION,
    "asset_max_duration": _TS_FILTER_DURATION,
    "selected_root_id": _TSUISetting(partial(TSBoundedString, ts_default="all")),
    "selected_folder_path": _TS_FOLDER,
    "workflow_selected_folder_path": _TS_FOLDER,
    "expanded_folders": _TSUISetting(TSNormalizeStringSequence),
    "browser_width": _TSIntegerSetting(0, 1600, 0),
    "asset_tree_panel_width": _TS_TREE_WIDTH,
    "workflow_tree_panel_width": _TS_TREE_WIDTH,
    "toolbar_scale": _TSUISetting(partial(TSParseClampedFloat, ts_minimum=0.6, ts_maximum=1.0), 1.0),
}


def TSNormalizeUISettings(ts_ui: dict[str, Any] | None) -> dict[str, Any]:
    ts_ui = ts_ui if isinstance(ts_ui, dict) else {}
    return {ts_key: ts_rule.TSRead(ts_ui.get(ts_key)) for ts_key, ts_rule in _TS_UI_SETTINGS.items()}


def TSApplyUISettingsUpdates(ts_ui: dict[str, Any], ts_ui_updates: dict[str, Any] | None) -> None:
    if not isinstance(ts_ui_updates, dict):
        return
    for ts_key, ts_value in ts_ui_updates.items():
        ts_rule = _TS_UI_SETTINGS.get(ts_key)
        if ts_rule is None:
            continue
        ts_normalized = ts_rule.ts_normalize(ts_value)
        if ts_normalized is not None:
            ts_ui[ts_key] = ts_normalized
