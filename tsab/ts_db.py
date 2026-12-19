from __future__ import annotations

import logging
import sqlite3
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any

from .ts_companion import TSComputeCompanionStemFromFilename
from .ts_utils import TSNormalizeSearchText
from .ts_db_payload import TSBuildUpdatedAssetPayload, TSComputeAssetStatus, TSPayloadFromAssetRow
from .ts_db_query import TS_SORT_KEY_MAP, TSBuildAssetQueryParts, TSResolveSortKey
from .ts_db_schema import (
    TS_DB_ADDITIVE_COLUMNS,
    TS_DB_CACHE_SIZE_KIB,
    TS_DB_CARD_COLUMNS_SQL,
    TS_DB_DROP_SCHEMA_SQL,
    TS_DB_FAVORITES_SALVAGE_SQL,
    TS_DB_FTS_PROMPT_SCHEMA_VERSION,
    TS_DB_FTS_REBUILD_SQL,
    TS_DB_MMAP_BYTES,
    TS_DB_RESET_INDEX_SQL,
    TS_DB_SCHEMA_SQL,
    TS_DB_SCHEMA_VERSION,
)
from .ts_logging import TSLogVerbose
from .ts_types import TSAssetPayload

TSLogger = logging.getLogger("TSArtiusBrowser")

TS_COMPANION_NON_IMAGE_TYPE_KEYS = ("video", "audio", "3d")


class TSDatabase:
    def __init__(self, ts_database_path: Path) -> None:
        self.ts_database_path = ts_database_path
        self.ts_thread_local = threading.local()
        # One connection per thread, never closed, so this counter is the
        # multiplier every per-connection PRAGMA is paid at. Surfaced through
        # /version so a slowdown report can carry the number instead of a guess.
        self.ts_connection_count = 0
        self.ts_connection_count_lock = threading.Lock()
        self.TSMigrate()

    def TSGetConnection(self) -> sqlite3.Connection:
        ts_connection = getattr(self.ts_thread_local, "ts_connection", None)
        if ts_connection is None:
            ts_connection = sqlite3.connect(self.ts_database_path, timeout=30, isolation_level=None)
            ts_connection.row_factory = sqlite3.Row
            ts_connection.execute("PRAGMA journal_mode=WAL")
            ts_connection.execute("PRAGMA synchronous=NORMAL")
            ts_connection.execute("PRAGMA temp_store=MEMORY")
            # 2 MB, not the 8 MB this used to reserve. A connection is opened
            # PER THREAD and never closed, and the routes run on the default
            # asyncio executor (min(32, cpu+4) threads), so this multiplies:
            # 8 MB x 28 threads is ~220 MB of the ComfyUI process spent on page
            # cache. Measured on a copy of a real 168 MB / 6.5k-asset database,
            # cutting it changes nothing: the panel's whole query mix (four
            # keyset pages, filename and prompt search, type and folder counts)
            # ran 155 ms at 7.8 MB and 155 ms at 0.5 MB, and a 500-row upsert
            # transaction was flat too. The memory bought no speed.
            ts_connection.execute(f"PRAGMA cache_size=-{TS_DB_CACHE_SIZE_KIB}")
            # This one DOES buy the speed - the same mix takes 4x longer with
            # the map off (626 ms vs 155 ms), because reads come straight from
            # the mapping instead of a private cache. Mapped pages are
            # file-backed and shared by every connection in the process, so
            # unlike cache_size this does not multiply per thread and the OS
            # can evict it under pressure. Do not "save memory" by lowering it.
            ts_connection.execute(f"PRAGMA mmap_size={TS_DB_MMAP_BYTES}")
            ts_connection.execute("PRAGMA foreign_keys=ON")
            # Lets the set-based FTS rebuild normalize exactly like the
            # per-row write path does; without it a rebuild would put macOS's
            # decomposed filenames back into the index.
            ts_connection.create_function("ts_nfc", 1, TSNormalizeSearchText, deterministic=True)
            self.ts_thread_local.ts_connection = ts_connection
            with self.ts_connection_count_lock:
                self.ts_connection_count += 1
                ts_opened = self.ts_connection_count
            TSLogVerbose(
                "db.connection.opened",
                database=str(self.ts_database_path),
                open_connections=ts_opened,
            )
        return ts_connection

    def _TSChunkedValues(self, ts_values: list[Any], ts_chunk_size: int = 500) -> list[list[Any]]:
        if not ts_values:
            return []
        ts_size = max(1, int(ts_chunk_size))
        return [ts_values[ts_index : ts_index + ts_size] for ts_index in range(0, len(ts_values), ts_size)]

    @staticmethod
    def _TSIsTransientLockError(ts_error: sqlite3.DatabaseError) -> bool:
        # "database is locked" / "database is busy" mean another connection
        # holds the file (second ComfyUI on the same output/, external tool),
        # not corruption. Rebuilding the schema in that state would destroy a
        # healthy index cache, so lock errors must propagate instead.
        ts_message = str(ts_error).lower()
        return "locked" in ts_message or "busy" in ts_message

    def _TSMigrateAdditiveColumns(self, ts_connection: sqlite3.Connection) -> None:
        # Must run BEFORE the schema script: CREATE TABLE IF NOT EXISTS never
        # alters an existing table, and assets_view selects the new columns —
        # so on an older database the view would fail to create, be mistaken
        # for corruption, and trigger a full schema rebuild.
        for ts_table, ts_column, ts_definition in TS_DB_ADDITIVE_COLUMNS:
            try:
                # Identifiers come from a module constant, never from user input.
                ts_connection.execute(f"ALTER TABLE {ts_table} ADD COLUMN {ts_column} {ts_definition}")
            except sqlite3.OperationalError as ts_error:
                ts_message = str(ts_error).lower()
                # "duplicate column name" = already migrated; "no such table" =
                # fresh database, the schema script creates it with the column.
                if "duplicate column" not in ts_message and "no such table" not in ts_message:
                    raise
                continue
            TSLogVerbose("db.migration.column_added", table=ts_table, column=ts_column)

    def TSMigrate(self) -> None:
        ts_connection = self.TSGetConnection()
        ts_user_version = int(ts_connection.execute("PRAGMA user_version").fetchone()[0])
        self._TSMigrateAdditiveColumns(ts_connection)
        try:
            ts_connection.executescript(TS_DB_SCHEMA_SQL)
        except sqlite3.DatabaseError as ts_error:
            TSLogVerbose(
                "db.migration.additive_failed",
                database=str(self.ts_database_path),
                from_schema_version=ts_user_version,
                to_schema_version=TS_DB_SCHEMA_VERSION,
                error=str(ts_error),
            )
            if self._TSIsTransientLockError(ts_error):
                raise
            self._TSRebuildSchema(ts_connection, ts_user_version, "additive_failed")
        else:
            self._TSMigrateFTSPromptColumn(ts_connection, ts_user_version)
        self._TSEnsureReadableSchema(ts_connection, ts_user_version)
        self._TSDrainFavoritesSalvage(ts_connection)
        if ts_user_version != TS_DB_SCHEMA_VERSION:
            ts_connection.execute(f"PRAGMA user_version = {TS_DB_SCHEMA_VERSION}")
        TSLogVerbose("db.migrated", database=str(self.ts_database_path), schema_version=TS_DB_SCHEMA_VERSION)

    def _TSEnsureReadableSchema(self, ts_connection: sqlite3.Connection, ts_user_version: int) -> None:
        # SQLite does NOT resolve column references when a view is created, so
        # a table the view reads (assets, asset_metadata, asset_favorites) can
        # be missing or mis-shaped while every CREATE in the schema script
        # succeeds. The damage would then surface on every listing query as
        # "no such column", forever, because nothing re-runs the repair path.
        # Proving the view is actually queryable turns that permanent breakage
        # into a one-time rebuild.
        try:
            # Name the newest, most drift-prone columns explicitly: these are
            # what the favorites filter reads and what every FTS write inserts.
            ts_connection.execute("SELECT id, is_favorite, model_text FROM assets_view LIMIT 1").fetchone()
            ts_connection.execute("SELECT rowid, filename, prompt_text, model_text FROM assets_fts LIMIT 1").fetchone()
        except sqlite3.DatabaseError as ts_error:
            if self._TSIsTransientLockError(ts_error):
                raise
            TSLogVerbose(
                "db.schema.unreadable",
                database=str(self.ts_database_path),
                error=str(ts_error),
            )
            self._TSRebuildSchema(ts_connection, ts_user_version, "schema_unreadable")

    def _TSMigrateFTSPromptColumn(self, ts_connection: sqlite3.Connection, ts_user_version: int) -> None:
        # A pre-v11 database has a filename-only FTS table that IF NOT EXISTS
        # left untouched. Rebuild it with the prompt_text column and repopulate
        # from existing rows so opt-in prompt search works without a re-scan.
        if ts_user_version >= TS_DB_FTS_PROMPT_SCHEMA_VERSION:
            return
        try:
            ts_connection.executescript(TS_DB_FTS_REBUILD_SQL)
            TSLogVerbose(
                "db.migration.fts_prompt_rebuilt",
                database=str(self.ts_database_path),
                from_schema_version=ts_user_version,
            )
        except sqlite3.DatabaseError as ts_error:
            TSLogVerbose(
                "db.migration.fts_prompt_failed",
                database=str(self.ts_database_path),
                error=str(ts_error),
            )
            if self._TSIsTransientLockError(ts_error):
                raise
            self._TSRebuildSchema(ts_connection, ts_user_version, "fts_prompt_migration_failed")

    def _TSSalvageFavorites(self, ts_connection: sqlite3.Connection) -> int:
        # Copies the one user-owned table into a holding table that the rebuild
        # does NOT drop, and that a crash cannot take with it. Keeping the rows
        # only in a Python list meant a disk error or a killed process between
        # the DROP and the restore destroyed them for good - and executescript
        # commits, so a single enclosing transaction was never an option.
        # A failure here is expected when asset_favorites is itself the corrupt
        # table: losing stars is bad, never starting again is worse.
        try:
            ts_connection.executescript(TS_DB_FAVORITES_SALVAGE_SQL)
            ts_cursor = ts_connection.execute(
                "INSERT OR REPLACE INTO asset_favorites_salvage(path, created_at) "
                "SELECT path, created_at FROM asset_favorites WHERE path IS NOT NULL"
            )
        except sqlite3.DatabaseError as ts_error:
            TSLogVerbose("db.favorites.salvage_failed", error=str(ts_error))
            return 0
        ts_count = int(ts_cursor.rowcount or 0)
        TSLogVerbose("db.favorites.salvaged", count=ts_count)
        return ts_count

    def _TSDrainFavoritesSalvage(self, ts_connection: sqlite3.Connection) -> None:
        # Runs on EVERY open, not just after a rebuild: if the process died
        # between the drop and the restore, this is what gives the stars back.
        try:
            ts_present = ts_connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='asset_favorites_salvage'"
            ).fetchone()
            if ts_present is None:
                return
            ts_cursor = ts_connection.execute(
                "INSERT OR IGNORE INTO asset_favorites(path, created_at) "
                "SELECT path, created_at FROM asset_favorites_salvage"
            )
            ts_restored = int(ts_cursor.rowcount or 0)
            ts_connection.execute("DROP TABLE asset_favorites_salvage")
        except sqlite3.DatabaseError as ts_error:
            # Leave the holding table in place so the next open can retry.
            TSLogVerbose("db.favorites.restore_failed", error=str(ts_error))
            return
        if ts_restored:
            TSLogVerbose("db.favorites.restored", count=ts_restored)

    def _TSRebuildSchema(
        self,
        ts_connection: sqlite3.Connection,
        ts_user_version: int,
        ts_reason: str,
    ) -> None:
        # The index tables are a rebuildable cache, but asset_favorites is not:
        # carry its rows across the drop so a corruption recovery costs the user
        # a re-scan, never their starred assets.
        ts_favorite_count = self._TSSalvageFavorites(ts_connection)
        try:
            ts_connection.executescript(TS_DB_DROP_SCHEMA_SQL)
            ts_connection.executescript(TS_DB_SCHEMA_SQL)
        except sqlite3.DatabaseError:
            # Nothing else can repair the file from inside the process; make the
            # only remaining manual step obvious instead of failing on import
            # with a bare sqlite traceback on every ComfyUI start.
            TSLogger.error(
                "Timesaver Artius Browser could not repair its cache database. "
                "Close ComfyUI and delete %s, then start again - it will be rebuilt "
                "(indexed assets are re-scanned; %d favorite(s) will be lost).",
                self.ts_database_path,
                ts_favorite_count,
            )
            raise
        self._TSDrainFavoritesSalvage(ts_connection)
        TSLogVerbose(
            "db.migration.rebuilt",
            database=str(self.ts_database_path),
            from_schema_version=ts_user_version,
            to_schema_version=TS_DB_SCHEMA_VERSION,
            reason=ts_reason,
        )

    def TSResetIndex(self) -> None:
        # Run the reset statements in one transaction: executescript would
        # autocommit each DELETE, and a crash between "DELETE FROM assets_fts"
        # and "DELETE FROM assets" would leave rows silently unsearchable.
        with self._TSWriteTransaction() as ts_connection:
            for ts_statement in TS_DB_RESET_INDEX_SQL.split(";"):
                if ts_statement.strip():
                    ts_connection.execute(ts_statement)
        try:
            ts_connection.execute("VACUUM")
        except sqlite3.DatabaseError as ts_error:
            TSLogVerbose("db.reset.vacuum_failed", database=str(self.ts_database_path), error=str(ts_error))
        TSLogVerbose("db.reset", database=str(self.ts_database_path))

    def _TSEnsureLookupId(self, ts_table_name: str, ts_key_column: str, ts_value: str) -> int:
        ts_connection = self.TSGetConnection()
        ts_connection.execute(
            f"INSERT OR IGNORE INTO {ts_table_name}({ts_key_column}) VALUES (?)",
            (ts_value,),
        )
        ts_row = ts_connection.execute(
            f"SELECT id FROM {ts_table_name} WHERE {ts_key_column} = ?",
            (ts_value,),
        ).fetchone()
        if ts_row is None:
            raise RuntimeError(f"Unable to resolve lookup {ts_table_name}:{ts_value}")
        return int(ts_row["id"])

    def _TSEnsureRootLookupId(self, ts_root_id: str, ts_scope: str) -> int:
        ts_connection = self.TSGetConnection()
        ts_connection.execute(
            "INSERT OR IGNORE INTO asset_roots(root_key, scope) VALUES (?, ?)",
            (ts_root_id, ts_scope),
        )
        ts_connection.execute(
            "UPDATE asset_roots SET scope = ? WHERE root_key = ?",
            (ts_scope, ts_root_id),
        )
        ts_row = ts_connection.execute(
            "SELECT id FROM asset_roots WHERE root_key = ?",
            (ts_root_id,),
        ).fetchone()
        if ts_row is None:
            raise RuntimeError(f"Unable to resolve root lookup {ts_root_id}")
        return int(ts_row["id"])

    def _TSEnsureFolderLookupId(self, ts_root_lookup_id: int, ts_folder_path: str) -> int:
        ts_connection = self.TSGetConnection()
        ts_connection.execute(
            "INSERT OR IGNORE INTO asset_folders(root_lookup_id, folder_path) VALUES (?, ?)",
            (ts_root_lookup_id, ts_folder_path),
        )
        ts_row = ts_connection.execute(
            "SELECT id FROM asset_folders WHERE root_lookup_id = ? AND folder_path = ?",
            (ts_root_lookup_id, ts_folder_path),
        ).fetchone()
        if ts_row is None:
            raise RuntimeError(f"Unable to resolve folder lookup {ts_root_lookup_id}:{ts_folder_path}")
        return int(ts_row["id"])

    def TSPayloadFromRow(self, ts_row: sqlite3.Row) -> TSAssetPayload:
        return TSPayloadFromAssetRow(ts_row)

    def TSGetSnapshotBatch(self, ts_paths: list[str]) -> dict[str, sqlite3.Row]:
        if not ts_paths:
            return {}
        ts_connection = self.TSGetConnection()
        ts_rows: list[sqlite3.Row] = []
        for ts_path_batch in self._TSChunkedValues(list(dict.fromkeys(ts_paths)), 500):
            ts_placeholders = ",".join("?" for _ in ts_path_batch)
            # Only what the scan reads from an existing row (cheap-compare,
            # carry-over, preview purge, prompt-metadata version check). The
            # prompt and workflow texts made `SELECT *` six times slower and
            # ~150 MB of strings per full scan of a real library.
            ts_rows.extend(
                ts_connection.execute(
                    f"""
                    SELECT id, path, type, root_id, preview_path, metadata, mtime_ns, size_bytes,
                           hash, created_at, is_indexed, has_preview, has_metadata
                    FROM assets_view WHERE path IN ({ts_placeholders})
                    """,
                    ts_path_batch,
                ).fetchall()
            )
        TSLogVerbose("db.snapshot.batch", requested=len(ts_paths), returned=len(ts_rows))
        return {str(ts_row["path"]): ts_row for ts_row in ts_rows}

    def TSGetIndexedRootKeys(self) -> set[str]:
        return {str(row[0]) for row in self.TSGetConnection().execute("SELECT root_key FROM asset_roots")}

    def TSGetRootAssetRefs(self, ts_root_ids: list[str]) -> list[sqlite3.Row]:
        if not ts_root_ids:
            return []
        ts_connection = self.TSGetConnection()
        ts_placeholders = ",".join("?" for _ in ts_root_ids)
        ts_rows = ts_connection.execute(
            f"""
            SELECT
                assets.id AS id,
                assets.path AS path,
                assets.preview_path AS preview_path,
                asset_roots.root_key AS root_id
            FROM assets
            INNER JOIN asset_roots ON asset_roots.id = assets.root_lookup_id
            WHERE asset_roots.root_key IN ({ts_placeholders})
            """,
            ts_root_ids,
        ).fetchall()
        TSLogVerbose("db.root_asset_refs", root_ids=ts_root_ids, rows=len(ts_rows))
        return ts_rows

    def _TSCachedEnsure(self, ts_lookup_cache: dict | None, ts_cache_key: tuple, ts_factory):
        if ts_lookup_cache is None:
            return ts_factory()
        ts_value = ts_lookup_cache.get(ts_cache_key)
        if ts_value is None:
            ts_value = ts_factory()
            ts_lookup_cache[ts_cache_key] = ts_value
        return ts_value

    def _TSDoUpsertAsset(
        self,
        ts_payload: TSAssetPayload,
        ts_lookup_cache: dict | None = None,
    ) -> tuple[int, int, int]:
        ts_connection = self.TSGetConnection()
        ts_root_lookup_id = self._TSCachedEnsure(
            ts_lookup_cache,
            ("root", ts_payload.ts_root_id, ts_payload.ts_scope),
            lambda: self._TSEnsureRootLookupId(ts_payload.ts_root_id, ts_payload.ts_scope),
        )
        ts_type_lookup_id = self._TSCachedEnsure(
            ts_lookup_cache,
            ("type", ts_payload.ts_type),
            lambda: self._TSEnsureLookupId("asset_types", "type_key", ts_payload.ts_type),
        )
        ts_extension_lookup_id = self._TSCachedEnsure(
            ts_lookup_cache,
            ("ext", ts_payload.ts_extension),
            lambda: self._TSEnsureLookupId("asset_extensions", "extension_key", ts_payload.ts_extension),
        )
        ts_folder_lookup_id = self._TSCachedEnsure(
            ts_lookup_cache,
            ("folder", ts_root_lookup_id, ts_payload.ts_folder_path),
            lambda: self._TSEnsureFolderLookupId(ts_root_lookup_id, ts_payload.ts_folder_path),
        )
        ts_companion_stem = TSComputeCompanionStemFromFilename(ts_payload.ts_filename, ts_payload.ts_extension)
        ts_status = TSComputeAssetStatus(
            bool(ts_payload.ts_is_indexed),
            bool(ts_payload.ts_has_preview),
            bool(ts_payload.ts_has_metadata),
        )
        ts_connection.execute(
            """
            INSERT INTO assets (
                path, filename, preview_path, mtime_ns, size_bytes, hash, created_at,
                duration, width, height, fps, technical_json,
                type_lookup_id, extension_lookup_id, root_lookup_id, folder_lookup_id,
                is_indexed, has_preview, has_metadata, companion_stem, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(path) DO UPDATE SET
                filename = excluded.filename,
                preview_path = excluded.preview_path,
                mtime_ns = excluded.mtime_ns,
                size_bytes = excluded.size_bytes,
                hash = excluded.hash,
                created_at = excluded.created_at,
                duration = excluded.duration,
                width = excluded.width,
                height = excluded.height,
                fps = excluded.fps,
                technical_json = excluded.technical_json,
                type_lookup_id = excluded.type_lookup_id,
                extension_lookup_id = excluded.extension_lookup_id,
                root_lookup_id = excluded.root_lookup_id,
                folder_lookup_id = excluded.folder_lookup_id,
                is_indexed = excluded.is_indexed,
                has_preview = excluded.has_preview,
                has_metadata = excluded.has_metadata,
                companion_stem = excluded.companion_stem,
                status = excluded.status
            """,
            (
                ts_payload.ts_path,
                ts_payload.ts_filename,
                ts_payload.ts_preview_path,
                ts_payload.ts_mtime_ns,
                ts_payload.ts_size_bytes,
                ts_payload.ts_hash,
                ts_payload.ts_created_at,
                ts_payload.ts_duration,
                ts_payload.ts_width,
                ts_payload.ts_height,
                ts_payload.ts_fps,
                ts_payload.ts_technical_json or "{}",
                ts_type_lookup_id,
                ts_extension_lookup_id,
                ts_root_lookup_id,
                ts_folder_lookup_id,
                1 if ts_payload.ts_is_indexed else 0,
                1 if ts_payload.ts_has_preview else 0,
                1 if ts_payload.ts_has_metadata else 0,
                ts_companion_stem,
                ts_status,
            ),
        )
        ts_id_row = ts_connection.execute(
            "SELECT id FROM assets WHERE path = ?",
            (ts_payload.ts_path,),
        ).fetchone()
        if ts_id_row is None:
            raise RuntimeError(f"Unable to upsert asset {ts_payload.ts_path}")
        ts_asset_id = int(ts_id_row["id"])
        ts_has_stored_metadata = bool(
            (ts_payload.ts_metadata or "{}") != "{}"
            or ts_payload.ts_prompt_text
            or ts_payload.ts_workflow_text
            or ts_payload.ts_model_text
        )
        if ts_has_stored_metadata:
            ts_connection.execute(
                """
                INSERT INTO asset_metadata(asset_id, metadata_json, prompt_text, workflow_text, model_text)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(asset_id) DO UPDATE SET
                    metadata_json = excluded.metadata_json,
                    prompt_text = excluded.prompt_text,
                    workflow_text = excluded.workflow_text,
                    model_text = excluded.model_text
                """,
                (
                    ts_asset_id,
                    ts_payload.ts_metadata or "{}",
                    ts_payload.ts_prompt_text or "",
                    ts_payload.ts_workflow_text or "",
                    ts_payload.ts_model_text or "",
                ),
            )
        else:
            ts_connection.execute("DELETE FROM asset_metadata WHERE asset_id = ?", (ts_asset_id,))
        self._TSSyncFTSRow(
            ts_asset_id,
            ts_payload.ts_filename,
            ts_payload.ts_prompt_text,
            ts_payload.ts_model_text,
        )
        return ts_asset_id, ts_root_lookup_id, ts_folder_lookup_id

    @contextmanager
    def _TSWriteTransaction(self) -> Iterator[sqlite3.Connection]:
        # The connection runs with isolation_level=None, so every statement
        # auto-commits unless a transaction is opened explicitly. Multi-step
        # writes (assets + asset_metadata + assets_fts + companion flags) must
        # be atomic or a failure part-way leaves an asset row with no FTS row -
        # silently unsearchable - or stale is_companion_image values.
        ts_connection = self.TSGetConnection()
        ts_connection.execute("BEGIN IMMEDIATE")
        try:
            yield ts_connection
        except Exception:
            self._TSForceRollback(ts_connection)
            raise
        try:
            ts_connection.execute("COMMIT")
        except sqlite3.Error:
            # A failed COMMIT (disk full, I/O error) can leave the transaction
            # open; per-thread connections are never recreated, so every later
            # write on this thread would fail with "cannot start a transaction
            # within a transaction". Roll back before propagating.
            self._TSForceRollback(ts_connection)
            raise

    @staticmethod
    def _TSForceRollback(ts_connection: sqlite3.Connection) -> None:
        try:
            if ts_connection.in_transaction:
                ts_connection.execute("ROLLBACK")
        except sqlite3.Error as ts_error:
            TSLogVerbose("db.transaction.rollback_failed", error=str(ts_error))

    def TSUpsertAsset(self, ts_payload: TSAssetPayload, *, ts_expected_row=None) -> sqlite3.Row | None:
        with self._TSWriteTransaction():
            # The scan and lazy processors do expensive work outside SQLite.
            # Compare inside BEGIN IMMEDIATE so a reset, prune or refresh cannot
            # slip between the check and the write (including metadata and FTS).
            if ts_expected_row is not None:
                ts_current = self.TSGetAssetById(int(ts_expected_row["id"]))
                if ts_current != ts_expected_row:
                    return None
            ts_asset_id, ts_root_lookup_id, ts_folder_lookup_id = self._TSDoUpsertAsset(ts_payload)
            self._TSRecomputeCompanionFlags({(ts_root_lookup_id, ts_folder_lookup_id)})
            ts_row = self.TSGetAssetById(ts_asset_id)
        if ts_row is None:
            raise RuntimeError(f"Unable to fetch asset after upsert {ts_payload.ts_path}")
        TSLogVerbose(
            "db.asset.upserted",
            asset_id=int(ts_row["id"]),
            path=str(ts_row["path"]),
            type=str(ts_row["type"]),
            root_id=str(ts_row["root_id"]),
            status=str(ts_row["status"]),
        )
        return ts_row

    def TSUpsertAssets(self, ts_payloads: list[TSAssetPayload], ts_return_rows: bool = True, *, ts_expected_rows=None) -> list[sqlite3.Row]:
        if not ts_payloads:
            return []
        ts_asset_ids: list[int] = []
        ts_touched_folders: set[tuple[int, int]] = set()
        ts_lookup_cache: dict = {}
        with self._TSWriteTransaction():
            # A single batched read, not a round trip per file. A missing
            # original row means the asset was removed during processing.
            ts_current_rows = self.TSGetSnapshotBatch([p.ts_path for p in ts_payloads]) if ts_expected_rows is not None else {}
            for ts_payload in ts_payloads:
                if ts_expected_rows is not None:
                    ts_before = ts_expected_rows.get(ts_payload.ts_path)
                    ts_now = ts_current_rows.get(ts_payload.ts_path)
                    if ts_before is None:
                        if ts_now is not None:
                            continue
                    elif ts_now is None or any(ts_before[k] != ts_now[k] for k in ("id", "root_id", "mtime_ns", "size_bytes")):
                        continue
                    elif (
                        ts_payload.ts_root_id == ts_now["root_id"]
                        and ts_payload.ts_mtime_ns == ts_now["mtime_ns"]
                        and ts_payload.ts_size_bytes == ts_now["size_bytes"]
                        and any(ts_before[k] != ts_now[k] for k in ("hash", "preview_path", "metadata", "has_preview", "has_metadata"))
                    ):
                        # A lazy request already advanced this same revision.
                        continue
                ts_asset_id, ts_root_lookup_id, ts_folder_lookup_id = self._TSDoUpsertAsset(ts_payload, ts_lookup_cache)
                ts_asset_ids.append(ts_asset_id)
                ts_touched_folders.add((ts_root_lookup_id, ts_folder_lookup_id))
            # Recompute inside the transaction so the companion flags commit
            # atomically with the upserts they describe: a crash between COMMIT
            # and the recompute would otherwise leave stale is_companion_image
            # values until the next time each folder is touched.
            self._TSRecomputeCompanionFlags(ts_touched_folders)
        if not ts_return_rows:
            # Hot-path variant for callers that ignore the rows (scan hash
            # phase): skips one assets_view SELECT per upserted asset.
            TSLogVerbose("db.assets.upserted.batch", count=len(ts_asset_ids), affected_folders=len(ts_touched_folders))
            return []
        # Fetch the rows in chunks rather than one SELECT per id: the scan's
        # discovery phase calls this with batches of up to 500 changed files.
        ts_connection = self.TSGetConnection()
        ts_rows_by_id: dict[int, sqlite3.Row] = {}
        for ts_id_batch in self._TSChunkedValues(ts_asset_ids, 500):
            ts_placeholders = ",".join("?" for _ in ts_id_batch)
            for ts_row in ts_connection.execute(
                f"SELECT * FROM assets_view WHERE id IN ({ts_placeholders})",
                ts_id_batch,
            ).fetchall():
                ts_rows_by_id[int(ts_row["id"])] = ts_row
        # Preserve the caller's payload order - the indexer maps these rows back
        # onto its pending-candidate list by path.
        ts_rows = [ts_rows_by_id[ts_asset_id] for ts_asset_id in ts_asset_ids if ts_asset_id in ts_rows_by_id]
        TSLogVerbose("db.assets.upserted.batch", count=len(ts_rows), affected_folders=len(ts_touched_folders))
        return ts_rows

    def _TSRecomputeCompanionFlags(self, ts_folder_keys: set[tuple[int, int]]) -> None:
        if not ts_folder_keys:
            return
        ts_connection = self.TSGetConnection()
        ts_image_row = ts_connection.execute(
            "SELECT id FROM asset_types WHERE type_key = 'image'"
        ).fetchone()
        if ts_image_row is None:
            return
        ts_image_type_id = int(ts_image_row["id"])
        ts_non_image_placeholders = ",".join("?" for _ in TS_COMPANION_NON_IMAGE_TYPE_KEYS)
        ts_non_image_rows = ts_connection.execute(
            f"SELECT id FROM asset_types WHERE type_key IN ({ts_non_image_placeholders})",
            TS_COMPANION_NON_IMAGE_TYPE_KEYS,
        ).fetchall()
        ts_non_image_type_ids = [int(ts_row["id"]) for ts_row in ts_non_image_rows]
        if not ts_non_image_type_ids:
            for ts_root_lookup_id, ts_folder_lookup_id in ts_folder_keys:
                ts_connection.execute(
                    "UPDATE assets SET is_companion_image = 0 "
                    "WHERE root_lookup_id = ? AND folder_lookup_id = ? AND type_lookup_id = ?",
                    (ts_root_lookup_id, ts_folder_lookup_id, ts_image_type_id),
                )
            return
        ts_id_placeholders = ",".join("?" for _ in ts_non_image_type_ids)
        ts_update_sql = f"""
            UPDATE assets
            SET is_companion_image = CASE WHEN companion_stem != '' AND EXISTS (
                SELECT 1 FROM assets AS sib
                WHERE sib.id != assets.id
                  AND sib.root_lookup_id = assets.root_lookup_id
                  AND sib.folder_lookup_id = assets.folder_lookup_id
                  AND sib.companion_stem = assets.companion_stem
                  AND sib.type_lookup_id IN ({ts_id_placeholders})
            ) THEN 1 ELSE 0 END
            WHERE root_lookup_id = ?
              AND folder_lookup_id = ?
              AND type_lookup_id = ?
        """
        for ts_root_lookup_id, ts_folder_lookup_id in ts_folder_keys:
            ts_connection.execute(
                ts_update_sql,
                (*ts_non_image_type_ids, ts_root_lookup_id, ts_folder_lookup_id, ts_image_type_id),
            )

    def TSBuildUpdatedPayload(self, ts_row: sqlite3.Row, **ts_overrides: Any) -> TSAssetPayload:
        return TSBuildUpdatedAssetPayload(ts_row, **ts_overrides)

    def _TSSyncFTSRow(
        self,
        ts_asset_id: int,
        ts_filename: str,
        ts_prompt_text: str = "",
        ts_model_text: str = "",
    ) -> None:
        ts_connection = self.TSGetConnection()
        ts_connection.execute("DELETE FROM assets_fts WHERE rowid = ?", (ts_asset_id,))
        # Indexed text is normalized to NFC because macOS hands us decomposed
        # filenames while every query arrives composed - see
        # TSNormalizeSearchText. Only the search index is normalized; `path`
        # and `filename` keep the exact bytes the filesystem reported.
        ts_connection.execute(
            "INSERT INTO assets_fts(rowid, filename, prompt_text, model_text) VALUES (?, ?, ?, ?)",
            (
                ts_asset_id,
                TSNormalizeSearchText(ts_filename),
                TSNormalizeSearchText(ts_prompt_text),
                TSNormalizeSearchText(ts_model_text),
            ),
        )

    def TSSetAssetFavorite(self, ts_asset_id: int, ts_is_favorite: bool) -> sqlite3.Row | None:
        # Keyed by path so the star survives Rebuild Cache (which drops and
        # repopulates every index row, handing the same file a new id).
        ts_row = self.TSGetAssetById(ts_asset_id)
        if ts_row is None:
            return None
        ts_path = str(ts_row["path"])
        ts_connection = self.TSGetConnection()
        if ts_is_favorite:
            ts_connection.execute(
                "INSERT OR IGNORE INTO asset_favorites(path, created_at) VALUES (?, ?)",
                (ts_path, int(time.time())),
            )
        else:
            ts_connection.execute("DELETE FROM asset_favorites WHERE path = ?", (ts_path,))
        TSLogVerbose("db.favorite.set", asset_id=ts_asset_id, favorite=bool(ts_is_favorite))
        return self.TSGetAssetById(ts_asset_id)

    def TSUpdateAssetTechnicalInfo(self, ts_row: sqlite3.Row, ts_technical_json: str, ts_fps: float | None = None) -> sqlite3.Row | None:
        # A probe can finish after a delete, re-index or another probe. The
        # conditional UPDATE never recreates a row or overwrites that revision.
        self.TSGetConnection().execute(
            """
            UPDATE assets SET technical_json = ?, fps = COALESCE(?, fps)
            WHERE id = ? AND path = ? AND mtime_ns = ? AND size_bytes = ?
                AND hash IS ? AND technical_json = ?
            """,
            (ts_technical_json, ts_fps, ts_row["id"], ts_row["path"], ts_row["mtime_ns"],
             ts_row["size_bytes"], ts_row["hash"], ts_row["technical_json"]),
        )
        return self.TSGetAssetById(int(ts_row["id"]))

    def TSGetAssetById(self, ts_asset_id: int) -> sqlite3.Row | None:
        return self.TSGetConnection().execute(
            "SELECT * FROM assets_view WHERE id = ?",
            (ts_asset_id,),
        ).fetchone()

    def TSGetAssetPreviewRow(self, ts_asset_id: int) -> sqlite3.Row | None:
        # The /preview route needs three columns. A full assets_view row
        # carries the workflow JSON (tens of KB) - read for every thumbnail of
        # a freshly opened grid only to be thrown away.
        return self.TSGetConnection().execute(
            "SELECT id, type, preview_path FROM assets_view WHERE id = ?",
            (ts_asset_id,),
        ).fetchone()

    def TSGetAssetFileRows(self, ts_asset_ids: list[int]) -> dict[int, sqlite3.Row]:
        # "Download selected" needs where each file is and what it is called;
        # the full row would drag every selected asset's workflow JSON along.
        ts_rows_by_id: dict[int, sqlite3.Row] = {}
        ts_connection = self.TSGetConnection()
        for ts_id_batch in self._TSChunkedValues(list(ts_asset_ids), 500):
            ts_placeholders = ",".join("?" for _ in ts_id_batch)
            for ts_row in ts_connection.execute(
                f"SELECT id, path, filename, root_id FROM assets_view WHERE id IN ({ts_placeholders})",
                ts_id_batch,
            ).fetchall():
                ts_rows_by_id[int(ts_row["id"])] = ts_row
        return ts_rows_by_id

    def TSGetAssetByPath(self, ts_path: str) -> sqlite3.Row | None:
        return self.TSGetConnection().execute(
            "SELECT * FROM assets_view WHERE path = ?",
            (ts_path,),
        ).fetchone()

    def TSGetAllPreviewPaths(self) -> set[str]:
        ts_connection = self.TSGetConnection()
        ts_rows = ts_connection.execute(
            "SELECT DISTINCT preview_path FROM assets WHERE preview_path != ''"
        ).fetchall()
        ts_paths = {str(ts_row["preview_path"]) for ts_row in ts_rows if ts_row["preview_path"]}
        TSLogVerbose("db.preview_paths.collected", count=len(ts_paths))
        return ts_paths

    def TSCountPreviewReferences(self, ts_preview_path: str, ts_exclude_asset_id: int | None = None) -> int:
        if not ts_preview_path:
            return 0
        ts_connection = self.TSGetConnection()
        if ts_exclude_asset_id is None:
            ts_row = ts_connection.execute(
                "SELECT COUNT(*) AS ref_count FROM assets WHERE preview_path = ?",
                (ts_preview_path,),
            ).fetchone()
        else:
            ts_row = ts_connection.execute(
                "SELECT COUNT(*) AS ref_count FROM assets WHERE preview_path = ? AND id != ?",
                (ts_preview_path, int(ts_exclude_asset_id)),
            ).fetchone()
        return int((ts_row["ref_count"] if ts_row is not None else 0) or 0)

    def TSDeleteAssetIds(self, ts_asset_ids: list[int], *, ts_keep_favorites: bool = False) -> None:
        if not ts_asset_ids:
            return
        ts_touched_folders: set[tuple[int, int]] = set()
        with self._TSWriteTransaction() as ts_connection:
            for ts_id_batch in self._TSChunkedValues(list(ts_asset_ids), 500):
                ts_placeholders = ",".join("?" for _ in ts_id_batch)
                ts_doomed_rows = ts_connection.execute(
                    f"SELECT path, root_lookup_id, folder_lookup_id FROM assets WHERE id IN ({ts_placeholders})",
                    ts_id_batch,
                ).fetchall()
                ts_touched_folders.update(
                    (int(ts_row["root_lookup_id"]), int(ts_row["folder_lookup_id"]))
                    for ts_row in ts_doomed_rows
                )
                # The favorites table has no foreign key (it must survive a
                # Rebuild Cache), so a removed asset's star is cleaned up here.
                ts_doomed_paths = [str(ts_row["path"]) for ts_row in ts_doomed_rows]
                if ts_doomed_paths and not ts_keep_favorites:
                    ts_path_placeholders = ",".join("?" for _ in ts_doomed_paths)
                    ts_connection.execute(
                        f"DELETE FROM asset_favorites WHERE path IN ({ts_path_placeholders})",
                        ts_doomed_paths,
                    )
                ts_connection.execute(f"DELETE FROM assets_fts WHERE rowid IN ({ts_placeholders})", ts_id_batch)
                ts_connection.execute(f"DELETE FROM assets WHERE id IN ({ts_placeholders})", ts_id_batch)
            self._TSRecomputeCompanionFlags(ts_touched_folders)
        TSLogVerbose("db.asset_ids.deleted", count=len(ts_asset_ids), asset_ids=ts_asset_ids)

    def TSCountVisibleByType(self, ts_root_ids: list[str] | None = None) -> dict[str, int]:
        # "Visible" matches the asset listing: companion images suppressed
        # from the grid must not inflate the scan summary counts either.
        ts_where_clauses: list[str] = ["assets_view.is_companion_image = 0"]
        ts_parameters: list[Any] = []
        if ts_root_ids is not None:
            if not ts_root_ids:
                return {"image": 0, "video": 0, "audio": 0, "3d": 0}
            ts_placeholders = ",".join("?" for _ in ts_root_ids)
            ts_where_clauses.append(f"assets_view.root_id IN ({ts_placeholders})")
            ts_parameters.extend(ts_root_ids)
        ts_where_sql = f" WHERE {' AND '.join(ts_where_clauses)}" if ts_where_clauses else ""
        ts_rows = self.TSGetConnection().execute(
            f"""
            SELECT assets_view.type, COUNT(*) AS asset_count
            FROM assets_view
            {ts_where_sql}
            GROUP BY assets_view.type
            """,
            ts_parameters,
        ).fetchall()
        ts_result = {"image": 0, "video": 0, "audio": 0, "3d": 0}
        for ts_row in ts_rows:
            ts_result[str(ts_row["type"])] = int(ts_row["asset_count"])
        TSLogVerbose("db.assets.counted_by_type", root_ids=ts_root_ids, counts=ts_result)
        return ts_result

    def TSQueryAssetsPage(
        self,
        ts_search_text: str = "",
        ts_filters: dict[str, Any] | None = None,
        ts_cursor_after: dict[str, Any] | None = None,
        ts_limit: int = 120,
    ) -> tuple[list[sqlite3.Row], bool, dict[str, Any] | None]:
        ts_from_sql, ts_where_sql, ts_parameters, ts_order_by_sql = TSBuildAssetQueryParts(
            ts_search_text, ts_filters, ts_cursor_after,
        )
        ts_connection = self.TSGetConnection()
        ts_page_limit = max(1, int(ts_limit)) + 1
        # Two phases. The ORDER BY needs a sorter, and SQLite fills every
        # selected column of every matching row BEFORE the LIMIT applies - so
        # `SELECT assets_view.*` read the prompt and workflow text of the whole
        # library for each 60-card page (148 MB of workflow JSON on a real
        # 7k-asset database: 49 ms warm, 110+ ms cold). The inner query sorts
        # ids only; the outer one reads the card columns for the page alone and
        # reduces the two large texts to the booleans the card needs.
        ts_list_query = f"""
            SELECT {TS_DB_CARD_COLUMNS_SQL}
            FROM assets_view
            WHERE assets_view.id IN (
                SELECT assets_view.id
                FROM {ts_from_sql}
                {ts_where_sql}
                {ts_order_by_sql}
                LIMIT ?
            )
            {ts_order_by_sql}
        """
        ts_rows = ts_connection.execute(ts_list_query, [*ts_parameters, ts_page_limit]).fetchall()
        ts_has_more = len(ts_rows) > ts_limit
        ts_page_rows = ts_rows[:ts_limit] if ts_has_more else ts_rows
        ts_next_cursor = self._TSBuildNextCursor(ts_page_rows, ts_filters) if ts_has_more else None
        TSLogVerbose(
            "db.assets.page_queried",
            search_text=ts_search_text,
            filters=ts_filters,
            cursor_after=ts_cursor_after,
            limit=ts_limit,
            returned=len(ts_page_rows),
            has_more=ts_has_more,
        )
        return ts_page_rows, ts_has_more, ts_next_cursor

    def _TSBuildNextCursor(
        self,
        ts_rows: list[sqlite3.Row],
        ts_filters: dict[str, Any] | None,
    ) -> dict[str, Any] | None:
        if not ts_rows:
            return None
        ts_last_row = ts_rows[-1]
        ts_sort_key = TSResolveSortKey((ts_filters or {}).get("sort_key"))
        ts_field = TS_SORT_KEY_MAP[ts_sort_key]["row_field"]
        ts_sort_value = ts_last_row[ts_field]
        # Nanosecond mtimes must survive JSON.parse in the browser exactly.
        if isinstance(ts_sort_value, int) and abs(ts_sort_value) > (1 << 53) - 1:
            ts_sort_value = str(ts_sort_value)
        return {
            "sort_key": ts_sort_key,
            "sort_value": ts_sort_value,
            "id": int(ts_last_row["id"]),
        }

    def TSListFolders(
        self,
        ts_scope: str | None = None,
        ts_root_id: str | None = None,
    ) -> list[dict[str, Any]]:
        # Companion images are suppressed from every asset listing, so counting
        # them here would make the sidebar tree disagree with the grid it labels
        # (a folder of 10 videos + 10 same-stem posters would read "20").
        ts_where_clauses: list[str] = ["assets_view.is_companion_image = 0"]
        ts_parameters: list[Any] = []
        if ts_scope:
            ts_where_clauses.append("assets_view.scope = ?")
            ts_parameters.append(ts_scope)
        if ts_root_id:
            ts_where_clauses.append("assets_view.root_id = ?")
            ts_parameters.append(ts_root_id)
        ts_where_sql = f" WHERE {' AND '.join(ts_where_clauses)}"
        ts_rows = self.TSGetConnection().execute(
            f"""
            SELECT assets_view.root_id, assets_view.scope, assets_view.folder_path, COUNT(*) AS asset_count
            FROM assets_view
            {ts_where_sql}
            GROUP BY assets_view.root_id, assets_view.scope, assets_view.folder_path
            ORDER BY assets_view.root_id, assets_view.folder_path
            """,
            ts_parameters,
        ).fetchall()
        ts_result = [
            {
                "root_id": ts_row["root_id"],
                "scope": ts_row["scope"],
                "folder_path": ts_row["folder_path"],
                "asset_count": ts_row["asset_count"],
            }
            for ts_row in ts_rows
        ]
        TSLogVerbose("db.folders.listed", scope=ts_scope, root_id=ts_root_id, count=len(ts_result))
        return ts_result
