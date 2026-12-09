from __future__ import annotations

from dataclasses import replace
from typing import Any

from .ts_types import TSAssetPayload
from .ts_utils import TSRowValue


def TSBuildExtractedMetadataFields(ts_metadata: dict[str, Any], *, ts_previous_has_metadata: bool) -> dict[str, Any]:
    ts_json = str(ts_metadata.get("metadata") or "{}")
    ts_prompt = str(ts_metadata.get("prompt_text") or "")
    ts_workflow = str(ts_metadata.get("workflow_text") or "")
    return {
        "ts_metadata": ts_json,
        "ts_prompt_text": ts_prompt,
        "ts_workflow_text": ts_workflow,
        "ts_model_text": str(ts_metadata.get("model_text") or ""),
        # A handler that omits its decision preserves known metadata. An
        # explicit False is authoritative unless the extracted fields are populated.
        "ts_has_metadata": bool(ts_metadata.get("has_metadata", ts_previous_has_metadata) or ts_json != "{}" or ts_prompt or ts_workflow),
    }


def TSComputeAssetStatus(ts_is_indexed: bool, ts_has_preview: bool, ts_has_metadata: bool) -> str:
    if ts_is_indexed and ts_has_preview and ts_has_metadata:
        return "metadata_ready"
    if ts_is_indexed and ts_has_preview:
        return "previewed"
    if ts_is_indexed:
        return "indexed"
    return "discovered"


def TSPayloadFromAssetRow(ts_row: Any) -> TSAssetPayload:
    return TSAssetPayload(
        ts_path=str(ts_row["path"]),
        ts_type=str(ts_row["type"]),
        ts_preview_path=str(ts_row["preview_path"] or ""),
        ts_metadata=str(ts_row["metadata"] or "{}"),
        ts_technical_json=str(ts_row["technical_json"] or "{}"),
        ts_mtime_ns=int(ts_row["mtime_ns"] or 0),
        ts_hash=str(ts_row["hash"] or ""),
        ts_folder_path=str(ts_row["folder_path"] or ""),
        ts_duration=ts_row["duration"],
        ts_width=ts_row["width"],
        ts_height=ts_row["height"],
        ts_fps=ts_row["fps"],
        ts_size_bytes=int(ts_row["size_bytes"] or 0),
        ts_filename=str(ts_row["filename"] or ""),
        ts_extension=str(ts_row["extension"] or ""),
        ts_scope=str(ts_row["scope"] or "output"),
        ts_root_id=str(ts_row["root_id"] or "output"),
        ts_prompt_text=str(ts_row["prompt_text"] or ""),
        ts_workflow_text=str(ts_row["workflow_text"] or ""),
        ts_model_text=str(TSRowValue(ts_row, "model_text") or ""),
        ts_created_at=int(ts_row["created_at"] or 0),
        ts_is_indexed=bool(ts_row["is_indexed"]),
        ts_has_preview=bool(ts_row["has_preview"]),
        ts_has_metadata=bool(ts_row["has_metadata"]),
    )


def TSBuildUpdatedAssetPayload(ts_row: Any, **ts_overrides: Any) -> TSAssetPayload:
    return replace(TSPayloadFromAssetRow(ts_row), **ts_overrides)
