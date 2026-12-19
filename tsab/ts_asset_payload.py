from __future__ import annotations

import os
from typing import Any
from urllib.parse import quote

from .ts_asset_metadata import TSNeedsPromptMetadataRefresh
from .ts_display_proxy import TS_DISPLAY_MODE_PROXY, TSResolveDisplayMode
from .ts_utils import TSJsonLoads, TSRowValue


def TSResolveTechnicalInfo(ts_row) -> dict[str, Any]:
    ts_technical = TSJsonLoads(ts_row["technical_json"], {})
    if isinstance(ts_technical, dict) and ts_technical:
        if not ts_technical.get("duration") and ts_row["duration"] is not None:
            ts_technical["duration"] = ts_row["duration"]
        if not ts_technical.get("width") and ts_row["width"] is not None:
            ts_technical["width"] = ts_row["width"]
        if not ts_technical.get("height") and ts_row["height"] is not None:
            ts_technical["height"] = ts_row["height"]
        if not ts_technical.get("fps") and ts_row["fps"] is not None:
            ts_technical["fps"] = ts_row["fps"]
        return ts_technical

    ts_result: dict[str, Any] = {"kind": str(ts_row["type"] or "")}
    if ts_row["duration"] is not None:
        ts_result["duration"] = ts_row["duration"]
    if ts_row["width"] is not None:
        ts_result["width"] = ts_row["width"]
    if ts_row["height"] is not None:
        ts_result["height"] = ts_row["height"]
    if ts_row["fps"] is not None:
        ts_result["fps"] = ts_row["fps"]
    if str(ts_row["extension"] or ""):
        ts_result["format_name"] = str(ts_row["extension"] or "").lstrip(".").upper()
    return ts_result


def TSFormatChannelLayout(ts_channels: Any) -> str:
    ts_channel_count = int(ts_channels or 0) if str(ts_channels or "").strip() else 0
    if ts_channel_count <= 0:
        return ""
    if ts_channel_count == 1:
        return "Mono"
    if ts_channel_count == 2:
        return "Stereo"
    return f"{ts_channel_count}ch"


def _TSFileToken(ts_row) -> str:
    return str(ts_row["hash"] or ts_row["mtime_ns"] or ts_row["id"])


def TSBuildAssetFileURL(ts_row) -> str:
    ts_file_cache_token = _TSFileToken(ts_row)
    return f"/asset_browser/file?id={ts_row['id']}&v={ts_file_cache_token}"


def TSBuildNative3DViewerURL(ts_row, ts_root: dict[str, Any]) -> str:
    ts_root_id = str(ts_row["root_id"] or "")
    if ts_root_id not in {"input", "output"}:
        return ""
    ts_filename = str(ts_row["filename"] or "")
    if not ts_filename:
        return ""
    ts_folder_path = str(ts_row["folder_path"] or "")
    return (
        f"/view?filename={quote(ts_filename)}"
        f"&type={quote(ts_root_id)}"
        f"&subfolder={quote(ts_folder_path)}"
    )


def _TSRowHasText(ts_row, ts_flag_column: str, ts_text_column: str) -> bool:
    # A listing row carries the precomputed flag (TS_DB_CARD_COLUMNS_SQL); a
    # full row - detail, upsert event, favorite toggle - carries the text.
    ts_flag = TSRowValue(ts_row, ts_flag_column, None)
    if ts_flag is not None:
        return bool(ts_flag)
    return bool(str(TSRowValue(ts_row, ts_text_column, "") or ""))


def TSBuildNativeAssetPath(ts_row, ts_root: dict[str, Any]) -> str:
    """The asset's path as the file system spells it, for the user to copy.

    ``path`` is the database key: resolved, ``os.path.normcase``'d and joined
    with "/", so on Windows it reads "d:/aiapps/...". The configured root keeps
    its spelling, and folder and filename come straight from the directory
    walk, so joining those gives the real path with native separators. A row
    whose root is no longer configured falls back to ``path``.
    """
    ts_root_path = str(ts_root.get("path") or "")
    if not ts_root_path:
        return str(ts_row["path"] or "")
    ts_parts = [ts_part for ts_part in (str(ts_row["folder_path"] or ""), str(ts_row["filename"] or "")) if ts_part]
    return os.path.normpath(os.path.join(ts_root_path, *ts_parts))


def TSBuildAssetCard(ts_row, ts_roots: dict[str, dict[str, Any]], ts_preview_cache) -> dict[str, Any]:
    ts_root = ts_roots.get(str(ts_row["root_id"]), {})
    ts_has_prompt = _TSRowHasText(ts_row, "has_prompt", "prompt_text")
    ts_checked = ts_has_prompt
    if not ts_checked and ts_row["type"] == "image" and ts_row["has_metadata"]:
        ts_checked = not TSNeedsPromptMetadataRefresh("image", TSJsonLoads(TSRowValue(ts_row, "metadata", ""), {}))
    ts_preview_path = str(ts_row["preview_path"] or "")
    ts_preview_exists = False
    ts_preview_mtime_ns = 0
    if ts_preview_path:
        try:
            ts_preview_stat = ts_preview_cache.TSResolvePreviewPath(ts_preview_path).stat()
            ts_preview_exists = True
            ts_preview_mtime_ns = int(ts_preview_stat.st_mtime_ns)
        except (OSError, ValueError):
            ts_preview_exists = False
            ts_preview_mtime_ns = 0
    ts_preview_cache_token = (
        str(ts_preview_mtime_ns) if ts_preview_exists else f"placeholder-{ts_row['id']}"
    )
    ts_preview_url = f"/asset_browser/preview/{ts_row['id']}?v={ts_preview_cache_token}"
    ts_file_url = TSBuildAssetFileURL(ts_row)
    ts_technical_info = TSResolveTechnicalInfo(ts_row) if str(ts_row["type"] or "") in {"video", "audio"} else {}
    # 3D capture keys are built as "{key}.3d" (see TSBuildPreviewPath), so the
    # cache filename is "{key}.3d.<ext>". Anchor on the stem suffix instead of
    # a substring so a normal preview whose path merely contains ".3d." cannot
    # be mislabeled as a 3D capture.
    # What the lightbox loads to SHOW the asset: the file itself when the
    # browser can display it, otherwise a converted copy made on demand
    # (ProRes/HEVC/AVI -> H.264, EXR/TIFF -> WebP). Download, "open in new
    # tab" and drag-and-drop keep using the original through file_url.
    ts_display_mode = TSResolveDisplayMode(str(ts_row["type"] or ""), str(ts_row["extension"] or ""), ts_technical_info)
    ts_display_url = (
        f"/asset_browser/display/{ts_row['id']}?v={_TSFileToken(ts_row)}"
        if ts_display_mode == TS_DISPLAY_MODE_PROXY
        else ts_file_url
    )
    ts_preview_filename = ts_preview_path.rsplit("/", 1)[-1].lower()
    ts_preview_is_3d_capture = ts_preview_exists and ts_preview_filename.rsplit(".", 1)[0].endswith(".3d")
    return {
        "id": ts_row["id"],
        "path": ts_row["path"],
        "native_path": TSBuildNativeAssetPath(ts_row, ts_root),
        "type": ts_row["type"],
        "filename": ts_row["filename"],
        "extension": ts_row["extension"],
        "size_bytes": ts_row["size_bytes"],
        "folder_path": ts_row["folder_path"],
        "preview_url": ts_preview_url,
        "file_url": ts_file_url,
        "display_url": ts_display_url,
        "display_mode": ts_display_mode,
        "viewer_3d_url": TSBuildNative3DViewerURL(ts_row, ts_root) if str(ts_row["type"] or "") == "3d" else "",
        "preview_is_placeholder": (not ts_preview_exists) or ts_preview_cache.TSIsPlaceholderPreview(ts_preview_path),
        "preview_is_3d_capture": ts_preview_is_3d_capture,
        "scope": ts_row["scope"],
        "root_id": ts_row["root_id"],
        "width": ts_row["width"],
        "height": ts_row["height"],
        "duration": ts_row["duration"],
        "fps": ts_row["fps"],
        "allow_delete": bool(ts_root.get("allow_delete")),
        "root_label": ts_root.get("label", ts_row["root_id"]),
        "is_indexed": bool(ts_row["is_indexed"]),
        "is_favorite": bool(TSRowValue(ts_row, "is_favorite", 0)),
        "has_preview": bool(ts_row["has_preview"]),
        "has_metadata": bool(ts_row["has_metadata"]),
        "has_workflow": _TSRowHasText(ts_row, "has_workflow", "workflow_text"),
        # A stale image can still acquire a prompt on first access.
        "has_prompt": ts_has_prompt,
        "prompt_checked": ts_checked,
        "codec_name": str(ts_technical_info.get("codec_name") or ""),
        "audio_codec_name": str(ts_technical_info.get("audio_codec_name") or ""),
        "channel_layout": TSFormatChannelLayout(ts_technical_info.get("channels")),
        "audio_channel_layout": TSFormatChannelLayout(ts_technical_info.get("audio_channels")),
        "status": str(ts_row["status"] or "discovered"),
        "detail_loaded": False,
    }
