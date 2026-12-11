"""Trace file and seed provenance through the API graph embedded in a still image."""
from __future__ import annotations

import json
import math
from collections import defaultdict
from graphlib import CycleError, TopologicalSorter
from pathlib import PurePosixPath

from .prompt_metadata import (
    TS_MAX_MODEL_ENTRIES, TS_MAX_MODEL_NAME_LENGTH, TS_MODEL_FILE_EXTENSIONS, TS_MODEL_INPUT_KEYS,
    TSModelDisplayPriority, TSOrderedModelNodes,
)


def _link(value):
    if (isinstance(value, list) and len(value) == 2 and type(value[0]) in (str, int)
            and type(value[1]) is int and value[1] >= 0):
        return str(value[0]), value[1]
    return None


def _sampler(node):
    inputs = node["inputs"]
    if "sampler" in node["class_type"].lower():
        return any(key in inputs for key in ("seed", "noise_seed", "noise", "latent_image", "positive"))
    return ("model" in inputs and "steps" in inputs and "positive" in inputs
            and ("seed" in inputs or "noise_seed" in inputs))


def _scalar(nodes, value):
    """Read literal-producing nodes, without interpreting expressions or running user code."""
    seen = set()
    while (ref := _link(value)) and ref not in seen:
        seen.add(ref)
        node = nodes.get(ref[0])
        if not node or ref[1] != 0 or node.get("mode") in (2, 4):
            return None
        kind = node["class_type"].lower()
        if kind in ("primitiveint", "primitivefloat", "primitiveboolean", "primitivestring", "int", "float", "boolean",
                    "primitivenode") or kind.endswith("inputseed"):
            value = node["inputs"].get("value")
        elif kind == "reroute" and len(node["inputs"]) == 1:
            value = next(iter(node["inputs"].values()))
        elif kind in ("randomnoise", "seed (rgthree)"):
            value = node["inputs"].get("noise_seed", node["inputs"].get("seed"))
        else:
            return None
    return value if isinstance(value, (str, int, float)) else None


def _image_roots(nodes, filename):
    saves = [(node, node["inputs"].get("images", node["inputs"].get("image"))) for node in nodes.values()
             if "save" in node["class_type"].lower() and node.get("mode") not in (2, 4)
             and ("images" in node["inputs"] or "image" in node["inputs"])]
    if len(saves) > 1 and filename:
        matches = []
        for node, image in saves:
            prefix = node["inputs"].get("filename_prefix")
            if isinstance(prefix, str) and prefix:
                stem = PurePosixPath(prefix.replace("\\", "/")).name
                if filename.startswith(stem + "_") or filename == stem:
                    matches.append((node, image))
        if matches:
            saves = matches
    if saves:
        roots = {_link(image) for _, image in saves}
        return list(roots) if len(roots) == 1 and None not in roots else []
    previews = {_link(n["inputs"].get("images")) for n in nodes.values()
                if n["class_type"] == "PreviewImage" and n.get("mode") not in (2, 4)}
    if previews:
        return list(previews) if len(previews) == 1 and None not in previews else []
    samplers = [(key, 0) for key, n in nodes.items() if _sampler(n) and n.get("mode") not in (2, 4)]
    return samplers if len(samplers) == 1 else []


def _inputs_for_slot(nodes, node, slot):
    inputs = node["inputs"]
    kind = node["class_type"].lower()
    if node.get("mode") == 2:
        return {}
    if node.get("mode") == 4:
        # A bypass only forwards a type-compatible input. Unknown mappings
        # cannot establish which branch contributed to the output.
        passthrough = node.get("_ts_bypass_inputs")
        if isinstance(passthrough, dict) and slot in passthrough:
            key = passthrough[slot]
            return {key: inputs.get(key)}
        if "lora" in kind and slot in (0, 1):
            key = ("model", "clip")[slot]
            return {key: inputs.get(key)}
        if _sampler(node) and slot == 0:
            return {"latent_image": inputs.get("latent_image")}
        return {}
    if kind == "comfyswitchnode":
        flag = _scalar(nodes, inputs.get("switch"))
        if type(flag) is not bool:
            return {}
        return {"image": inputs.get("on_true" if flag else "on_false")}
    if kind in ("controlnetapply", "controlnetapplyadvanced") and _scalar(nodes, inputs.get("strength")) == 0:
        key = "conditioning" if kind == "controlnetapply" else ("positive" if slot == 0 else "negative")
        return {key: inputs.get(key)}
    if "switch" in kind:
        # A custom lazy switch can serialize both branches even when just
        # one ran. A single connected data source is unambiguous.
        links = {p for key, value in inputs.items() if key not in ("switch", "select", "index", "condition")
                 and (p := _link(value))}
        return {"image": list(links.pop())} if len(links) == 1 else {}
    if "lora" in kind and "model" in inputs and slot in (0, 1):
        key = ("model", "clip")[slot]
        return {key: inputs.get(key)}
    return inputs


def _seed(nodes, node):
    inputs = node["inputs"]
    if inputs.get("add_noise") in (False, "disable") or inputs.get("denoise") == 0:
        return ""
    for key in ("noise_seed", "seed", "noise"):
        value = _scalar(nodes, inputs.get(key))
        if type(value) is int or (isinstance(value, str) and value.strip().lstrip("-").isdigit()):
            return str(value).strip()
    # Unknown is distinct from a pass with noise disabled. A later refiner
    # cannot supply the missing seed of an earlier generation pass.
    return None


def _main_seed(nodes, roots, used):
    # Follow the image/latent stream separately from conditioning or model
    # inputs. An earlier sampling pass supplies the base seed of a refiner.
    graph = {}
    todo = list(roots)
    while todo:
        ref = todo.pop()
        if ref in graph or ref not in used:
            continue
        node = nodes[ref[0]]
        inputs = _inputs_for_slot(nodes, node, ref[1])
        if _sampler(node):
            values = [inputs.get("latent_image"), inputs.get("latent"), inputs.get("samples")]
        else:
            values = [v for k, v in inputs.items() if k.lower().startswith(("image", "latent", "samples", "pixels"))]
            if not values:
                values = inputs.values()
        parents = [p for v in values if (p := _link(v)) in used]
        graph[ref] = parents
        todo.extend(parents)
    seeds = {}
    try:
        for ref in TopologicalSorter(graph).static_order():
            inherited = {seeds[p] for p in graph[ref] if seeds[p] != ""}
            node = nodes[ref[0]]
            if inherited:
                seeds[ref] = inherited.pop() if len(inherited) == 1 else None
            elif _sampler(node) and node.get("mode") not in (2, 4):
                seeds[ref] = _seed(nodes, node)
            else:
                seeds[ref] = ""
    except CycleError:
        return ""
    return (seeds.get(roots[0]) or "") if roots else ""


def _lora_rows(node):
    inputs = node["inputs"]
    if inputs.get("bypass") is True or inputs.get("enabled") is False:
        return
    if "lora_name" in inputs:
        yield inputs["lora_name"], inputs.get("strength_model", inputs.get("strength")), inputs.get("strength_clip")
    elif node["class_type"] == "TS_LoraLoader":
        try:
            rows = json.loads(inputs.get("loras_json", "[]"))
        except (ValueError, TypeError, RecursionError):
            return
        if isinstance(rows, list):
            for row in rows:
                if isinstance(row, dict) and row.get("on") is not False:
                    yield row.get("name"), row.get("strength", 1), None
    elif node["class_type"] == "Power Lora Loader (rgthree)":
        for row in inputs.values():
            if isinstance(row, dict) and row.get("on") and row.get("lora"):
                strength = row.get("strength")
                clip = row.get("strengthTwo")
                yield row["lora"], strength, strength if clip is None else clip


def TSImageGraphFacts(graph, filename="", *, output_roots=None):
    nodes = {k: v for k, v in graph.items() if isinstance(v, dict) and isinstance(v.get("inputs"), dict)
             and isinstance(v.get("class_type"), str)}
    roots = _image_roots(nodes, filename) if output_roots is None else output_roots
    todo = list(roots)
    used = set()
    slots = defaultdict(set)
    dependencies = defaultdict(dict)
    while todo:
        ref = todo.pop()
        if ref in used or ref[0] not in nodes:
            continue
        used.add(ref)
        node = nodes[ref[0]]
        if node.get("mode") not in (2, 4):
            slots[ref[0]].add(ref[1])
        parents = [p for value in _inputs_for_slot(nodes, node, ref[1]).values()
                   if (p := _link(value)) and p[0] in nodes]
        dependencies[ref[0]].update(dict.fromkeys(p[0] for p in parents))
        todo.extend(parents)

    names = {}
    priorities = {}
    weights = []

    def add(name, priority):
        if not isinstance(name, str) or not (0 < len(name.strip()) <= TS_MAX_MODEL_NAME_LENGTH):
            return ""
        name = name.strip()
        if len(names) >= TS_MAX_MODEL_ENTRIES and name.casefold() not in names:
            return ""
        key = name.casefold()
        priorities[key] = min(priority, priorities.get(key, priority))
        return names.setdefault(key, name)

    # Dependencies establish stack order even when node IDs and the serialized
    # node order differ from execution order. Bypasses still connect the chain.
    for key in TSOrderedModelNodes(dependencies):
        if key not in slots:
            continue
        outputs = slots[key]
        node = nodes[key]
        kind = node["class_type"].lower()
        if "lora" in kind:
            for name, model, clip in _lora_rows(node):
                record = {}
                for slot, label, raw in ((0, "model", model), (1, "clip", clip)):
                    if slot not in outputs:
                        continue
                    value = _scalar(nodes, raw)
                    try:
                        number = float(value)
                    except (TypeError, ValueError, OverflowError):
                        continue
                    if not isinstance(value, bool) and math.isfinite(number) and number != 0:
                        record[label] = number
                if record and len(weights) < 128 and (name := add(name, 1)):
                    record["name"] = name
                    weights.append(record)
        else:
            for field, value in node["inputs"].items():
                if field in TS_MODEL_INPUT_KEYS or ("loader" in kind and isinstance(value, str)
                                                    and value.lower().endswith(TS_MODEL_FILE_EXTENSIONS)):
                    add(value, TSModelDisplayPriority(kind, field))
    models = [names[key] for key in sorted(names, key=priorities.__getitem__)]
    return _main_seed(nodes, roots, used), models, weights, set(slots)
