from __future__ import annotations

import asyncio
import logging
import threading
import time
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from typing import Any, Iterable

from .ts_indexer_discovery import TSBuildAssetStatForRelativePath, TSIterAssetStats
from .ts_indexer_payload import TSCarryExistingRowValues
from .ts_indexer_processing import TSProcessCandidateTuple
from .ts_indexer_progress import TSBuildConsoleProgressBar, TSBuildProgressMessage, TSComputeProgressPercent
from .ts_logging import TSLogInfoIfVerbose, TSLogProgress, TSLogVerbose
from .ts_settings import (
    TS_DEFAULT_HASH_WORKERS,
    TS_DEFAULT_SCAN_BATCH,
    TS_EVENT_HEALTH,
    TS_EVENT_INDEX_COMPLETE,
    TS_EVENT_INDEX_PROGRESS,
    TS_EVENT_INDEX_START,
    TS_MAX_PENDING_SCAN_REQUESTS,
    TS_PROGRESS_EVENT_CANDIDATE_STEP,
    TS_PROGRESS_EVENT_FILE_STEP,
    TS_PROGRESS_LOG_PERCENT_STEP,
)
from .ts_asset_metadata import TSNeedsPromptMetadataRefresh
from .ts_types import TSAssetPayload, TSAssetStat, TSRootDefinition, TSScanStatus
from .ts_utils import TSJsonLoads, TSNormalizePathString, TSNormalizeResolvedPathString

TSLogger = logging.getLogger("TSArtiusBrowser")
TS_TARGETED_INDEX_LOCK_WAIT_SECONDS = 0.5


class TSIndexer:
    def __init__(
        self,
        ts_database,
        ts_storage_paths,
        ts_config_store,
        ts_handler_registry,
        ts_preview_cache,
        ts_tools,
        ts_emit_callback,
    ) -> None:
        self.ts_database = ts_database
        self.ts_storage_paths = ts_storage_paths
        self.ts_config_store = ts_config_store
        self.ts_handler_registry = ts_handler_registry
        self.ts_preview_cache = ts_preview_cache
        self.ts_tools = ts_tools
        self.ts_emit_callback = ts_emit_callback
        self.ts_async_lock = asyncio.Lock()
        self.ts_thread_lock = threading.Lock()
        self.ts_scan_task: asyncio.Task | None = None
        self.ts_pending_requests: list[dict[str, str | None]] = []
        self.ts_last_progress_bucket = -1
        self.ts_status = TSScanStatus(
            ts_running=False,
            ts_phase="idle",
            ts_scanned=0,
            ts_changed=0,
            ts_total_candidates=0,
            ts_processed_candidates=0,
            ts_total_files=0,
            ts_deleted=0,
            ts_progress_percent=0.0,
            ts_progress_message="",
            ts_started_at=None,
            ts_completed_at=None,
            ts_error=None,
        )

    def TSGetStatus(self) -> dict[str, Any]:
        return self.ts_status.TSAsDict()

    async def TSRunExclusiveMaintenance(self, ts_maintenance_callable) -> bool:
        # Runs a blocking maintenance action (cache rebuild reset) while
        # holding the same lock that guards scan-task creation. Checking the
        # status dict alone is racy: "running" flips true only once the worker
        # thread starts, so a just-created scan task could interleave with
        # TSResetIndex + VACUUM. Holding ts_async_lock here means no scan task
        # can be created mid-maintenance, and an existing task blocks it.
        async with self.ts_async_lock:
            if self.ts_scan_task is not None and not self.ts_scan_task.done():
                return False
            await asyncio.to_thread(self._TSRunMaintenanceSync, ts_maintenance_callable)
            return True

    def _TSRunMaintenanceSync(self, ts_maintenance_callable) -> None:
        # The worker owns the lock until the disk work ends, even if the
        # HTTP handler awaiting it is cancelled.
        with self.ts_thread_lock:
            ts_maintenance_callable()

    async def TSStartBackgroundScan(self, ts_scope: str | None = None, ts_root_id: str | None = None) -> bool:
        async with self.ts_async_lock:
            if self.ts_scan_task is not None and not self.ts_scan_task.done():
                # Keep every distinct queued request: a single pending slot
                # silently dropped an earlier "rescan root A" when "rescan
                # root B" arrived while a scan was running.
                self._TSQueuePendingRequest(ts_scope, ts_root_id)
                return False
            self.ts_scan_task = asyncio.create_task(self._TSRunScanAsync(ts_scope, ts_root_id))
            TSLogVerbose("indexer.scan.started_async", scope=ts_scope, root_id=ts_root_id)
            return True

    def _TSQueuePendingRequest(self, ts_scope: str | None, ts_root_id: str | None) -> None:
        ts_request = {"scope": ts_scope, "root_id": ts_root_id}
        if ts_request in self.ts_pending_requests:
            TSLogVerbose("indexer.scan.queue.duplicate", scope=ts_scope, root_id=ts_root_id)
            return
        if ts_scope is None and ts_root_id is None:
            # A full scan covers every narrower pending request, so it replaces
            # the whole queue instead of joining the back of it. Without this a
            # burst of per-root requests followed by "rescan everything" ran the
            # same files several times over.
            ts_superseded = len(self.ts_pending_requests)
            self.ts_pending_requests.clear()
            self.ts_pending_requests.append(ts_request)
            TSLogVerbose("indexer.scan.queued", scope=None, root_id=None, superseded=ts_superseded)
            return
        if any(
            ts_pending.get("scope") is None and ts_pending.get("root_id") is None
            for ts_pending in self.ts_pending_requests
        ):
            # A full scan is already queued; it will cover this one.
            TSLogVerbose("indexer.scan.queue.absorbed", scope=ts_scope, root_id=ts_root_id)
            return
        if len(self.ts_pending_requests) >= TS_MAX_PENDING_SCAN_REQUESTS:
            # Bounded on purpose: the queue is drained one scan at a time, so an
            # unbounded list of unique requests is both memory growth and a long
            # tail of pointless scans. Collapsing to a single full scan covers
            # everything that was asked for, and more.
            TSLogVerbose(
                "indexer.scan.queue.saturated",
                pending=len(self.ts_pending_requests),
                limit=TS_MAX_PENDING_SCAN_REQUESTS,
            )
            self.ts_pending_requests.clear()
            self.ts_pending_requests.append({"scope": None, "root_id": None})
            return
        self.ts_pending_requests.append(ts_request)
        TSLogVerbose("indexer.scan.queued", scope=ts_scope, root_id=ts_root_id)

    async def _TSRunScanAsync(self, ts_scope: str | None, ts_root_id: str | None) -> None:
        await asyncio.to_thread(self.TSRunScanSync, ts_scope, ts_root_id)
        async with self.ts_async_lock:
            if self.ts_pending_requests:
                ts_pending = self.ts_pending_requests.pop(0)
                TSLogVerbose("indexer.scan.dequeued", scope=ts_pending.get("scope"), root_id=ts_pending.get("root_id"))
                self.ts_scan_task = asyncio.create_task(self._TSRunScanAsync(ts_pending.get("scope"), ts_pending.get("root_id")))
            else:
                self.ts_scan_task = None

    def TSIndexRelativeFilesSync(self, ts_root_id: str, ts_relative_paths: Iterable[str], *, ts_wait: bool = False) -> dict[str, Any]:
        """Index a named handful of files instead of walking a whole root.

        The post-generation autoscan used to walk the entire output root to
        pick up the one or two files ComfyUI had just written. Measured on a
        real library that is 6.7 seconds and 6128 stat() calls per generation,
        on the ComfyUI process, competing with it for CPU. ComfyUI's own
        "executed" event already names what each node wrote, so the frontend
        passes those names here and only they are read.

        Deliberately NOT a scan: no status, no progress events, no stale-row
        prune (nothing was walked, so nothing can be concluded about what is
        gone). A full rescan still owns deletions, and the caller falls back to
        one whenever it could not name the files.
        """
        ts_requested = [str(ts_path) for ts_path in ts_relative_paths]
        ts_result: dict[str, Any] = {"indexed": 0, "skipped": len(ts_requested), "busy": False, "rows": []}
        if not ts_requested:
            return ts_result
        # Most requests complete in one pass. Give just the temporarily
        # unavailable names two short retries without holding the scan lock.
        ts_pending = ts_requested
        ts_seen_paths: set[str] = set()
        ts_deadline = time.monotonic() + TS_TARGETED_INDEX_LOCK_WAIT_SECONDS if ts_wait else 0.0
        for ts_delay in (0, 0.1, 0.25):
            if ts_delay:
                time.sleep(ts_delay)
            ts_timeout = max(0.0, ts_deadline - time.monotonic()) if ts_wait else 0.0
            if (not ts_wait and self.ts_status.ts_running) or not self.ts_thread_lock.acquire(timeout=ts_timeout):
                ts_result["busy"] = True
                break
            try:
                ts_rows, ts_retryable = self._TSIndexRelativeFilesPass(ts_root_id, ts_pending, ts_seen_paths)
                ts_result["rows"].extend(ts_rows)
            finally:
                self.ts_thread_lock.release()
            if not ts_retryable:
                break
            ts_pending = sorted(ts_retryable)
        ts_result["indexed"] = len(ts_result["rows"])
        ts_result["skipped"] = len(ts_requested) - ts_result["indexed"]
        TSLogVerbose("indexer.index_files.done", root_id=ts_root_id, requested=len(ts_requested),
                     indexed=ts_result["indexed"], skipped=ts_result["skipped"])
        return ts_result

    def _TSIndexRelativeFilesPass(self, ts_root_id: str, ts_paths: list[str], ts_seen_paths: set[str]) -> tuple[list, set[str]]:
        ts_config = self.ts_config_store.TSLoadConfig()
        ts_root = next(
            (ts_candidate for ts_candidate in self.ts_storage_paths.TSBuildBaseRoots(ts_config)
             if ts_candidate.ts_root_id == ts_root_id),
            None,
        )
        if ts_root is None:
            TSLogVerbose("indexer.index_files.unknown_root", root_id=ts_root_id)
            return [], set()

        ts_payloads: list[TSAssetPayload] = []
        ts_expected = {}
        ts_retryable: set[str] = set()
        for ts_relative_path in ts_paths:
            ts_asset_stat = TSBuildAssetStatForRelativePath(ts_root, ts_relative_path, ts_retryable=ts_retryable)
            if ts_asset_stat is None:
                continue
            ts_normalized_path = TSNormalizePathString(ts_asset_stat.ts_path)
            if ts_normalized_path in ts_seen_paths:
                continue
            ts_seen_paths.add(ts_normalized_path)
            ts_existing_row = self.ts_database.TSGetAssetByPath(ts_normalized_path)
            if not self._TSRelativeFileNeedsIndex(ts_asset_stat, ts_existing_row):
                continue
            ts_payload, _ts_row = self._TSProcessCandidateTuple((ts_asset_stat, ts_existing_row), ts_retryable=ts_retryable)
            if ts_payload is None:
                if ts_asset_stat.ts_relative_path in ts_retryable:
                    ts_seen_paths.discard(ts_normalized_path)
                continue
            if ts_existing_row is not None and str(ts_existing_row["hash"] or "") != ts_payload.ts_hash:
                # Same rule as the scan: the old preview belongs to the old
                # bytes, and nothing else references it.
                ts_existing_preview_path = str(ts_existing_row["preview_path"] or "")
                if ts_existing_preview_path and self.ts_database.TSCountPreviewReferences(ts_existing_preview_path, int(ts_existing_row["id"])) == 0:
                    self.ts_preview_cache.TSPurgePreview(ts_existing_preview_path)
            ts_expected[ts_payload.ts_path] = ts_existing_row
            ts_payloads.append(ts_payload)

        return list(self.ts_database.TSUpsertAssets(ts_payloads, ts_expected_rows=ts_expected)) if ts_payloads else [], ts_retryable

    def _TSRelativeFileNeedsIndex(self, ts_asset_stat: TSAssetStat, ts_existing_row) -> bool:
        # The same cheap compare the scan uses, so a duplicate request for an
        # already-processed file costs a stat instead of a re-hash.
        if ts_existing_row is None:
            return True
        ts_handler = self.ts_handler_registry.TSResolveHandler(ts_asset_stat.ts_extension, None)
        if ts_handler is None:
            return False
        if (
            ts_existing_row["root_id"] != ts_asset_stat.ts_root.ts_root_id
            or int(ts_existing_row["mtime_ns"] or 0) != ts_asset_stat.ts_mtime_ns
            or int(ts_existing_row["size_bytes"] or 0) != ts_asset_stat.ts_size_bytes
            or str(ts_existing_row["type"] or "") != ts_handler.ts_kind
        ):
            return True
        if not (
            bool(ts_existing_row["is_indexed"])
            and bool(ts_existing_row["has_preview"])
            and bool(ts_existing_row["has_metadata"])
        ):
            return True
        return TSNeedsPromptMetadataRefresh(
            str(ts_existing_row["type"] or ""),
            TSJsonLoads(ts_existing_row["metadata"], {}),
            ts_on_access=False,
        )

    def TSRunScanSync(self, ts_scope: str | None = None, ts_root_id: str | None = None) -> None:
        with self.ts_thread_lock:
            self.ts_last_progress_bucket = -1
            self.ts_status = TSScanStatus(
                ts_running=True,
                ts_phase="walk",
                ts_scanned=0,
                ts_changed=0,
                ts_total_candidates=0,
                ts_processed_candidates=0,
                ts_total_files=0,
                ts_deleted=0,
                ts_progress_percent=0.0,
                ts_progress_message="Scanning files",
                ts_started_at=time.time(),
                ts_completed_at=None,
                ts_error=None,
            )
            self.ts_emit_callback(TS_EVENT_INDEX_START, {"status": self.TSGetStatus()})
            self.ts_tools.TSInvalidateMissingTools()
            self.ts_emit_callback(TS_EVENT_HEALTH, {"issues": [ts_issue.TSAsDict() for ts_issue in self.ts_tools.TSGetHealth()]})

            try:
                ts_config = self.ts_config_store.TSLoadConfig()
                ts_roots = self.ts_storage_paths.TSBuildBaseRoots(ts_config, ts_include_missing=True)
                ts_revoked_ids = set()
                if ts_scope is None and ts_root_id is None:
                    # Missing drives still belong to the configuration. Only
                    # revoked roots can be pruned without walking the directory.
                    ts_revoked_ids = self.ts_database.TSGetIndexedRootKeys() - {root.ts_root_id for root in ts_roots}
                if ts_scope:
                    ts_roots = [ts_root for ts_root in ts_roots if ts_root.ts_scope == ts_scope]
                if ts_root_id:
                    ts_roots = [ts_root for ts_root in ts_roots if ts_root.ts_root_id == ts_root_id]
                ts_unavailable_roots = [ts_root for ts_root in ts_roots if not ts_root.ts_path.is_dir()]
                if ts_unavailable_roots:
                    # A missing root directory (unplugged drive, network share
                    # down) must not be treated as "all assets deleted" -
                    # skipping it here keeps the root out of both the walk and
                    # the stale-row prune below.
                    TSLogger.warning(
                        "TS asset scan skipping unavailable roots: %s",
                        ", ".join(f"{ts_root.ts_root_id}={ts_root.ts_path}" for ts_root in ts_unavailable_roots),
                    )
                    self.ts_status.ts_unreadable_folders = [str(ts_root.ts_path) for ts_root in ts_unavailable_roots[:8]]
                    self.ts_status.ts_unreadable_folder_count = len(ts_unavailable_roots)
                    ts_roots = [ts_root for ts_root in ts_roots if ts_root not in ts_unavailable_roots]
                TSLogInfoIfVerbose(
                    "TS asset scan start: %s",
                    ", ".join(f"{ts_root.ts_root_id}={ts_root.ts_path}" for ts_root in ts_roots) or "<none>",
                )
                TSLogVerbose(
                    "indexer.scan.start",
                    scope=ts_scope,
                    root_id=ts_root_id,
                    roots=[
                        {"root_id": ts_root.ts_root_id, "scope": ts_root.ts_scope, "path": str(ts_root.ts_path)}
                        for ts_root in ts_roots
                    ],
                )

                if not ts_roots and not ts_revoked_ids:
                    self.ts_status.ts_running = False
                    self.ts_status.ts_phase = "idle"
                    self.ts_status.ts_progress_percent = 100.0
                    self.ts_status.ts_progress_message = "No asset roots configured"
                    self.ts_status.ts_completed_at = time.time()
                    self.ts_emit_callback(TS_EVENT_INDEX_COMPLETE, {"status": self.TSGetStatus()})
                    return

                ts_candidate_stats: list[tuple[TSAssetStat, Any | None]] = []
                ts_seen_paths: set[str] = set()
                ts_incomplete_root_ids: set[str] = set()
                self._TSEmitScanProgress(force_event=True, force_log=True)

                for ts_root in ts_roots:
                    ts_failed_directories: list[str] = []
                    for ts_asset_stat_batch in self._TSIterAssetStatBatches(ts_root, 500, ts_failed_directories):
                        # The walk hands out RESOLVED paths already, so the
                        # key is built without resolving each file again - and
                        # once per file, not once for the query and again in
                        # the loop.
                        ts_path_batch = [TSNormalizeResolvedPathString(ts_asset_stat.ts_path) for ts_asset_stat in ts_asset_stat_batch]
                        ts_existing_rows = self.ts_database.TSGetSnapshotBatch(ts_path_batch)
                        ts_discovered_payloads: list[TSAssetPayload] = []
                        ts_pending_candidates: list[tuple[TSAssetStat, str, Any | None, bool]] = []

                        for ts_asset_stat, ts_normalized_path in zip(ts_asset_stat_batch, ts_path_batch):
                            ts_seen_paths.add(ts_normalized_path)
                            ts_existing_row = ts_existing_rows.get(ts_normalized_path)
                            self.ts_status.ts_scanned += 1
                            ts_handler = self.ts_handler_registry.TSResolveHandler(ts_asset_stat.ts_extension, None)
                            if ts_handler is None:
                                continue
                            ts_stat_changed = (
                                ts_existing_row is None
                                or ts_existing_row["root_id"] != ts_asset_stat.ts_root.ts_root_id
                                or int(ts_existing_row["mtime_ns"] or 0) != ts_asset_stat.ts_mtime_ns
                                or int(ts_existing_row["size_bytes"] or 0) != ts_asset_stat.ts_size_bytes
                                or str(ts_existing_row["type"] or "") != ts_handler.ts_kind
                            )
                            if ts_stat_changed:
                                ts_discovered_payload = ts_handler.TSBuildDiscoveredPayload(ts_asset_stat)
                                ts_discovered_payload = TSCarryExistingRowValues(ts_discovered_payload, ts_existing_row, ts_reset_processing=True)
                                if ts_existing_row is not None:
                                    ts_existing_preview_path = str(ts_existing_row["preview_path"] or "")
                                    if ts_existing_preview_path and self.ts_database.TSCountPreviewReferences(ts_existing_preview_path, int(ts_existing_row["id"])) == 0:
                                        self.ts_preview_cache.TSPurgePreview(ts_existing_preview_path)
                                ts_discovered_payloads.append(ts_discovered_payload)
                            ts_pending_candidates.append((ts_asset_stat, ts_normalized_path, ts_existing_row, ts_stat_changed))
                            if self.ts_status.ts_scanned % max(1, TS_PROGRESS_EVENT_FILE_STEP) == 0:
                                self._TSEmitScanProgress()

                        ts_catalog_rows_by_path: dict[str, Any] = {}
                        if ts_discovered_payloads:
                            ts_catalog_rows = self.ts_database.TSUpsertAssets(ts_discovered_payloads, ts_expected_rows=ts_existing_rows)
                            ts_catalog_rows_by_path = {str(ts_row["path"]): ts_row for ts_row in ts_catalog_rows}

                        for ts_asset_stat, ts_normalized_path, ts_existing_row, ts_stat_changed in ts_pending_candidates:
                            if ts_stat_changed and ts_normalized_path not in ts_catalog_rows_by_path:
                                continue
                            ts_effective_row = ts_catalog_rows_by_path.get(ts_normalized_path, ts_existing_row)
                            ts_needs_index = (
                                ts_stat_changed
                                or ts_effective_row is None
                                or not bool(ts_effective_row["is_indexed"])
                                or not bool(ts_effective_row["has_preview"])
                                or not bool(ts_effective_row["has_metadata"])
                                # An unchanged file whose STORED prompt/workflow
                                # blob predates the current extraction rules. It
                                # is what lets a plain Rescan backfill a library
                                # indexed before videos were read for embedded
                                # workflows, instead of demanding a full Rebuild
                                # Cache. Self-limiting: extraction writes the
                                # version stamp back, so the next scan skips it.
                                or (
                                    ts_effective_row is not None
                                    and TSNeedsPromptMetadataRefresh(
                                        str(ts_effective_row["type"] or ""),
                                        TSJsonLoads(ts_effective_row["metadata"], {}),
                                        ts_on_access=False,
                                    )
                                )
                            )
                            if ts_needs_index:
                                ts_candidate_stats.append((ts_asset_stat, ts_effective_row))

                    if ts_failed_directories:
                        # Same rule as the unavailable-root guard above: an
                        # unreadable subdirectory (network share blip, sharing
                        # violation, permission error) must not be treated as
                        # "all assets under it were deleted".
                        ts_incomplete_root_ids.add(ts_root.ts_root_id)
                        ts_remaining = max(0, 8 - len(self.ts_status.ts_unreadable_folders))
                        self.ts_status.ts_unreadable_folders.extend(ts_failed_directories[:ts_remaining])
                        self.ts_status.ts_unreadable_folder_count += len(ts_failed_directories)
                        TSLogger.warning(
                            "TS asset scan skipping stale-row prune for root %s: %d directories unreadable (first: %s)",
                            ts_root.ts_root_id,
                            len(ts_failed_directories),
                            ts_failed_directories[0],
                        )

                self.ts_status.ts_total_files = self.ts_status.ts_scanned
                ts_prunable_root_ids = [
                    ts_root.ts_root_id for ts_root in ts_roots if ts_root.ts_root_id not in ts_incomplete_root_ids
                ]
                ts_prunable_root_ids.extend(sorted(ts_revoked_ids))
                ts_root_asset_refs = (
                    self.ts_database.TSGetRootAssetRefs(ts_prunable_root_ids) if ts_prunable_root_ids else []
                )
                ts_deleted_rows = [ts_row for ts_row in ts_root_asset_refs if str(ts_row["path"]) not in ts_seen_paths]
                self.ts_status.ts_deleted = len(ts_deleted_rows)
                if ts_deleted_rows:
                    for ts_row in ts_deleted_rows:
                        ts_preview_path = str(ts_row["preview_path"] or "")
                        if ts_preview_path and self.ts_database.TSCountPreviewReferences(ts_preview_path, int(ts_row["id"])) == 0:
                            self.ts_preview_cache.TSPurgePreview(ts_preview_path)
                    # Disabling a root does not mean its files were deleted.
                    for ts_revoked in (False, True):
                        ts_ids = [int(row["id"]) for row in ts_deleted_rows if (row["root_id"] in ts_revoked_ids) == ts_revoked]
                        if ts_ids:
                            self.ts_database.TSDeleteAssetIds(ts_ids, ts_keep_favorites=ts_revoked)

                self.ts_status.ts_phase = "hash"
                self.ts_status.ts_total_candidates = len(ts_candidate_stats)
                self.ts_status.ts_processed_candidates = 0
                ts_worker_count = int(ts_config.get("indexing", {}).get("hash_workers", TS_DEFAULT_HASH_WORKERS))
                ts_batch_size = int(ts_config.get("indexing", {}).get("batch_size", TS_DEFAULT_SCAN_BATCH))
                self._TSEmitScanProgress(force_event=True, force_log=True)

                # Sliding-window pipeline instead of a per-batch barrier: with
                # executor.map on fixed batches, a batch could not advance until
                # its slowest candidate finished (one 4K video stalled 127 fast
                # images). Here a fresh candidate is submitted as soon as any
                # in-flight one completes, so workers never idle on a barrier.
                # Memory stays bounded by the window (worker_count * 2 futures)
                # plus one pending upsert batch — important for 100k-file
                # rebuilds. Semantics are unchanged: the same payloads are
                # upserted, previews for re-hashed assets are purged the same
                # way, progress is counted per result, and DB writes are still
                # grouped in batch_size chunks (companion-flag recompute per
                # touched folder is idempotent, so grouping/order does not affect
                # the final state — matching the previous per-batch behavior).
                ts_max_in_flight = max(1, ts_worker_count) * 2
                ts_candidate_iterator = iter(ts_candidate_stats)
                ts_upsert_payloads: list[TSAssetPayload] = []
                ts_expected = {}
                with ThreadPoolExecutor(max_workers=max(1, ts_worker_count)) as ts_executor:
                    ts_in_flight = set()
                    for _ts_slot in range(ts_max_in_flight):
                        ts_next_candidate = next(ts_candidate_iterator, None)
                        if ts_next_candidate is None:
                            break
                        ts_in_flight.add(ts_executor.submit(self._TSProcessCandidateTuple, ts_next_candidate))

                    while ts_in_flight:
                        ts_completed, ts_in_flight = wait(ts_in_flight, return_when=FIRST_COMPLETED)
                        for ts_future in ts_completed:
                            ts_payload, ts_existing_row = ts_future.result()
                            self.ts_status.ts_processed_candidates += 1
                            if ts_payload is not None:
                                if ts_existing_row is not None and str(ts_existing_row["hash"] or "") != ts_payload.ts_hash:
                                    ts_existing_preview_path = str(ts_existing_row["preview_path"] or "")
                                    if ts_existing_preview_path and self.ts_database.TSCountPreviewReferences(ts_existing_preview_path, int(ts_existing_row["id"])) == 0:
                                        self.ts_preview_cache.TSPurgePreview(ts_existing_preview_path)
                                ts_expected[ts_payload.ts_path] = ts_existing_row
                                ts_upsert_payloads.append(ts_payload)
                            if (
                                self.ts_status.ts_processed_candidates % max(1, TS_PROGRESS_EVENT_CANDIDATE_STEP) == 0
                                or self.ts_status.ts_processed_candidates >= self.ts_status.ts_total_candidates
                            ):
                                self._TSEmitScanProgress()
                            ts_next_candidate = next(ts_candidate_iterator, None)
                            if ts_next_candidate is not None:
                                ts_in_flight.add(ts_executor.submit(self._TSProcessCandidateTuple, ts_next_candidate))
                            if len(ts_upsert_payloads) >= ts_batch_size:
                                self.ts_database.TSUpsertAssets(ts_upsert_payloads, ts_return_rows=False, ts_expected_rows=ts_expected)
                                self.ts_status.ts_changed += len(ts_upsert_payloads)
                                ts_upsert_payloads = []
                                ts_expected.clear()
                if ts_upsert_payloads:
                    self.ts_database.TSUpsertAssets(ts_upsert_payloads, ts_return_rows=False, ts_expected_rows=ts_expected)
                    self.ts_status.ts_changed += len(ts_upsert_payloads)

                self.ts_status.ts_running = False
                self.ts_status.ts_phase = "idle"
                self.ts_status.ts_progress_percent = 100.0
                self.ts_status.ts_progress_message = "Scan complete"
                self.ts_status.ts_completed_at = time.time()
                ts_type_counts = self.ts_database.TSCountVisibleByType([ts_root.ts_root_id for ts_root in ts_roots])
                ts_total_visible = sum(ts_type_counts.values())
                # Reconcile orphaned preview files only on a full scan (all
                # roots): the post-generation autoscan is scoped to a single
                # root and runs after every prompt, so gating on a full scan
                # keeps a whole-cache directory walk off that hot path while
                # still cleaning up crash/interrupt orphans at startup and on a
                # manual "All Folders" rescan.
                if ts_scope is None and ts_root_id is None:
                    try:
                        ts_referenced_previews = self.ts_database.TSGetAllPreviewPaths()
                        ts_purged_previews = self.ts_preview_cache.TSPurgeOrphanedPreviews(ts_referenced_previews)
                        if ts_purged_previews:
                            TSLogInfoIfVerbose(
                                "TS preview cache maintenance removed %s orphaned previews",
                                ts_purged_previews,
                            )
                    except Exception:
                        TSLogger.exception("TS preview cache maintenance failed")
                self._TSEmitScanProgress(force_event=True, force_log=True)
                TSLogInfoIfVerbose(
                    "TS asset scan complete: scanned=%s changed=%s deleted=%s candidates=%s",
                    self.ts_status.ts_scanned,
                    self.ts_status.ts_changed,
                    self.ts_status.ts_deleted,
                    self.ts_status.ts_total_candidates,
                )
                TSLogInfoIfVerbose(
                    "TS asset summary: total=%s image=%s video=%s audio=%s 3d=%s",
                    ts_total_visible,
                    ts_type_counts.get("image", 0),
                    ts_type_counts.get("video", 0),
                    ts_type_counts.get("audio", 0),
                    ts_type_counts.get("3d", 0),
                )
                self.ts_emit_callback(TS_EVENT_INDEX_COMPLETE, {"status": self.TSGetStatus()})
            except Exception as ts_exception:
                TSLogger.exception("TS asset scan failed")
                TSLogVerbose("indexer.scan.failed", error=str(ts_exception))
                self.ts_status.ts_running = False
                self.ts_status.ts_phase = "error"
                self.ts_status.ts_error = str(ts_exception)
                self.ts_status.ts_completed_at = time.time()
                self.ts_status.ts_progress_message = str(ts_exception)
                self.ts_emit_callback(TS_EVENT_INDEX_COMPLETE, {"status": self.TSGetStatus()})

    def _TSIterAssetStatBatches(
        self,
        ts_root: TSRootDefinition,
        ts_batch_size: int,
        ts_failed_directories: list[str] | None = None,
    ) -> Iterable[list[TSAssetStat]]:
        ts_batch: list[TSAssetStat] = []
        for ts_asset_stat in self._TSIterAssetStats(ts_root, ts_failed_directories):
            ts_batch.append(ts_asset_stat)
            if len(ts_batch) >= max(1, int(ts_batch_size)):
                yield ts_batch
                ts_batch = []
        if ts_batch:
            yield ts_batch

    def _TSEmitScanProgress(self, *, force_event: bool = False, force_log: bool = False) -> None:
        self.ts_status.ts_progress_percent = TSComputeProgressPercent(self.ts_status)
        self.ts_status.ts_progress_message = TSBuildProgressMessage(self.ts_status)
        if force_event or self.ts_status.ts_running:
            self.ts_emit_callback(
                TS_EVENT_INDEX_PROGRESS,
                {
                    "status": self.TSGetStatus(),
                    "message": self.ts_status.ts_progress_message,
                },
            )
        ts_step = max(1, int(TS_PROGRESS_LOG_PERCENT_STEP))
        ts_bucket = int(self.ts_status.ts_progress_percent // ts_step)
        if force_log or ts_bucket > self.ts_last_progress_bucket:
            self.ts_last_progress_bucket = ts_bucket
            TSLogProgress(
                "TS asset scan progress: [%s] %3d%% | %s",
                TSBuildConsoleProgressBar(self.ts_status.ts_progress_percent),
                round(self.ts_status.ts_progress_percent),
                self.ts_status.ts_progress_message,
            )

    def _TSIterAssetStats(
        self,
        ts_root: TSRootDefinition,
        ts_failed_directories: list[str] | None = None,
    ) -> Iterable[TSAssetStat]:
        ts_ignored_paths = {ts_path.resolve() for ts_path in self.ts_storage_paths.TSIgnorePathsForRoot(ts_root)}
        return TSIterAssetStats(ts_root, ts_ignored_paths, ts_failed_directories)

    def _TSProcessCandidateTuple(
        self,
        ts_candidate_tuple: tuple[TSAssetStat, Any | None],
        *,
        ts_retryable: set[str] | None = None,
    ) -> tuple[TSAssetPayload | None, Any | None]:
        return TSProcessCandidateTuple(
            ts_candidate_tuple, self.ts_handler_registry, self.ts_preview_cache, ts_retryable=ts_retryable,
        )



