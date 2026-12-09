from __future__ import annotations

import logging
import os
from typing import Any

from .ts_settings import TS_ENABLE_PROGRESS_CONSOLE, TS_ENABLE_VERBOSE_LOGGING
from .ts_utils import TSJsonDumps

TSLogger = logging.getLogger("TSArtiusBrowser")

# Verbose logging is runtime-toggleable so support can enable diagnostics
# without editing source. Resolution order: the TS_ARTIUS_VERBOSE environment
# variable wins (an explicit "set this and restart" for bug reports); otherwise
# the value comes from config.json (logging.enable_verbose), applied once at
# bootstrap via TSSetVerboseLogging; the compile-time default is the fallback.
_TS_VERBOSE_ENV_RAW = os.environ.get("TS_ARTIUS_VERBOSE")
_TS_VERBOSE_ENV_SET = _TS_VERBOSE_ENV_RAW is not None
_TS_VERBOSE_ENABLED = (
    _TS_VERBOSE_ENV_RAW.strip().lower() in {"1", "true", "yes", "on"}
    if _TS_VERBOSE_ENV_SET
    else TS_ENABLE_VERBOSE_LOGGING
)


def TSSetVerboseLogging(ts_enabled: bool) -> None:
    # The environment variable is an intentional hard override: config must not
    # silently turn diagnostics back off (or on) once an operator set the var.
    global _TS_VERBOSE_ENABLED
    if _TS_VERBOSE_ENV_SET:
        return
    _TS_VERBOSE_ENABLED = bool(ts_enabled)


def TSIsVerboseLogging() -> bool:
    return _TS_VERBOSE_ENABLED


# The scan progress bar is on by default. It is runtime-toggleable through the
# same mechanism as verbose logging (config.json logging.enable_progress_console,
# or the TS_ARTIUS_PROGRESS_CONSOLE env var override) so an operator can silence
# it without editing source.
_TS_PROGRESS_ENV_RAW = os.environ.get("TS_ARTIUS_PROGRESS_CONSOLE")
_TS_PROGRESS_ENV_SET = _TS_PROGRESS_ENV_RAW is not None
_TS_PROGRESS_ENABLED = (
    _TS_PROGRESS_ENV_RAW.strip().lower() in {"1", "true", "yes", "on"}
    if _TS_PROGRESS_ENV_SET
    else TS_ENABLE_PROGRESS_CONSOLE
)


def TSSetProgressConsole(ts_enabled: bool) -> None:
    global _TS_PROGRESS_ENABLED
    if _TS_PROGRESS_ENV_SET:
        return
    _TS_PROGRESS_ENABLED = bool(ts_enabled)


def TSIsProgressConsole() -> bool:
    return _TS_PROGRESS_ENABLED

# Only routine events belong here. Match exact names so a new failure under
# the same namespace is visible automatically when verbose logging is enabled.
TS_SUPPRESSED_VERBOSE_ACTIONS = {
    "storage.paths.initialized",
    "storage.directories.ensured",
    "storage.roots.built",
    "db.connection.opened",
    "db.migrated",
    "db.snapshot.batch",
    "db.asset.upserted",
    "db.assets.counted_by_type",
    "db.assets.page_queried",
    "db.assets.upserted.batch",
    "db.folders.listed",
    "routes.registered",
    "route.assets.request",
    "route.assets.response",
    "route.asset.request",
    "route.rescan.request",
    "route.delete.request",
    "route.preview.request",
    "route.file.request",
    "tools.resolve",
    "tools.health",
    "tools.ffmpeg.video_frame",
    "tools.ffmpeg.waveform",
    "runtime.initialized",
    "runtime.bootstrap.start",
    "runtime.scan.requested",
    "runtime.scan.scheduled",
    "runtime.assets.query",
    "runtime.assets.response",
    "runtime.event.emit",
    "runtime.roots",
    "runtime.asset.detail",
    "runtime.assets.delete.request",
    "indexer.scan.started_async",
    "indexer.scan.queued",
    "indexer.scan.dequeued",
    "indexer.scan.start",
    "indexer.path.ignored",
}


def TSLogVerbose(ts_action: str, **ts_fields: Any) -> None:
    if not _TS_VERBOSE_ENABLED:
        return
    if ts_action in TS_SUPPRESSED_VERBOSE_ACTIONS:
        return
    if ts_fields:
        TSLogger.info("[TSAB] %s | %s", ts_action, TSJsonDumps(ts_fields))
    else:
        TSLogger.info("[TSAB] %s", ts_action)



def TSLogInfoIfVerbose(ts_message: str, *ts_args: Any) -> None:
    if not _TS_VERBOSE_ENABLED:
        return
    TSLogger.info(ts_message, *ts_args)



def TSLogProgress(ts_message: str, *ts_args: Any) -> None:
    if not _TS_PROGRESS_ENABLED:
        return
    TSLogger.info(ts_message, *ts_args)
