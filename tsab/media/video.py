from __future__ import annotations

import json
from pathlib import Path, PurePosixPath

from .common import TSBuildDiscoveredPayload, TSBuildIndexedPayload
from .image_graph import TSImageGraphFacts
from .probe import TSBuildVideoTechnicalInfo
from .prompt_metadata import (
    TSExtractModelsFromPromptField,
    TSExtractPromptPartsFromPromptField,
    TSExtractSeedFromPromptField,
)
from ..ts_settings import TS_PROMPT_PARTS_VERSION, TS_VIDEO_EXTENSIONS
from ..ts_types import TSAssetPayload, TSAssetStat
from ..ts_utils import TSJsonDumps

def _TSVideoObject(ts_value):
    if isinstance(ts_value, str):
        try:
            ts_value = json.loads(ts_value)
        except (ValueError, RecursionError):
            return {}
    return ts_value if isinstance(ts_value, dict) else {}


def _TSVideoOutputRoots(ts_graph, ts_filename):
    ts_outputs = []
    for ts_node in ts_graph.values():
        if not isinstance(ts_node, dict) or ts_node.get("mode") in (2, 4):
            continue
        ts_kind = str(ts_node.get("class_type", "")).casefold()
        if ts_kind not in ("savevideo", "savewebm", "vhs_videocombine"):
            continue
        ts_inputs = ts_node.get("inputs")
        if not isinstance(ts_inputs, dict):
            continue
        ts_ref = ts_inputs.get("video", ts_inputs.get("images"))
        if isinstance(ts_ref, list) and len(ts_ref) == 2 and type(ts_ref[1]) is int and str(ts_ref[0]) in ts_graph:
            ts_prefix = PurePosixPath(str(ts_inputs.get("filename_prefix") or "").replace("\\", "/")).name
            ts_outputs.append((ts_prefix, (str(ts_ref[0]), ts_ref[1])))
    if not ts_outputs:
        return None
    ts_matches = [ts_ref for ts_prefix, ts_ref in ts_outputs
                  if ts_prefix and (ts_filename == ts_prefix or ts_filename.startswith(ts_prefix + "_"))]
    ts_roots = set(ts_matches or [ts_ref for _, ts_ref in ts_outputs])
    return list(ts_roots) if len(ts_roots) == 1 else []


def _TSReadVideoGeneration(ts_tags, ts_filename):
    # Native tags take precedence. Some exporters store the same fields as
    # members of a JSON comment; free-form comments are never prompts.
    ts_comment = _TSVideoObject(ts_tags.get("comment"))
    ts_extra = _TSVideoObject(ts_comment.get("extra_pnginfo"))
    ts_workflow = ""
    for ts_candidate in (ts_tags.get("workflow"), ts_comment.get("workflow"), ts_extra.get("workflow")):
        ts_data = _TSVideoObject(ts_candidate)
        if isinstance(ts_data.get("nodes"), list):
            ts_workflow = TSJsonDumps(ts_data)
            break

    for ts_candidate in (ts_tags.get("prompt"), ts_comment.get("prompt")):
        ts_graph = _TSVideoObject(ts_candidate)
        if ts_graph:
            ts_roots = _TSVideoOutputRoots(ts_graph, ts_filename)
            if ts_roots is None:
                ts_graph_text = TSJsonDumps(ts_graph)
                ts_seed = TSExtractSeedFromPromptField(ts_graph_text)
                ts_models = TSExtractModelsFromPromptField(ts_graph_text)
                ts_loras = []
            else:
                ts_seed, ts_models, ts_loras, ts_used = TSImageGraphFacts(ts_graph, output_roots=ts_roots)
                ts_graph_text = TSJsonDumps({ts_key: ts_node for ts_key, ts_node in ts_graph.items() if ts_key in ts_used})
            try:
                ts_positive, ts_negative = TSExtractPromptPartsFromPromptField(ts_graph_text, ts_only_generation=True)
            except RecursionError:
                ts_positive, ts_negative = "", ""
            if ts_positive or ts_negative or ts_seed or ts_models or ts_roots is not None:
                return ts_positive, ts_negative, ts_seed, ts_models, ts_loras, ts_workflow
        elif isinstance(ts_candidate, str):
            ts_text = ts_candidate.strip()
            if ts_text and not ts_text.startswith(("{", "[")):
                return ts_text[:16_000], "", "", [], [], ts_workflow
    return "", "", "", [], [], ts_workflow


class TSVideoHandler:
    ts_kind = "video"
    ts_extensions = TS_VIDEO_EXTENSIONS

    def __init__(self, ts_preview_cache, ts_tools) -> None:
        self.ts_preview_cache = ts_preview_cache
        self.ts_tools = ts_tools

    def TSBuildDiscoveredPayload(self, ts_asset_stat: TSAssetStat) -> TSAssetPayload:
        return TSBuildDiscoveredPayload(
            ts_asset_stat,
            self.ts_kind,
            self.ts_preview_cache.TSGetTypePlaceholderPreview(self.ts_kind),
        )

    def TSBuildIndexedPayload(self, ts_asset_stat: TSAssetStat, ts_asset_hash: str) -> TSAssetPayload:
        ts_preview_key = self.ts_preview_cache.TSBuildAssetPreviewKey(ts_asset_hash, ts_asset_stat.ts_path)
        ts_probe, ts_preview_path = self.ts_preview_cache.TSGenerateVideoPosterParallel(
            ts_asset_stat.ts_path, ts_preview_key, self.ts_tools
        )
        ts_technical = TSBuildVideoTechnicalInfo(ts_probe, ts_asset_stat.ts_extension)
        ts_has_preview = bool(ts_preview_path) and not self.ts_preview_cache.TSIsPlaceholderPreview(ts_preview_path)
        return TSBuildIndexedPayload(
            ts_asset_stat,
            self.ts_kind,
            ts_preview_path or self.ts_preview_cache.TSGetTypePlaceholderPreview(self.ts_kind),
            ts_asset_hash,
            ts_technical_json=TSJsonDumps(ts_technical),
            ts_duration=ts_technical.get("duration"),
            ts_width=ts_technical.get("width"),
            ts_height=ts_technical.get("height"),
            ts_fps=ts_technical.get("fps"),
            ts_has_preview=ts_has_preview,
            ts_has_metadata=True,
        )

    def TSGeneratePreview(self, ts_row) -> str:
        ts_preview_key = self.ts_preview_cache.TSBuildAssetPreviewKey(str(ts_row["hash"] or ""), ts_row["path"])
        return self.ts_preview_cache.TSGenerateVideoPoster(ts_row["path"], ts_preview_key, self.ts_tools)

    def TSExtractMetadata(self, ts_row) -> dict[str, str]:
        ts_tags = {}
        ts_path = Path(str(ts_row["path"]))
        try:
            ts_tags = self.ts_tools.TSProbeContainerTags(ts_path)
        except Exception:
            # A vanished or unreadable file yields "no metadata" rather than
            # raising through the on-demand ensure chain, matching how the
            # image handler treats a corrupt PNG.
            ts_tags = {}
        ts_prompt_text, ts_negative_prompt_text, ts_seed_text, ts_models, ts_loras, ts_workflow_text = (
            _TSReadVideoGeneration(ts_tags, ts_path.stem)
        )
        # The version stamp is written even when the file carries no tags at
        # all. That is what makes this run once per video: TSEnsureMetadata
        # treats a missing stamp as "not extracted yet", so an empty blob would
        # re-probe on every single detail view, forever.
        ts_metadata_payload = {
            "prompt_parts_version": TS_PROMPT_PARTS_VERSION,
            "positive_prompt_text": ts_prompt_text,
            "negative_prompt_text": ts_negative_prompt_text,
            "seed": ts_seed_text,
            "models": ts_models,
        }
        if len(ts_models) > 1:
            ts_metadata_payload["models_in_application_order"] = True
        if ts_loras:
            ts_metadata_payload["lora_strengths"] = ts_loras
        return {
            "metadata": TSJsonDumps(ts_metadata_payload),
            "prompt_text": ts_prompt_text,
            "workflow_text": ts_workflow_text,
            "model_text": "\n".join(ts_models),
            "has_metadata": True,
        }
