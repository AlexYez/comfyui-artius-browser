from __future__ import annotations

import asyncio

from aiohttp import web as TSWeb
from .ts_route_errors import TSWrapRouteHandler
from .ts_saved_frame import TS_MAX_FRAME_UPLOAD
from .ts_settings import (
    TS_ARCHIVE_MAX_ASSETS,
    TS_DEFAULT_PAGE_SIZE,
    TS_MAX_3D_CAPTURE_DATA_URL_LENGTH,
    TS_MAX_INDEX_FILE_PATH_LENGTH,
    TS_MAX_INDEX_FILES,
)
from .ts_logging import TSLogVerbose
from .ts_utils import TSIsSqliteInt, TSParseAssetCursor, TSParseDateToEpoch, TSParseMaybeInt, TSParsePositiveDuration, TSParseQueryList

TSRoutesRegistered = False

# Single source of truth for route registration: (HTTP method, path template,
# handler function name). Kept as plain data so tooling (check_release route ↔
# CLAUDE.md Appendix B parity) can read it without importing aiohttp, and so a
# new route is added in exactly one place. Every path is registered for both
# the bare and the "/api"-prefixed variant (see TSBuildRouteVariants).
TS_ROUTE_DEFINITIONS = (
    ("GET", "/asset_browser/assets", "TSHandleAssets"),
    ("GET", "/asset_browser/search", "TSHandleAssets"),
    ("GET", "/asset_browser/asset/{id}", "TSHandleAsset"),
    ("GET", "/asset_browser/preview/{id}", "TSHandlePreview"),
    ("POST", "/asset_browser/preview/{id}/warm", "TSHandlePreviewWarm"),
    ("GET", "/asset_browser/file", "TSHandleFile"),
    ("GET", "/asset_browser/display/{id}", "TSHandleDisplay"),
    ("GET", "/asset_browser/frame/{id}", "TSHandleVideoFrame"),
    ("POST", "/asset_browser/frame/{id}/save", "TSHandleSaveVideoFrame"),
    ("POST", "/asset_browser/rescan", "TSHandleRescan"),
    ("POST", "/asset_browser/index_files", "TSHandleIndexFiles"),
    ("POST", "/asset_browser/rebuild_cache", "TSHandleRebuildCache"),
    ("POST", "/asset_browser/delete", "TSHandleDelete"),
    ("POST", "/asset_browser/archive", "TSHandleArchiveBuild"),
    ("GET", "/asset_browser/archive/{token}", "TSHandleArchiveDownload"),
    ("POST", "/asset_browser/prompt_archive", "TSHandlePromptArchiveBuild"),
    ("POST", "/asset_browser/favorite/{id}", "TSHandleFavorite"),
    ("POST", "/asset_browser/reveal/{id}", "TSHandleReveal"),
    ("POST", "/asset_browser/workflow/reveal", "TSHandleWorkflowReveal"),
    ("GET", "/asset_browser/settings", "TSHandleSettingsGet"),
    ("POST", "/asset_browser/settings", "TSHandleSettingsPost"),
    ("POST", "/asset_browser/workflow/delete", "TSHandleWorkflowDelete"),
    ("GET", "/asset_browser/3d/viewer", "TSHandle3DViewer"),
    ("POST", "/asset_browser/3d/thumbnail/{id}", "TSHandle3DThumbnail"),
    ("POST", "/asset_browser/3d/stage/{id}", "TSHandle3DStage"),
    ("GET", "/asset_browser/version", "TSHandleVersion"),
    ("POST", "/asset_browser/client_log", "TSHandleClientLog"),
)

# Frontend client-log body cap (bounded so a runaway page cannot flood the
# backend ring). 64 KiB comfortably fits the 50-entry frontend ring.
TS_MAX_CLIENT_LOG_BYTES = 64 * 1024


def TSBuildRouteVariants(ts_path: str) -> tuple[str, str]:
    return ts_path, f"/api{ts_path}"


def TSParsePositiveInt(ts_value) -> int | None:
    ts_text = str(ts_value or "").strip()
    # isdecimal(), not isdigit(): isdigit() is True for non-decimal Unicode
    # digits such as "2" (superscript) or "(1)" (circled), which int() then
    # rejects - the ValueError would surface as a 500 instead of a 400.
    if not ts_text.isdecimal():
        return None
    ts_parsed = int(ts_text)
    # Python ints are unbounded but SQLite's are 64-bit: an id above that range
    # cannot identify a row, and binding it would raise OverflowError (a 500)
    # instead of the 400 that malformed input deserves.
    if not TSIsSqliteInt(ts_parsed):
        return None
    return ts_parsed if ts_parsed > 0 else None


def TSParsePositiveAssetId(ts_value) -> int | None:
    if isinstance(ts_value, bool):
        return None
    if isinstance(ts_value, int):
        # A JSON body delivers a real int, so it skips the string parser above -
        # the SQLite range check has to be repeated here or a huge id from
        # POST /delete reaches the query as an unbindable parameter.
        if not TSIsSqliteInt(ts_value):
            return None
        return ts_value if ts_value > 0 else None
    return TSParsePositiveInt(ts_value)


def TSParseRouteAssetId(ts_request) -> int:
    ts_asset_id = TSParsePositiveAssetId(ts_request.match_info.get("id"))
    if ts_asset_id is None:
        raise TSWeb.HTTPBadRequest(reason="Invalid asset id")
    return ts_asset_id


async def TSReadJsonObject(ts_request, *, ts_required: bool = False) -> dict:
    if not getattr(ts_request, "can_read_body", False):
        if ts_required:
            raise TSWeb.HTTPBadRequest(reason="Expected JSON object")
        return {}
    try:
        ts_payload = await ts_request.json()
    except ValueError as ts_error:
        # json.JSONDecodeError / UnicodeDecodeError: a malformed body is a
        # client error, not an internal one.
        raise TSWeb.HTTPBadRequest(reason="Invalid JSON body") from ts_error
    if not isinstance(ts_payload, dict):
        raise TSWeb.HTTPBadRequest(reason="Expected JSON object")
    return ts_payload


def TSParseAssetIdList(ts_value) -> list[int]:
    if not isinstance(ts_value, list):
        raise TSWeb.HTTPBadRequest(reason="Expected ids list")
    ts_asset_ids: list[int] = []
    for ts_asset_id_value in ts_value:
        ts_asset_id = TSParsePositiveAssetId(ts_asset_id_value)
        if ts_asset_id is None:
            raise TSWeb.HTTPBadRequest(reason="Invalid asset id")
        ts_asset_ids.append(ts_asset_id)
    return ts_asset_ids


def TSRejectUnsupportedAssetQueryParams(ts_query) -> None:
    if "metadata" in ts_query:
        raise TSWeb.HTTPBadRequest(reason="Unsupported query param: metadata")


def TSEnforceRequestContentLength(ts_request, ts_max_bytes: int) -> None:
    ts_headers = getattr(ts_request, "headers", {}) or {}
    ts_content_length = TSParsePositiveInt(ts_headers.get("Content-Length") or ts_headers.get("content-length"))
    if ts_content_length is not None and ts_content_length > ts_max_bytes:
        raise TSWeb.HTTPRequestEntityTooLarge(max_size=ts_max_bytes, actual_size=ts_content_length)
    if ts_content_length is None:
        # A chunked body carries no Content-Length, which would bypass the cap
        # entirely (the whole body still gets buffered by request.json()).
        ts_transfer_encoding = str(ts_headers.get("Transfer-Encoding") or ts_headers.get("transfer-encoding") or "")
        if "chunked" in ts_transfer_encoding.lower():
            raise TSWeb.HTTPLengthRequired(reason="Content-Length required")


def _TSBindRouteHandler(ts_handler, ts_runtime):
    # Factory (not an inline lambda in the loop) so ts_handler is captured per
    # call — avoids the classic late-binding closure bug where every route would
    # end up pointing at the last handler in the loop.
    return TSWrapRouteHandler(lambda ts_request: ts_handler(ts_runtime, ts_request))


def TSRegisterRoutes(ts_runtime) -> None:
    global TSRoutesRegistered
    if TSRoutesRegistered:
        TSLogVerbose("routes.register.skipped", reason="already_registered")
        return
    from server import PromptServer

    ts_server = getattr(PromptServer, "instance", None)
    if ts_server is None or getattr(ts_server, "app", None) is None:
        TSLogVerbose("routes.register.skipped", reason="prompt_server_unavailable")
        return

    ts_method_map = {"GET": TSWeb.get, "POST": TSWeb.post}
    ts_module_globals = globals()
    ts_routes = []
    for ts_method, ts_path_template, ts_handler_name in TS_ROUTE_DEFINITIONS:
        ts_register = ts_method_map[ts_method]
        ts_handler = ts_module_globals[ts_handler_name]
        for ts_path in TSBuildRouteVariants(ts_path_template):
            ts_routes.append(ts_register(ts_path, _TSBindRouteHandler(ts_handler, ts_runtime)))

    ts_server.app.add_routes(ts_routes)
    TSRoutesRegistered = True
    TSLogVerbose(
        "routes.registered",
        route_count=len(ts_routes),
        route_groups=sorted({ts_path for _, ts_path, _ in TS_ROUTE_DEFINITIONS}),
    )


async def TSHandleAssets(ts_runtime, ts_request):
    TSLogVerbose("route.assets.request", query=dict(ts_request.query), path=ts_request.path)
    TSRejectUnsupportedAssetQueryParams(ts_request.query)
    ts_filters = {
        "types": TSParseQueryList(ts_request.query.get("types") or ts_request.query.get("filter")),
        "scopes": TSParseQueryList(ts_request.query.get("scope")),
        "root_ids": TSParseQueryList(ts_request.query.get("root_id")),
        "folder": ts_request.query.get("folder"),
        "include_subfolders": ts_request.query.get("include_subfolders") != "0",
        "date_from": TSParseDateToEpoch(ts_request.query.get("date_from")),
        "date_to": TSParseDateToEpoch(ts_request.query.get("date_to"), ts_end_of_day=True),
        "min_width": TSParseMaybeInt(ts_request.query.get("min_width")),
        "max_width": TSParseMaybeInt(ts_request.query.get("max_width")),
        "min_height": TSParseMaybeInt(ts_request.query.get("min_height")),
        "max_height": TSParseMaybeInt(ts_request.query.get("max_height")),
        "min_duration": TSParsePositiveDuration(ts_request.query.get("min_duration")),
        "max_duration": TSParsePositiveDuration(ts_request.query.get("max_duration")),
        "sort_key": ts_request.query.get("sort") or "created_at",
        "sort_direction": ts_request.query.get("order") or "desc",
        "search_scope": ts_request.query.get("search_scope") or "filename",
        "favorites_only": str(ts_request.query.get("favorites") or "").lower() in {"1", "true", "yes"},
        "needs_3d_capture": str(ts_request.query.get("needs_3d_capture") or "").lower() in {"1", "true", "yes"},
    }
    ts_limit = min(500, max(1, TSParseMaybeInt(ts_request.query.get("limit")) or TS_DEFAULT_PAGE_SIZE))
    ts_view = ts_request.query.get("view") or "flat"
    ts_query = ts_request.query.get("q") or ""
    if any((ord(char) < 32 or 127 <= ord(char) <= 159) and not char.isspace() for char in ts_query):
        raise TSWeb.HTTPBadRequest(reason="Invalid search text")
    ts_cursor_after = TSParseAssetCursor(ts_request.query)
    ts_response_payload = await asyncio.to_thread(
        ts_runtime.TSQueryAssets,
        ts_search_text=ts_query,
        ts_filters=ts_filters,
        ts_cursor_after=ts_cursor_after,
        ts_limit=ts_limit,
        ts_view=ts_view,
    )
    TSLogVerbose(
        "route.assets.response",
        path=ts_request.path,
        returned=len(ts_response_payload.get("items", [])),
        has_more=ts_response_payload.get("has_more"),
    )
    return TSWeb.json_response(ts_response_payload)


async def TSHandleAsset(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    TSLogVerbose("route.asset.request", asset_id=ts_asset_id, path=ts_request.path)
    ts_asset_payload = await asyncio.to_thread(ts_runtime.TSGetAssetDetail, ts_asset_id)
    if ts_asset_payload is None:
        raise TSWeb.HTTPNotFound()
    return TSWeb.json_response(ts_asset_payload)


async def TSHandlePreview(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    TSLogVerbose("route.preview.request", asset_id=ts_asset_id, path=ts_request.path)
    return await asyncio.to_thread(ts_runtime.TSBuildPreviewResponse, ts_asset_id)


async def TSHandlePreviewWarm(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    TSLogVerbose("route.preview.warm.request", asset_id=ts_asset_id, path=ts_request.path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSWarmPreview, ts_asset_id))


def TSParseFramePosition(ts_request):
    ts_position = ts_request.query.get("position", "")
    if ts_position not in {"first", "last"}:
        if not (1 <= len(ts_position) <= 15 and ts_position.isascii() and ts_position.isdecimal()):
            raise TSWeb.HTTPBadRequest(reason="Expected first, last or playback time in microseconds")
        ts_position = int(ts_position)
    return ts_position


async def TSHandleVideoFrame(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    ts_position = TSParseFramePosition(ts_request)
    return await asyncio.to_thread(ts_runtime.TSBuildVideoFrameResponse, ts_asset_id, ts_position)


async def TSHandleSaveVideoFrame(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    ts_position = TSParseFramePosition(ts_request)
    ts_upload = None
    ts_hint = 0
    if ts_request.can_read_body:
        if ts_request.content_type != "image/png":
            raise TSWeb.HTTPUnsupportedMediaType()
        ts_value = ts_request.query.get("frame", "")
        if not (1 <= len(ts_value) <= 15 and ts_value.isascii() and ts_value.isdecimal()):
            raise TSWeb.HTTPBadRequest(reason="Expected nonnegative frame index")
        ts_hint = int(ts_value)
        ts_data = bytearray()
        async for ts_chunk in ts_request.content.iter_chunked(65536):
            if len(ts_data) + len(ts_chunk) > TS_MAX_FRAME_UPLOAD:
                raise TSWeb.HTTPRequestEntityTooLarge(max_size=TS_MAX_FRAME_UPLOAD, actual_size=len(ts_data) + len(ts_chunk))
            ts_data.extend(ts_chunk)
        ts_upload = bytes(ts_data)
    ts_result = await asyncio.to_thread(ts_runtime.TSSaveVideoFrame, ts_asset_id, ts_position, ts_upload, ts_hint)
    return TSWeb.json_response(ts_result, status=201)


async def TSHandleFile(ts_runtime, ts_request):
    ts_path = ts_request.query.get("path")
    ts_raw_id = ts_request.query.get("id")
    ts_asset_id = TSParsePositiveAssetId(ts_raw_id)
    if ts_raw_id is not None and ts_asset_id is None:
        raise TSWeb.HTTPBadRequest(reason="Invalid asset id")
    TSLogVerbose("route.file.request", asset_id=ts_asset_id, path=ts_path, request_path=ts_request.path)
    return await asyncio.to_thread(ts_runtime.TSBuildFileResponse, ts_path=ts_path, ts_asset_id=ts_asset_id)


async def TSHandleDisplay(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    ts_force_proxy = str(ts_request.query.get("proxy") or "").lower() in {"1", "true", "yes"}
    ts_hover = ts_request.query.get("hover") == "1"
    TSLogVerbose("route.display.request", asset_id=ts_asset_id, force_proxy=ts_force_proxy, hover=ts_hover, path=ts_request.path)
    return await asyncio.to_thread(ts_runtime.TSBuildDisplayResponse, ts_asset_id, ts_force_proxy, ts_hover=ts_hover)


# The only scopes a root can carry (see TSStoragePaths.TSBuildBaseRoots). A
# rescan for anything else can never match a root, so it is a client error
# rather than a scan nobody asked for.
TS_RESCAN_SCOPES = ("output", "input", "custom")
TS_MAX_ROOT_ID_LENGTH = 128


def TSParseRescanScope(ts_value):
    if ts_value is None or ts_value == "":
        return None
    if not isinstance(ts_value, str) or ts_value not in TS_RESCAN_SCOPES:
        raise TSWeb.HTTPBadRequest(reason="Unsupported scope")
    return ts_value


def TSParseRescanRootId(ts_value):
    if ts_value is None or ts_value == "":
        return None
    # Bounded and typed: the value is only ever compared against configured
    # root ids, so an unbounded string is pure queue ballast.
    if not isinstance(ts_value, str) or len(ts_value) > TS_MAX_ROOT_ID_LENGTH:
        raise TSWeb.HTTPBadRequest(reason="Invalid root_id")
    return ts_value


async def TSHandleRescan(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request)
    ts_scope = TSParseRescanScope(ts_payload.get("scope"))
    ts_root_id = TSParseRescanRootId(ts_payload.get("root_id"))
    TSLogVerbose("route.rescan.request", scope=ts_scope, root_id=ts_root_id, path=ts_request.path)
    ts_started = await ts_runtime.TSRequestScan(ts_scope=ts_scope, ts_root_id=ts_root_id)
    return TSWeb.json_response({"started": ts_started, "status": ts_runtime.TSGetScanStatus()})


def TSParseIndexFileList(ts_value):
    # Relative paths only, and the shape is checked before anything touches the
    # filesystem: the resolver rejects traversal too, but a request that cannot
    # be legitimate should never reach it.
    if not isinstance(ts_value, list):
        raise TSWeb.HTTPBadRequest(reason="Expected files list")
    if len(ts_value) > TS_MAX_INDEX_FILES:
        raise TSWeb.HTTPBadRequest(reason="Too many files")
    ts_paths = []
    for ts_entry in ts_value:
        if not isinstance(ts_entry, str):
            raise TSWeb.HTTPBadRequest(reason="Expected file path string")
        ts_path = ts_entry.strip()
        if not ts_path or len(ts_path) > TS_MAX_INDEX_FILE_PATH_LENGTH:
            raise TSWeb.HTTPBadRequest(reason="Invalid file path")
        ts_paths.append(ts_path)
    return ts_paths


async def TSHandleIndexFiles(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_root_id = TSParseRescanRootId(ts_payload.get("root_id")) or "output"
    ts_files = TSParseIndexFileList(ts_payload.get("files", []))
    TSLogVerbose("route.index_files.request", root_id=ts_root_id, count=len(ts_files), path=ts_request.path)
    ts_result = await asyncio.to_thread(ts_runtime.TSIndexFiles, ts_root_id, ts_files)
    return TSWeb.json_response(ts_result)


async def TSHandleRebuildCache(ts_runtime, ts_request):
    TSLogVerbose("route.rebuild_cache.request", path=ts_request.path)
    return TSWeb.json_response(await ts_runtime.TSRequestCacheRebuild())


async def TSHandleDelete(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_asset_ids = TSParseAssetIdList(ts_payload.get("ids", []))
    TSLogVerbose("route.delete.request", asset_ids=ts_asset_ids, path=ts_request.path)
    ts_result = await asyncio.to_thread(ts_runtime.TSDeleteAssets, ts_asset_ids)
    return TSWeb.json_response(ts_result)


TS_ARCHIVE_STREAM_CHUNK_BYTES = 1024 * 1024


async def TSHandleArchiveBuild(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_asset_ids = TSParseAssetIdList(ts_payload.get("ids", []))
    if not ts_asset_ids:
        raise TSWeb.HTTPBadRequest(reason="Expected at least one asset id")
    if len(ts_asset_ids) > TS_ARCHIVE_MAX_ASSETS:
        raise TSWeb.HTTPBadRequest(reason="Too many files")
    TSLogVerbose("route.archive.build", count=len(ts_asset_ids), path=ts_request.path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSBuildAssetArchive, ts_asset_ids))


async def TSHandlePromptArchiveBuild(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_asset_ids = TSParseAssetIdList(ts_payload.get("ids", []))
    if not ts_asset_ids:
        raise TSWeb.HTTPBadRequest(reason="Expected at least one asset id")
    if len(ts_asset_ids) > TS_ARCHIVE_MAX_ASSETS:
        raise TSWeb.HTTPBadRequest(reason="Too many files")
    TSLogVerbose("route.prompt_archive.build", count=len(ts_asset_ids), path=ts_request.path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSBuildPromptArchive, ts_asset_ids))


async def TSHandleArchiveDownload(ts_runtime, ts_request):
    ts_token = str(ts_request.match_info.get("token") or "")
    ts_entry = ts_runtime.TSGetAssetArchive(ts_token)
    if ts_entry is None:
        raise TSWeb.HTTPNotFound()
    TSLogVerbose("route.archive.download", size_bytes=ts_entry.ts_size_bytes, path=ts_request.path)
    # Streamed by hand rather than as a FileResponse so the archive can be
    # deleted the moment the last byte is out: it is a full copy of the
    # selection and should not hold that disk space for an hour.
    ts_response = TSWeb.StreamResponse(
        headers={
            "Content-Type": "application/zip",
            "Content-Disposition": f'attachment; filename="{ts_entry.ts_filename}"',
            "Cache-Control": "no-store",
        },
    )
    ts_response.content_length = ts_entry.ts_size_bytes
    try:
        ts_source = await asyncio.to_thread(open, ts_entry.ts_path, "rb")
    except OSError:
        raise TSWeb.HTTPNotFound() from None
    try:
        await ts_response.prepare(ts_request)
        while True:
            ts_chunk = await asyncio.to_thread(ts_source.read, TS_ARCHIVE_STREAM_CHUNK_BYTES)
            if not ts_chunk:
                break
            await ts_response.write(ts_chunk)
        await ts_response.write_eof()
    except ConnectionError:
        # The user cancelled the download. The archive stays until it expires,
        # so the browser's "retry" still finds it.
        TSLogVerbose("route.archive.download.interrupted", path=ts_request.path)
        return ts_response
    finally:
        await asyncio.to_thread(ts_source.close)
    await asyncio.to_thread(ts_runtime.TSReleaseAssetArchive, ts_token)
    return ts_response


async def TSHandleFavorite(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_favorite_value = ts_payload.get("favorite")
    if not isinstance(ts_favorite_value, bool):
        raise TSWeb.HTTPBadRequest(reason="Expected boolean favorite")
    TSLogVerbose("route.favorite.post", asset_id=ts_asset_id, favorite=ts_favorite_value, path=ts_request.path)
    ts_asset = await asyncio.to_thread(ts_runtime.TSSetAssetFavorite, ts_asset_id, ts_favorite_value)
    if ts_asset is None:
        raise TSWeb.HTTPNotFound()
    return TSWeb.json_response({"asset": ts_asset})


async def TSHandleReveal(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    TSLogVerbose("route.reveal.post", asset_id=ts_asset_id, path=ts_request.path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSRevealAsset, ts_asset_id))


async def TSHandleWorkflowReveal(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_relative_path = str(ts_payload.get("path") or "")
    TSLogVerbose("route.workflow.reveal.post", path=ts_request.path, workflow_path=ts_relative_path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSRevealRequestWorkflowFile, ts_request, ts_relative_path))


async def TSHandleSettingsGet(ts_runtime, ts_request):
    TSLogVerbose("route.settings.get", path=ts_request.path)
    return TSWeb.json_response({"ui": await asyncio.to_thread(ts_runtime.TSGetUISettings)})


async def TSHandleSettingsPost(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request)
    TSLogVerbose("route.settings.post", path=ts_request.path, keys=sorted((ts_payload or {}).keys()))
    ts_ui_updates = ts_payload.get("ui")
    return TSWeb.json_response({"ui": await asyncio.to_thread(ts_runtime.TSSaveUISettings, ts_ui_updates)})


async def TSHandleWorkflowDelete(ts_runtime, ts_request):
    ts_payload = await TSReadJsonObject(ts_request)
    ts_relative_path = str(ts_payload.get("path") or "")
    TSLogVerbose("route.workflow.delete.request", path=ts_request.path, workflow_path=ts_relative_path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSDeleteRequestWorkflowFile, ts_request, ts_relative_path))


async def TSHandle3DViewer(ts_runtime, ts_request):
    TSLogVerbose("route.3d_viewer.get", path=ts_request.path)
    return TSWeb.json_response(ts_runtime.TSGet3DViewerSupport())


async def TSHandle3DThumbnail(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    TSEnforceRequestContentLength(ts_request, TS_MAX_3D_CAPTURE_DATA_URL_LENGTH)
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    ts_image_data_url = ts_payload.get("image_data_url")
    if isinstance(ts_image_data_url, str) and len(ts_image_data_url) > TS_MAX_3D_CAPTURE_DATA_URL_LENGTH:
        raise TSWeb.HTTPRequestEntityTooLarge(
            max_size=TS_MAX_3D_CAPTURE_DATA_URL_LENGTH,
            actual_size=len(ts_image_data_url),
        )
    TSLogVerbose("route.3d_thumbnail.post", asset_id=ts_asset_id, path=ts_request.path)
    ts_expected = ts_payload.get("expected_file_url")
    if ts_expected is not None and not isinstance(ts_expected, str):
        raise TSWeb.HTTPBadRequest(reason="Invalid 3D asset revision")
    ts_options = {"ts_expected_file_url": ts_expected} if ts_expected is not None else {}
    ts_asset = await asyncio.to_thread(ts_runtime.TSSave3DThumbnail, ts_asset_id, str(ts_image_data_url or ""), **ts_options)
    return TSWeb.json_response({"asset": ts_asset})


async def TSHandle3DStage(ts_runtime, ts_request):
    ts_asset_id = TSParseRouteAssetId(ts_request)
    TSLogVerbose("route.3d_stage.post", asset_id=ts_asset_id, path=ts_request.path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSPrepare3DAssetForLoad3D, ts_asset_id))


async def TSHandleClientLog(ts_runtime, ts_request):
    TSEnforceRequestContentLength(ts_request, TS_MAX_CLIENT_LOG_BYTES)
    ts_payload = await TSReadJsonObject(ts_request, ts_required=True)
    TSLogVerbose("route.client_log.post", path=ts_request.path)
    return TSWeb.json_response(await asyncio.to_thread(ts_runtime.TSRecordClientErrors, ts_payload))


async def TSHandleVersion(ts_runtime, ts_request):
    TSLogVerbose("route.version.get", path=ts_request.path)
    ts_payload = await asyncio.to_thread(ts_runtime.TSCollectVersionInfo)
    if ts_request.query.get("diagnostics") != "0":
        ts_payload["diagnostics"] = await asyncio.to_thread(ts_runtime.TSCollectDiagnostics)
    return TSWeb.json_response(ts_payload, headers={"Cache-Control": "no-store"})
