import { tsBudget, tsPref, tsRemember, tsStartupSettings, tsStateValue, tsStyleHost } from "./ts-artius-browser-options.js";
import { tsApplyLocaleAttributes, tsLocalizeRoot } from "./ts-artius-browser-locales.js";
import { api } from "/scripts/api.js";
import {
    tsApiURL,
    tsAssetDragMime,
    tsAssetFileURL,
    tsBuildFolderTree,
    tsClamp,
    tsConsoleWarn,
    tsCopyText,
    tsDebounce,
    tsEscapeAttribute,
    tsEscapeHTML,
    tsFetchAssetDetail,
    tsExplainError,
    tsFetchVersionInfo,
    tsFetchWorkflowBrowserLibrary,
    tsEnsureCanvasDropBridge,
    tsFetchBrowserSettings,
    tsFetchJSON,
    tsLoadWorkflowIntoComfy,
    tsLoadLocale,
    tsOpenAssetInNewTab,
    tsOpenDownload,
    tsSaveVideoFrame,
    tsRevealAssetInFolder,
    tsRevealWorkflowInFolder,
    tsDeleteWorkflowFile,
    tsPostJSON,
    tsReadOpenWorkflowTabs,
    tsRouteBase,
    tsSave3DThumbnail,
    tsSaveBrowserSettings,
    tsSetAssetFavorite,
    tsShowToast,
} from "./ts-artius-browser-api.js";
import { tsCapture3DThumbnail } from "./ts-artius-browser-3d.js";
import {
    tsFormatCardDuration,
    tsFormatCardFPS,
} from "./ts-artius-browser-panel-format.js";
import {
    tsApplyGridMetricStyles,
    tsCalculateGridMetrics,
} from "./ts-artius-browser-panel-grid.js";
import { TSAssetResponseCache } from "./ts-artius-browser-panel-cache.js";
import { tsBuildAssetSearchParams } from "./ts-artius-browser-panel-query.js";
import {
    tsApplySectionSettingsToState,
    tsIsBrowserSection,
    tsNormalizeAssetSortKey,
    tsNormalizeAssetTypeSet,
    tsNormalizeFolderPath,
    tsNormalizeSortDirection,
    tsNormalizeViewMode,
    tsNormalizeWorkflowSortKey,
    tsResolvePreviewSize,
    tsSyncSectionSettingsFromActiveState,
} from "./ts-artius-browser-panel-state.js";
import {
    tsBuildItemIndexById,
    tsFindItemById,
    tsGetSelectedItems,
    tsResolveDeleteOutcome,
    tsResolveDragAssets,
} from "./ts-artius-browser-panel-selection.js";
import {
    tsBuildWorkflowFolders,
    tsBuildWorkflowQueryResult,
    tsBuildWorkflowRootNodes,
} from "./ts-artius-browser-panel-workflows.js";
import { tsEnsureViewerElement, tsGetViewerSingleton } from "./ts-artius-browser-viewer.js";
import { tsDisambiguateCompareNames } from "./ts-artius-browser-viewer-stage.js";
import { TS_COMPARE_MAX_ITEMS, TS_COMPARE_MIN_ITEMS } from "./ts-artius-browser-viewer-state.js";
import { TS3DThumbnailQueue } from "./ts-artius-browser-panel-3d-queue.js";
import { tsPanelSettings, tsProjectSettings } from "./ts-artius-browser-settings.js";
import { tsPanelStyles } from "./ts-artius-browser-panel-styles.js";
import { tsApplyToolbarPreferences, tsConfirmBrowserTrash, tsResolveBrowserLocale } from "./ts-artius-browser-preferences.js";
import { tsWorkflowCoverURL } from "./workflow-cover/cover-art.js";

const tsTypeOrder = tsPanelSettings.typeOrder;
const tsDefaultLimit = tsPanelSettings.defaultLimit;
const tsPreviewSizeRange = tsPanelSettings.previewSizeRange;
const tsGridOverscanRows = Math.max(0, Number(tsPanelSettings.gridOverscanRows || 1));
const tsCardChromeScale = tsPanelSettings.cardChromeScale;
const ts3DThumbnailSettings = tsPanelSettings.threeDThumbnails;

const tsFilterPairs = [
    ["tsFilterDateFrom", "tsFilterDateTo", "date"],
    ["tsFilterMinWidth", "tsFilterMaxWidth", "width"],
    ["tsFilterMinHeight", "tsFilterMaxHeight", "height"],
    ["tsFilterMinDuration", "tsFilterMaxDuration", "duration"],
];

function tsCanCopyPrompt(tsItem) {
    if (tsItem.type === "image") {
        if (tsItem.detail_loaded && typeof tsItem.prompt_text === "string" && tsItem.prompt_checked !== false) {
            return Boolean(tsItem.prompt_text.trim());
        }
        return Boolean(tsItem.has_prompt) || !tsItem.prompt_checked;
    }
    return tsItem.type === "3d" || Boolean(tsItem.has_prompt);
}

// Each source has its own silhouette: lined pages for prompt text, a
// connected graph for the embedded workflow.
const tsCardIconPaths = Object.freeze({
    copy: '<path d="M7 5H4v16h12v-3"/><rect x="8" y="2" width="12" height="15" rx="2"/><path d="M11 6h6m-6 4h6m-6 3h3"/>',
    workflow: '<rect x="2" y="9" width="6" height="6" rx="1.3"/><rect x="16" y="2" width="6" height="6" rx="1.3"/><rect x="16" y="16" width="6" height="6" rx="1.3"/><path d="M8 12h4V5h4m-4 7v7h4"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    delete: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    "load-workflow": '<path d="M10 4h10v16H10M3 12h12m-5-5 5 5-5 5"/>',
});

function tsCardIcon(tsAction) {
    return `<svg class="ts-action-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">${tsCardIconPaths[tsAction]}</svg>`;
}

// "render.png" -> "render.txt". Mirrors TSBuildPromptFileName in
// tsab/ts_archive.py, which names the files inside a prompt archive.
function tsBuildPromptFileName(tsFilename) {
    // Match Python str.strip(), including the Unicode control separators.
    const tsName = String(tsFilename || "").replace(/^[\p{White_Space}\x1c-\x1f]+|[\p{White_Space}\x1c-\x1f]+$/gu, "");
    const tsDot = tsName.lastIndexOf(".");
    const tsStem = tsDot > 0 ? tsName.slice(0, tsDot) : tsName;
    return `${tsStem || "prompt"}.txt`;
}

export class TSArtiusBrowserPanel extends HTMLElement {
    constructor() {
        super();
        this.tsState = {
            tsItems: [],
            tsHasMore: false,
            tsNextCursor: null,
            tsLoading: false,
            tsSection: "assets",
            tsSearch: "",
            tsAssetSearch: "",
            tsWorkflowSearch: "",
            tsSearchScope: "filename",
            tsRootId: tsPanelSettings.defaultRootId,
            tsMode: tsPanelSettings.defaultMode,
            tsAssetMode: tsPanelSettings.defaultMode,
            tsWorkflowMode: tsPanelSettings.defaultMode,
            tsAutoscan: Boolean(tsPanelSettings.defaultAutoscan),
            tsFolder: "",
            tsTypes: new Set(),
            tsFilterDateFrom: "",
            tsFilterDateTo: "",
            tsFilterMinWidth: 0,
            tsFilterMaxWidth: 0,
            tsFilterMinHeight: 0,
            tsFilterMaxHeight: 0,
            tsFilterMinDuration: 0,
            tsFilterMaxDuration: 0,
            tsFiltersOpen: false,
            tsFavoritesOnly: false,
            tsAssetIncludeSubfolders: true,
            tsAssetShowFilenames: false,
            tsSortKey: tsPanelSettings.defaultSort.key,
            tsSortDirection: tsPanelSettings.defaultSort.direction,
            tsPreviewSize: tsPreviewSizeRange.default,
            tsAssetSortKey: tsPanelSettings.defaultSort.key,
            tsAssetSortDirection: tsPanelSettings.defaultSort.direction,
            tsAssetPreviewSize: tsPreviewSizeRange.default,
            tsWorkflowSortKey: tsNormalizeWorkflowSortKey(tsPanelSettings.defaultSort.key, "created_at"),
            tsWorkflowSortDirection: tsPanelSettings.defaultSort.direction,
            tsWorkflowPreviewSize: tsPreviewSizeRange.default,
            tsSelection: new Set(),
            tsLastSelectedIndex: -1,
            tsRoots: [],
            tsFolders: [],
            tsHealth: [],
            tsScanStatus: null,
            tsExpandedFolders: new Set(tsPanelSettings.defaultExpandedFolders),
            tsLanguage: "en",
            tsLocale: {},
            tsGridColumns: 1,
            tsGridRowHeight: 296,
            tsBrowserWidth: 0,
            tsTreeWidth: 220,
            tsAssetTreeWidth: 220,
            tsWorkflowTreeWidth: 220,
            tsToolbarScale: 1,
            tsSettingsHydrated: false,
            tsQueuedFetchReset: false,
            tsQueuedFetchAppend: false,
            tsQueuedFetchPreserve: false,
            tsQueuedRefreshIds: null,
            // Shift-click ranges start here. Only a plain or Ctrl click moves
            // it; tsLastSelectedIndex is the keyboard focus, which a range
            // click does move.
            tsSelectionAnchorId: null,
            tsFetchError: null,
            tsAppendFailed: false,
        };
        // Per-section scroll position, so Assets <-> Workflows returns to the
        // place the user left instead of the top.
        this.tsSectionScrollTop = { assets: 0, workflows: 0 };
        this.tsSavedScrollTop = 0;
        this.tsBootstrapScanRequested = false;
        // First-load skeletons show only until the very first fetch settles;
        // after that an empty result is a real "no matches" state, not a
        // still-loading one, so it must show the empty message — never
        // skeletons (which would otherwise stick when a search/filter legitimately
        // returns zero, because the render runs while tsLoading is still true).
        this.tsHasLoadedOnce = false;
        this.tsItemsRevision = 0;
        this.tsFoldersRevision = 0;
        this.tsGridRenderFrame = 0;
        this.tsGridRenderForce = false;
        this.tsLastGridMarkupKey = "";
        this.tsLastTreeMarkupKey = "";
        this.tsLastScrollWindowKey = "";
        this.tsLastGalleryViewportWidth = 0;
        this.tsGridMetricsKey = "";
        this.tsGridMetrics = null;
        this.tsItemIndexById = new Map();
        this.tsCompareFromSearch = new Map();
        this.tsDebouncedSearch = tsDebounce(() => this.tsFetchAssets(true), tsPanelSettings.debounceMs.search);
        this.tsPendingRefreshIds = new Set();
        this.tsDebouncedRealtimeRefresh = tsDebounce(() => {
            const tsRefreshIds = this.tsPendingRefreshIds;
            this.tsPendingRefreshIds = new Set();
            const tsFullRefresh = this.tsPendingFullRefresh;
            this.tsPendingFullRefresh = false;
            return this.tsFetchAssets(true, { tsPreserveView: true, tsRefreshIds: tsFullRefresh ? null : tsRefreshIds });
        }, tsPanelSettings.debounceMs.realtimeRefresh);
        this.tsDebouncedFilterRefresh = tsDebounce(() => this.tsFetchAssets(true), tsPanelSettings.debounceMs.filterChip);
        this.tsDebouncedFilterInputRefresh = tsDebounce(() => this.tsApplyFilterDraft(), tsPanelSettings.debounceMs.filterInput);
        this.tsResponseCache = new TSAssetResponseCache({
            tsCapacity: tsPanelSettings.responseCache.capacity,
            tsTtlMs: tsPanelSettings.responseCache.ttlMs,
        });
        this.tsRevalidationsInFlight = new Set();
        // Bumped by tsInvalidateResponseCache. A fetch/revalidation that
        // started before an invalidation must not write its now-stale
        // payload back into the cache, so every cache write is gated on the
        // epoch being unchanged since the request began.
        this.tsResponseCacheEpoch = 0;
        this.tsDebouncedAssetEventRefresh = tsDebounce(() => {
            this.tsScheduleGridRender(true, false);
            this.tsRenderSelectionButtons();
            this.tsRenderProgress();
        }, 80);
        this.tsDebouncedSaveSettings = tsDebounce(() => this.tsPersistUISettings(), 220);
        this.tsCurrentFetchPromise = null;
        this.tsLastAssetRootId = tsPanelSettings.defaultRootId || "all";
        this.tsLastAssetFolder = "";
        this.tsFavoritesPending = new Set();
        this.tsWorkflowSelectedFolder = "";
        this.ts3DQueue = new TS3DThumbnailQueue(ts3DThumbnailSettings, {
            patchThumbnail: (tsAssetId, tsPreviewURL, tsAlt, tsFileURL) => {
                if (this.tsFindItemById(tsAssetId)?.file_url === tsFileURL) {
                    this.tsPatchVisibleThumbnail(tsAssetId, tsPreviewURL, tsAlt);
                }
            },
            capture: (tsViewerURL, tsOptions) => tsCapture3DThumbnail(tsViewerURL, tsOptions),
            persistToBackend: tsSave3DThumbnail,
            applyPersistedAsset: (tsAssetPatch) => this.tsApplyPersisted3DThumbnail(tsAssetPatch),
            warn: (...tsArgs) => tsConsoleWarn(...tsArgs),
        });
        // Set when the user presses Rescan/Rebuild so the next index-complete
        // reports its result once; automatic rescans never set it.
        this.tsPendingScanSummary = false;
        this.tsSidebarRefreshTimers = new Set();
        this.tsWorkflowLibrary = [];
        this.tsWorkflowLibraryLoaded = false;
        this.tsWorkflowTabs = null;
        this.tsWorkflowOpenedOnly = false;
        this.tsApiEventsBound = false;
        this.tsApiEventListeners = [
            ["tsab:index-start", (tsEvent) => this.tsHandleScanEvent(tsEvent, false)],
            ["tsab:index-progress", (tsEvent) => this.tsHandleScanEvent(tsEvent, false)],
            ["tsab:index-complete", (tsEvent) => this.tsHandleScanEvent(tsEvent, true)],
            ["tsab:health", (tsEvent) => this.tsHandleHealthEvent(tsEvent)],
            ["tsab:asset-upsert", (tsEvent) => this.tsHandleAssetUpsertEvent(tsEvent)],
            ["tsab:asset-remove", (tsEvent) => this.tsHandleAssetRemoveEvent(tsEvent)],
        ];
        // ComfyUI applies a language change without reloading the page, so the
        // panel re-hydrates its own text when the extension entry point detects
        // one. Bound/unbound alongside the api events.
        this.tsLocaleChangedListener = (tsEvent) => this.tsHandleLocaleChanged(tsEvent);
        this.tsVisibilityChangedListener = () => {
            if (document.hidden) this.tsStopGalleryPreview();
        };
        this.attachShadow({ mode: "open" });
    }

    tsApplyOptions() {
        tsStyleHost(this);
        this.dataset.actions = tsPref("Actions");
        this.dataset.info = tsPref("Info");
        this.dataset.filename = tsPref("Filename");
        this.dataset.fit = tsPref("Fit");
        this.toggleAttribute("hide-opened", !tsPref("Opened"));
        this.tsApplyToolbarScale();
        this.tsStopGalleryPreview();
        this.tsItemsRevision += 1;
        this.tsInvalidateGridMetrics();
        this.tsRenderAssetViewOptions();
        this.tsScheduleGridRender(true, true);
    }

    tsShowCardFilename() {
        return tsPref("Filename") === "toolbar" ? this.tsState.tsAssetShowFilenames : tsPref("Filename") !== "never";
    }

    connectedCallback() {
        this.tsOptionsListener ??= ({ detail }) => {
            if (["ArtiusAppearance", "ArtiusGallery", "ArtiusButtons", "ArtiusPlayback", "ArtiusPerformance"].includes(detail)) this.tsApplyOptions();
        };
        window.addEventListener("tsab:options", this.tsOptionsListener);
        this.ts3DQueue.tsResume();
        if (this.tsConnectedOnce) this.tsApplyOptions();
        window.addEventListener("tsab:locale-changed", this.tsLocaleChangedListener);
        document.addEventListener("visibilitychange", this.tsVisibilityChangedListener);
        if (this.tsConnectedOnce) {
            this.tsSyncToolbarPreferences();
            this.tsWatchWorkflowTabs();
            void this.tsRefreshLocale();
            this.tsBindApiEvents();
            this.tsStartWidthTracking();
            // The gallery/toolbar observers were disconnected in
            // disconnectedCallback (ComfyUI tears the tab out of the DOM when
            // hidden). tsBuildShell only runs once, so re-observe the same
            // shell elements here or toolbar height stops tracking reflow.
            if (this.tsRefs?.tsGalleryScroll) {
                this.tsResizeObserver?.observe?.(this.tsRefs.tsGalleryScroll);
            }
            if (this.tsRefs?.tsToolbarMain) {
                this.tsToolbarResizeObserver?.observe?.(this.tsRefs.tsToolbarMain);
            }
            this.tsScheduleSidebarRefresh(0);
            return;
        }
        this.tsConnectedOnce = true;
        this.style.display = "flex";
        this.style.flex = "1 1 auto";
        this.style.height = "100%";
        this.style.minHeight = "0";
        tsEnsureViewerElement();
        tsEnsureCanvasDropBridge();
        this.tsViewer = tsGetViewerSingleton();
        this.tsBuildShell();
        this.tsApplyOptions();
        this.tsSyncToolbarPreferences();
        this.tsBindEvents();
        this.tsInitAsync();
    }

    disconnectedCallback() {
        window.removeEventListener("tsab:options", this.tsOptionsListener);
        this.tsStopGalleryPreview();
        window.clearInterval(this.tsWorkflowTabsTimer);
        document.removeEventListener("visibilitychange", this.tsVisibilityChangedListener);
        window.removeEventListener("tsab:locale-changed", this.tsLocaleChangedListener);
        this.ts3DQueue.tsDispose();
        for (const tsTimerId of this.tsSidebarRefreshTimers) {
            window.clearTimeout(tsTimerId);
        }
        this.tsSidebarRefreshTimers.clear();
        if (this.tsGridRenderFrame) {
            window.cancelAnimationFrame?.(this.tsGridRenderFrame);
            this.tsGridRenderFrame = 0;
        }
        window.clearTimeout(this.tsGridEntranceTimer);
        this.tsCloseContextMenu();
        this.tsResizeObserver?.disconnect?.();
        this.tsToolbarResizeObserver?.disconnect?.();
        this.tsBrowserWidthObserver?.disconnect?.();
        // The toolbar resizer's pointerdown listener is deliberately NOT torn
        // down here. CLAUDE.md §8 scopes that rule to transient
        // window/document/API/stage listeners; this one sits on a shadow-DOM
        // element built once in tsBuildShell and owned by this panel, so it
        // cannot outlive it. Removing it broke toolbar dragging permanently,
        // because ComfyUI disconnects/reconnects this singleton on every
        // sidebar hide/show while tsBindEvents only ever runs on first connect.
        // The twin tsBindTreeResizer follows the same bind-once rule.
        this.tsUnbindApiEvents();
    }

    tsHandleLocaleChanged(tsEvent) {
        const tsLocale = tsEvent?.detail?.locale;
        if (!tsLocale || typeof tsLocale !== "object") {
            return;
        }
        tsApplyLocaleAttributes(this, tsEvent.detail.code || this.lang || "en");
        this.tsState.tsLocale = tsLocale;
        this.tsLocaleRevision = (this.tsLocaleRevision || 0) + 1;
        if (!this.tsRefs) {
            return;
        }
        this.tsHydrateText();
        // Card buttons, badges and the empty state all carry translated text.
        this.tsScheduleGridRender(true);
        this.tsRenderTree(true);
        this.tsRenderProgress();
        this.tsRenderHealth();
        if (!this.tsRefs.tsShortcuts.hidden) {
            this.tsRenderShortcutHelp();
        }
        // Close a menu whose labels and external-action locale map are stale.
        this.tsCloseContextMenu();
    }

    async tsRefreshLocale() {
        const tsRevision = this.tsLocaleRevision || 0;
        const tsLocaleCode = tsResolveBrowserLocale(this.tsState.tsLanguage);
        const tsLocale = await tsLoadLocale(tsLocaleCode);
        if (tsRevision !== (this.tsLocaleRevision || 0)
            || tsLocaleCode !== tsResolveBrowserLocale(this.tsState.tsLanguage)) {
            return;
        }
        this.tsHandleLocaleChanged({ detail: { locale: tsLocale, code: tsLocaleCode } });
    }

    async tsInitAsync() {
        await this.tsLoadUISettings();
        await this.tsRefreshLocale();
        this.tsWatchWorkflowTabs();
        await this.tsFetchAssets(true);
        if (tsPref("Scroll") && tsPref("Root") === "last") {
            const position = tsStateValue("scroll_" + this.tsState.tsSection);
            if (Number.isFinite(position) && position > 0) {
                this.tsSavedScrollTop = position;
                this.tsRestoreScrollPending = true;
                this.tsRestoreSavedScroll();
            }
        }
        this.tsScrollReady = true;
        void this.tsMaybeBootstrapScan();
    }

    tsApplyLocalVersion(tsLocal) {
        const tsVersionEl = this.tsRefs?.tsVersion;
        if (!tsVersionEl) {
            return;
        }
        const tsTrimmed = typeof tsLocal === "string" ? tsLocal.trim() : "";
        if (tsTrimmed) {
            tsVersionEl.textContent = `v${tsTrimmed}`;
            tsVersionEl.title = `Artius Browser v${tsTrimmed}`;
            tsVersionEl.hidden = false;
        } else {
            tsVersionEl.textContent = "";
            tsVersionEl.removeAttribute("title");
            tsVersionEl.hidden = true;
        }
    }

    async tsCheckForNewVersion() {
        if (!this.tsRefs?.tsUpdateBadge || this.tsVersionCheckPending) {
            return;
        }
        this.tsVersionCheckPending = true;
        try {
            this.tsVersionInfo = await tsFetchVersionInfo();
            this.tsApplyLocalVersion(this.tsVersionInfo?.local);
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser version check failed", tsError);
            this.tsVersionInfo = null;
        } finally {
            this.tsVersionCheckPending = false;
            this.tsRenderUpdateBadge();
        }
    }

    tsRenderUpdateBadge() {
        const tsBadge = this.tsRefs.tsUpdateBadge;
        const tsInfo = this.tsVersionInfo;
        const tsCanUpdate = tsInfo?.update_available && typeof tsInfo.remote === "string" && Boolean(tsInfo.remote);
        tsBadge.hidden = !tsCanUpdate;
        if (tsCanUpdate) {
            tsBadge.title = this.tsT("tooltip.newVersion", "Artius Browser {version} is available.")
                .replace("{version}", () => tsInfo.remote);
        } else {
            tsBadge.removeAttribute("title");
        }
    }

    tsT(tsKey, tsFallback) {
        return this.tsState.tsLocale?.[tsKey] || tsFallback;
    }

    tsReportActionFailure(tsSummary, tsError, tsRetry = null) {
        const tsSummaryKey = Object.keys(this.tsState.tsLocale || {}).find((tsKey) => this.tsState.tsLocale[tsKey] === tsSummary);
        this.tsLastActionError = { tsSummaryKey, tsSummary, tsError, tsRetry };
        this.tsRenderActionFeedback();
        tsShowToast("error", tsSummary, tsExplainError(tsError));
    }

    tsRenderActionFeedback() {
        const tsElement = this.tsRefs?.tsOperationStatus;
        if (!tsElement) return;
        const tsFailure = this.tsLastActionError;
        tsElement.hidden = !tsFailure;
        const tsText = tsFailure
            ? `${this.tsT(tsFailure.tsSummaryKey, tsFailure.tsSummary)}. ${tsExplainError(tsFailure.tsError)}`
            : "";
        const { tsOperationText, tsOperationRetry } = this.tsRefs;
        if (tsOperationText.textContent !== tsText) tsOperationText.textContent = tsText;
        tsOperationRetry.hidden = !tsFailure?.tsRetry;
        tsOperationRetry.textContent = tsFailure?.tsRetry ? this.tsT("empty.retryAction", "Try again") : "";
    }

    tsClearActionFeedback() {
        this.tsLastActionError = null;
        this.tsRenderActionFeedback();
    }

    tsAttachMountPoint(tsMountPoint) {
        this.tsMountPoint = tsMountPoint || null;
        this.tsStartWidthTracking();
        this.tsApplyBrowserWidth();
    }

    tsHandleSidebarShown() {
        this.tsApplyBrowserWidth();
        void this.tsCheckForNewVersion();
        // ComfyUI re-attaches the tab, which drops the scroll offset: put the
        // user back where they were before anything renders.
        this.tsRestoreScrollPending = true;
        // The sidebar animates its width in, so the viewport settles over a
        // few frames. Every pass is cheap unless the size actually moved (see
        // tsScheduleSidebarRefresh).
        this.tsLastSidebarRefreshSize = "";
        // Not tied to an animation frame: a tab that is not painting runs
        // none, and the pending flag would then block every later save.
        window.setTimeout(() => this.tsRestoreSavedScroll(), 0);
        this.tsScheduleSidebarRefresh(0);
        this.tsScheduleSidebarRefresh(96);
        this.tsScheduleSidebarRefresh(220);
        if (this.tsIsWorkflowSection()) {
            this.tsWorkflowLibraryLoaded = false;
            void this.tsFetchAssets(true, { tsPreserveView: true });
        } else {
            // Re-show of the Assets tab. ComfyUI tears the sidebar tab out of
            // the DOM while another tab is active, so the panel can miss the
            // tsab:index-* events emitted by an autoscan that ran while it was
            // hidden (e.g. the post-generation rescan fired from the extension
            // entry on execution_success). Without this, assets indexed since
            // the last view stay invisible until a manual Rescan. Drop the
            // cached first page and refetch so freshly indexed assets show up
            // on return - without losing the scroll position or the selection.
            this.tsInvalidateResponseCache();
            void this.tsFetchAssets(true, { tsPreserveView: true });
        }
    }

    tsRestoreSavedScroll() {
        const tsScroll = this.tsRefs?.tsGalleryScroll;
        if (!this.tsRestoreScrollPending || !tsScroll || !this.isConnected || tsScroll.clientHeight <= 0) {
            return;
        }
        this.tsRestoreScrollPending = false;
        const tsMetrics = this.tsGetGridMetrics();
        const tsRows = Math.ceil(this.tsState.tsItems.length / Math.max(1, tsMetrics.tsColumns));
        // The spacer first, or the browser clamps scrollTop to the old height.
        this.tsRefs.tsGallerySpacer.style.height = `${tsMetrics.tsPaddingTop + tsMetrics.tsPaddingBottom + tsRows * tsMetrics.tsRowHeight}px`;
        tsScroll.scrollTop = this.tsSavedScrollTop || 0;
        this.tsHandleGalleryScroll();
    }

    tsScheduleSidebarRefresh(tsDelayMs = 0) {
        const tsRunRefresh = () => {
            window.requestAnimationFrame(() => {
                if (!this.isConnected || !this.tsRefs?.tsGalleryScroll) {
                    return;
                }
                const tsViewportWidth = Math.round(Number(this.tsRefs.tsGalleryScroll.clientWidth || this.tsMountPoint?.clientWidth || this.clientWidth || 0));
                const tsViewportHeight = Math.round(Number(this.tsRefs.tsGalleryScroll.clientHeight || this.clientHeight || 0));
                if (tsViewportWidth <= 0 || tsViewportHeight <= 0) {
                    return;
                }
                const tsSizeKey = `${tsViewportWidth}x${tsViewportHeight}`;
                if (tsSizeKey === this.tsLastSidebarRefreshSize && !this.tsRestoreScrollPending) {
                    // Same box as the last pass: a full rebuild here was pure
                    // waste (four of them on every sidebar show).
                    return;
                }
                this.tsLastSidebarRefreshSize = tsSizeKey;
                this.tsLastGalleryViewportWidth = tsViewportWidth;
                this.tsInvalidateGridMetrics();
                this.tsRestoreSavedScroll();
                this.tsRenderAll();
                this.tsHandleGalleryScroll();
            });
        };
        if (tsDelayMs <= 0) {
            tsRunRefresh();
            return;
        }
        // Each delayed refresh gets its own timer: the staggered
        // 0/32/96/180ms cascade after a sidebar show must all fire, so a
        // later call must not cancel an earlier pending one.
        const tsTimerId = window.setTimeout(() => {
            this.tsSidebarRefreshTimers.delete(tsTimerId);
            tsRunRefresh();
        }, tsDelayMs);
        this.tsSidebarRefreshTimers.add(tsTimerId);
    }

    tsStartWidthTracking() {
        this.tsBrowserWidthObserver?.disconnect?.();
        const tsObservedTarget = this.tsMountPoint || this.parentElement || this;
        if (!tsObservedTarget || typeof ResizeObserver === "undefined") {
            return;
        }
        this.tsBrowserWidthObserver = new ResizeObserver((tsEntries) => {
            const tsEntry = tsEntries?.[0];
            const tsWidth = Math.round(Number(tsEntry?.contentRect?.width || tsObservedTarget.clientWidth || 0));
            this.tsSyncToolbarMenus(tsWidth);
            this.tsHandleObservedWidth(tsWidth);
        });
        this.tsBrowserWidthObserver.observe(tsObservedTarget);
        this.tsSyncToolbarMenus(tsObservedTarget.clientWidth);
    }

    tsSyncToolbarMenus(tsWidth) {
        if (!this.tsRefs || !tsWidth) return;
        const { tsViewOptions, tsViewToggle, tsSelectionOptions, tsSelectionToggle } = this.tsRefs;
        this.tsSetCompactToolbarMenu(tsViewOptions, tsViewToggle, tsWidth <= 460 && !tsViewToggle.hasAttribute("data-ts-toolbar-unavailable"));
        this.tsSetCompactToolbarMenu(tsSelectionOptions, tsSelectionToggle, tsWidth <= 520);
    }

    tsSetCompactToolbarMenu(tsOptions, tsToggle, tsCompact) {
        if (tsOptions.hasAttribute("popover") === tsCompact) return;
        const tsFocused = this.shadowRoot.activeElement;
        if (tsCompact) {
            tsToggle.hidden = false;
            tsOptions.setAttribute("popover", "auto");
            if (tsOptions.contains(tsFocused)) tsToggle.focus({ preventScroll: true });
        } else {
            tsOptions.removeAttribute("popover");
            tsToggle.hidden = true;
            if (tsFocused === tsToggle || tsOptions.contains(tsFocused)) {
                const tsFirstControl = tsOptions.querySelector("button:not(:disabled, [hidden], [data-ts-toolbar-hidden]), select:not([hidden], [data-ts-toolbar-hidden]), input:not([hidden], [data-ts-toolbar-hidden])");
                (tsFirstControl || this.tsRefs.tsShell).focus({ preventScroll: true });
            }
        }
    }

    tsHandleObservedWidth(tsWidth) {
        if (!this.tsState.tsSettingsHydrated) {
            return;
        }
        const tsResolvedWidth = Math.max(0, Math.round(Number(tsWidth || 0)));
        if (tsResolvedWidth < 180) {
            return;
        }
        if (Math.abs(tsResolvedWidth - Number(this.tsState.tsBrowserWidth || 0)) < 2) {
            return;
        }
        this.tsState.tsBrowserWidth = tsResolvedWidth;
        this.tsScheduleGridRender(true, true);
        this.tsDebouncedSaveSettings();
    }

    tsApplyBrowserWidth() {
        if (this.tsMountPoint) {
            this.tsMountPoint.style.width = "";
            this.tsMountPoint.style.flexBasis = "";
            this.tsMountPoint.style.maxWidth = "";
            this.tsMountPoint.style.minWidth = "0";
        }
        this.style.width = "100%";
        this.style.flexBasis = "100%";
        this.style.maxWidth = "100%";
        this.style.minWidth = "0";
    }

    tsApplyTreeWidth() {
        const tsShell = this.tsRefs?.tsShell;
        if (!tsShell) {
            return;
        }
        const tsClampedWidth = Math.max(120, Math.min(700, Math.round(Number(this.tsState.tsTreeWidth) || 220)));
        this.tsState.tsTreeWidth = tsClampedWidth;
        tsShell.style.setProperty("--ts-tree-width", `${tsClampedWidth}px`);
    }

    tsBindTreeResizer() {
        const tsResizer = this.tsRefs?.tsTreeResizer;
        const tsBody = this.tsRefs?.tsBody;
        if (!tsResizer || !tsBody) {
            return;
        }
        let tsDragStartX = 0;
        let tsDragStartWidth = 0;
        let tsActivePointerId = null;
        const tsOnPointerMove = (tsEvent) => {
            if (tsEvent.pointerId !== tsActivePointerId) {
                return;
            }
            const tsBodyRect = tsBody.getBoundingClientRect();
            const tsMaxWidth = Math.min(700, Math.max(120, tsBodyRect.width - 200));
            const tsDelta = (tsEvent.clientX - tsDragStartX) * (this.dir === "rtl" ? -1 : 1);
            const tsNewWidth = Math.max(120, Math.min(tsMaxWidth, tsDragStartWidth + tsDelta));
            this.tsState.tsTreeWidth = tsNewWidth;
            this.tsApplyTreeWidth();
            this.tsScheduleGridRender(true, true);
        };
        const tsOnPointerUp = (tsEvent) => {
            if (tsEvent.pointerId !== tsActivePointerId) {
                return;
            }
            tsActivePointerId = null;
            tsResizer.dataset.dragging = "false";
            tsResizer.releasePointerCapture?.(tsEvent.pointerId);
            tsResizer.removeEventListener("pointermove", tsOnPointerMove);
            tsResizer.removeEventListener("pointerup", tsOnPointerUp);
            tsResizer.removeEventListener("pointercancel", tsOnPointerUp);
            this.tsSyncSectionSettingsFromActive();
            this.tsQueueSaveUISettings();
        };
        tsResizer.addEventListener("pointerdown", (tsEvent) => {
            if (this.tsState.tsMode !== "tree") {
                return;
            }
            tsEvent.preventDefault();
            tsActivePointerId = tsEvent.pointerId;
            tsDragStartX = tsEvent.clientX;
            tsDragStartWidth = Number(this.tsState.tsTreeWidth) || 220;
            tsResizer.dataset.dragging = "true";
            tsResizer.setPointerCapture?.(tsEvent.pointerId);
            tsResizer.addEventListener("pointermove", tsOnPointerMove);
            tsResizer.addEventListener("pointerup", tsOnPointerUp);
            tsResizer.addEventListener("pointercancel", tsOnPointerUp);
        });
    }

    async tsLoadUISettings() {
        try {
            const tsPayload = await tsFetchBrowserSettings();
            const tsUI = tsStartupSettings(tsPayload?.ui || {});
            if (typeof tsUI.language === "string" && tsUI.language) {
                this.tsState.tsLanguage = tsUI.language;
            }
            if (tsIsBrowserSection(tsUI.browser_section)) {
                this.tsState.tsSection = tsUI.browser_section;
            }
            this.tsState.tsAssetMode = tsNormalizeViewMode(tsUI.asset_view_mode, tsPanelSettings.defaultMode);
            this.tsState.tsWorkflowMode = tsNormalizeViewMode(tsUI.workflow_view_mode, tsPanelSettings.defaultMode);
            if (typeof tsUI.autoscan === "boolean") {
                this.tsState.tsAutoscan = tsUI.autoscan;
            }
            const tsToolbarScale = Number(tsUI.toolbar_scale);
            if (Number.isFinite(tsToolbarScale) && tsToolbarScale > 0) {
                this.tsState.tsToolbarScale = Math.max(0.6, Math.min(1, tsToolbarScale));
            }
            this.tsState.tsAssetSortKey = tsNormalizeAssetSortKey(tsUI.asset_sort_key, tsPanelSettings.defaultSort.key);
            this.tsState.tsAssetSortDirection = tsNormalizeSortDirection(tsUI.asset_sort_direction, tsPanelSettings.defaultSort.direction);
            this.tsState.tsWorkflowSortKey = tsNormalizeWorkflowSortKey(tsUI.workflow_sort_key, tsPanelSettings.defaultSort.key);
            this.tsState.tsWorkflowSortDirection = tsNormalizeSortDirection(tsUI.workflow_sort_direction, tsPanelSettings.defaultSort.direction);
            this.tsState.tsAssetPreviewSize = tsResolvePreviewSize(tsUI.asset_preview_size, tsPreviewSizeRange.default, tsPreviewSizeRange);
            this.tsState.tsWorkflowPreviewSize = tsResolvePreviewSize(tsUI.workflow_preview_size, tsPreviewSizeRange.default, tsPreviewSizeRange);
            this.tsState.tsAssetSearch = typeof tsUI.asset_search === "string" ? tsUI.asset_search : "";
            this.tsState.tsWorkflowSearch = typeof tsUI.workflow_search === "string" ? tsUI.workflow_search : "";
            if (tsUI.asset_search_scope === "all" || tsUI.asset_search_scope === "filename") {
                this.tsState.tsSearchScope = tsUI.asset_search_scope;
            }
            this.tsState.tsFavoritesOnly = Boolean(tsUI.asset_favorites_only);
            this.tsState.tsAssetIncludeSubfolders = tsUI.asset_include_subfolders !== false;
            this.tsState.tsAssetShowFilenames = tsUI.asset_show_filenames === true;
            const tsAssetTypes = tsNormalizeAssetTypeSet(tsUI.asset_types, tsTypeOrder);
            if (tsAssetTypes) {
                this.tsState.tsTypes = tsAssetTypes;
            }
            if (typeof tsUI.asset_date_from === "string") {
                this.tsState.tsFilterDateFrom = tsUI.asset_date_from;
            }
            if (typeof tsUI.asset_date_to === "string") {
                this.tsState.tsFilterDateTo = tsUI.asset_date_to;
            }
            this.tsState.tsFilterMinWidth = Math.max(0, Math.floor(Number(tsUI.asset_min_width) || 0));
            this.tsState.tsFilterMaxWidth = Math.max(0, Math.floor(Number(tsUI.asset_max_width) || 0));
            this.tsState.tsFilterMinHeight = Math.max(0, Math.floor(Number(tsUI.asset_min_height) || 0));
            this.tsState.tsFilterMaxHeight = Math.max(0, Math.floor(Number(tsUI.asset_max_height) || 0));
            this.tsState.tsFilterMinDuration = Math.max(0, Number(tsUI.asset_min_duration) || 0);
            this.tsState.tsFilterMaxDuration = Math.max(0, Number(tsUI.asset_max_duration) || 0);
            this.tsState.tsFiltersOpen = this.tsHasActiveFilters();
            // Older versions saved inverted ranges. Keep them editable and apply
            // the other filters until the user corrects the pair.
            for (const [tsFrom, tsTo, tsKind] of tsFilterPairs) {
                const tsMin = this.tsState[tsFrom];
                const tsMax = this.tsState[tsTo];
                if (tsMin && tsMax && tsMin > tsMax) {
                    this.tsFilterDraft ??= {};
                    Object.assign(this.tsFilterDraft, { [tsFrom]: tsMin, [tsTo]: tsMax });
                    this.tsState[tsFrom] = this.tsState[tsTo] = tsKind === "date" ? "" : 0;
                }
            }
            if (typeof tsUI.selected_root_id === "string" && tsUI.selected_root_id) {
                this.tsState.tsRootId = tsUI.selected_root_id;
                if (tsUI.selected_root_id !== "workflows") {
                    this.tsLastAssetRootId = tsUI.selected_root_id;
                }
            }
            if (typeof tsUI.selected_folder_path === "string") {
                this.tsState.tsFolder = tsNormalizeFolderPath(tsUI.selected_folder_path);
                this.tsLastAssetFolder = this.tsState.tsFolder;
            }
            if (typeof tsUI.workflow_selected_folder_path === "string") {
                this.tsWorkflowSelectedFolder = tsNormalizeFolderPath(tsUI.workflow_selected_folder_path);
            }
            if (Array.isArray(tsUI.expanded_folders)) {
                this.tsState.tsExpandedFolders = new Set(
                    tsUI.expanded_folders
                        .map((tsKey) => String(tsKey || ""))
                        .filter(Boolean)
                );
            }
            const tsBrowserWidth = Number(tsUI.browser_width || 0);
            if (Number.isFinite(tsBrowserWidth) && tsBrowserWidth > 0) {
                this.tsState.tsBrowserWidth = Math.round(tsBrowserWidth);
            }
            const tsAssetTreeWidth = Number(tsUI.asset_tree_panel_width);
            if (Number.isFinite(tsAssetTreeWidth) && tsAssetTreeWidth > 0) {
                this.tsState.tsAssetTreeWidth = Math.max(120, Math.min(700, Math.round(tsAssetTreeWidth)));
            }
            const tsWorkflowTreeWidth = Number(tsUI.workflow_tree_panel_width);
            if (Number.isFinite(tsWorkflowTreeWidth) && tsWorkflowTreeWidth > 0) {
                this.tsState.tsWorkflowTreeWidth = Math.max(120, Math.min(700, Math.round(tsWorkflowTreeWidth)));
            }
            this.tsApplySectionSettings();
            if (this.tsIsWorkflowSection()) {
                // selected_root_id always persists an ASSET root, so align it
                // with the section before anything reads it. tsRenderRootOptions
                // enforces the same invariant at render time.
                this.tsState.tsRootId = "workflows";
            }
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser settings fetch failed", tsError);
        } finally {
            this.tsState.tsSettingsHydrated = true;
            if (this.tsRefs?.tsSearch) {
                this.tsRefs.tsSearch.value = String(this.tsState.tsSearch || "");
            }
            if (this.tsRefs?.tsPreviewSize) {
                this.tsRefs.tsPreviewSize.value = String(this.tsState.tsPreviewSize);
            }
            if (this.tsRefs?.tsAutoscan) {
                this.tsSetToggleState(this.tsRefs.tsAutoscan, Boolean(this.tsState.tsAutoscan));
            }
            this.tsEmitAutoscanChanged();
            this.tsApplyBrowserWidth();
            this.tsStartWidthTracking();
        }
    }

    tsQueueSaveUISettings() {
        if (!this.tsState.tsSettingsHydrated) {
            return;
        }
        this.tsDebouncedSaveSettings();
    }

    async tsPersistUISettings() {
        if (!this.tsState.tsSettingsHydrated) {
            return;
        }
        this.tsSyncSectionSettingsFromActive();
        const tsSelectedRootId = this.tsIsWorkflowSection()
            ? (this.tsLastAssetRootId || tsPanelSettings.defaultRootId || "all")
            : this.tsState.tsRootId;
        const tsSelectedFolderPath = this.tsIsWorkflowSection()
            ? (this.tsLastAssetFolder || "")
            : (this.tsState.tsMode === "tree" ? this.tsState.tsFolder : "");
        try {
            await tsSaveBrowserSettings({
                autoscan: Boolean(this.tsState.tsAutoscan),
                browser_section: this.tsState.tsSection,
                asset_view_mode: this.tsState.tsAssetMode,
                workflow_view_mode: this.tsState.tsWorkflowMode,
                asset_sort_key: this.tsState.tsAssetSortKey,
                asset_sort_direction: this.tsState.tsAssetSortDirection,
                asset_preview_size: this.tsState.tsAssetPreviewSize,
                asset_search: this.tsState.tsAssetSearch,
                asset_search_scope: this.tsState.tsSearchScope,
                asset_favorites_only: Boolean(this.tsState.tsFavoritesOnly),
                asset_include_subfolders: this.tsState.tsAssetIncludeSubfolders,
                asset_show_filenames: this.tsState.tsAssetShowFilenames,
                workflow_sort_key: this.tsState.tsWorkflowSortKey,
                workflow_sort_direction: this.tsState.tsWorkflowSortDirection,
                workflow_preview_size: this.tsState.tsWorkflowPreviewSize,
                workflow_search: this.tsState.tsWorkflowSearch,
                asset_types: [...this.tsState.tsTypes],
                asset_date_from: this.tsState.tsFilterDateFrom || "",
                asset_date_to: this.tsState.tsFilterDateTo || "",
                asset_min_width: this.tsState.tsFilterMinWidth || 0,
                asset_max_width: this.tsState.tsFilterMaxWidth || 0,
                asset_min_height: this.tsState.tsFilterMinHeight || 0,
                asset_max_height: this.tsState.tsFilterMaxHeight || 0,
                asset_min_duration: this.tsState.tsFilterMinDuration || 0,
                asset_max_duration: this.tsState.tsFilterMaxDuration || 0,
                selected_root_id: tsSelectedRootId,
                selected_folder_path: tsSelectedFolderPath,
                workflow_selected_folder_path: this.tsWorkflowSelectedFolder || "",
                expanded_folders: [...this.tsState.tsExpandedFolders],
                browser_width: this.tsState.tsBrowserWidth,
                asset_tree_panel_width: this.tsState.tsAssetTreeWidth,
                workflow_tree_panel_width: this.tsState.tsWorkflowTreeWidth,
                toolbar_scale: Number(this.tsState.tsToolbarScale) || 1,
            });
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser settings save failed", tsError);
        }
    }

    tsRememberAssetLocation() {
        if (this.tsIsWorkflowSection()) {
            return;
        }
        this.tsLastAssetRootId = this.tsState.tsRootId || tsPanelSettings.defaultRootId || "all";
        if (this.tsState.tsMode === "tree") {
            // Only tree mode has a folder selection - flat mode forces
            // tsFolder to "". Remembering that "" would destroy the folder the
            // tree branch restores from, so switching Tree -> Flat -> Tree
            // could never return to the folder the user had selected.
            this.tsLastAssetFolder = String(this.tsState.tsFolder || "");
        }
    }

    tsSyncSectionSettingsFromActive() {
        tsSyncSectionSettingsFromActiveState(this.tsState, this.tsIsWorkflowSection());
    }

    tsApplySectionSettings() {
        tsApplySectionSettingsToState(this.tsState, {
            isWorkflowSection: this.tsIsWorkflowSection(),
            workflowSelectedFolder: this.tsWorkflowSelectedFolder,
            lastAssetFolder: this.tsLastAssetFolder,
        });
        this.tsApplyTreeWidth();
    }

    tsApplyToolbarScale() {
        const tsShell = this.tsRefs?.tsShell;
        const tsMain = this.tsRefs?.tsToolbarMain;
        const tsWrap = this.tsRefs?.tsToolbarMainWrap;
        if (!tsShell || !tsMain || !tsWrap) {
            return;
        }
        const tsScale = Math.max(0.6, Math.min(1, Number(this.tsState.tsToolbarScale) || 1));
        tsShell.style.setProperty("--ts-toolbar-scale", String(tsScale * ({ compact: 0.75, normal: 1, spacious: 1.4 })[tsPref("Density")]));
        // Preserve the existing density preference, but apply it to spacing.
        // Text and hit targets keep their real size, including in narrow tabs.
        tsWrap.style.height = "";
    }

    tsBindToolbarResizer() {
        const tsResizer = this.tsRefs?.tsToolbarResizer;
        if (!tsResizer) {
            return;
        }
        let tsDragStartY = 0;
        let tsDragStartScale = 1;
        let tsActivePointerId = null;
        // The same stored 0.6–1 density range now adjusts gaps and padding.
        const tsSensitivity = 0.005;
        const tsOnPointerMove = (tsEvent) => {
            if (tsEvent.pointerId !== tsActivePointerId) {
                return;
            }
            const tsDeltaY = tsEvent.clientY - tsDragStartY;
            const tsRawScale = tsDragStartScale + tsDeltaY * tsSensitivity;
            const tsClampedScale = Math.max(0.6, Math.min(1, tsRawScale));
            this.tsState.tsToolbarScale = tsClampedScale;
            this.tsApplyToolbarScale();
        };
        const tsOnPointerUp = (tsEvent) => {
            if (tsEvent.pointerId !== tsActivePointerId) {
                return;
            }
            tsActivePointerId = null;
            tsResizer.dataset.dragging = "false";
            tsResizer.releasePointerCapture?.(tsEvent.pointerId);
            tsResizer.removeEventListener("pointermove", tsOnPointerMove);
            tsResizer.removeEventListener("pointerup", tsOnPointerUp);
            tsResizer.removeEventListener("pointercancel", tsOnPointerUp);
            this.tsQueueSaveUISettings();
        };
        const tsOnPointerDown = (tsEvent) => {
            tsEvent.preventDefault();
            tsActivePointerId = tsEvent.pointerId;
            tsDragStartY = tsEvent.clientY;
            tsDragStartScale = Math.max(0.6, Math.min(1, Number(this.tsState.tsToolbarScale) || 1));
            tsResizer.dataset.dragging = "true";
            tsResizer.setPointerCapture?.(tsEvent.pointerId);
            tsResizer.addEventListener("pointermove", tsOnPointerMove);
            tsResizer.addEventListener("pointerup", tsOnPointerUp);
            tsResizer.addEventListener("pointercancel", tsOnPointerUp);
        };
        // Bound once, for the lifetime of the panel - see disconnectedCallback
        // for why this listener is intentionally not torn down.
        tsResizer.addEventListener("pointerdown", tsOnPointerDown);
    }

    tsEmitAutoscanChanged() {
        window.dispatchEvent(new CustomEvent("tsab:autoscan-changed", {
            detail: {
                autoscan: Boolean(this.tsState.tsAutoscan),
            },
        }));
    }

    tsIsWorkflowSection() {
        return this.tsState.tsSection === "workflows";
    }

    tsGetWorkflowRootNodes() {
        return tsBuildWorkflowRootNodes(this.tsT("section.workflows", "Workflows"));
    }

    async tsEnsureWorkflowLibrary(tsForce = false) {
        if (this.tsWorkflowLibraryPromise) {
            return this.tsWorkflowLibraryPromise;
        }
        if (this.tsWorkflowLibraryLoaded && !tsForce) {
            return this.tsWorkflowLibrary;
        }
        // Queries share one source library. Superseding a query must not start
        // another directory listing while its first load is still in flight.
        const tsRequest = tsFetchWorkflowBrowserLibrary()
            .then((tsItems) => {
                this.tsWorkflowLibrary = tsItems;
                this.tsWorkflowLibraryLoaded = true;
                return tsItems;
            })
            .catch((tsError) => {
                tsConsoleWarn("Timesaver Artius Browser workflow fetch failed", tsError);
                this.tsWorkflowLibraryLoaded = false;
                throw tsError;
            })
            .finally(() => {
                if (this.tsWorkflowLibraryPromise === tsRequest) this.tsWorkflowLibraryPromise = null;
            });
        this.tsWorkflowLibraryPromise = tsRequest;
        return tsRequest;
    }

    tsBuildWorkflowFolders(tsItems) {
        return tsBuildWorkflowFolders(tsItems);
    }

    tsBuildWorkflowQueryResult() {
        const tsOptions = {
            search: this.tsState.tsSearch,
            mode: this.tsState.tsMode,
            folder: this.tsState.tsFolder,
            sortKey: this.tsState.tsSortKey,
            sortDirection: this.tsState.tsSortDirection,
            roots: this.tsGetWorkflowRootNodes(),
            openedPaths: this.tsWorkflowOpenedOnly ? this.tsWorkflowTabs?.tsPaths : null,
        };
        // Every scrolled page of 60 used to filter and sort the WHOLE library
        // again. The result only changes with the library or the query.
        const tsKey = JSON.stringify({
            ...tsOptions,
            openedPaths: tsOptions.openedPaths ? [...tsOptions.openedPaths].sort() : null,
        });
        const tsCached = this.tsWorkflowQueryCache;
        if (tsCached && tsCached.tsLibrary === this.tsWorkflowLibrary && tsCached.tsKey === tsKey) {
            return tsCached.tsResult;
        }
        const tsResult = tsBuildWorkflowQueryResult(this.tsWorkflowLibrary, tsOptions);
        this.tsWorkflowQueryCache = { tsLibrary: this.tsWorkflowLibrary, tsKey, tsResult };
        return tsResult;
    }

    tsWatchWorkflowTabs() {
        if (this.tsWorkflowTabsTimer) window.clearInterval(this.tsWorkflowTabsTimer);
        if (!this.isConnected || !this.tsIsWorkflowSection()) return;
        this.tsSyncWorkflowTabs(false);
        // The host exposes a computed list but no dedicated close-tab event.
        // Read only the in-memory store while this section is connected.
        this.tsWorkflowTabsTimer = window.setInterval(() => {
            if (!document.hidden) this.tsSyncWorkflowTabs();
        }, 400);
    }

    tsSyncWorkflowTabs(tsRefresh = true) {
        if (!this.tsIsWorkflowSection()) return;
        const tsPrevious = this.tsWorkflowTabs;
        const tsCurrent = tsReadOpenWorkflowTabs();
        const tsMembershipChanged = Boolean(tsCurrent) !== Boolean(tsPrevious)
            || (tsCurrent && (tsCurrent.tsPaths.size !== tsPrevious?.tsPaths.size
                || [...tsCurrent.tsPaths].some((tsPath) => !tsPrevious.tsPaths.has(tsPath))));
        if (!tsMembershipChanged && tsPrevious?.tsActivePath === tsCurrent?.tsActivePath) return;
        const tsWasFiltered = this.tsWorkflowOpenedOnly;
        this.tsWorkflowTabs = tsCurrent;
        if (!tsCurrent) this.tsWorkflowOpenedOnly = false;
        this.tsRenderWorkflowOpenedToggle();
        if (tsRefresh && tsWasFiltered && tsMembershipChanged) {
            void this.tsFetchAssets(true, { tsPreserveView: true });
        } else if (tsRefresh || this.tsState.tsItems[0]?.type === "workflow") {
            this.tsScheduleGridRender(true);
        }
    }

    tsRenderWorkflowOpenedToggle() {
        const tsButton = this.tsRefs?.tsWorkflowOpenedToggle;
        if (!tsButton) return;
        tsButton.hidden = !this.tsIsWorkflowSection();
        tsButton.disabled = !this.tsWorkflowTabs;
        tsButton.textContent = this.tsT("button.workflowOpened", "Opened");
        tsButton.title = tsButton.disabled
            ? this.tsT("tooltip.workflowOpenedUnavailable", "This version of ComfyUI does not expose its open workflow tabs.")
            : this.tsT("tooltip.workflowOpened", "Show only workflows open in ComfyUI tabs.");
        this.tsSetToggleState(tsButton, this.tsWorkflowOpenedOnly);
    }

    tsSetWorkflowOpenedOnly(tsEnabled) {
        if (!this.tsIsWorkflowSection() || !this.tsWorkflowTabs || this.tsWorkflowOpenedOnly === tsEnabled) return;
        this.tsWorkflowOpenedOnly = tsEnabled;
        this.tsRenderWorkflowOpenedToggle();
        void this.tsFetchAssets(true);
    }

    tsBuildShell() {
        this.shadowRoot.innerHTML = `
            ${tsPanelStyles}
            <div class="ts-shell" tabindex="0">
                <div class="ts-toolbar">
                    <div class="ts-title">
                        <span class="ts-panel-title"></span>
                        <a class="ts-donate" href="https://timesavervfx.com/donate/" target="_blank" rel="noreferrer noopener"></a>
                        <a class="ts-update-badge" href="${tsProjectSettings.repositoryUrl}" target="_blank" rel="noreferrer noopener" hidden></a>
                        <button class="ts-help-toggle" type="button">?</button>
                        <button class="ts-project-toggle" type="button" popovertarget="ts-project-menu">⋯</button>
                        <div class="ts-project-menu" id="ts-project-menu" popover="auto">
                            <span class="ts-version" hidden></span>
                            <a class="ts-title-link" href="${tsProjectSettings.repositoryUrl}" target="_blank" rel="noreferrer noopener">GitHub</a>
                            <button class="ts-rebuild-cache" type="button"></button>
                        </div>
                    </div>
                    <div class="ts-toolbar-main-wrap">
                    <div class="ts-toolbar-main">
                        <div class="ts-toolbar-navigation">
                        <div class="ts-toolbar-cluster ts-section-group">
                            <button class="ts-section-button ts-section-assets" type="button"></button>
                            <button class="ts-section-button ts-section-workflows" type="button"></button>
                        </div>
                        <div class="ts-toolbar-cluster ts-search-cluster">
                            <input class="ts-search" type="search">
                            <button class="ts-toggle-button ts-search-scope" type="button" data-active="false"><span></span></button>
                        </div>
                        <div class="ts-toolbar-actions">
                            <button class="ts-toggle-button ts-autoscan" type="button" data-active="true">
                                <span class="ts-autoscan-label"></span>
                            </button>
                            <button class="ts-rescan" type="button"></button>
                        </div>
                        </div>
                        <div class="ts-toolbar-slot">
                        <div class="ts-toolbar-view">
                        <div class="ts-toolbar-cluster ts-root-group">
                            <select class="ts-root-select"></select>
                        </div>
                        <div class="ts-toolbar-cluster ts-type-cluster">
                            <div class="ts-type-chips"></div>
                        </div>
                        <button class="ts-view-toggle" type="button" popovertarget="ts-view-options" hidden></button>
                        <div class="ts-view-options ts-toolbar-options" id="ts-view-options">
                        <div class="ts-toolbar-cluster ts-sort-group">
                            <select class="ts-sort-select"></select>
                            <button class="ts-sort-direction" type="button"></button>
                        </div>
                        <div class="ts-toolbar-cluster ts-mode-group">
                            <button class="ts-mode-button ts-mode-flat" type="button"></button>
                            <button class="ts-mode-button ts-mode-tree" type="button"></button>
                        </div>
                        <input class="ts-preview-size" type="range" min="${tsPreviewSizeRange.min}" max="${tsPreviewSizeRange.max}" step="${tsPreviewSizeRange.step}" value="${tsPreviewSizeRange.default}">
                        <button class="ts-toggle-button ts-show-filenames" type="button" hidden></button>
                        <button class="ts-toggle-button ts-include-subfolders" type="button" hidden></button>
                        </div>
                        <button class="ts-toggle-button ts-favorites-toggle" type="button" data-active="false"></button>
                        <button class="ts-toggle-button ts-filters-toggle" type="button" data-active="false"></button>
                        <button class="ts-toggle-button ts-workflow-opened-toggle" type="button" data-active="false" hidden></button>
                        </div>
                        <div class="ts-toolbar-selection" hidden>
                        <button class="ts-selection-count" type="button"></button>
                        <button class="ts-compare-selected" type="button" aria-describedby="ts-selection-status"></button>
                        <button class="ts-download-selected" type="button"></button>
                        <button class="ts-selection-toggle" type="button" popovertarget="ts-selection-options" hidden>⋯</button>
                        <div class="ts-selection-options ts-toolbar-options" id="ts-selection-options">
                            <button class="ts-export-prompts" type="button"></button>
                            <button class="ts-copy-paths" type="button"></button>
                            <button class="ts-delete-selected" type="button"></button>
                        </div>
                        <div id="ts-selection-status" class="ts-selection-status" role="status" aria-live="polite" hidden></div>
                        </div>
                        </div>
                    </div>
                    </div>
                    <div class="ts-toolbar-resizer" role="separator" aria-orientation="horizontal" title=""></div>
                    <div class="ts-operation-status" hidden>
                        <span class="ts-operation-text" role="alert"></span>
                        <button class="ts-operation-retry" type="button" hidden></button>
                    </div>
                    <div class="ts-filter-panel" data-open="false" hidden>
                        <div class="ts-filter-field ts-filter-dates">
                            <span class="ts-filter-label ts-filter-label-date"></span>
                            <input class="ts-filter-date-from" type="date">
                            <span class="ts-filter-dash">–</span>
                            <input class="ts-filter-date-to" type="date">
                        </div>
                        <div class="ts-filter-field ts-filter-res">
                            <span class="ts-filter-label ts-filter-label-width"></span>
                            <input class="ts-filter-min-width" type="number" min="0" step="1" inputmode="numeric">
                            <span class="ts-filter-dash">–</span>
                            <input class="ts-filter-max-width" type="number" min="0" step="1" inputmode="numeric">
                        </div>
                        <div class="ts-filter-field ts-filter-res">
                            <span class="ts-filter-label ts-filter-label-height"></span>
                            <input class="ts-filter-min-height" type="number" min="0" step="1" inputmode="numeric">
                            <span class="ts-filter-dash">–</span>
                            <input class="ts-filter-max-height" type="number" min="0" step="1" inputmode="numeric">
                        </div>
                        <div class="ts-filter-field ts-filter-res">
                            <span class="ts-filter-label ts-filter-label-duration"></span>
                            <input class="ts-filter-min-duration" type="number" min="0" step="any" inputmode="decimal">
                            <span class="ts-filter-dash">–</span>
                            <input class="ts-filter-max-duration" type="number" min="0" step="any" inputmode="decimal">
                        </div>
                        <button class="ts-filter-clear" type="button"></button>
                        <span class="ts-filter-error" id="ts-filter-error" role="status"></span>
                    </div>
                    <div class="ts-progress" data-visible="false" data-indeterminate="false">
                        <div class="ts-progress-track"><div class="ts-progress-fill"></div></div>
                        <div class="ts-progress-caption"></div>
                    </div>
                    <div class="ts-health" role="status" hidden></div>
                </div>
                <div class="ts-body" data-mode="flat">
                    <div class="ts-tree-panel"></div>
                    <div class="ts-tree-resizer" role="separator" aria-orientation="vertical"></div>
                    <div class="ts-gallery-wrap">
                        <div class="ts-gallery-scroll">
                            <div class="ts-gallery-spacer"></div>
                            <div class="ts-gallery-content" role="listbox" aria-multiselectable="true"></div>
                            <div class="ts-page-error" hidden>
                                <p role="status"></p>
                                <button type="button"></button>
                            </div>
                        </div>
                        <div class="ts-empty"></div>
                    </div>
                </div>
                <div class="ts-context-menu" role="menu" data-open="false" hidden></div>
                <div class="ts-shortcuts" data-open="false" role="dialog" aria-modal="true" aria-labelledby="ts-shortcuts-title" hidden>
                    <div class="ts-shortcuts-panel">
                        <div class="ts-shortcuts-head">
                            <h3 class="ts-shortcuts-title" id="ts-shortcuts-title"></h3>
                            <button class="ts-shortcuts-close" type="button" aria-label=""></button>
                        </div>
                        <div class="ts-shortcuts-body"></div>
                    </div>
                </div>
            </div>
        `;

        this.tsRefs = {
            tsShell: this.shadowRoot.querySelector(".ts-shell"),
            tsToolbar: this.shadowRoot.querySelector(".ts-toolbar"),
            tsToolbarMainWrap: this.shadowRoot.querySelector(".ts-toolbar-main-wrap"),
            tsToolbarMain: this.shadowRoot.querySelector(".ts-toolbar-main"),
            tsToolbarResizer: this.shadowRoot.querySelector(".ts-toolbar-resizer"),
            tsSelectionStatus: this.shadowRoot.querySelector(".ts-selection-status"),
            tsSelectionBar: this.shadowRoot.querySelector(".ts-toolbar-selection"),
            tsSelectionCount: this.shadowRoot.querySelector(".ts-selection-count"),
            tsSelectionToggle: this.shadowRoot.querySelector(".ts-selection-toggle"),
            tsSelectionOptions: this.shadowRoot.querySelector(".ts-selection-options"),
            tsOperationStatus: this.shadowRoot.querySelector(".ts-operation-status"),
            tsOperationText: this.shadowRoot.querySelector(".ts-operation-text"),
            tsOperationRetry: this.shadowRoot.querySelector(".ts-operation-retry"),
            tsTitle: this.shadowRoot.querySelector(".ts-title"),
            tsPanelTitle: this.shadowRoot.querySelector(".ts-panel-title"),
            tsProjectToggle: this.shadowRoot.querySelector(".ts-project-toggle"),
            tsProjectMenu: this.shadowRoot.querySelector(".ts-project-menu"),
            tsVersion: this.shadowRoot.querySelector(".ts-version"),
            tsDonate: this.shadowRoot.querySelector(".ts-donate"),
            tsUpdateBadge: this.shadowRoot.querySelector(".ts-update-badge"),
            tsHelpToggle: this.shadowRoot.querySelector(".ts-help-toggle"),
            tsSectionAssets: this.shadowRoot.querySelector(".ts-section-assets"),
            tsSectionWorkflows: this.shadowRoot.querySelector(".ts-section-workflows"),
            tsSearch: this.shadowRoot.querySelector(".ts-search"),
            tsSearchScope: this.shadowRoot.querySelector(".ts-search-scope"),
            tsTypeCluster: this.shadowRoot.querySelector(".ts-type-cluster"),
            tsTypeChips: this.shadowRoot.querySelector(".ts-type-chips"),
            tsRootGroup: this.shadowRoot.querySelector(".ts-root-group"),
            tsRootSelect: this.shadowRoot.querySelector(".ts-root-select"),
            tsSortSelect: this.shadowRoot.querySelector(".ts-sort-select"),
            tsSortDirection: this.shadowRoot.querySelector(".ts-sort-direction"),
            tsModeFlat: this.shadowRoot.querySelector(".ts-mode-flat"),
            tsModeTree: this.shadowRoot.querySelector(".ts-mode-tree"),
            tsShowFilenames: this.shadowRoot.querySelector(".ts-show-filenames"),
            tsIncludeSubfolders: this.shadowRoot.querySelector(".ts-include-subfolders"),
            tsPreviewSize: this.shadowRoot.querySelector(".ts-preview-size"),
            tsViewOptions: this.shadowRoot.querySelector(".ts-view-options"),
            tsViewToggle: this.shadowRoot.querySelector(".ts-view-toggle"),
            tsAutoscan: this.shadowRoot.querySelector(".ts-autoscan"),
            tsAutoscanLabel: this.shadowRoot.querySelector(".ts-autoscan-label"),
            tsRescan: this.shadowRoot.querySelector(".ts-rescan"),
            tsFavoritesToggle: this.shadowRoot.querySelector(".ts-favorites-toggle"),
            tsWorkflowOpenedToggle: this.shadowRoot.querySelector(".ts-workflow-opened-toggle"),
            tsFiltersToggle: this.shadowRoot.querySelector(".ts-filters-toggle"),
            tsFilterPanel: this.shadowRoot.querySelector(".ts-filter-panel"),
            tsFilterDateFrom: this.shadowRoot.querySelector(".ts-filter-date-from"),
            tsFilterDateTo: this.shadowRoot.querySelector(".ts-filter-date-to"),
            tsFilterMinWidth: this.shadowRoot.querySelector(".ts-filter-min-width"),
            tsFilterMaxWidth: this.shadowRoot.querySelector(".ts-filter-max-width"),
            tsFilterMinHeight: this.shadowRoot.querySelector(".ts-filter-min-height"),
            tsFilterMaxHeight: this.shadowRoot.querySelector(".ts-filter-max-height"),
            tsFilterError: this.shadowRoot.querySelector(".ts-filter-error"),
            tsFilterClear: this.shadowRoot.querySelector(".ts-filter-clear"),
            tsFilterLabelDate: this.shadowRoot.querySelector(".ts-filter-label-date"),
            tsFilterLabelWidth: this.shadowRoot.querySelector(".ts-filter-label-width"),
            tsFilterLabelHeight: this.shadowRoot.querySelector(".ts-filter-label-height"),
            tsFilterLabelDuration: this.shadowRoot.querySelector(".ts-filter-label-duration"),
            tsFilterMinDuration: this.shadowRoot.querySelector(".ts-filter-min-duration"),
            tsFilterMaxDuration: this.shadowRoot.querySelector(".ts-filter-max-duration"),
            tsRebuildCache: this.shadowRoot.querySelector(".ts-rebuild-cache"),
            tsCompareSelected: this.shadowRoot.querySelector(".ts-compare-selected"),
            tsDownloadSelected: this.shadowRoot.querySelector(".ts-download-selected"),
            tsExportPrompts: this.shadowRoot.querySelector(".ts-export-prompts"),
            tsCopyPaths: this.shadowRoot.querySelector(".ts-copy-paths"),
            tsDeleteSelected: this.shadowRoot.querySelector(".ts-delete-selected"),
            tsProgress: this.shadowRoot.querySelector(".ts-progress"),
            tsProgressFill: this.shadowRoot.querySelector(".ts-progress-fill"),
            tsProgressCaption: this.shadowRoot.querySelector(".ts-progress-caption"),
            tsHealth: this.shadowRoot.querySelector(".ts-health"),
            tsBody: this.shadowRoot.querySelector(".ts-body"),
            tsTreePanel: this.shadowRoot.querySelector(".ts-tree-panel"),
            tsTreeResizer: this.shadowRoot.querySelector(".ts-tree-resizer"),
            tsGalleryScroll: this.shadowRoot.querySelector(".ts-gallery-scroll"),
            tsGallerySpacer: this.shadowRoot.querySelector(".ts-gallery-spacer"),
            tsGalleryContent: this.shadowRoot.querySelector(".ts-gallery-content"),
            tsPageError: this.shadowRoot.querySelector(".ts-page-error"),
            tsPageErrorText: this.shadowRoot.querySelector(".ts-page-error p"),
            tsPageRetryButton: this.shadowRoot.querySelector(".ts-page-error button"),
            tsEmpty: this.shadowRoot.querySelector(".ts-empty"),
            tsContextMenu: this.shadowRoot.querySelector(".ts-context-menu"),
            tsShortcuts: this.shadowRoot.querySelector(".ts-shortcuts"),
            tsShortcutsTitle: this.shadowRoot.querySelector(".ts-shortcuts-title"),
            tsShortcutsClose: this.shadowRoot.querySelector(".ts-shortcuts-close"),
            tsShortcutsBody: this.shadowRoot.querySelector(".ts-shortcuts-body"),
        };

        this.tsResizeObserver = new ResizeObserver((tsEntries) => {
            const tsEntry = tsEntries?.[0];
            const tsWidth = Math.round(Number(tsEntry?.contentRect?.width || this.tsRefs.tsGalleryScroll.clientWidth || 0));
            const tsHeight = Math.round(Number(tsEntry?.contentRect?.height || this.tsRefs.tsGalleryScroll.clientHeight || 0));
            if (tsWidth === this.tsLastGalleryViewportWidth) {
                // A taller or shorter viewport (toolbar rows appearing, the
                // filter panel opening) changes only WHICH rows are visible.
                if (tsHeight !== this.tsLastGalleryViewportHeight) {
                    this.tsLastGalleryViewportHeight = tsHeight;
                    this.tsHandleGalleryScroll();
                }
                return;
            }
            this.tsLastGalleryViewportHeight = tsHeight;
            // A new column count moves every card: keep the first visible one
            // in place rather than the pixel offset.
            const tsScrollAnchor = this.tsCaptureScrollAnchor();
            this.tsLastGalleryViewportWidth = tsWidth;
            this.tsInvalidateGridMetrics();
            this.tsRestoreScrollAnchor(tsScrollAnchor);
            this.tsScheduleGridRender(true, true);
        });
        this.tsResizeObserver.observe(this.tsRefs.tsGalleryScroll);

        this.tsLastObservedToolbarHeight = 0;
        this.tsToolbarResizeObserver = new ResizeObserver((tsEntries) => {
            if (tsEntries.some(({ target }) => target === this.tsRefs.tsSearchScope)) this.tsApplySearchScopeInset();
            // Don't fire before the persisted scale has been hydrated from
            // settings — otherwise the first observer tick applies the
            // constructor-default scale (1) and the user sees the toolbar
            // snap from full-size to their saved scale a beat later.
            if (!this.tsState.tsSettingsHydrated) {
                return;
            }
            // Width and label changes can fire without changing the toolbar height.
            const tsNaturalHeight = this.tsRefs.tsToolbarMain.scrollHeight || 0;
            if (tsNaturalHeight === this.tsLastObservedToolbarHeight) {
                return;
            }
            this.tsLastObservedToolbarHeight = tsNaturalHeight;
            this.tsApplyToolbarScale();
        });
        this.tsToolbarResizeObserver.observe(this.tsRefs.tsToolbarMain);
        this.tsToolbarResizeObserver.observe(this.tsRefs.tsSearchScope);
    }

    tsInvalidateGridMetrics() {
        this.tsGridMetricsKey = "";
        this.tsGridMetrics = null;
        this.tsLastScrollWindowKey = "";
        this.tsLastGridMarkupKey = "";
    }

    tsScheduleGridRender(tsForce = false, tsInvalidateMetrics = false) {
        if (tsForce) {
            this.tsGridRenderForce = true;
            if (tsInvalidateMetrics) {
                this.tsInvalidateGridMetrics();
            } else {
                this.tsLastGridMarkupKey = "";
            }
        }
        if (this.tsGridRenderFrame) {
            return;
        }
        this.tsGridRenderFrame = window.requestAnimationFrame(() => {
            this.tsGridRenderFrame = 0;
            const tsForceNow = this.tsGridRenderForce;
            this.tsGridRenderForce = false;
            this.tsRenderGrid(tsForceNow);
        });
    }

    tsBindEvents() {
        this.tsRefs.tsSectionAssets.addEventListener("click", () => {
            void this.tsSetSection("assets");
        });
        this.tsRefs.tsSectionWorkflows.addEventListener("click", () => {
            void this.tsSetSection("workflows");
        });
        this.tsRefs.tsSearch.addEventListener("input", (tsEvent) => {
            this.tsState.tsSearch = tsEvent.target.value;
            this.tsSyncSectionSettingsFromActive();
            this.tsQueueSaveUISettings();
            this.tsDebouncedSearch();
        });
        this.tsRefs.tsRootSelect.addEventListener("change", (tsEvent) => {
            this.tsState.tsRootId = tsEvent.target.value || "all";
            this.tsState.tsFolder = "";
            this.tsRenderAssetViewOptions();
            this.tsRememberAssetLocation();
            this.tsQueueSaveUISettings();
            this.tsFetchAssets(true);
        });
        this.tsRefs.tsSortSelect.addEventListener("change", (tsEvent) => {
            this.tsState.tsSortKey = tsEvent.target.value;
            this.tsRenderSortDirection();
            this.tsResizeSelectToCurrent(this.tsRefs.tsSortSelect);
            this.tsSyncSectionSettingsFromActive();
            this.tsQueueSaveUISettings();
            this.tsFetchAssets(true);
        });
        // Two directions, so one click flips it. The two-option dropdown it
        // replaces took two clicks for the same thing.
        this.tsRefs.tsSortDirection.addEventListener("click", () => {
            this.tsState.tsSortDirection = this.tsState.tsSortDirection === "asc" ? "desc" : "asc";
            this.tsSyncSectionSettingsFromActive();
            this.tsRenderSortDirection();
            this.tsQueueSaveUISettings();
            this.tsFetchAssets(true);
        });
        this.tsRefs.tsModeFlat.addEventListener("click", () => this.tsSetMode("flat"));
        this.tsRefs.tsModeTree.addEventListener("click", () => this.tsSetMode("tree"));
        this.tsRefs.tsIncludeSubfolders.addEventListener("click", () => {
            this.tsState.tsAssetIncludeSubfolders = !this.tsState.tsAssetIncludeSubfolders;
            this.tsRenderAssetViewOptions();
            this.tsQueueSaveUISettings();
            this.tsFetchAssets(true);
        });
        this.tsRefs.tsShowFilenames.addEventListener("click", () => {
            const tsAnchor = this.tsCaptureScrollAnchor();
            this.tsState.tsAssetShowFilenames = !this.tsState.tsAssetShowFilenames;
            this.tsRenderAssetViewOptions();
            this.tsInvalidateGridMetrics();
            this.tsRestoreScrollAnchor(tsAnchor);
            this.tsScheduleGridRender(true, true);
            this.tsQueueSaveUISettings();
        });
        this.tsRefs.tsPreviewSize.addEventListener("input", (tsEvent) => {
            const tsScrollAnchor = this.tsCaptureScrollAnchor();
            this.tsState.tsPreviewSize = Number(tsEvent.target.value || tsPreviewSizeRange.default);
            this.tsSyncSectionSettingsFromActive();
            this.tsInvalidateGridMetrics();
            this.tsRestoreScrollAnchor(tsScrollAnchor);
            this.tsScheduleGridRender(true, true);
            this.tsQueueSaveUISettings();
        });
        this.tsRefs.tsAutoscan.addEventListener("click", async () => {
            this.tsState.tsAutoscan = !this.tsState.tsAutoscan;
            this.tsSetToggleState(this.tsRefs.tsAutoscan, Boolean(this.tsState.tsAutoscan));
            this.tsEmitAutoscanChanged();
            this.tsQueueSaveUISettings();
            if (this.tsState.tsAutoscan) {
                await this.tsMaybeBootstrapScan();
            }
        });
        this.tsRefs.tsSearchScope.addEventListener("click", () => {
            this.tsState.tsSearchScope = this.tsState.tsSearchScope === "all" ? "filename" : "all";
            this.tsRenderSearchHint();
            this.tsQueueSaveUISettings();
            if (String(this.tsState.tsSearch || "").trim()) {
                this.tsFetchAssets(true);
            }
        });
        this.tsRefs.tsTypeChips.addEventListener("click", (tsEvent) => this.tsHandleTypeChipClick(tsEvent));
        this.tsRefs.tsFavoritesToggle.addEventListener("click", () => this.tsToggleFavoritesFilter());
        this.tsRefs.tsFiltersToggle.addEventListener("click", () => this.tsToggleFilterPanel());
        this.tsRefs.tsWorkflowOpenedToggle.addEventListener("click", () => this.tsSetWorkflowOpenedOnly(!this.tsWorkflowOpenedOnly));
        this.tsBindFilterInputs();
        this.tsRefs.tsFilterClear.addEventListener("click", () => this.tsClearFilters());
        this.tsRefs.tsRescan.addEventListener("click", () => this.tsRequestRescan());
        this.tsRefs.tsRebuildCache.addEventListener("click", () => {
            this.tsRefs.tsProjectMenu.hidePopover();
            this.tsRequestRebuildCache();
        });
        this.tsRefs.tsProjectMenu.addEventListener("beforetoggle", (tsEvent) => {
            if (tsEvent.newState !== "open") return;
            const tsRect = this.tsRefs.tsProjectToggle.getBoundingClientRect();
            this.tsRefs.tsProjectMenu.style.top = `${tsRect.bottom + 4}px`;
            this.tsRefs.tsProjectMenu.style.right = `${Math.max(4, document.documentElement.clientWidth - tsRect.right)}px`;
        });
        this.tsRefs.tsProjectMenu.querySelector("a").addEventListener("click", () => this.tsRefs.tsProjectMenu.hidePopover());
        for (const [tsOptions, tsToggle] of [
            [this.tsRefs.tsViewOptions, this.tsRefs.tsViewToggle],
            [this.tsRefs.tsSelectionOptions, this.tsRefs.tsSelectionToggle],
        ]) {
            tsOptions.addEventListener("beforetoggle", (tsEvent) => {
                if (tsEvent.newState !== "open") return;
                const tsAnchor = tsToggle.getBoundingClientRect();
                const tsViewport = document.documentElement;
                const tsWidth = Math.min(260, tsViewport.clientWidth - 16);
                const tsLeft = this.dir === "rtl" ? tsAnchor.right - tsWidth : tsAnchor.left;
                const tsBelow = tsViewport.clientHeight - tsAnchor.bottom;
                const tsOpenBelow = tsBelow >= 180 || tsBelow >= tsAnchor.top;
                Object.assign(tsOptions.style, {
                    left: `${Math.max(8, Math.min(tsViewport.clientWidth - tsWidth - 8, tsLeft))}px`,
                    top: tsOpenBelow ? `${tsAnchor.bottom + 4}px` : "auto",
                    bottom: tsOpenBelow ? "auto" : `${tsViewport.clientHeight - tsAnchor.top + 4}px`,
                    maxHeight: `${Math.max(0, (tsOpenBelow ? tsBelow : tsAnchor.top) - 12)}px`,
                });
            });
        }
        this.tsRefs.tsOperationRetry.addEventListener("click", () => this.tsLastActionError?.tsRetry?.());
        this.tsRefs.tsSelectionCount.addEventListener("click", () => {
            this.tsClearSelection();
            this.tsRefs.tsShell.focus({ preventScroll: true });
        });
        this.tsRefs.tsCompareSelected.addEventListener("click", () => this.tsCompareSelected());
        this.tsRefs.tsDownloadSelected.addEventListener("click", () => this.tsDownloadSelected());
        this.tsRefs.tsExportPrompts.addEventListener("click", () => void this.tsExportPrompts(this.tsGetSelectedItems()));
        this.tsRefs.tsCopyPaths.addEventListener("click", () => void this.tsCopyAssetPaths(this.tsGetSelectedItems(), this.tsRefs.tsCopyPaths));
        this.tsRefs.tsDeleteSelected.addEventListener("click", () => {
            if (this.tsRefs.tsSelectionOptions.matches(":popover-open")) this.tsRefs.tsSelectionOptions.hidePopover();
            this.tsDeleteSelected();
        });
        this.tsBindToolbarResizer();
        this.tsRefs.tsGalleryScroll.addEventListener("scroll", () => this.tsHandleGalleryScroll(), { passive: true });
        this.tsRefs.tsPageRetryButton.addEventListener("click", () => {
            if (!this.tsState.tsLoading) void this.tsFetchAssets(false);
        });
        this.tsRefs.tsGalleryScroll.addEventListener("click", (tsEvent) => {
            // Below the last row the click lands on the scroller or the
            // spacer, never on the card layer.
            const tsTarget = tsEvent.target;
            if ((tsTarget === this.tsRefs.tsGalleryScroll || tsTarget === this.tsRefs.tsGallerySpacer)
                && !tsEvent.shiftKey && !tsEvent.ctrlKey && !tsEvent.metaKey) {
                this.tsClearSelection();
            }
        });
        this.tsRefs.tsEmpty.addEventListener("click", (tsEvent) => this.tsHandleEmptyStateClick(tsEvent));
        this.tsRefs.tsGalleryContent.addEventListener("click", (tsEvent) => this.tsHandleGalleryClick(tsEvent));
        this.tsRefs.tsGalleryContent.addEventListener("dblclick", (tsEvent) => this.tsHandleGalleryDoubleClick(tsEvent));
        this.tsRefs.tsGalleryContent.addEventListener("contextmenu", (tsEvent) => this.tsHandleGalleryContextMenu(tsEvent));
        // Delegated, like every other gallery handler: cards are recycled by
        // the virtualized grid, so per-card listeners would be rebound on
        // every scroll tick.
        this.tsRefs.tsGalleryContent.addEventListener("pointerover", (tsEvent) => this.tsHandleGalleryPointerOver(tsEvent));
        this.tsRefs.tsGalleryContent.addEventListener("pointerout", (tsEvent) => this.tsHandleGalleryPointerOut(tsEvent));
        this.tsRefs.tsContextMenu.addEventListener("click", (tsEvent) => this.tsHandleContextMenuClick(tsEvent));
        this.tsRefs.tsShortcutsClose.addEventListener("click", () => this.tsToggleShortcutHelp(false));
        // The "?" key only helps someone who already knows it exists.
        this.tsRefs.tsHelpToggle.addEventListener("click", () => this.tsToggleShortcutHelp());
        this.tsRefs.tsShortcuts.addEventListener("click", (tsEvent) => {
            if (tsEvent.target === this.tsRefs.tsShortcuts) {
                this.tsToggleShortcutHelp(false);
            }
        });
        this.tsRefs.tsGalleryContent.addEventListener(
            "dragstart",
            (tsEvent) => this.tsHandleDragStart(tsEvent),
        );
        this.tsRefs.tsGalleryContent.addEventListener("dragend", () => {
            // The canvas drop bridge clears this fallback only when the drop
            // actually lands on the Comfy canvas. A cancelled drag (Esc, drop
            // outside the canvas) must not leave a stale payload behind: the
            // bridge falls back to it for foreign drops (e.g. an OS file
            // dragged onto the canvas) and would re-insert the previously
            // dragged asset instead of letting ComfyUI handle the drop.
            window.__tsArtiusDraggedAsset = "";
            this.tsMarkDraggedCards([]);
        });
        this.tsRefs.tsTreePanel.addEventListener("click", (tsEvent) => this.tsHandleTreeClick(tsEvent));
        this.tsRefs.tsShell.addEventListener("keydown", (tsEvent) => this.tsHandleKeydown(tsEvent));
        this.tsBindTreeResizer();
        this.tsApplyTreeWidth();
        this.tsBindApiEvents();
    }

    tsBindApiEvents() {
        if (this.tsApiEventsBound) {
            return;
        }
        for (const [tsEventName, tsListener] of this.tsApiEventListeners) {
            api.addEventListener(tsEventName, tsListener);
        }
        this.tsApiEventsBound = true;
    }

    tsUnbindApiEvents() {
        if (!this.tsApiEventsBound) {
            return;
        }
        for (const [tsEventName, tsListener] of this.tsApiEventListeners) {
            api.removeEventListener?.(tsEventName, tsListener);
        }
        this.tsApiEventsBound = false;
    }

    tsReadEventDetail(tsEvent) {
        return tsEvent?.detail || {};
    }

    tsHandleScanEvent(tsEvent, tsShouldRefresh) {
        if (this.tsIsWorkflowSection()) {
            // Disarm the summary here too. A scan the user started while the
            // Workflows tab is open still completes; leaving the flag set would
            // hand its toast to whatever automatic scan finishes next, back on
            // the Assets tab, reporting numbers nobody asked for.
            if (tsShouldRefresh) {
                this.tsPendingScanSummary = false;
            }
            return;
        }
        const tsDetail = this.tsReadEventDetail(tsEvent);
        if (tsDetail.status) {
            this.tsState.tsScanStatus = tsDetail.status;
        }
        this.tsRenderProgress();
        this.tsRenderSelectionButtons();
        if (tsShouldRefresh) {
            this.tsRenderHealth();
            this.tsShowScanSummaryToast(tsDetail.status);
            this.tsInvalidateResponseCache();
            this.tsPendingFullRefresh = true;
            this.tsDebouncedRealtimeRefresh();
        }
    }

    tsHandleHealthEvent(tsEvent) {
        if (this.tsIsWorkflowSection()) {
            this.tsState.tsHealth = [];
            this.tsRenderHealth();
            return;
        }
        const tsDetail = this.tsReadEventDetail(tsEvent);
        this.tsState.tsHealth = Array.isArray(tsDetail.issues) ? tsDetail.issues : [];
        this.tsRenderHealth();
    }

    tsPatchVisibleCard(tsAssetPatch) {
        if (!tsAssetPatch?.id) {
            return false;
        }
        const tsCard = this.tsRefs.tsGalleryContent.querySelector(`[data-card-id="${tsAssetPatch.id}"]`);
        if (!tsCard) {
            return false;
        }
        const tsImage = tsCard.querySelector("img");
        const tsPreviewURL = this.tsResolveCardPreviewURL(tsAssetPatch);
        if (tsImage && tsPreviewURL && tsImage.getAttribute("src") !== tsPreviewURL) {
            tsImage.setAttribute("src", tsPreviewURL);
        }
        if (tsImage && tsAssetPatch.filename) {
            tsImage.setAttribute("alt", String(tsAssetPatch.filename));
        }
        if (tsAssetPatch.filename) {
            tsCard.title = tsAssetPatch.filename;
            tsCard.setAttribute("aria-label", tsAssetPatch.filename);
            const tsCaption = tsCard.querySelector(".ts-card-filename");
            if (tsCaption) tsCaption.textContent = tsAssetPatch.filename;
        }
        if (tsAssetPatch.type === "image" && Boolean(tsCard.querySelector('[data-action="copy"]')) !== tsCanCopyPrompt(tsAssetPatch)) {
            this.tsScheduleGridRender();
        }
        const tsDeleteButton = tsCard.querySelector('[data-action="delete"]');
        if (tsDeleteButton) {
            tsDeleteButton.disabled = !tsAssetPatch.allow_delete;
        }
        // A star set in another browser tab arrives here as an upsert: the
        // backend emits it for exactly that reason.
        if (typeof tsAssetPatch.is_favorite === "boolean") {
            this.tsRefreshCardFavorite(tsAssetPatch.id, tsAssetPatch.is_favorite);
        }
        return true;
    }

    tsResolveCardPreviewURL(tsItem) {
        // The in-memory capture is a data URL of a few hundred KB. It bridges
        // the moment between a capture and its save; once the saved capture
        // is the card's own preview, pasting the data URL into the grid
        // markup on every render is pure weight.
        if (tsItem?.type === "3d" && tsItem.viewer_3d_url && !tsItem.preview_is_3d_capture) {
            const tsCapturedPreviewURL = this.ts3DQueue.tsGetCachedPreviewURL(tsItem.viewer_3d_url, tsItem.file_url);
            if (tsCapturedPreviewURL) {
                return tsCapturedPreviewURL;
            }
        }
        const tsPreviewURL = String(tsItem?.preview_url || "");
        if (!tsPreviewURL) {
            return "";
        }
        return /^https?:\/\//i.test(tsPreviewURL) || tsPreviewURL.startsWith("/api/")
            ? tsPreviewURL
            : tsApiURL(tsPreviewURL);
    }

    tsPatchVisibleThumbnail(tsAssetId, tsPreviewURL, tsAlt = "") {
        if (!tsAssetId || !tsPreviewURL) {
            return false;
        }
        const tsCard = this.tsRefs.tsGalleryContent.querySelector(`[data-card-id="${tsAssetId}"]`);
        if (!tsCard) {
            return false;
        }
        const tsImage = tsCard.querySelector("img");
        if (!tsImage) {
            return false;
        }
        if (tsImage.getAttribute("src") !== tsPreviewURL) {
            tsImage.setAttribute("src", tsPreviewURL);
        }
        if (tsAlt) {
            tsImage.setAttribute("alt", String(tsAlt));
        }
        return true;
    }

    tsApplyPersistedAsset(tsAssetPatch) {
        // Merge an authoritative card returned by the backend into the panel's
        // item list and repaint its visible card.
        if (!tsAssetPatch?.id) {
            return;
        }
        const tsIndex = this.tsItemIndexById.get(tsAssetPatch.id);
        if (tsIndex === undefined || tsIndex < 0) {
            return;
        }
        this.tsState.tsItems[tsIndex] = {
            ...this.tsState.tsItems[tsIndex],
            ...tsAssetPatch,
        };
        this.tsItemsRevision += 1;
        this.tsPatchVisibleCard(this.tsState.tsItems[tsIndex]);
    }

    tsApplyPersisted3DThumbnail(tsAssetPatch) {
        // A rescan may have replaced the file during the save.
        if (this.tsFindItemById(tsAssetPatch.id)?.file_url === tsAssetPatch.file_url) {
            this.tsApplyPersistedAsset(tsAssetPatch);
        }
    }

    tsHandleAssetUpsertEvent(tsEvent) {
        if (this.tsIsWorkflowSection()) {
            return;
        }
        if (this.tsState.tsScanStatus?.running) {
            return;
        }
        this.tsInvalidateResponseCache();
        const tsDetail = this.tsReadEventDetail(tsEvent);
        const tsAssetPatch = tsDetail?.asset;
        if (!tsAssetPatch?.id) {
            return;
        }
        const tsIndex = this.tsItemIndexById.get(tsAssetPatch.id);
        if (tsIndex === undefined || tsIndex < 0) {
            // Targeted generation indexing emits upserts, not scan-complete.
            // Fetch through the active query so new cards honor its filters,
            // sort order and pagination instead of being appended blindly.
            this.tsPendingRefreshIds.add(tsAssetPatch.id);
            this.tsDebouncedRealtimeRefresh();
            return;
        }
        this.tsState.tsItems[tsIndex] = {
            ...this.tsState.tsItems[tsIndex],
            ...tsAssetPatch,
        };
        // The bumped revision makes the next render compare this card's
        // markup again; a card off screen needs nothing more than that.
        this.tsItemsRevision += 1;
        this.tsPatchVisibleCard(this.tsState.tsItems[tsIndex]);
    }

    tsHandleAssetRemoveEvent(tsEvent) {
        if (this.tsIsWorkflowSection()) {
            return;
        }
        // Backend remove events during an active scan would be redundant
        // with the scan's own item churn — let the scan's refresh do the
        // work so we don't compete on revisions.
        if (this.tsState.tsScanStatus?.running) {
            return;
        }
        const tsDetail = this.tsReadEventDetail(tsEvent);
        const tsAssetId = Number(tsDetail?.id || 0);
        if (!tsAssetId) {
            return;
        }
        // Single canonical removal path — folder-count decrement, selection
        // cleanup, anchor reset, cache invalidation, and the
        // empty-page-pagination fallback all live in tsRemoveItemsByIds.
        this.tsRemoveItemsByIds([tsAssetId]);
    }
    tsHydrateText() {
        this.tsRefs.tsPanelTitle.textContent = this.tsT("panel.title", tsProjectSettings.title);
        this.tsRefs.tsProjectToggle.title = this.tsT("menu.project", "Project and maintenance");
        this.tsRefs.tsProjectToggle.setAttribute("aria-label", this.tsRefs.tsProjectToggle.title);
        this.tsRefs.tsDonate.textContent = this.tsT("button.donate", "Donate");
        this.tsRefs.tsDonate.title = this.tsT("tooltip.donate", "Support the project.");
        this.tsRefs.tsUpdateBadge.textContent = this.tsT("badge.newVersion", "New version available");
        this.tsRenderUpdateBadge();
        this.tsRefs.tsSectionAssets.textContent = this.tsT("button.assets", "Assets");
        this.tsRefs.tsSectionWorkflows.textContent = this.tsT("button.workflows", "Workflows");
        this.tsRefs.tsSortDirection.title = this.tsT("tooltip.sortDirection", "Sort direction: click to reverse.");
        this.tsRefs.tsModeFlat.textContent = this.tsT("button.flat", "Flat");
        this.tsRefs.tsModeFlat.title = this.tsT("tooltip.mode.flat", "Switch to the flat feed.");
        this.tsRefs.tsModeTree.textContent = this.tsT("button.tree", "Tree");
        this.tsRefs.tsModeTree.title = this.tsT("tooltip.mode.tree", "Switch to the folder tree.");
        this.tsRefs.tsPreviewSize.title = this.tsT("tooltip.previewSize", "Adjust preview size.");
        this.tsRefs.tsPreviewSize.setAttribute("aria-label", this.tsRefs.tsPreviewSize.title);
        this.tsRefs.tsViewToggle.textContent = this.tsT("button.viewOptions", "View");
        const tsSelectionActions = this.tsT("menu.fileActions", "More file actions");
        this.tsRefs.tsSelectionToggle.setAttribute("aria-label", tsSelectionActions);
        this.tsRefs.tsSelectionToggle.title = tsSelectionActions;
        this.tsRefs.tsAutoscanLabel.textContent = this.tsT("toggle.autoscan", "Autoscan");
        this.tsRefs.tsAutoscan.title = this.tsT("tooltip.autoscan", "Automatically rescan assets when the browser starts or when ComfyUI finishes execution.");
        this.tsRefs.tsRescan.textContent = this.tsT("button.rescan", "Refresh file list");
        this.tsRefs.tsRescan.title = this.tsT("tooltip.rescan", "Look for new files in your library folders.");
        this.tsRefs.tsRebuildCache.textContent = this.tsT("button.rebuildCache", "Rebuild Cache");
        this.tsRefs.tsRebuildCache.title = this.tsT("tooltip.rebuildCache", "Delete the current browser cache and rebuild it from scratch.");
        this.tsRefs.tsDeleteSelected.textContent = this.tsT("button.deleteSelected", "Delete Selected");
        this.tsRefs.tsDeleteSelected.title = this.tsT("tooltip.deleteSelected", "Delete selected assets from allowed roots.");
        this.tsRefs.tsDownloadSelected.title = this.tsT("tooltip.downloadSelected", "Download the selected files. Several files are packed into one ZIP archive.");
        this.tsRefs.tsCopyPaths.title = this.tsT("tooltip.copyPaths", "Copy the full paths of the selected files, one per line, on the computer running ComfyUI.");
        this.tsRefs.tsExportPrompts.title = this.tsT("tooltip.exportPrompts", "Save the prompts of the selected images as text files named after them. Several prompts are packed into one ZIP archive.");
        this.tsRenderSelectionButtons();
        this.tsRefs.tsToolbarResizer.title = this.tsT("tooltip.toolbarResize", "Drag to resize the toolbar.");
        this.tsRefs.tsGalleryContent.setAttribute("aria-label", this.tsT("aria.gallery", "Asset grid"));
        this.tsRefs.tsPageErrorText.textContent = this.tsT("status.pageFailed", "Could not load the next files.");
        this.tsRefs.tsPageRetryButton.textContent = this.tsT("empty.retryAction", "Try again");
        this.tsRefs.tsSortSelect.setAttribute("aria-label", this.tsT("aria.sort", "Sort assets"));
        this.tsRenderSearchHint();
        this.tsRefs.tsFavoritesToggle.textContent = this.tsT("button.favorites", "Favorites");
        this.tsRefs.tsFavoritesToggle.title = this.tsT("tooltip.favorites", "Show only assets you starred.");
        this.tsRefs.tsFiltersToggle.title = this.tsT("tooltip.filters", "Filter assets by date, resolution and duration.");
        this.tsRefs.tsFilterLabelDate.textContent = this.tsT("filter.date", "Date");
        this.tsRefs.tsFilterLabelWidth.textContent = this.tsT("filter.width", "Width");
        this.tsRefs.tsFilterLabelHeight.textContent = this.tsT("filter.height", "Height");
        this.tsRefs.tsFilterLabelDuration.textContent = this.tsT("filter.duration", "Duration (s)");
        this.tsRefs.tsFilterClear.textContent = this.tsT("filter.clear", "Reset ranges");
        this.tsRefs.tsFilterDateFrom.title = this.tsT("filter.dateFrom", "From");
        this.tsRefs.tsFilterDateTo.title = this.tsT("filter.dateTo", "To");
        this.tsRefs.tsFilterMinWidth.placeholder = this.tsT("filter.min", "min");
        this.tsRefs.tsFilterMaxWidth.placeholder = this.tsT("filter.max", "max");
        this.tsRefs.tsFilterMinHeight.placeholder = this.tsT("filter.min", "min");
        this.tsRefs.tsFilterMaxHeight.placeholder = this.tsT("filter.max", "max");
        this.tsRefs.tsFilterMinDuration.placeholder = this.tsT("filter.min", "min");
        this.tsRefs.tsFilterMaxDuration.placeholder = this.tsT("filter.max", "max");
        const tsRangeLabel = this.tsT("aria.filterRange", "{field}, {bound}");
        for (const [tsFrom, tsTo, tsType] of tsFilterPairs) {
            const tsField = { date: this.tsRefs.tsFilterLabelDate, width: this.tsRefs.tsFilterLabelWidth,
                height: this.tsRefs.tsFilterLabelHeight, duration: this.tsRefs.tsFilterLabelDuration }[tsType].textContent;
            this.tsRefs[tsFrom].setAttribute("aria-label", tsRangeLabel.replace("{field}", tsField).replace("{bound}", this.tsT("filter.dateFrom", "From")));
            this.tsRefs[tsTo].setAttribute("aria-label", tsRangeLabel.replace("{field}", tsField).replace("{bound}", this.tsT("filter.dateTo", "To")));
        }
        this.tsRefs.tsShortcutsTitle.textContent = this.tsT("shortcuts.title", "Keyboard shortcuts");
        this.tsRefs.tsHelpToggle.title = this.tsT("tooltip.help", "Keyboard shortcuts (?)");
        this.tsRefs.tsHelpToggle.setAttribute("aria-label", this.tsT("tooltip.help", "Keyboard shortcuts (?)"));
        this.tsRefs.tsShortcutsClose.textContent = "×";
        this.tsRefs.tsShortcutsClose.setAttribute("aria-label", this.tsT("button.close", "Close"));
        this.tsApplyToolbarScale();
        this.tsRenderSectionButtons();
        this.tsRenderToolbarForSection();
        this.tsRenderTypeChips();
        this.tsRenderSortOptions();
        // Both render translated option labels ("All Folders", "Desc") that are
        // otherwise only refreshed by a fetch, so a live language switch would
        // leave them in the previous language.
        this.tsRenderRootOptions();
        this.tsRenderSortDirection();
        this.tsViewer?.tsSetLocale(this.tsState.tsLocale, this.lang);
        this.tsRenderActionFeedback();
    }

    tsApplySearchScopeInset() {
        // The toggle is absolutely positioned inside the search field, so the
        // field must reserve its width as padding or typed text slides under
        // it. The label is localized (and hidden entirely in the Workflows
        // section), so the reservation is measured rather than hard-coded.
        const tsCluster = this.tsRefs.tsSearchScope?.parentElement;
        if (!tsCluster) {
            return;
        }
        const tsHidden = this.tsRefs.tsSearchScope.hidden;
        const tsWidth = tsHidden ? 0 : Math.round(this.tsRefs.tsSearchScope.offsetWidth || 0);
        tsCluster.style.setProperty("--ts-search-scope-inset", `${tsWidth ? tsWidth + 8 : 0}px`);
    }

    tsRenderSectionButtons() {
        this.tsSetToggleState(this.tsRefs.tsSectionAssets, this.tsState.tsSection === "assets");
        this.tsSetToggleState(this.tsRefs.tsSectionWorkflows, this.tsState.tsSection === "workflows");
        this.tsRefs.tsSectionAssets.title = this.tsT("tooltip.section.assets", "Browse indexed assets.");
        const tsWorkflowHint = this.tsT("tooltip.section.workflows", "Workflows are saved setups for generating content in ComfyUI.");
        this.tsRefs.tsSectionWorkflows.title = tsWorkflowHint;
        this.tsRefs.tsSectionWorkflows.setAttribute("aria-description", tsWorkflowHint);
    }

    tsRenderToolbarForSection() {
        const tsWorkflowSection = this.tsIsWorkflowSection();
        this.tsRefs.tsShell?.setAttribute?.("data-section", this.tsState.tsSection);
        const tsWorkflowHiddenDisplay = tsWorkflowSection ? "none" : "";
        this.tsRenderSearchHint();
        this.tsRefs.tsSearch.value = String(this.tsState.tsSearch || "");
        this.tsRefs.tsRootSelect.title = this.tsT("tooltip.root", "Choose a root folder.");
        this.tsRefs.tsTypeCluster.hidden = tsWorkflowSection;
        this.tsRefs.tsRootGroup.hidden = tsWorkflowSection;
        this.tsRefs.tsRootSelect.hidden = tsWorkflowSection;
        this.tsRefs.tsAutoscan.hidden = tsWorkflowSection;
        this.tsRefs.tsRescan.hidden = tsWorkflowSection;
        this.tsRefs.tsRebuildCache.hidden = tsWorkflowSection;
        this.tsRefs.tsCompareSelected.hidden = tsWorkflowSection;
        this.tsRefs.tsDownloadSelected.hidden = tsWorkflowSection;
        this.tsRefs.tsExportPrompts.hidden = tsWorkflowSection;
        this.tsRefs.tsCopyPaths.hidden = tsWorkflowSection;
        this.tsRefs.tsDeleteSelected.hidden = tsWorkflowSection;
        this.tsRefs.tsSearchScope.hidden = tsWorkflowSection;
        this.tsRefs.tsSearchScope.style.display = tsWorkflowHiddenDisplay;
        this.tsApplySearchScopeInset();
        this.tsRenderFavoritesToggle();
        this.tsRenderAssetViewOptions();
        this.tsRenderFilterPanel();
        this.tsRenderWorkflowOpenedToggle();
        this.tsRefs.tsTypeCluster.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsRootGroup.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsRootSelect.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsAutoscan.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsRescan.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsRebuildCache.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsCompareSelected.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsDownloadSelected.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsExportPrompts.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsCopyPaths.style.display = tsWorkflowHiddenDisplay;
        this.tsRefs.tsDeleteSelected.style.display = tsWorkflowHiddenDisplay;
        // Section changes keep the same density and let layout size itself.
        if (this.tsLastRenderedToolbarSection !== tsWorkflowSection) {
            this.tsLastRenderedToolbarSection = tsWorkflowSection;
            this.tsLastObservedToolbarHeight = 0;
            this.tsApplyToolbarScale();
        }
    }

    // The field says what it searches: with the Prompt scope on, "filename
    // only" was simply wrong.
    tsRenderSearchHint() {
        const tsWorkflowSection = this.tsIsWorkflowSection();
        const tsPromptScope = !tsWorkflowSection && this.tsState.tsSearchScope === "all";
        this.tsRefs.tsSearchScope.firstElementChild.textContent = tsPromptScope
            ? this.tsT("button.searchPrompts", "Name and text") : this.tsT("button.searchFilename", "Filename");
        this.tsRefs.tsSearchScope.title = this.tsT("tooltip.searchPrompts", "Toggle between filenames only and filenames, prompts and model names.");
        this.tsSetToggleState(this.tsRefs.tsSearchScope, tsPromptScope);
        this.tsApplySearchScopeInset();
        this.tsRefs.tsSearch.placeholder = tsWorkflowSection
            ? this.tsT("placeholder.search.workflows", "Search workflow filename...")
            : tsPromptScope
                ? this.tsT("placeholder.searchAll", "Search filenames, prompts, models...")
                : this.tsT("placeholder.search", "Search filename...");
        this.tsRefs.tsSearch.title = tsWorkflowSection
            ? this.tsT("tooltip.search.workflows", "Search workflows by filename only.")
            : tsPromptScope
                ? this.tsT("tooltip.searchAll", "Search filenames, prompts and model names.")
                : this.tsT("tooltip.search", "Search assets by filename only.");
        this.tsRefs.tsSearch.setAttribute("aria-label", tsWorkflowSection ? this.tsRefs.tsSearch.title : this.tsT("aria.search", "Search assets"));
    }

    tsRenderSortOptions() {
        const tsIsWorkflow = this.tsIsWorkflowSection();
        const tsFilenameLabel = tsIsWorkflow
            ? this.tsT("sort.filename.workflow", "Names")
            : this.tsT("sort.filename", "Filename");
        const tsOptions = tsIsWorkflow
            ? [
                ["created_at", this.tsT("sort.created_at", "Date")],
                ["filename", tsFilenameLabel],
                ["folder_path", this.tsT("sort.folder_path.workflow", "Category")],
            ]
            : [
                ["created_at", this.tsT("sort.created_at", "Date")],
                ["mtime", this.tsT("sort.mtime", "Date modified")],
                ["filename", tsFilenameLabel],
                ["size_bytes", this.tsT("sort.size_bytes", "Size")],
            ];
        if (!tsOptions.some(([tsValue]) => tsValue === this.tsState.tsSortKey)) {
            this.tsState.tsSortKey = "created_at";
        }
        this.tsRefs.tsSortSelect.innerHTML = tsOptions
            .map(([tsValue, tsLabel]) => `<option value="${this.tsEscapeAttribute(tsValue)}">${this.tsEscapeHTML(tsLabel)}</option>`)
            .join("");
        this.tsRefs.tsSortSelect.value = this.tsState.tsSortKey;
        this.tsResizeSelectToCurrent(this.tsRefs.tsSortSelect);
    }

    tsResizeSelectToCurrent(tsSelect) {
        const tsCurrentOption = tsSelect?.selectedOptions?.[0];
        if (!tsCurrentOption) {
            return;
        }
        if (!this.tsTextMeasureCanvas) {
            this.tsTextMeasureCanvas = document.createElement("canvas");
        }
        const tsCtx = this.tsTextMeasureCanvas.getContext("2d");
        const tsComputed = window.getComputedStyle(tsSelect);
        tsCtx.font = `${tsComputed.fontWeight} ${tsComputed.fontSize} ${tsComputed.fontFamily}`;
        const tsTextWidth = tsCtx.measureText(tsCurrentOption.textContent || "").width;
        // 10px left padding + 20px right padding (arrow zone) + 2px breathing room
        tsSelect.style.width = `${Math.ceil(tsTextWidth + 32)}px`;
    }

    tsRenderTypeChips() {
        // Rebuilt only when a label changes (locale); a toggle just flips the
        // chip's state, so the button under the pointer or the keyboard focus
        // is never replaced. One delegated listener serves them all
        // (tsHandleTypeChipClick) instead of a new set per render.
        const tsChipKey = tsTypeOrder.map((tsType) => this.tsT(`type.${tsType}`, tsType)).join("|");
        if (this.tsLastTypeChipKey !== tsChipKey) {
            this.tsLastTypeChipKey = tsChipKey;
            this.tsRefs.tsTypeChips.innerHTML = tsTypeOrder
                .map((tsType) => `
                    <button
                        class="ts-chip"
                        type="button"
                        data-type="${tsType}"
                        title="${this.tsEscapeAttribute(this.tsT(`tooltip.type.${tsType}`, `Toggle ${tsType}`))}"
                    >${this.tsEscapeHTML(this.tsT(`type.${tsType}`, tsType))}</button>
                `)
                .join("");
            this.tsSyncToolbarPreferences();
        }
        this.tsRefs.tsTypeChips.querySelectorAll("[data-type]").forEach((tsButton) => {
            const tsActive = String(this.tsState.tsTypes.has(tsButton.dataset.type));
            tsButton.dataset.active = tsActive;
            tsButton.setAttribute("aria-pressed", tsActive);
        });
    }

    tsSyncToolbarPreferences() {
        if (!this.tsRefs) return;
        tsApplyToolbarPreferences(this.shadowRoot);
        this.tsSyncToolbarMenus((this.tsMountPoint || this.parentElement || this).clientWidth);
    }

    tsHandleTypeChipClick(tsEvent) {
        const tsButton = tsEvent.target.closest("[data-type]");
        if (!tsButton) {
            return;
        }
        const tsType = tsButton.dataset.type;
        if (this.tsState.tsTypes.has(tsType)) {
            this.tsState.tsTypes.delete(tsType);
        } else {
            this.tsState.tsTypes.add(tsType);
        }
        this.tsRenderTypeChips();
        this.tsQueueSaveUISettings();
        this.tsDebouncedFilterRefresh();
    }

    tsBindFilterInputs() {
        for (const [tsFrom, tsTo, tsKind] of tsFilterPairs) {
            for (const tsField of [tsFrom, tsTo]) {
                const tsInput = this.tsRefs[tsField];
                tsInput.addEventListener(tsKind === "date" ? "change" : "input", () => {
                    this.tsFilterDraft ??= {};
                    const tsNumber = Math.max(0, Number(tsInput.value) || 0);
                    this.tsFilterDraft[tsField] = tsKind === "date"
                        ? tsInput.value
                        : (tsKind === "duration" ? tsNumber : Math.floor(tsNumber));
                    this.tsDebouncedFilterInputRefresh();
                });
            }
        }
    }

    tsValidateFilterRanges() {
        const tsMessages = [];
        for (const [tsFrom, tsTo, tsKind] of tsFilterPairs) {
            const tsMin = this.tsFilterDraft?.[tsFrom] ?? this.tsState[tsFrom];
            const tsMax = this.tsFilterDraft?.[tsTo] ?? this.tsState[tsTo];
            const tsInvalid = Boolean(tsMin && tsMax && tsMin > tsMax);
            for (const tsField of [tsFrom, tsTo]) {
                const tsInput = this.tsRefs[tsField];
                if (tsInvalid) {
                    tsInput.setAttribute("aria-invalid", "true");
                    tsInput.setAttribute("aria-describedby", "ts-filter-error");
                } else {
                    tsInput.removeAttribute("aria-invalid");
                    tsInput.removeAttribute("aria-describedby");
                }
            }
            if (tsInvalid) {
                const tsMessagesByKind = {
                    date: this.tsT("filter.invalidDate", "The start date is later than the end date."),
                    width: this.tsT("filter.invalidWidth", "Minimum width exceeds maximum width."),
                    height: this.tsT("filter.invalidHeight", "Minimum height exceeds maximum height."),
                    duration: this.tsT("filter.invalidDuration", "Minimum duration exceeds maximum duration."),
                };
                tsMessages.push(tsMessagesByKind[tsKind]);
            }
        }
        const tsMessage = tsMessages.join(" ");
        if (this.tsRefs.tsFilterError.textContent !== tsMessage) this.tsRefs.tsFilterError.textContent = tsMessage;
        return !tsMessages.length;
    }

    tsApplyFilterDraft() {
        if (!this.tsFilterDraft || !this.tsValidateFilterRanges()) return;
        Object.assign(this.tsState, this.tsFilterDraft);
        this.tsFilterDraft = null;
        this.tsRenderFiltersToggle();
        this.tsQueueSaveUISettings();
        if (!this.tsIsWorkflowSection()) this.tsFetchAssets(true);
    }

    tsHasActiveFilters() {
        return this.tsActiveFilterCount() > 0;
    }

    tsActiveFilterCount() {
        return tsFilterPairs.filter(([tsFrom, tsTo]) => this.tsState[tsFrom] || this.tsState[tsTo]).length;
    }

    tsBuildActiveFilters() {
        // Filters apply to indexed assets only; the frontend-only Workflows tab
        // ignores them.
        if (this.tsIsWorkflowSection()) {
            return null;
        }
        return {
            dateFrom: this.tsState.tsFilterDateFrom,
            dateTo: this.tsState.tsFilterDateTo,
            minWidth: this.tsState.tsFilterMinWidth,
            maxWidth: this.tsState.tsFilterMaxWidth,
            minHeight: this.tsState.tsFilterMinHeight,
            maxHeight: this.tsState.tsFilterMaxHeight,
            minDuration: this.tsState.tsFilterMinDuration,
            maxDuration: this.tsState.tsFilterMaxDuration,
        };
    }

    tsSyncFilterInputs() {
        for (const [tsFrom, tsTo] of tsFilterPairs) {
            for (const tsField of [tsFrom, tsTo]) {
                const tsValue = String((this.tsFilterDraft?.[tsField] ?? this.tsState[tsField]) || "");
                if (this.tsRefs[tsField].value !== tsValue) this.tsRefs[tsField].value = tsValue;
            }
        }
        this.tsValidateFilterRanges();
        this.tsRenderFiltersToggle();
    }

    // Two different facts used to share one highlight: "the filter row is
    // open" and "filters are narrowing the grid". The first is the button's
    // pressed state; the second is a count, so a closed row with active filters
    // still says so.
    tsRenderFiltersToggle() {
        this.tsSetToggleState(this.tsRefs.tsFiltersToggle, Boolean(this.tsState.tsFiltersOpen));
        const tsCount = this.tsActiveFilterCount();
        this.tsRefs.tsFiltersToggle.dataset.filtered = String(tsCount > 0);
        const tsLabel = this.tsT("button.filters", "Filters");
        this.tsRefs.tsFiltersToggle.textContent = tsCount ? `${tsLabel} · ${tsCount}` : tsLabel;
        this.tsRefs.tsFiltersToggle.title = tsCount
            ? this.tsBuildFilterContext().join(" · ")
            : this.tsT("tooltip.filters", "Filter assets by date, resolution and duration.");
    }

    tsSetToggleState(tsButton, tsActive) {
        if (!tsButton) {
            return;
        }
        const tsValue = String(Boolean(tsActive));
        tsButton.dataset.active = tsValue;
        tsButton.setAttribute("aria-pressed", tsValue);
    }

    tsToggleFilterPanel(tsForce = undefined) {
        const tsNextOpen = typeof tsForce === "boolean" ? tsForce : !this.tsState.tsFiltersOpen;
        this.tsState.tsFiltersOpen = tsNextOpen;
        this.tsRenderFilterPanel();
        // The filter row changes the toolbar's natural height, so re-measure.
        this.tsLastObservedToolbarHeight = 0;
        this.tsApplyToolbarScale();
    }

    tsRenderFilterPanel() {
        const tsWorkflowSection = this.tsIsWorkflowSection();
        const tsShouldShow = !tsWorkflowSection && this.tsState.tsFiltersOpen;
        this.tsRefs.tsFilterPanel.hidden = !tsShouldShow;
        this.tsRefs.tsFilterPanel.dataset.open = String(tsShouldShow);
        this.tsRefs.tsFiltersToggle.hidden = tsWorkflowSection;
        this.tsRefs.tsFiltersToggle.style.display = tsWorkflowSection ? "none" : "";
        this.tsRenderFiltersToggle();
        if (tsShouldShow) {
            this.tsSyncFilterInputs();
        }
    }

    tsRenderFavoritesToggle() {
        const tsWorkflowSection = this.tsIsWorkflowSection();
        this.tsRefs.tsFavoritesToggle.hidden = tsWorkflowSection;
        this.tsRefs.tsFavoritesToggle.style.display = tsWorkflowSection ? "none" : "";
        this.tsSetToggleState(this.tsRefs.tsFavoritesToggle, Boolean(this.tsState.tsFavoritesOnly));
    }

    tsToggleFavoritesFilter() {
        this.tsState.tsFavoritesOnly = !this.tsState.tsFavoritesOnly;
        this.tsRenderFavoritesToggle();
        this.tsQueueSaveUISettings();
        this.tsDebouncedFilterRefresh();
    }

    async tsToggleAssetFavorite(tsAssetId, tsViewerAsset = null) {
        this.tsClearActionFeedback();
        const tsAsset = this.tsFindItemById(Number(tsAssetId)) || tsViewerAsset;
        if (!tsAsset || this.tsFavoritesPending.has(tsAsset.id)) {
            return;
        }
        const tsNextFavorite = !tsAsset.is_favorite;
        // Optimistic: the star flips immediately, and the authoritative card
        // from the response (or the asset-upsert event) replaces it. On failure
        // the local flag is rolled back so the UI never lies.
        tsAsset.is_favorite = tsNextFavorite;
        this.tsFavoritesPending.add(tsAsset.id);
        this.tsRefreshCardFavorite(tsAsset.id, tsNextFavorite);
        try {
            const tsPayload = await tsSetAssetFavorite(tsAsset.id, tsNextFavorite);
            const tsUpdatedAsset = tsPayload?.asset;
            if (tsUpdatedAsset?.id) {
                this.tsApplyPersistedAsset(tsUpdatedAsset);
                this.tsRefreshCardFavorite(tsAsset.id, tsUpdatedAsset.is_favorite ?? tsNextFavorite);
            }
            this.tsInvalidateResponseCache();
            if (this.tsState.tsFavoritesOnly && !tsNextFavorite) {
                // The card no longer belongs in a favorites-only listing.
                this.tsRemoveItemsByIds([tsAsset.id]);
            }
        } catch (tsError) {
            const tsCurrent = this.tsFindItemById(tsAsset.id) || tsAsset;
            tsCurrent.is_favorite = !tsNextFavorite;
            this.tsRefreshCardFavorite(tsAsset.id, !tsNextFavorite);
            this.tsReportActionFailure(this.tsT("toast.favoriteFailed", "Could not update favorite"), tsError);
        } finally {
            this.tsFavoritesPending.delete(tsAsset.id);
        }
    }

    tsRefreshCardFavorite(tsAssetId, tsIsFavorite) {
        this.tsViewer?.tsSyncFavorite?.(tsAssetId, tsIsFavorite);
        const tsCard = this.tsRefs.tsGalleryContent.querySelector(`[data-card-id="${tsAssetId}"]`);
        const tsButton = tsCard?.querySelector('[data-action="favorite"]');
        if (!tsButton) {
            return;
        }
        const tsLabel = tsIsFavorite
            ? this.tsT("button.unfavorite", "Remove from favorites")
            : this.tsT("button.favorite", "Add to favorites");
        tsButton.dataset.favorite = String(Boolean(tsIsFavorite));
        tsButton.setAttribute("aria-pressed", String(Boolean(tsIsFavorite)));
        tsButton.title = tsLabel;
        tsButton.setAttribute("aria-label", tsLabel);
    }

    tsClearFilters() {
        this.tsFilterDraft = null;
        this.tsState.tsFilterDateFrom = "";
        this.tsState.tsFilterDateTo = "";
        this.tsState.tsFilterMinWidth = 0;
        this.tsState.tsFilterMaxWidth = 0;
        this.tsState.tsFilterMinHeight = 0;
        this.tsState.tsFilterMaxHeight = 0;
        this.tsState.tsFilterMinDuration = 0;
        this.tsState.tsFilterMaxDuration = 0;
        this.tsSyncFilterInputs();
        this.tsQueueSaveUISettings();
        this.tsFetchAssets(true);
    }

    tsSetMode(tsMode) {
        this.tsState.tsMode = tsMode;
        if (this.tsIsWorkflowSection()) {
            this.tsState.tsFolder = tsMode === "tree" ? (this.tsWorkflowSelectedFolder || "") : "";
        } else {
            this.tsState.tsFolder = tsMode === "tree" ? (this.tsLastAssetFolder || "") : "";
        }
        this.tsRememberAssetLocation();
        this.tsSyncSectionSettingsFromActive();
        this.tsRenderModeButtons();
        this.tsQueueSaveUISettings();
        this.tsFetchAssets(true);
    }

    async tsSetSection(tsSection) {
        if (!tsIsBrowserSection(tsSection) || this.tsState.tsSection === tsSection) {
            return;
        }
        this.tsClearActionFeedback();
        this.tsSyncSectionSettingsFromActive();
        if (!this.tsIsWorkflowSection()) {
            this.tsRememberAssetLocation();
        }
        this.tsSectionScrollTop[this.tsState.tsSection] = Number(this.tsRefs?.tsGalleryScroll?.scrollTop || 0);
        this.tsState.tsSection = tsSection;
        if (tsSection === "workflows") {
            this.tsState.tsRootId = "workflows";
            this.tsState.tsFolder = this.tsState.tsMode === "tree" ? (this.tsWorkflowSelectedFolder || "") : "";
        } else {
            this.tsState.tsRootId = this.tsLastAssetRootId || tsPanelSettings.defaultRootId || "all";
            this.tsState.tsFolder = this.tsState.tsMode === "tree" ? (this.tsLastAssetFolder || "") : "";
        }
        this.tsState.tsSelection.clear();
        this.tsCompareFromSearch.clear();
        this.tsState.tsLastSelectedIndex = -1;
        if (tsSection === "workflows") {
            this.tsWorkflowLibraryLoaded = false;
        }
        this.tsApplySectionSettings();
        this.tsWatchWorkflowTabs();
        this.tsQueueSaveUISettings();
        this.tsRenderSectionButtons();
        this.tsRenderToolbarForSection();
        this.tsRenderSortOptions();
        await this.tsFetchAssets(true);
        // The fetch has already rendered the new section's cards; the grid is
        // re-measured once for its preview size. Clearing the markup here used
        // to cost a visible blank frame between the two sections.
        const tsSavedScrollTop = tsPref("Scroll") ? Number(this.tsSectionScrollTop[tsSection] || 0) : 0;
        if (tsSavedScrollTop > 0 && this.tsRefs?.tsGalleryScroll) {
            const tsMetrics = this.tsGetGridMetrics();
            const tsRows = Math.ceil(this.tsState.tsItems.length / Math.max(1, tsMetrics.tsColumns));
            this.tsRefs.tsGallerySpacer.style.height = `${tsMetrics.tsPaddingTop + tsMetrics.tsPaddingBottom + tsRows * tsMetrics.tsRowHeight}px`;
            this.tsRefs.tsGalleryScroll.scrollTop = tsSavedScrollTop;
        }
        this.tsLastScrollWindowKey = "";
        this.tsScheduleGridRender(true, true);
        this.tsHandleGalleryScroll();
    }

    async tsRequestRescan(tsOverridePayload = undefined) {
        this.tsClearActionFeedback();
        if (this.tsState.tsScanStatus?.running) {
            return;
        }
        // With "All Folders" selected an empty payload asks the backend to
        // scan every configured root (output, input, custom) — matching the
        // button tooltip. Automatic rescans (bootstrap, post-execution)
        // still pass an explicit { root_id: "output" } override.
        const tsPayload = tsOverridePayload || (this.tsState.tsRootId !== "all" ? { root_id: this.tsState.tsRootId } : {});
        // Only a scan the user asked for reports its result in a toast; the
        // automatic post-generation rescans pass an override payload.
        this.tsPendingScanSummary = tsOverridePayload === undefined;
        this.tsState.tsScanStatus = {
            running: true,
            phase: "count",
            scanned: 0,
            changed: 0,
            total_candidates: 0,
            processed_candidates: 0,
            total_files: 0,
            deleted: 0,
            progress_percent: 0,
            progress_message: this.tsT("status.requestingScan", "Starting scan..."),
            started_at: Date.now() / 1000,
            completed_at: null,
            error: null,
        };
        this.tsRenderProgress();
        try {
            this.tsRefs.tsRescan.disabled = true;
            await tsPostJSON(`${tsRouteBase}/rescan`, tsPayload);
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser rescan failed", tsError);
            this.tsReportActionFailure(this.tsT("toast.rescanFailed", "Rescan failed"), tsError);
            this.tsPendingScanSummary = false;
            // The optimistic local status above never gets corrected by
            // tsab:index-* events when the POST itself failed (no scan
            // started), so drop it here or Rescan/Rebuild stay disabled.
            this.tsState.tsScanStatus = null;
            this.tsRenderProgress();
        } finally {
            this.tsRenderSelectionButtons();
        }
    }

    async tsRequestRebuildCache() {
        this.tsClearActionFeedback();
        if (this.tsIsWorkflowSection()) {
            return;
        }
        if (this.tsState.tsScanStatus?.running) {
            return;
        }
        const tsConfirmed = window.confirm(
            this.tsT(
                "confirm.rebuildCache",
                "Rebuild the browser cache from scratch? This will clear the current cache and start a full rescan.",
            ),
        );
        if (!tsConfirmed) {
            return;
        }
        this.tsPendingScanSummary = true;
        this.tsState.tsScanStatus = {
            running: true,
            phase: "count",
            scanned: 0,
            changed: 0,
            total_candidates: 0,
            processed_candidates: 0,
            total_files: 0,
            deleted: 0,
            progress_percent: 0,
            progress_message: this.tsT("status.requestingRebuild", "Rebuilding cache..."),
            started_at: Date.now() / 1000,
            completed_at: null,
            error: null,
        };
        this.tsState.tsItems = [];
        this.tsState.tsSelection.clear();
        this.tsState.tsLastSelectedIndex = -1;
        this.tsState.tsHasMore = false;
        this.tsState.tsNextCursor = null;
        this.tsState.tsFolders = [];
        this.tsInvalidateResponseCache();
        this.ts3DQueue.tsClear();
        this.tsRefs.tsGalleryScroll.scrollTop = 0;
        this.tsItemsRevision += 1;
        this.tsFoldersRevision += 1;
        this.tsInvalidateGridMetrics();
        this.tsRebuildItemIndex();
        this.tsRenderAll();
        let tsRebuildStarted = false;
        try {
            this.tsRefs.tsRebuildCache.disabled = true;
            await tsPostJSON(`${tsRouteBase}/rebuild_cache`, {});
            tsRebuildStarted = true;
            await this.tsFetchAssets(true);
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser rebuild cache failed", tsError);
            this.tsReportActionFailure(this.tsT("toast.rebuildFailed", "Rebuild cache failed"), tsError);
            this.tsPendingScanSummary = false;
            if (!tsRebuildStarted) {
                // POST failed — no scan is running server-side, so no
                // tsab:index-* event will clear the optimistic status.
                this.tsState.tsScanStatus = null;
                this.tsRenderProgress();
            }
        } finally {
            this.tsRenderSelectionButtons();
        }
    }

    async tsMaybeBootstrapScan() {
        if (this.tsIsWorkflowSection()) {
            return;
        }
        if (!this.tsState.tsAutoscan) {
            return;
        }
        if (this.tsBootstrapScanRequested) {
            return;
        }
        const tsStatus = this.tsState.tsScanStatus;
        if (!(this.tsState.tsItems.length === 0 && !tsStatus?.running && !tsStatus?.started_at)) {
            return;
        }
        this.tsBootstrapScanRequested = true;
        await this.tsRequestRescan({ root_id: "output" });
    }

    tsBuildSearchParams(tsCursorAfter, tsOverrides = {}) {
        return tsBuildAssetSearchParams({
            cursorAfter: tsCursorAfter,
            defaultLimit: tsDefaultLimit,
            view: this.tsState.tsMode,
            sortKey: this.tsState.tsSortKey,
            sortDirection: this.tsState.tsSortDirection,
            search: this.tsState.tsSearch,
            rootId: this.tsState.tsRootId,
            types: [...this.tsState.tsTypes],
            folder: this.tsState.tsFolder,
            includeSubfolders: this.tsState.tsAssetIncludeSubfolders,
            filters: this.tsBuildActiveFilters(),
            searchScope: this.tsIsWorkflowSection() ? "filename" : this.tsState.tsSearchScope,
            favoritesOnly: !this.tsIsWorkflowSection() && Boolean(this.tsState.tsFavoritesOnly),
            overrides: tsOverrides,
        });
    }

    tsBuildRequestPath(tsCursorAfter, tsOverrides = {}) {
        const tsParams = this.tsBuildSearchParams(tsCursorAfter, tsOverrides);
        return `${tsRouteBase}/search?${tsParams.toString()}`;
    }

    // A refresh of the SAME query - an autoscan finishing after a generation,
    // the sidebar coming back, a rescan - must not throw the user back to the
    // top of the grid, drop their selection or forget the pages they scrolled
    // through. Each request stays within the route's page-size limit.
    tsResolvePreservedFetchLimit() {
        const tsLoaded = this.tsState.tsItems.length;
        return Math.max(tsDefaultLimit, Math.min(tsPanelSettings.softRefreshMaxItems, tsLoaded));
    }

    async tsFetchPreservedWindow(tsReadPage, tsIsCurrent, tsRefreshIds) {
        const tsLoaded = this.tsState.tsItems.length;
        const { softRefreshMaxItems: tsLimit } = tsPanelSettings;
        const tsCanKeepTail = tsLoaded > tsLimit && tsRefreshIds?.size > 0
            && this.tsState.tsSortKey === "created_at" && this.tsState.tsSortDirection === "desc";
        const tsFirst = await tsReadPage(null, tsCanKeepTail ? tsDefaultLimit : this.tsResolvePreservedFetchLimit());
        const tsItems = [...(tsFirst.items || [])];
        const tsIds = new Set(tsItems.map((tsItem) => tsItem.id));
        let tsPage = tsFirst;
        // A targeted upsert only needs a fresh prefix if every changed file
        // is in it and its last row joins the already loaded window.
        while (tsIsCurrent() && tsPage.has_more) {
            const tsBoundary = this.tsItemIndexById.get(tsItems.at(-1)?.id);
            if (tsCanKeepTail && tsBoundary !== undefined && [...tsRefreshIds].every((tsId) => tsIds.has(tsId))) {
                const tsTail = this.tsState.tsItems.slice(tsBoundary + 1).filter((tsItem) => !tsIds.has(tsItem.id));
                if (tsTail.length) {
                    return {
                        ...tsFirst,
                        items: [...tsItems, ...tsTail],
                        has_more: this.tsState.tsHasMore,
                        next_cursor: this.tsState.tsNextCursor,
                    };
                }
            }
            if (tsItems.length >= tsLoaded) {
                const tsAnchor = this.tsCaptureScrollAnchor();
                const tsFocus = this.tsState.tsItems[this.tsState.tsLastSelectedIndex]?.id;
                const tsRetainedIds = [...this.tsState.tsSelection, tsAnchor?.tsId, tsFocus];
                if (tsItems.length >= tsLoaded + tsLimit || tsRetainedIds.every((tsId) => tsId === undefined || tsIds.has(tsId))) break;
            }
            if (!tsPage.next_cursor) throw new Error("Missing asset page cursor");
            const tsSize = Math.min(tsLimit, Math.max(tsDefaultLimit, tsLoaded - tsItems.length));
            const tsPreviousLength = tsItems.length;
            tsPage = await tsReadPage(tsPage.next_cursor, tsSize);
            for (const tsItem of tsPage.items || []) {
                if (tsIds.has(tsItem.id)) continue;
                tsIds.add(tsItem.id);
                tsItems.push(tsItem);
            }
            if (tsPage.has_more && tsItems.length === tsPreviousLength) throw new Error("Asset page did not advance");
        }
        return { ...tsFirst, items: tsItems, has_more: tsPage.has_more, next_cursor: tsPage.next_cursor };
    }

    tsApplyPreservedSelection(tsFocusId) {
        // Selection and the keyboard focus are kept by asset id, not by
        // index: a new render at the top of a date-sorted grid shifts every
        // index by one.
        const tsSelection = this.tsState.tsSelection;
        for (const tsId of [...tsSelection]) {
            if (!this.tsItemIndexById.has(tsId)) {
                tsSelection.delete(tsId);
            }
        }
        const tsFocusIndex = tsFocusId === null || tsFocusId === undefined
            ? undefined
            : this.tsItemIndexById.get(tsFocusId);
        this.tsState.tsLastSelectedIndex = tsFocusIndex === undefined ? -1 : tsFocusIndex;
        if (!this.tsItemIndexById.has(this.tsState.tsSelectionAnchorId)) {
            this.tsState.tsSelectionAnchorId = null;
        }
    }

    tsApplyIncomingFolders(tsFolders) {
        // Compared with the folders on screen, not with the last payload:
        // Rebuild Cache empties the tree and a delete edits counts in place,
        // and either must still be undone by the next matching answer.
        const tsNextFolders = Array.isArray(tsFolders) ? tsFolders : [];
        const tsChanged = JSON.stringify(tsNextFolders) !== JSON.stringify(this.tsState.tsFolders || []);
        this.tsState.tsFolders = tsNextFolders;
        if (tsChanged) {
            this.tsFoldersRevision += 1;
        }
    }

    tsRenderLoadingState() {
        // Dims the grid while a changed query is in flight, after a short
        // delay (CSS) so a fast answer never flashes. The first load has its
        // skeletons instead.
        const tsWrap = this.tsRefs?.tsGalleryScroll?.parentElement;
        if (!tsWrap) {
            return;
        }
        tsWrap.dataset.loading = String(Boolean(this.tsState.tsLoading && this.tsHasLoadedOnce && this.tsLoadingDims));
    }

    tsRenderPageRetry() {
        if (!this.tsRefs?.tsPageError) return;
        this.tsRefs.tsPageError.hidden = !this.tsState.tsAppendFailed;
        this.tsRefs.tsPageRetryButton.setAttribute("aria-disabled", String(this.tsState.tsLoading));
    }

    tsItemsRenderKey(tsItems) {
        // Everything a card draws from. Equal keys mean a refresh brought back
        // exactly what is on screen, so the grid is not touched at all.
        return tsItems.map((tsItem) => [
            tsItem?.id,
            tsItem?.preview_url,
            tsItem?.file_url,
            tsItem?.is_favorite ? 1 : 0,
            tsItem?.has_prompt ? 1 : 0,
            tsItem?.prompt_checked ? 1 : 0,
            tsItem?.has_workflow ? 1 : 0,
            tsItem?.allow_delete ? 1 : 0,
            tsItem?.width,
            tsItem?.height,
            tsItem?.duration,
            tsItem?.filename,
        ].join(",")).join("|");
    }

    async tsFetchAssets(tsReset = true, tsOptions = {}) {
        if (tsReset && !tsOptions.tsPreserveView) {
            this.tsDebouncedSearch.cancel();
            this.tsDebouncedFilterRefresh.cancel();
        }
        const tsListingKey = () => JSON.stringify([
            this.tsState.tsSection, this.tsBuildRequestPath(null),
            this.tsIsWorkflowSection() && this.tsWorkflowOpenedOnly,
        ]);
        const tsQueryKey = tsListingKey();
        const tsSearchContext = this.tsIsWorkflowSection() ? null : this.tsBuildRequestPath(null, { search: "" });
        const tsSearchQuery = this.tsState.tsSearch.trim() ? [this.tsState.tsSearch.trim(), this.tsState.tsSearchScope].join("\u0000") : "";
        const tsPreserveView = Boolean(tsReset && tsOptions?.tsPreserveView && this.tsState.tsItems.length > 0
            && (!tsSearchContext || this.tsCommittedSearchContext === undefined || (tsSearchContext === this.tsCommittedSearchContext && tsSearchQuery === this.tsCommittedSearchQuery)));
        const tsRefreshIds = tsPreserveView ? tsOptions.tsRefreshIds : null;
        if (this.tsState.tsLoading && tsReset && tsQueryKey !== this.tsActiveQueryKey) {
            this.tsFetchController?.abort();
            // A changed query owns the UI immediately, even if the old host
            // ignores AbortSignal. Its token cannot commit or finish our state.
            this.tsState.tsLoading = false;
            this.tsState.tsQueuedFetchReset = false;
            this.tsState.tsQueuedFetchAppend = false;
            this.tsState.tsQueuedFetchPreserve = false;
            this.tsState.tsQueuedRefreshIds = null;
        }
        if (this.tsState.tsLoading) {
            if (tsReset) {
                // A hard reset queued behind a soft one must win: it means the
                // query itself changed.
                if (!this.tsState.tsQueuedFetchReset) {
                    this.tsState.tsQueuedFetchPreserve = tsPreserveView;
                    this.tsState.tsQueuedRefreshIds = tsRefreshIds;
                } else if (!tsPreserveView) {
                    this.tsState.tsQueuedFetchPreserve = false;
                    this.tsState.tsQueuedRefreshIds = null;
                } else if (this.tsState.tsQueuedRefreshIds?.size && tsRefreshIds?.size) {
                    for (const tsId of tsRefreshIds) this.tsState.tsQueuedRefreshIds.add(tsId);
                } else {
                    this.tsState.tsQueuedRefreshIds = null;
                }
                this.tsState.tsQueuedFetchReset = true;
            } else if (!this.tsState.tsQueuedFetchReset) {
                this.tsState.tsQueuedFetchAppend = true;
            }
            return this.tsCurrentFetchPromise || false;
        }
        const tsFetchId = (this.tsFetchId || 0) + 1;
        this.tsFetchId = tsFetchId;
        this.tsActiveQueryKey = tsQueryKey;
        const tsController = typeof AbortController === "function" ? new AbortController() : null;
        this.tsFetchController = tsController;
        const tsIsCurrent = () => tsFetchId === this.tsFetchId && tsQueryKey === tsListingKey();
        const tsFetchPromise = (async () => {
            let tsDidMutate = false;
            this.tsState.tsLoading = true;
            this.tsState.tsFetchError = null;
            if (tsReset && !tsPreserveView) this.tsState.tsAppendFailed = false;
            this.tsRenderPageRetry();
            const tsWorkflowOffset = tsReset ? 0 : this.tsState.tsItems.length;
            const tsWorkflowLimit = tsPreserveView ? Math.max(tsDefaultLimit, this.tsState.tsItems.length) : tsDefaultLimit;
            const tsCursorForFetch = tsReset ? null : this.tsState.tsNextCursor;
            // A preserving refresh exists to pick up NEW data, and asks for a
            // different page size, so it bypasses the first-page cache.
            const tsCanUseCache = tsReset && !tsPreserveView && !this.tsIsWorkflowSection();
            const tsCacheKey = tsCanUseCache ? this.tsBuildRequestPath(null) : null;
            const tsCacheEntry = tsCacheKey ? this.tsResponseCache.tsGet(tsCacheKey) : null;
            // Only a query the user changed dims the grid; a background
            // refresh or the next scrolled page must not make it flicker.
            this.tsLoadingDims = tsReset && !tsPreserveView && !tsCacheEntry;
            this.tsRenderLoadingState();
            const tsFetchEpoch = this.tsResponseCacheEpoch;
            try {
                let tsPayload;
                if (tsCacheEntry) {
                    tsPayload = tsCacheEntry.tsPayload;
                } else if (this.tsIsWorkflowSection()) {
                    await this.tsEnsureWorkflowLibrary(false);
                    const tsWorkflowQuery = this.tsBuildWorkflowQueryResult();
                    const tsWindowItems = tsWorkflowQuery.items.slice(tsWorkflowOffset, tsWorkflowOffset + tsWorkflowLimit);
                    tsPayload = {
                        items: tsWindowItems,
                        has_more: tsWorkflowOffset + tsWindowItems.length < tsWorkflowQuery.items.length,
                        next_cursor: null,
                        roots: tsWorkflowQuery.roots,
                        health: [],
                        scan_status: null,
                    };
                    // The workflow tree is derived from the whole library, so
                    // it only needs rebuilding with the first page.
                    if (tsReset) {
                        tsPayload.folders = tsWorkflowQuery.folders;
                    }
                } else {
                    const tsFetchOptions = tsController ? { signal: tsController.signal } : undefined;
                    if (tsPreserveView) {
                        const tsReadPage = (tsCursor, tsLimit) => tsFetchJSON(this.tsBuildRequestPath(tsCursor, { limit: tsLimit }), tsFetchOptions);
                        tsPayload = await this.tsFetchPreservedWindow(tsReadPage, tsIsCurrent, tsRefreshIds);
                    } else {
                        tsPayload = await tsFetchJSON(this.tsBuildRequestPath(tsCursorForFetch), tsFetchOptions);
                    }
                    if (!tsIsCurrent()) {
                        return false;
                    }
                    if (tsCacheKey && tsFetchEpoch === this.tsResponseCacheEpoch) {
                        this.tsResponseCache.tsSet(tsCacheKey, tsPayload);
                    }
                }
                if (!tsIsCurrent()) {
                    return false;
                }
                const tsIncomingItems = Array.isArray(tsPayload.items) ? tsPayload.items : [];
                const tsFocusId = this.tsState.tsItems[this.tsState.tsLastSelectedIndex]?.id ?? null;
                const tsScrollAnchor = tsPreserveView ? this.tsCaptureScrollAnchor() : null;
                if (tsReset && tsPreserveView) {
                    if (this.tsItemsRenderKey(tsIncomingItems) !== this.tsItemsRenderKey(this.tsState.tsItems)) {
                        // Keep what the lightbox already fetched for a card:
                        // the list payload never carries prompt text.
                        const tsLoadedDetails = new Map(
                            this.tsState.tsItems
                                .filter((tsItem) => tsItem?.detail_loaded)
                                .map((tsItem) => [tsItem.id, tsItem]),
                        );
                        this.tsState.tsItems = tsIncomingItems.map((tsItem) => {
                            const tsLoaded = tsLoadedDetails.get(tsItem.id);
                            return tsLoaded && tsLoaded.preview_url === tsItem.preview_url && tsLoaded.file_url === tsItem.file_url
                                ? { ...tsLoaded, ...tsItem, detail_loaded: true }
                                : tsItem;
                        });
                        this.tsItemsRevision += 1;
                        tsDidMutate = true;
                    }
                } else if (tsReset) {
                    if (tsSearchContext && tsSearchContext === this.tsCommittedSearchContext && tsSearchQuery !== this.tsCommittedSearchQuery) {
                        this.tsHoldSearchSelection();
                    } else {
                        this.tsCompareFromSearch.clear();
                    }
                    this.tsState.tsItems = tsIncomingItems;
                    this.tsState.tsSelection.clear();
                    this.tsState.tsLastSelectedIndex = -1;
                    this.tsState.tsSelectionAnchorId = null;
                    this.tsRefs.tsGalleryScroll.scrollTop = 0;
                    this.tsItemsRevision += 1;
                    tsDidMutate = true;
                } else {
                    this.tsState.tsAppendFailed = false;
                    const tsSeenIds = new Set(this.tsState.tsItems.map((tsItem) => tsItem.id));
                    let tsAppendedCount = 0;
                    tsIncomingItems.forEach((tsItem) => {
                        if (!tsSeenIds.has(tsItem.id)) {
                            this.tsState.tsItems.push(tsItem);
                            tsAppendedCount += 1;
                        }
                    });
                    if (tsAppendedCount > 0) {
                        this.tsItemsRevision += 1;
                        tsDidMutate = true;
                    }
                }
                if (tsReset) {
                    this.tsCommittedSearchContext = tsSearchContext;
                    this.tsCommittedSearchQuery = tsSearchQuery;
                }
                this.tsRebuildItemIndex();
                for (const tsId of this.tsCompareFromSearch.keys()) {
                    if (this.tsItemIndexById.has(tsId)) {
                        this.tsState.tsSelection.add(tsId);
                        this.tsCompareFromSearch.delete(tsId);
                    }
                }
                if (tsPreserveView) {
                    this.tsApplyPreservedSelection(tsFocusId);
                    if (tsDidMutate) {
                        this.tsRestoreScrollAnchor(tsScrollAnchor);
                    }
                }
                this.tsState.tsHasMore = Boolean(tsPayload.has_more);
                this.tsState.tsNextCursor = tsPayload.next_cursor || null;
                if (!this.tsState.tsHasMore) this.tsState.tsAppendFailed = false;
                const tsIncomingRoots = Array.isArray(tsPayload.roots) ? tsPayload.roots : [];
                const tsRootsKey = JSON.stringify(tsIncomingRoots);
                const tsRootsChanged = tsRootsKey !== this.tsLastRootsKey;
                this.tsLastRootsKey = tsRootsKey;
                this.tsState.tsRoots = tsIncomingRoots;
                // A scrolled page carries no "folders" key: the tree belongs to
                // the query, and the backend only counts it with the first page.
                if (Object.prototype.hasOwnProperty.call(tsPayload, "folders")) {
                    this.tsApplyIncomingFolders(tsPayload.folders);
                }
                this.tsState.tsHealth = Array.isArray(tsPayload.health) ? tsPayload.health : [];
                this.tsState.tsScanStatus = tsPayload.scan_status || null;
                if (tsRootsChanged) {
                    this.tsRenderRootOptions();
                }
                this.tsRenderListOnly(tsDidMutate || !tsPreserveView);
                if (tsReset) {
                    void this.tsMaybeBootstrapScan();
                }
                if (tsCacheEntry && tsCacheEntry.tsIsStale && tsCacheKey) {
                    this.tsScheduleRevalidation(tsCacheKey);
                }
            } catch (tsError) {
                if (!tsIsCurrent() || tsError?.name === "AbortError") {
                    return false;
                }
                tsConsoleWarn("Timesaver Artius Browser fetch failed", tsError);
                // An unreachable backend used to look exactly like an empty
                // library. Only a failed FIRST page is worth a screen of its
                // own: a failed scroll page or background refresh leaves the
                // cards the user is looking at alone.
                if (tsReset && (!tsPreserveView || this.tsState.tsItems.length === 0)) {
                    this.tsState.tsFetchError = tsError;
                    if (!tsPreserveView) {
                        if (tsSearchContext && tsSearchContext === this.tsCommittedSearchContext) this.tsHoldSearchSelection();
                        this.tsState.tsItems = [];
                        this.tsRebuildItemIndex();
                        this.tsItemsRevision += 1;
                    }
                    this.tsScheduleGridRender(true);
                } else if (!tsReset) {
                    this.tsState.tsAppendFailed = true;
                }
            } finally {
                if (tsFetchId === this.tsFetchId) {
                    this.tsFetchController = null;
                    this.tsState.tsLoading = false;
                    this.tsRenderLoadingState();
                    const tsRetryFocused = this.tsRefs.tsPageRetryButton && this.shadowRoot?.activeElement === this.tsRefs.tsPageRetryButton;
                    this.tsRenderPageRetry();
                    if (tsRetryFocused && !this.tsState.tsAppendFailed) this.tsRefs.tsShell.focus({ preventScroll: true });
                    // The first fetch has settled: from now on an empty grid is a
                    // real "no matches" state, so skeletons stop and the empty
                    // message takes over.
                    this.tsHasLoadedOnce = true;
                    // A grid rendered mid-fetch (while loading) may be showing
                    // skeletons or a stale empty; once settled, force one render so
                    // the correct empty message / cards replace them.
                    if (this.tsState.tsItems.length === 0) {
                        this.tsScheduleGridRender(true);
                    }
                    this.tsRenderSelectionButtons();
                    const tsShouldReset = this.tsState.tsQueuedFetchReset;
                    const tsShouldAppend = !tsShouldReset && this.tsState.tsQueuedFetchAppend;
                    const tsQueuedPreserve = Boolean(this.tsState.tsQueuedFetchPreserve);
                    const tsQueuedRefreshIds = this.tsState.tsQueuedRefreshIds;
                    this.tsState.tsQueuedFetchReset = false;
                    this.tsState.tsQueuedFetchAppend = false;
                    this.tsState.tsQueuedFetchPreserve = false;
                    this.tsState.tsQueuedRefreshIds = null;
                    if (tsShouldReset) {
                        tsDidMutate = Boolean(await this.tsFetchAssets(true, { tsPreserveView: tsQueuedPreserve, tsRefreshIds: tsQueuedRefreshIds })) || tsDidMutate;
                    } else if (tsShouldAppend && !this.tsState.tsAppendFailed) {
                        tsDidMutate = Boolean(await this.tsFetchAssets(false)) || tsDidMutate;
                    }
                }
            }
            return tsDidMutate;
        })();
        this.tsCurrentFetchPromise = tsFetchPromise;
        try {
            return await tsFetchPromise;
        } finally {
            if (this.tsCurrentFetchPromise === tsFetchPromise) {
                this.tsCurrentFetchPromise = null;
            }
        }
    }

    tsScheduleRevalidation(tsCacheKey) {
        if (!tsCacheKey || this.tsRevalidationsInFlight.has(tsCacheKey)) {
            return;
        }
        this.tsRevalidationsInFlight.add(tsCacheKey);
        const tsRevalidateEpoch = this.tsResponseCacheEpoch;
        window.setTimeout(async () => {
            try {
                const tsPayload = await tsFetchJSON(tsCacheKey);
                if (tsRevalidateEpoch !== this.tsResponseCacheEpoch) {
                    return;
                }
                this.tsResponseCache.tsSet(tsCacheKey, tsPayload);
                if (!this.tsIsWorkflowSection() && this.tsBuildRequestPath(null) === tsCacheKey) {
                    this.tsApplyRevalidatedPayload(tsPayload);
                }
            } catch (tsError) {
                tsConsoleWarn("Timesaver Artius Browser revalidation failed", tsError);
            } finally {
                this.tsRevalidationsInFlight.delete(tsCacheKey);
            }
        }, 0);
    }

    tsApplyRevalidatedPayload(tsPayload) {
        if (this.tsState.tsLoading) {
            return;
        }
        const tsIncomingItems = Array.isArray(tsPayload.items) ? tsPayload.items : [];
        // The revalidated payload is only the first page. If the user scrolled
        // and appended pages while the revalidation was in flight (tsLoading
        // only guards the current fetch), tsItems holds more than one page —
        // replacing it with the first page alone would collapse the list and
        // jump the scroll position. Skip the swap; the appended tail stays
        // authoritative and the next full reset picks up any first-page change.
        if (this.tsState.tsItems.length > tsIncomingItems.length) {
            return;
        }
        // Key on preview_url, not mtime_ns: the asset-card payload has never
        // carried mtime_ns, so that segment was always "" and the diff
        // degenerated to id:has_preview - blind to a regenerated preview on an
        // already-previewed asset. preview_url embeds the backend's own
        // cache-busting token (?v=<preview file mtime_ns>) and also flips when a
        // preview becomes a placeholder or a 3D capture, so it is the freshness
        // signal this comparison was reaching for.
        const tsBuildItemKey = (tsItem) => `${tsItem?.id ?? ""}:${tsItem?.preview_url ?? ""}`;
        const tsCurrentKey = this.tsState.tsItems.map(tsBuildItemKey).join("|");
        const tsIncomingKey = tsIncomingItems.map(tsBuildItemKey).join("|");
        if (tsCurrentKey === tsIncomingKey) {
            this.tsState.tsHasMore = Boolean(tsPayload.has_more);
            this.tsState.tsNextCursor = tsPayload.next_cursor || null;
            return;
        }
        this.tsState.tsItems = tsIncomingItems;
        this.tsState.tsHasMore = Boolean(tsPayload.has_more);
        this.tsState.tsNextCursor = tsPayload.next_cursor || null;
        if (Array.isArray(tsPayload.folders)) {
            this.tsApplyIncomingFolders(tsPayload.folders);
        }
        this.tsItemsRevision += 1;
        this.tsRebuildItemIndex();
        this.tsRenderListOnly();
    }

    tsInvalidateResponseCache() {
        this.tsResponseCacheEpoch += 1;
        this.tsResponseCache.tsClear();
    }

    tsRenderAll() {
        this.tsRenderSectionButtons();
        this.tsRenderToolbarForSection();
        this.tsRenderRootOptions();
        this.tsRenderModeButtons();
        this.tsRefs.tsPreviewSize.value = String(this.tsState.tsPreviewSize);
        this.tsSetToggleState(this.tsRefs.tsAutoscan, Boolean(this.tsState.tsAutoscan));
        this.tsRenderProgress();
        this.tsRenderHealth();
        this.tsRenderTree(true);
        this.tsRenderGrid(true);
        this.tsRenderSelectionButtons();
    }

    tsRenderListOnly(tsGridChanged = true) {
        this.tsRenderProgress();
        this.tsRenderHealth();
        this.tsRenderSortDirection();
        this.tsRenderModeButtons();
        // Both renders are keyed (folders revision / items revision), so a
        // refresh that brought back what is already on screen costs nothing.
        this.tsRenderTree();
        this.tsRenderGrid(tsGridChanged);
        this.tsRenderSelectionButtons();
    }

    tsRenderSortDirection() {
        const tsAscending = this.tsState.tsSortDirection === "asc";
        const tsOrders = {
            created_at: [this.tsT("sort.oldest", "Oldest first"), this.tsT("sort.newest", "Newest first")],
            mtime: [this.tsT("sort.oldest", "Oldest first"), this.tsT("sort.newest", "Newest first")],
            filename: [this.tsT("sort.nameAsc", "A–Z"), this.tsT("sort.nameDesc", "Z–A")],
            folder_path: [this.tsT("sort.nameAsc", "A–Z"), this.tsT("sort.nameDesc", "Z–A")],
            size_bytes: [this.tsT("sort.smallest", "Smallest first"), this.tsT("sort.largest", "Largest first")],
        };
        const tsOrder = tsOrders[this.tsState.tsSortKey] || tsOrders.created_at;
        const tsText = tsOrder[tsAscending ? 0 : 1];
        if (this.tsRefs.tsSortDirection.textContent !== tsText) {
            this.tsRefs.tsSortDirection.textContent = tsText;
        }
        this.tsRefs.tsSortDirection.dataset.direction = tsAscending ? "asc" : "desc";
    }

    tsRenderRootOptions() {
        const tsBuildRootOption = (tsRoot) => `<option value="${this.tsEscapeAttribute(tsRoot.root_id)}">${this.tsEscapeHTML(this.tsRootLabel(tsRoot))}</option>`;
        const tsOptions = this.tsIsWorkflowSection()
            ? (this.tsState.tsRoots || []).map(tsBuildRootOption)
            : [`<option value="all">${this.tsT("label.allRoots", "All Folders")}</option>`]
                .concat((this.tsState.tsRoots || []).map(tsBuildRootOption));
        this.tsRefs.tsRootSelect.innerHTML = tsOptions.join("");
        const tsKnownRootIds = new Set([
            ...(this.tsIsWorkflowSection() ? [] : ["all"]),
            ...this.tsState.tsRoots.map((tsRoot) => tsRoot.root_id),
        ]);
        if (this.tsIsWorkflowSection()) {
            // The Workflows section always has exactly one pseudo-root, so
            // there is nothing to validate and nothing that can invalidate the
            // folder. Guarding this matters: tsRenderRootOptions also runs from
            // renders whose payload has not caught up with the section switch
            // (or before the first fetch, when tsRoots is still empty), and the
            // restored workflow root then looked "unknown" and wiped the folder
            // selection tsApplySectionSettings had just restored.
            this.tsState.tsRootId = "workflows";
        } else if (this.tsState.tsRoots.length > 0 && !tsKnownRootIds.has(this.tsState.tsRootId)) {
            this.tsState.tsRootId = "all";
            this.tsState.tsFolder = "";
            this.tsQueueSaveUISettings();
        }
        this.tsRefs.tsRootSelect.value = this.tsState.tsRootId;
        this.tsRenderSortDirection();
    }

    tsRenderModeButtons() {
        this.tsRefs.tsBody.dataset.mode = this.tsState.tsMode;
        this.tsSetToggleState(this.tsRefs.tsModeFlat, this.tsState.tsMode === "flat");
        this.tsSetToggleState(this.tsRefs.tsModeTree, this.tsState.tsMode === "tree");
        this.tsRenderAssetViewOptions();
    }

    tsRenderAssetViewOptions() {
        const tsAssets = !this.tsIsWorkflowSection();
        const { tsShowFilenames, tsIncludeSubfolders } = this.tsRefs;
        const tsHideSubfolders = !tsAssets || this.tsState.tsMode !== "tree" || this.tsState.tsRootId === "all";
        const tsHideFilenames = !tsAssets || tsPref("Filename") !== "toolbar";
        const tsVisibilityChanged = tsShowFilenames.hidden !== tsHideFilenames || tsIncludeSubfolders.hidden !== tsHideSubfolders;
        tsShowFilenames.hidden = tsHideFilenames;
        tsShowFilenames.textContent = this.tsT("toggle.showFilenames", "Show filenames");
        this.tsSetToggleState(tsShowFilenames, this.tsState.tsAssetShowFilenames);
        tsIncludeSubfolders.hidden = tsHideSubfolders;
        tsIncludeSubfolders.textContent = this.tsT("toggle.includeSubfolders", "Include subfolders");
        this.tsSetToggleState(tsIncludeSubfolders, this.tsState.tsAssetIncludeSubfolders);
        if (tsVisibilityChanged) this.tsSyncToolbarPreferences();
    }

    tsBuildProgressLabel(tsStatus) {
        if (!tsStatus?.running) {
            return "";
        }
        if (tsStatus.phase === "count") {
            return this.tsT("status.countingFiles", "Counting supported files...");
        }
        if (tsStatus.phase === "walk") {
            const tsTotal = Number(tsStatus.total_files);
            const tsCount = `${tsStatus.scanned || 0}${tsTotal > 0 ? ` / ${tsTotal}` : ""}`;
            return `${this.tsT("status.scanningFiles", "Scanning files")}: ${tsCount}`;
        }
        if (tsStatus.phase === "hash") {
            return `${this.tsT("status.processingChanges", "Indexing changed assets")}: ${tsStatus.processed_candidates || 0} / ${tsStatus.total_candidates || 0}`;
        }
        return tsStatus.progress_message || this.tsT("status.indexing", "Indexing");
    }

    tsRenderProgress() {
        const tsStatus = this.tsState.tsScanStatus;
        const tsVisible = Boolean(tsStatus?.running);
        this.tsRefs.tsProgress.dataset.visible = String(tsVisible);
        if (!tsVisible) {
            this.tsRefs.tsProgress.dataset.indeterminate = "false";
            this.tsRefs.tsProgressFill.style.width = "0%";
            this.tsRefs.tsProgressCaption.textContent = "";
            return;
        }
        const tsIndeterminate = (tsStatus.phase === "count" || tsStatus.phase === "walk") && !(Number(tsStatus.total_files) > 0);
        const tsPercent = Math.max(0, Math.min(100, Number(tsStatus.progress_percent || 0)));
        this.tsRefs.tsProgress.dataset.indeterminate = String(tsIndeterminate);
        this.tsRefs.tsProgressFill.style.width = tsIndeterminate ? "34%" : `${tsPercent}%`;
        this.tsRefs.tsProgressCaption.textContent = this.tsBuildProgressLabel(tsStatus);
    }

    tsGetGridMetrics() {
        const tsViewportWidth = Math.max(0, Math.round(Number(this.tsRefs.tsGalleryScroll.clientWidth || 0)));
        const tsCardWidth = tsClamp(this.tsState.tsPreviewSize, tsPreviewSizeRange.min, tsPreviewSizeRange.max);
        const tsShowFilenames = !this.tsIsWorkflowSection() && this.tsShowCardFilename();
        const tsGridLayout = { spacing: tsPref("Gap"), ratio: { square: 1, wide: 9 / 16, tall: 4 / 3 }[tsPref("Shape")] };
        const tsMetricsKey = [tsViewportWidth, tsCardWidth, tsGridLayout.spacing, tsGridLayout.ratio, tsShowFilenames].join("::");
        if (this.tsGridMetrics && this.tsGridMetricsKey === tsMetricsKey) {
            return this.tsGridMetrics;
        }
        const tsMetrics = tsCalculateGridMetrics({
            viewportWidth: tsViewportWidth,
            cardWidth: tsCardWidth,
            previewSizeRange: tsPreviewSizeRange,
            gridLayout: tsGridLayout,
            cardChromeScale: tsCardChromeScale,
            showFilenames: tsShowFilenames,
        });
        this.tsState.tsGridColumns = tsMetrics.tsColumns;
        this.tsState.tsGridRowHeight = tsMetrics.tsRowHeight;
        tsApplyGridMetricStyles(this.tsRefs.tsGalleryContent, tsMetrics);
        this.tsGridMetrics = tsMetrics;
        this.tsGridMetricsKey = tsMetricsKey;
        return tsMetrics;
    }

    tsGetVisibleWindow(tsMetrics) {
        const tsScrollTop = this.tsRefs.tsGalleryScroll.scrollTop;
        const tsViewportHeight = this.tsRefs.tsGalleryScroll.clientHeight;
        const tsEffectiveScrollTop = Math.max(0, tsScrollTop - tsMetrics.tsPaddingTop);
        const tsEffectiveViewportBottom = Math.max(0, tsScrollTop + tsViewportHeight - tsMetrics.tsPaddingTop);
        return {
            tsScrollTop,
            tsViewportHeight,
            tsStartRow: Math.max(0, Math.floor(tsEffectiveScrollTop / tsMetrics.tsRowHeight) - tsBudget(0, tsGridOverscanRows, 3)),
            tsEndRow: Math.ceil(tsEffectiveViewportBottom / tsMetrics.tsRowHeight) + tsBudget(0, tsGridOverscanRows, 3),
        };
    }

    // The first card on screen and how far into its row the view sits. Keeping
    // THAT card in place is what makes a layout change feel stable: a pixel
    // scrollTop means a different card once the column count or the list
    // above the view changes. At the very top there is nothing to keep, and
    // new renders arriving there should simply be seen.
    tsCaptureScrollAnchor() {
        const tsScroll = this.tsRefs?.tsGalleryScroll;
        const tsMetrics = this.tsGridMetrics;
        if (!tsScroll || !tsMetrics || !this.tsState.tsItems.length || tsScroll.scrollTop <= 0) {
            return null;
        }
        const tsRow = Math.max(0, Math.floor((tsScroll.scrollTop - tsMetrics.tsPaddingTop) / tsMetrics.tsRowHeight));
        const tsItem = this.tsState.tsItems[Math.min(this.tsState.tsItems.length - 1, tsRow * tsMetrics.tsColumns)];
        if (!tsItem) {
            return null;
        }
        return {
            tsId: tsItem.id,
            tsOffset: tsScroll.scrollTop - (tsMetrics.tsPaddingTop + tsRow * tsMetrics.tsRowHeight),
            tsRowHeight: tsMetrics.tsRowHeight,
        };
    }

    tsRestoreScrollAnchor(tsAnchor) {
        if (!tsAnchor) {
            return;
        }
        const tsIndex = this.tsItemIndexById.get(tsAnchor.tsId);
        if (tsIndex === undefined) {
            return;
        }
        const tsMetrics = this.tsGetGridMetrics();
        const tsRow = Math.floor(tsIndex / Math.max(1, tsMetrics.tsColumns));
        // The offset is scaled with the row, so a card half scrolled out
        // stays half scrolled out at a new preview size.
        const tsOffset = tsAnchor.tsOffset * (tsMetrics.tsRowHeight / Math.max(1, tsAnchor.tsRowHeight));
        const tsScroll = this.tsRefs.tsGalleryScroll;
        const tsSpacerHeight = tsMetrics.tsPaddingTop + tsMetrics.tsPaddingBottom
            + Math.ceil(this.tsState.tsItems.length / Math.max(1, tsMetrics.tsColumns)) * tsMetrics.tsRowHeight;
        // The spacer must be tall enough BEFORE scrollTop is written, or the
        // browser clamps the value to the old height.
        this.tsRefs.tsGallerySpacer.style.height = `${tsSpacerHeight}px`;
        tsScroll.scrollTop = Math.max(0, tsMetrics.tsPaddingTop + tsRow * tsMetrics.tsRowHeight + tsOffset);
    }

    // Scrolls the grid just enough to bring a card into view - the keyboard
    // selection and the lightbox both move it, and a selection the user
    // cannot see is a selection they have lost.
    tsEnsureIndexVisible(tsIndex) {
        const tsScroll = this.tsRefs?.tsGalleryScroll;
        if (!tsScroll || tsIndex < 0 || tsIndex >= this.tsState.tsItems.length) {
            return;
        }
        const tsMetrics = this.tsGetGridMetrics();
        const tsRow = Math.floor(tsIndex / Math.max(1, tsMetrics.tsColumns));
        const tsTop = tsMetrics.tsPaddingTop + tsRow * tsMetrics.tsRowHeight;
        const tsBottom = tsTop + tsMetrics.tsCardHeight;
        const tsViewTop = tsScroll.scrollTop;
        const tsViewBottom = tsViewTop + tsScroll.clientHeight;
        if (tsTop < tsViewTop) {
            tsScroll.scrollTop = Math.max(0, tsTop - tsMetrics.tsGap);
        } else if (tsBottom > tsViewBottom) {
            tsScroll.scrollTop = tsBottom - tsScroll.clientHeight + tsMetrics.tsGap;
        }
    }

    tsHandleGalleryScroll() {
        const tsScroll = this.tsRefs?.tsGalleryScroll;
        // Remembered only while the grid is really laid out: a detached or
        // hidden panel reads 0 and would overwrite the place to return to.
        if (tsScroll && this.isConnected && tsScroll.clientHeight > 0 && !this.tsRestoreScrollPending) {
            this.tsSavedScrollTop = tsPref("Scroll") ? tsScroll.scrollTop : 0;
            if (this.tsScrollReady && tsPref("Scroll")) tsRemember("scroll_" + this.tsState.tsSection, tsScroll.scrollTop);
        }
        if (!this.tsState.tsItems.length) {
            return;
        }
        const tsMetrics = this.tsGetGridMetrics();
        const tsWindow = this.tsGetVisibleWindow(tsMetrics);
        const tsNearEnd = this.tsState.tsHasMore
            && !this.tsState.tsAppendFailed
            && !this.tsState.tsLoading
            && tsWindow.tsScrollTop + tsWindow.tsViewportHeight >= this.tsRefs.tsGallerySpacer.offsetHeight - 480;
        const tsWindowKey = `${tsWindow.tsStartRow}:${tsWindow.tsEndRow}`;
        if (!tsNearEnd && tsWindowKey === this.tsLastScrollWindowKey) {
            return;
        }
        this.tsLastScrollWindowKey = tsWindowKey;
        this.tsScheduleGridRender();
    }

    tsRebuildItemIndex() {
        this.tsItemIndexById = tsBuildItemIndexById(this.tsState.tsItems);
    }

    tsRenderHealth() {
        const tsMissing = (this.tsState.tsHealth || []).filter((tsIssue) => !tsIssue.ts_available);
        const tsIncomplete = !this.tsIsWorkflowSection() && this.tsIncompleteScanWarning(this.tsState.tsScanStatus);
        const tsHealthElement = this.tsRefs.tsHealth;
        if (tsMissing.length === 0 && !tsIncomplete) {
            tsHealthElement.textContent = "";
            tsHealthElement.hidden = true;
            tsHealthElement.removeAttribute("title");
            delete tsHealthElement.dataset.state;
            return;
        }
        // Name the consequence first: "ffprobe is missing" means nothing to a
        // user staring at video cards that never got a poster frame.
        tsHealthElement.hidden = false;
        tsHealthElement.dataset.state = "warning";
        const tsToolSummary = tsMissing.length ? `${this.tsT("health.previewsDisabled", "Video and audio previews are disabled")} — ${this.tsT("health.missingTools", "Missing tools")}: ${tsMissing.map((tsIssue) => tsIssue.ts_name).join(", ")}` : "";
        const tsToolHint = tsMissing.length ? this.tsT("health.missingToolsHint", "Install ffmpeg and ffprobe and make them reachable on PATH (or set their full paths in config.json), then run Rebuild Cache.") : "";
        tsHealthElement.textContent = [tsIncomplete?.summary, tsToolSummary].filter(Boolean).join(" · ");
        tsHealthElement.title = [tsIncomplete?.summary, tsIncomplete?.detail, tsToolHint].filter(Boolean).join("\n");
    }

    tsIncompleteScanWarning(tsStatus) {
        const tsCount = Number(tsStatus?.unreadable_folder_count || 0);
        if (!tsCount || tsStatus.running) return null;
        return {
            summary: this.tsT("health.incompleteScan", "Folders unavailable: {count}. Some file cards may be out of date.").replace("{count}", String(tsCount)),
            detail: (Array.isArray(tsStatus.unreadable_folders) ? tsStatus.unreadable_folders : []).join("\n"),
        };
    }

    tsShowScanSummaryToast(tsStatus) {
        // Only for scans the user explicitly asked for. Autoscan also fires
        // index-complete after every generation, and a toast on each of those
        // would be pure noise.
        if (!this.tsPendingScanSummary) {
            return;
        }
        this.tsPendingScanSummary = false;
        if (tsStatus?.error) {
            this.tsReportActionFailure(this.tsT("toast.scanFailed", "Scan failed"), { message: String(tsStatus.error) });
            return;
        }
        const tsIncomplete = this.tsIncompleteScanWarning(tsStatus);
        if (tsIncomplete) {
            tsShowToast("warn", tsIncomplete.summary, tsIncomplete.detail);
            return;
        }
        const tsChanged = Number(tsStatus?.changed || 0);
        const tsDeleted = Number(tsStatus?.deleted || 0);
        if (tsChanged === 0 && tsDeleted === 0) {
            tsShowToast("info", this.tsT("toast.scanDone", "Scan finished"), this.tsT("toast.scanNoChanges", "No changes found"));
            return;
        }
        const tsParts = [];
        if (tsChanged > 0) {
            tsParts.push(this.tsT("toast.scanIndexed", "{count} indexed").replace("{count}", String(tsChanged)));
        }
        if (tsDeleted > 0) {
            tsParts.push(this.tsT("toast.scanRemoved", "{count} removed").replace("{count}", String(tsDeleted)));
        }
        tsShowToast("success", this.tsT("toast.scanDone", "Scan finished"), tsParts.join(", "));
    }


    tsRenderTree(tsForce = false) {
        if (this.tsState.tsMode !== "tree") {
            this.tsRefs.tsTreePanel.innerHTML = "";
            this.tsLastTreeMarkupKey = "";
            return;
        }
        const tsTreeKey = [
            this.tsState.tsMode,
            this.tsState.tsRootId,
            this.tsState.tsFolder,
            this.tsFoldersRevision,
            [...this.tsState.tsExpandedFolders].sort().join("|"),
        ].join("::");
        if (!tsForce && this.tsLastTreeMarkupKey === tsTreeKey) {
            return;
        }
        this.tsLastTreeMarkupKey = tsTreeKey;
        const tsFilteredRoots = this.tsState.tsRootId === "all"
            ? this.tsState.tsRoots
            : this.tsState.tsRoots.filter((tsRoot) => tsRoot.root_id === this.tsState.tsRootId);
        const tsTree = tsBuildFolderTree(this.tsState.tsFolders, tsFilteredRoots);
        const tsRenderNodes = (tsNodes, tsDepth = 0) => tsNodes.map((tsNode) => {
            const tsExpanded = this.tsState.tsExpandedFolders.has(tsNode.tsKey);
            const tsHasChildren = tsNode.tsChildren.length > 0;
            const tsActive = this.tsState.tsRootId !== "all"
                && tsNode.tsRootId === this.tsState.tsRootId
                && (this.tsState.tsFolder || "") === (tsNode.tsFolderPath || "");
            const tsToggleLabel = tsExpanded ? "&#9662;" : "&#9656;";
            const tsToggleName = (tsExpanded
                ? this.tsT("aria.collapseFolder", "Collapse {name}")
                : this.tsT("aria.expandFolder", "Expand {name}")).replace("{name}", String(tsNode.tsLabel || ""));
            const tsToggleMarkup = tsHasChildren
                ? `<button class="ts-tree-toggle" type="button" data-toggle-key="${this.tsEscapeAttribute(tsNode.tsKey)}" aria-expanded="${String(tsExpanded)}" aria-label="${this.tsEscapeAttribute(tsToggleName)}">${tsToggleLabel}</button>`
                : `<span class="ts-tree-toggle-spacer"></span>`;
            return `
                <div>
                    <div class="ts-tree-row" style="--ts-depth:${tsDepth};">
                        ${tsToggleMarkup}
                        <button
                            class="ts-tree-folder"
                            type="button"
                            data-tree-folder="${this.tsEscapeAttribute(tsNode.tsFolderPath || "")}"
                            data-tree-root="${this.tsEscapeAttribute(tsNode.tsRootId)}"
                            data-active="${String(tsActive)}"
                            ${tsActive ? 'aria-current="true"' : ""}
                        >
                            <span class="ts-tree-name">${this.tsEscapeHTML(tsNode.tsLabel)}</span>
                            <span class="ts-tree-count">${tsNode.tsCount}</span>
                        </button>
                    </div>
                    ${tsHasChildren && tsExpanded ? tsRenderNodes(tsNode.tsChildren, tsDepth + 1) : ""}
                </div>
            `;
        }).join("");
        // The tree is rebuilt as markup. A keyboard user who just pressed a
        // toggle or picked a folder gets the focus back on the same control,
        // instead of losing it to the document.
        const tsFocused = this.shadowRoot?.activeElement;
        const tsFocusedToggle = this.tsRefs.tsTreePanel.contains(tsFocused) ? tsFocused?.dataset?.toggleKey : undefined;
        const tsFocusedFolder = this.tsRefs.tsTreePanel.contains(tsFocused) && tsFocused?.dataset?.treeRoot !== undefined
            ? `${tsFocused.dataset.treeRoot}::${tsFocused.dataset.treeFolder || ""}`
            : undefined;
        this.tsRefs.tsTreePanel.innerHTML = tsRenderNodes(tsTree);
        if (tsFocusedToggle !== undefined || tsFocusedFolder !== undefined) {
            const tsTarget = [...this.tsRefs.tsTreePanel.querySelectorAll("button")].find((tsButton) => (
                tsFocusedToggle !== undefined
                    ? tsButton.dataset.toggleKey === tsFocusedToggle
                    : `${tsButton.dataset.treeRoot}::${tsButton.dataset.treeFolder || ""}` === tsFocusedFolder
            ));
            tsTarget?.focus?.({ preventScroll: true });
        }
    }

    tsBuildCardMediaMarkup(tsItem, tsPreviewURL) {
        if (!tsPreviewURL) {
            if (this.tsIsWorkflowSection()) {
                return `<img class="ts-workflow-cover" alt="" loading="lazy" decoding="async" draggable="false">`;
            }
            const tsPlaceholderLabel = String(tsItem?.type || "").toUpperCase();
            return `<div class="ts-card-placeholder">${this.tsEscapeHTML(tsPlaceholderLabel)}</div>`;
        }
        if (this.tsIsWorkflowSection() && tsItem?.preview_kind === "video" && tsPreviewURL) {
            // Plays on hover, not on sight. Autoplaying every visible card
            // meant N videos decoding continuously for as long as the sidebar
            // was open - the only thing in this panel that burns CPU/GPU while
            // nobody is doing anything. preload="metadata" still paints the
            // first frame, so a resting card looks the way it always did.
            return `<video class="ts-workflow-preview" src="${this.tsEscapeAttribute(tsPreviewURL)}" muted loop playsinline preload="metadata"></video>`;
        }
        const tsImageClass = this.tsIsWorkflowSection() ? ` class="ts-workflow-preview"` : "";
        // A placeholder preview means generation failed (corrupt file, missing
        // ffmpeg) and will not be retried until the file changes — say so
        // instead of leaving the user with a silent grey tile.
        const tsPlaceholderTitle = !this.tsIsWorkflowSection() && tsItem?.preview_is_placeholder
            ? ` title="${this.tsEscapeAttribute(this.tsT("tooltip.previewUnavailable", "No preview could be generated for this file (unsupported, corrupt, or a missing tool). Rebuild Cache retries it."))}"`
            : "";
        return `<img${tsImageClass}${tsPlaceholderTitle} src="${this.tsEscapeAttribute(tsPreviewURL)}" alt="${this.tsEscapeAttribute(tsItem?.filename || "")}" loading="eager" decoding="async" fetchpriority="low" draggable="false">`;
    }

    tsPlayGridEntrance() {
        const tsContent = this.tsRefs?.tsGalleryContent;
        if (!tsContent) {
            return;
        }
        tsContent.dataset.entering = "true";
        // Clear the flag after the CSS animation window so it never sticks and
        // does not replay on the next scroll re-render.
        window.clearTimeout(this.tsGridEntranceTimer);
        this.tsGridEntranceTimer = window.setTimeout(() => {
            if (this.tsRefs?.tsGalleryContent) {
                delete this.tsRefs.tsGalleryContent.dataset.entering;
            }
        }, 260);
    }

    tsRenderSkeletonGrid(tsMetrics) {
        const tsGap = tsMetrics.tsGap;
        const tsPaddingTop = tsMetrics.tsPaddingTop;
        const tsPaddingLeft = tsMetrics.tsPaddingLeft;
        const tsCardWidth = tsMetrics.tsCardWidth;
        const tsCardHeight = tsMetrics.tsCardHeight;
        const tsColumns = Math.max(1, tsMetrics.tsColumns);
        const tsRowHeight = tsMetrics.tsRowHeight;
        const tsViewportHeight = Math.max(0, Number(this.tsRefs.tsGalleryScroll.clientHeight || 0));
        // Enough skeletons to cover roughly one viewport, rounded up to a full
        // row and capped so a huge window never renders hundreds of nodes.
        const tsRows = Math.min(6, Math.max(2, Math.ceil((tsViewportHeight + tsRowHeight) / tsRowHeight)));
        const tsCount = tsColumns * tsRows;
        const tsSkeletonKey = `skeleton:${tsColumns}:${tsCardWidth}:${tsCount}`;
        this.tsRefs.tsGallerySpacer.style.height = `${tsPaddingTop + tsRows * tsRowHeight}px`;
        if (this.tsLastGridMarkupKey === tsSkeletonKey) {
            return;
        }
        this.tsLastGridMarkupKey = tsSkeletonKey;
        const tsCards = [];
        for (let tsIndex = 0; tsIndex < tsCount; tsIndex += 1) {
            const tsColumn = tsIndex % tsColumns;
            const tsRow = Math.floor(tsIndex / tsColumns);
            const tsLeft = tsPaddingLeft + tsColumn * (tsCardWidth + tsGap);
            const tsTop = tsPaddingTop + tsRow * tsRowHeight;
            tsCards.push(
                `<div class="ts-card ts-card-skeleton" aria-hidden="true" style="width:${tsCardWidth}px;height:${tsCardHeight}px;transform:translate(${tsLeft}px,${tsTop}px);"><div class="ts-card-media"></div></div>`,
            );
        }
        this.tsRefs.tsGalleryContent.innerHTML = tsCards.join("");
    }

    tsBuildEmptyState() {
        // Which "nothing here" story to tell. The distinction matters: a first
        // run with an empty library needs onboarding, a fruitless filename
        // search needs the prompt-scope escape hatch, and an over-filtered view
        // needs a way back — three very different next actions.
        if (this.tsState.tsFetchError) {
            return {
                tsTitle: this.tsT("empty.errorTitle", "Could not load the library."),
                tsLines: [tsExplainError(this.tsState.tsFetchError)],
                tsAction: { tsAction: "retry", tsLabel: this.tsT("empty.retryAction", "Try again") },
            };
        }
        const tsContext = this.tsBuildFilterContext();
        if (this.tsIsWorkflowSection()) {
            const tsOpenInOtherFolders = this.tsWorkflowOpenedOnly && this.tsState.tsMode === "tree"
                && this.tsState.tsFolder && this.tsState.tsFolders?.length > 0;
            return {
                tsTitle: this.tsWorkflowOpenedOnly
                    ? this.tsT("empty.openedWorkflows", "No open workflows match the current filters.")
                    : this.tsT("empty.workflows", "No workflows match the current filters."),
                tsLines: tsContext,
                tsAction: tsOpenInOtherFolders
                    ? { tsAction: "open-workflows-all-folders", tsLabel: this.tsT("empty.openedAllFolders", "Show open workflows from all folders") }
                    : this.tsState.tsSearch
                    ? { tsAction: "clear-search", tsLabel: this.tsT("empty.clearSearchAction", "Clear search") }
                    : this.tsWorkflowOpenedOnly ? { tsAction: "show-all-workflows", tsLabel: this.tsT("button.workflowShowAll", "Show all workflows") } : null,
            };
        }
        const tsSearchText = String(this.tsState.tsSearch || "").trim();
        const tsScanStatus = this.tsState.tsScanStatus;
        const tsNeverScanned = !tsScanStatus?.running && !tsScanStatus?.started_at;
        const tsHasFilters = this.tsState.tsFavoritesOnly || this.tsHasActiveFilters() || this.tsState.tsTypes.size > 0;
        if (!tsHasFilters && tsSearchText && this.tsState.tsSearchScope !== "all") {
            return {
                tsTitle: this.tsT("empty.searchTitle", "Nothing found by filename."),
                tsLines: [this.tsT("empty.searchHint", "This search only looks at filenames."), ...tsContext],
                tsAction: { tsAction: "search-prompts", tsLabel: this.tsT("empty.searchPromptsAction", "Search descriptions and model names too") },
            };
        }
        if (tsHasFilters) {
            // Filters and the search are separate things: resetting the
            // filters keeps what the user typed.
            const tsTypes = [...this.tsState.tsTypes];
            const tsTypeTitles = {
                image: this.tsT("empty.filteredImage", "No images match these conditions."),
                video: this.tsT("empty.filteredVideo", "No videos match these conditions."),
                audio: this.tsT("empty.filteredAudio", "No audio files match these conditions."),
                "3d": this.tsT("empty.filtered3d", "No 3D assets match these conditions."),
            };
            return {
                tsTitle: tsTypes.length === 1 ? tsTypeTitles[tsTypes[0]] : this.tsT("empty.title", "No assets match the current filters."),
                tsLines: [...tsContext, ...(tsSearchText ? [this.tsT("empty.filtersKeepSearch", "Resetting filters keeps your search text.")] : [])],
                tsAction: { tsAction: "clear-filters", tsLabel: this.tsFilterResetLabel() },
                tsAlternative: tsSearchText && this.tsState.tsSearchScope !== "all"
                    ? { tsAction: "search-prompts", tsLabel: this.tsT("empty.searchPromptsAction", "Search descriptions and model names too") }
                    : null,
            };
        }
        if (tsSearchText) {
            return {
                tsTitle: this.tsT("empty.searchAllTitle", "Nothing found in filenames, prompts or models."),
                tsLines: tsContext,
                tsAction: { tsAction: "clear-search", tsLabel: this.tsT("empty.clearSearchAction", "Clear search") },
            };
        }
        if ((this.tsState.tsRootId && this.tsState.tsRootId !== "all")
            || (this.tsState.tsMode === "tree" && this.tsState.tsFolder)) {
            return {
                tsTitle: this.tsT("empty.folder", "No assets have been found in the selected folder."),
                tsLines: tsContext,
                tsAction: { tsAction: "rescan", tsLabel: this.tsT("button.rescan", "Refresh file list") },
            };
        }
        if (tsNeverScanned || this.tsState.tsItems.length === 0) {
            return {
                tsTitle: this.tsT("empty.onboardTitle", "Your library is empty."),
                tsLines: [this.tsT("empty.onboardScope", "Files you create in ComfyUI will appear here.")],
                tsAction: { tsAction: "rescan", tsLabel: this.tsT("button.rescan", "Refresh file list") },
            };
        }
        return { tsTitle: this.tsT("empty.title", "No assets match the current filters."), tsLines: [], tsAction: null };
    }

    tsFilterResetLabel() {
        const tsFavorites = this.tsState.tsFavoritesOnly;
        const tsTypes = this.tsState.tsTypes.size > 0;
        const tsRanges = this.tsHasActiveFilters();
        if (tsFavorites && !tsTypes && !tsRanges) return this.tsT("empty.includeUnstarred", "Include unstarred files");
        if (tsTypes && !tsFavorites && !tsRanges) return this.tsT("empty.allTypes", "Show all file types");
        if (!tsTypes && !tsFavorites) return this.tsT("filter.clear", "Reset ranges");
        const tsGroups = [];
        if (tsFavorites) tsGroups.push(this.tsT("button.favorites", "Favorites"));
        if (tsTypes) tsGroups.push(this.tsT("filter.types", "File types"));
        if (tsRanges) tsGroups.push(this.tsT("filter.ranges", "Ranges"));
        return this.tsT("empty.resetGroups", "Reset filters ({groups})").replace("{groups}", tsGroups.join(", "));
    }

    tsBuildFilterContext() {
        const tsState = this.tsState;
        const tsLines = [];
        if (tsState.tsSearch) tsLines.push(this.tsT("filter.contextSearch", "Search: “{query}”").replace("{query}", () => tsState.tsSearch));
        if (!this.tsIsWorkflowSection()) {
            if (tsState.tsTypes?.size) tsLines.push(this.tsT("filter.contextTypes", "Types: {types}").replace("{types}", [...tsState.tsTypes].map((tsType) => this.tsT(`type.${tsType}`, tsType)).join(", ")));
            if (tsState.tsFavoritesOnly) tsLines.push(this.tsT("button.favorites", "Favorites"));
            const tsAny = this.tsT("filter.any", "any");
            if (tsState.tsFilterDateFrom || tsState.tsFilterDateTo) {
                tsLines.push(this.tsT("filter.contextDate", "Date: {from} – {to}")
                    .replace("{from}", tsState.tsFilterDateFrom || tsAny).replace("{to}", tsState.tsFilterDateTo || tsAny));
            }
            for (const [tsLabel, tsMin, tsMax] of [
                [this.tsT("filter.width", "Width"), tsState.tsFilterMinWidth, tsState.tsFilterMaxWidth],
                [this.tsT("filter.height", "Height"), tsState.tsFilterMinHeight, tsState.tsFilterMaxHeight],
                [this.tsT("filter.duration", "Duration (s)"), tsState.tsFilterMinDuration, tsState.tsFilterMaxDuration],
            ]) {
                if (tsMin || tsMax) tsLines.push(`${tsLabel}: ${tsMin || tsAny} – ${tsMax || tsAny}`);
            }
        }
        const tsRoot = tsState.tsRoots?.find((tsItem) => tsItem.root_id === tsState.tsRootId);
        if (!this.tsIsWorkflowSection() && tsState.tsRootId !== "all" && tsRoot?.label) tsLines.push(this.tsRootLabel(tsRoot));
        if (tsState.tsMode === "tree" && tsState.tsFolder) tsLines.push(tsState.tsFolder);
        return tsLines;
    }

    tsRootLabel(tsRoot) {
        return tsLocalizeRoot(tsRoot.root_id, tsRoot.label, (tsKey, tsFallback) => this.tsT(tsKey, tsFallback));
    }

    tsBuildEmptyStateMarkup() {
        const tsState = this.tsBuildEmptyState();
        const tsLinesMarkup = tsState.tsLines
            .map((tsLine) => `<p class="ts-empty-line">${this.tsEscapeHTML(tsLine)}</p>`)
            .join("");
        const tsActionMarkup = [tsState.tsAction, tsState.tsAlternative].filter(Boolean)
            .map(({ tsAction, tsLabel }) => `<button class="ts-empty-action" type="button" data-empty-action="${this.tsEscapeAttribute(tsAction)}">${this.tsEscapeHTML(tsLabel)}</button>`)
            .join(" ");
        return `
            <div class="ts-empty-card">
                <p class="ts-empty-title">${this.tsEscapeHTML(tsState.tsTitle)}</p>
                ${tsLinesMarkup}
                ${tsActionMarkup}
            </div>
        `;
    }

    tsHandleEmptyStateClick(tsEvent) {
        const tsButton = tsEvent.target.closest("[data-empty-action]");
        if (!tsButton) {
            return;
        }
        const tsAction = tsButton.dataset.emptyAction;
        if (tsAction === "search-prompts") {
            this.tsState.tsSearchScope = "all";
            this.tsRenderSearchHint();
            this.tsQueueSaveUISettings();
            this.tsFetchAssets(true);
        } else if (tsAction === "clear-filters") {
            this.tsState.tsFavoritesOnly = false;
            this.tsState.tsTypes.clear();
            this.tsRenderFavoritesToggle();
            this.tsRenderTypeChips();
            this.tsClearFilters();
        } else if (tsAction === "clear-search") {
            this.tsState.tsSearch = "";
            this.tsRefs.tsSearch.value = "";
            this.tsSyncSectionSettingsFromActive();
            this.tsQueueSaveUISettings();
            this.tsFetchAssets(true);
        } else if (tsAction === "retry") {
            this.tsState.tsFetchError = null;
            this.tsFetchAssets(true);
        } else if (tsAction === "rescan") {
            void this.tsRequestRescan();
        } else if (tsAction === "open-workflows-all-folders") {
            this.tsSelectTreeFolder(this.tsState.tsRootId, "");
        } else if (tsAction === "show-all-workflows") {
            this.tsSetWorkflowOpenedOnly(false);
        }
    }

    tsRenderGrid(tsForce = false) {
        const tsItems = this.tsState.tsItems;
        const tsWorkflowSection = this.tsIsWorkflowSection();
        const tsMetrics = this.tsGetGridMetrics();
        const tsPaddingTop = tsMetrics.tsPaddingTop;
        const tsPaddingBottom = tsMetrics.tsPaddingBottom;
        const tsCardWidth = tsMetrics.tsCardWidth;
        const tsColumns = tsMetrics.tsColumns;
        const tsRowHeight = tsMetrics.tsRowHeight;

        const tsRowCount = Math.ceil(tsItems.length / tsColumns);
        const tsSpacerHeight = Math.max(0, tsPaddingTop + tsPaddingBottom + tsRowCount * tsRowHeight);
        this.tsRefs.tsGallerySpacer.style.height = `${tsSpacerHeight}px`;

        // First-load skeletons: while the very first page is in flight and the
        // list is still empty, show shimmer placeholders instead of an empty
        // panel that then snaps to a full grid. Only when the list is genuinely
        // empty (not loading) do we fall back to the empty message.
        const tsShowSkeletons = tsItems.length === 0
            && this.tsState.tsLoading
            && !this.tsHasLoadedOnce
            && this.tsState.tsSettingsHydrated;
        if (tsShowSkeletons) {
            if (this.tsHoveredPreviewCard) this.tsStopGalleryPreview();
            this.tsRefs.tsEmpty.textContent = "";
            this.tsLastEmptyMarkup = "";
            this.tsRenderSkeletonGrid(tsMetrics);
            return;
        }

        // Rewritten only when it changes, so a focused "Try again" or "Rescan"
        // button survives the renders a scan's progress events trigger.
        const tsEmptyMarkup = tsItems.length === 0 && !this.tsState.tsAppendFailed ? this.tsBuildEmptyStateMarkup() : "";
        if (this.tsLastEmptyMarkup !== tsEmptyMarkup) {
            this.tsLastEmptyMarkup = tsEmptyMarkup;
            this.tsRefs.tsEmpty.innerHTML = tsEmptyMarkup;
        }
        if (tsItems.length === 0) {
            this.tsRefs.tsGalleryContent.innerHTML = "";
            if (this.tsHoveredPreviewCard) this.tsStopGalleryPreview();
            this.tsLastGridMarkupKey = "empty";
            return;
        }

        const tsWindow = this.tsGetVisibleWindow(tsMetrics);
        const tsScrollTop = tsWindow.tsScrollTop;
        const tsViewportHeight = tsWindow.tsViewportHeight;
        const tsStartRow = tsWindow.tsStartRow;
        const tsEndRow = Math.min(tsRowCount, tsWindow.tsEndRow);
        const tsVisibleStartIndex = tsStartRow * tsColumns;
        const tsVisibleEndIndex = Math.min(tsItems.length, tsEndRow * tsColumns);
        const tsVisibleItems = tsItems.slice(tsVisibleStartIndex, tsVisibleEndIndex);
        const tsMarkupKey = [
            this.tsItemsRevision,
            this.tsState.tsMode,
            tsColumns,
            tsCardWidth,
            tsVisibleStartIndex,
            tsVisibleEndIndex,
            tsItems.length,
        ].join("::");
        const tsWantsMore = () => this.tsState.tsHasMore
            && !this.tsState.tsAppendFailed
            && !this.tsState.tsLoading
            && tsScrollTop + tsViewportHeight >= tsSpacerHeight - 480;
        // Checked BEFORE any markup is built. Near the end of the list every
        // scroll event schedules a render; building every visible card's
        // markup only to find nothing changed was the whole cost of it.
        if (!tsForce && this.tsLastGridMarkupKey === tsMarkupKey) {
            this.ts3DQueue.tsScheduleVisible(tsVisibleItems);
            if (tsWantsMore()) {
                this.tsFetchAssets(false);
            }
            return;
        }
        // One-shot fade only when the real grid replaces skeletons (fresh
        // data) — never on virtualized scroll re-renders, so scrolling stays
        // flicker-free.
        const tsEnteringFromSkeleton = String(this.tsLastGridMarkupKey || "").startsWith("skeleton:");
        this.tsLastGridMarkupKey = tsMarkupKey;
        this.tsReconcileGridCards(tsVisibleStartIndex, tsVisibleEndIndex, tsMetrics, tsWorkflowSection, tsWindow);
        if (this.tsHoveredPreviewCard && !this.tsHoveredPreviewCard.isConnected) this.tsStopGalleryPreview();
        if (tsEnteringFromSkeleton) {
            this.tsPlayGridEntrance();
        }
        this.ts3DQueue.tsScheduleVisible(tsVisibleItems);
        if (tsWantsMore()) {
            this.tsFetchAssets(false);
        }
    }

    // Keyed update of the card layer. A card whose markup did not change keeps
    // its DOM node and only moves: its image is not decoded again, a hovered
    // preview keeps playing and a focused button keeps focus. Rebuilding the
    // whole layer with innerHTML on every row scrolled past did all three.
    tsReconcileGridCards(tsStartIndex, tsEndIndex, tsMetrics, tsWorkflowSection, tsWindow) {
        const tsContent = this.tsRefs.tsGalleryContent;
        const tsItems = this.tsState.tsItems;
        const tsExisting = new Map();
        for (const tsNode of [...tsContent.children]) {
            const tsNodeId = tsNode.dataset?.cardId;
            if (tsNodeId !== undefined && typeof tsNode.tsCardMarkup === "string") {
                tsExisting.set(tsNodeId, tsNode);
            } else {
                // Skeletons and anything else from an older render.
                tsNode.remove();
            }
        }
        if (!this.tsCardTemplate) {
            this.tsCardTemplate = document.createElement("template");
        }
        const tsFreshNodes = [];
        const tsTopEdge = tsWindow.tsScrollTop;
        const tsBottomEdge = tsTopEdge + tsWindow.tsViewportHeight;
        for (let tsIndex = tsStartIndex; tsIndex < tsEndIndex; tsIndex += 1) {
            const tsItem = tsItems[tsIndex];
            const tsKey = String(tsItem.id);
            let tsNode = tsExisting.get(tsKey);
            const tsUnchanged = tsNode && tsNode.tsRevision === this.tsItemsRevision
                && tsNode.tsMetrics === tsMetrics && tsNode.tsLocale === this.tsState.tsLocale
                && tsNode.tsItem === tsItem && tsItem.type !== "3d";
            const tsMarkup = tsUnchanged ? tsNode.tsCardMarkup : this.tsBuildCardMarkup(tsItem, tsWorkflowSection, tsMetrics);
            if (tsNode && tsNode.tsCardMarkup === tsMarkup) {
                tsExisting.delete(tsKey);
            } else {
                if (tsNode) {
                    tsExisting.delete(tsKey);
                    tsNode.remove();
                }
                this.tsCardTemplate.innerHTML = tsMarkup;
                tsNode = this.tsCardTemplate.content.firstElementChild;
                tsNode.tsCardMarkup = tsMarkup;
                tsFreshNodes.push(tsNode);
                if (tsWorkflowSection) {
                    const tsCover = tsNode.querySelector(".ts-workflow-cover");
                    if (tsCover) {
                        void tsWorkflowCoverURL(tsItem).then((tsURL) => {
                            tsCover.src = tsURL;
                        }).catch((tsError) => tsConsoleWarn("Timesaver Artius Browser failed to draw workflow cover", tsError));
                    }
                }
            }
            tsNode.tsRevision = this.tsItemsRevision;
            tsNode.tsMetrics = tsMetrics;
            tsNode.tsLocale = this.tsState.tsLocale;
            tsNode.tsItem = tsItem;
            const tsColumn = tsIndex % tsMetrics.tsColumns;
            const tsRow = Math.floor(tsIndex / tsMetrics.tsColumns);
            const tsLeft = tsMetrics.tsPaddingLeft + tsColumn * (tsMetrics.tsCardWidth + tsMetrics.tsGap);
            const tsTop = tsMetrics.tsPaddingTop + tsRow * tsMetrics.tsRowHeight;
            const tsInView = tsTop < tsBottomEdge && tsTop + tsMetrics.tsCardHeight > tsTopEdge;
            if (tsNode.tsInView !== tsInView) {
                tsNode.tsInView = tsInView;
                const tsImage = tsNode.querySelector("img");
                if (tsImage) tsImage.fetchPriority = tsInView ? "auto" : "low";
            }
            const tsTransform = `translate(${tsLeft}px,${tsTop}px)`;
            if (tsNode.style.transform !== tsTransform) {
                tsNode.style.transform = tsTransform;
            }
            const tsIndexText = String(tsIndex);
            if (tsNode.dataset.cardIndex !== tsIndexText) {
                tsNode.dataset.cardIndex = tsIndexText;
            }
            const tsSelectedText = String(this.tsState.tsSelection.has(tsItem.id));
            if (tsNode.dataset.selected !== tsSelectedText) {
                tsNode.dataset.selected = tsSelectedText;
                tsNode.setAttribute("aria-selected", tsSelectedText);
            }
            if (tsWorkflowSection) {
                // Keep the thumbnail and keyboard focus when another tab becomes active.
                const tsBadge = tsNode.querySelector('[data-kind="workflow-opened"]');
                const tsOpened = this.tsWorkflowTabs?.tsPaths.has(tsItem.relative_path);
                const tsActive = tsOpened && this.tsWorkflowTabs.tsActivePath === tsItem.relative_path;
                const tsStatus = tsOpened
                    ? (tsActive ? this.tsT("badge.workflowActive", "Active") : this.tsT("badge.workflowOpened", "Opened"))
                    : "";
                tsBadge.hidden = !tsStatus;
                tsBadge.dataset.current = String(Boolean(tsActive));
                if (tsBadge.textContent !== tsStatus) {
                    tsBadge.textContent = tsStatus;
                    if (tsStatus) tsNode.setAttribute("aria-description", tsStatus);
                    else tsNode.removeAttribute("aria-description");
                }
            }
        }
        for (const tsStale of tsExisting.values()) {
            tsStale.remove();
        }
        if (tsFreshNodes.length) {
            tsContent.append(...tsFreshNodes);
        }
    }

    // One card, WITHOUT its position, index or selection: those change on
    // every scroll or click and are applied to the node directly, so equal
    // markup really means "nothing on this card changed".
    tsBuildCardMarkup(tsItem, tsWorkflowSection, tsMetrics) {
        const tsWorkflowFolderBadge = tsWorkflowSection && tsPref("Folder")
            ? String(tsItem.folder_path || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, "")
            : "";
        const tsBadges = tsWorkflowSection || !tsPref("Type") ? [] : [this.tsT(`type.${tsItem.type}`, tsItem.type).toUpperCase()];
        const tsResolutionBadge = tsPref("Resolution") && Number(tsItem.width) > 0 && Number(tsItem.height) > 0
            ? `${tsItem.width}x${tsItem.height}`
            : "";
        const tsDurationBadge = tsPref("Duration") && tsFormatCardDuration(tsItem.duration);
        const tsFPSBadge = tsPref("FPS") && tsItem.type === "video" ? tsFormatCardFPS(tsItem.fps) : "";
        if (tsItem.type === "image" && tsResolutionBadge) {
            tsBadges.push(tsResolutionBadge);
        }
        if (tsItem.type === "video") {
            if (tsResolutionBadge) {
                tsBadges.push(tsResolutionBadge);
            }
            if (tsFPSBadge) {
                tsBadges.push(tsFPSBadge);
            }
            if (tsDurationBadge) {
                tsBadges.push(tsDurationBadge);
            }
        }
        if (tsItem.type === "audio" && tsDurationBadge) {
            tsBadges.push(tsDurationBadge);
        }
        const tsShowCopyAction = !tsWorkflowSection && tsCanCopyPrompt(tsItem);
        const tsShowWorkflowAction = !tsWorkflowSection && Boolean(tsItem.has_workflow);
        const tsPreviewURL = this.tsResolveCardPreviewURL(tsItem);
        const tsMediaMarkup = this.tsBuildCardMediaMarkup(tsItem, tsPreviewURL);
        const tsDeleteAllowed = tsWorkflowSection || tsItem.allow_delete;
        // Every card button carries its full name for assistive technology;
        // the icon itself is decorative to a screen reader.
        const tsButtons = { "load-workflow": "Load", copy: "CopyPrompt", workflow: "CopyWorkflow", download: "Download", delete: "Trash" };
        const tsActionButton = (tsAction, tsLabel, tsExtra = "") => !tsPref(tsButtons[tsAction]) ? "" : `<button type="button" data-action="${tsAction}" data-card-id="${tsItem.id}" title="${this.tsEscapeAttribute(tsLabel)}" aria-label="${this.tsEscapeAttribute(tsLabel)}"${tsExtra}>${tsCardIcon(tsAction)}</button>`;
        const tsFavoriteLabel = tsItem.is_favorite
            ? this.tsT("button.unfavorite", "Remove from favorites")
            : this.tsT("button.favorite", "Add to favorites");
        return `
            <div
                class="ts-card"
                role="option"
                aria-label="${this.tsEscapeAttribute(tsItem.filename || (tsWorkflowSection ? this.tsT("type.workflow", "Workflow") : ""))}"
                ${tsItem.filename ? `title="${this.tsEscapeAttribute(tsItem.filename)}"` : ""}
                tabindex="-1"
                data-card-id="${tsItem.id}"
                draggable="${tsWorkflowSection ? "false" : "true"}"
                style="width:${tsMetrics.tsCardWidth}px;height:${tsMetrics.tsCardHeight}px;"
            >
                <div class="ts-card-media">
                    ${tsMediaMarkup}
                    ${tsWorkflowSection || !tsPref("Favorite") ? "" : `
                        <button
                            class="ts-card-favorite"
                            type="button"
                            data-action="favorite"
                            data-card-id="${tsItem.id}"
                            data-favorite="${String(Boolean(tsItem.is_favorite))}"
                            aria-pressed="${String(Boolean(tsItem.is_favorite))}"
                            title="${this.tsEscapeAttribute(tsFavoriteLabel)}"
                            aria-label="${this.tsEscapeAttribute(tsFavoriteLabel)}"
                        >★</button>
                    `}
                    <div class="ts-card-actions">
                        ${tsWorkflowSection ? tsActionButton("load-workflow", this.tsT("button.loadWorkflow", "Load Workflow")) : ""}
                        ${tsShowCopyAction ? tsActionButton("copy", this.tsT("button.copyPrompt", "Copy Prompt")) : ""}
                        ${tsShowWorkflowAction ? tsActionButton("workflow", this.tsT("button.copyWorkflow", "Copy Workflow")) : ""}
                        ${tsActionButton("download", this.tsT("button.download", "Download"))}
                        ${tsActionButton(
                            "delete",
                            tsDeleteAllowed
                                ? this.tsT("button.moveToTrash", "Move to trash")
                                : this.tsT("tooltip.deleteNotAllowed", "Deleting is turned off for this folder"),
                            tsDeleteAllowed ? "" : " disabled",
                        )}
                    </div>
                    <div class="ts-card-badges">
                        ${tsWorkflowFolderBadge ? `
                            <div class="ts-card-badge" data-kind="workflow-folder" title="${this.tsEscapeAttribute(tsWorkflowFolderBadge)}">${this.tsEscapeHTML(tsWorkflowFolderBadge)}</div>
                        ` : ""}
                        ${tsWorkflowSection ? '<div class="ts-card-badge" data-kind="workflow-opened" hidden></div>' : ""}
                        ${tsBadges.map((tsBadge, tsBadgeIndex) => `
                            <div class="ts-card-badge" data-kind="${tsBadgeIndex === 0 && tsPref("Type") ? "type" : "meta"}">${this.tsEscapeHTML(tsBadge)}</div>
                        `).join("")}
                    </div>
                </div>
                ${!tsWorkflowSection && this.tsShowCardFilename() && tsItem.filename ? `<div class="ts-card-filename" dir="auto" aria-hidden="true">${this.tsEscapeHTML(tsItem.filename)}</div>` : ""}
            </div>
        `.trim();
    }

    tsRenderSelectionButtons() {
        const tsSelectedItems = this.tsGetSelectedItems();
        const tsWorkflowSection = this.tsIsWorkflowSection();
        const tsHeldCount = this.tsCompareFromSearch.size;
        if (this.tsRefs.tsSelectionBar) {
            this.tsRefs.tsSelectionBar.hidden = tsWorkflowSection || (tsSelectedItems.length === 0 && tsHeldCount === 0);
            if (this.tsRefs.tsSelectionBar.hidden && this.tsRefs.tsSelectionOptions?.matches(":popover-open")) {
                this.tsRefs.tsSelectionOptions.hidePopover();
            }
            const tsCount = tsSelectedItems.length
                ? this.tsT("selection.count", "Selected: {count}").replace("{count}", String(tsSelectedItems.length))
                : this.tsT("selection.heldCompare", "Kept for comparison: {count}").replace("{count}", String(tsHeldCount));
            this.tsRefs.tsSelectionCount.textContent = tsCount;
            this.tsRefs.tsSelectionCount.title = this.tsT("shortcuts.clearSelection", "Clear the selection");
            this.tsRefs.tsSelectionCount.setAttribute("aria-label", `${tsCount}. ${this.tsRefs.tsSelectionCount.title}`);
        }
        const tsDeletableCount = tsWorkflowSection ? 0 : tsSelectedItems.filter((tsItem) => tsItem.allow_delete).length;
        this.tsRefs.tsRescan.disabled = tsWorkflowSection || Boolean(this.tsState.tsScanStatus?.running);
        this.tsRefs.tsRebuildCache.disabled = tsWorkflowSection || Boolean(this.tsState.tsScanStatus?.running);
        this.tsRefs.tsDeleteSelected.disabled = tsDeletableCount === 0;
        // Say how many files the click will move, the way Compare does.
        const tsDeleteText = this.tsDeleteSelectionLabel(tsDeletableCount, tsSelectedItems.length);
        if (this.tsRefs.tsDeleteSelected.textContent !== tsDeleteText) {
            this.tsRefs.tsDeleteSelected.textContent = tsDeleteText;
        }
        this.tsRenderDownloadButton(tsSelectedItems, tsWorkflowSection);
        this.tsRenderExportPromptsButton(tsSelectedItems, tsWorkflowSection);
        this.tsRenderCopyPathsButton(tsSelectedItems, tsWorkflowSection);
        const tsCompareCandidates = [...this.tsCompareFromSearch.values(), ...tsSelectedItems];
        this.tsRenderCompareButton(tsCompareCandidates, tsWorkflowSection);
        const tsDeleteHint = tsSelectedItems.length > tsDeletableCount && !tsWorkflowSection
            ? this.tsT("selection.deleteSubset", "Can move {count} of {total} selected files to trash; deletion is disabled in the other folders.")
                .replace("{count}", String(tsDeletableCount)).replace("{total}", String(tsSelectedItems.length))
            : this.tsT("tooltip.deleteSelected", "Delete selected assets from allowed roots.");
        this.tsRefs.tsDeleteSelected.title = tsDeleteHint;
        this.tsRefs.tsDeleteSelected.setAttribute("aria-description", tsDeleteHint);
        if (this.tsRefs.tsSelectionStatus) {
            const tsCompare = this.tsResolveCompareSelection(tsCompareCandidates);
            const tsText = !tsWorkflowSection && tsHeldCount && tsSelectedItems.length
                ? this.tsT("selection.heldCompare", "Kept for comparison: {count}").replace("{count}", String(tsHeldCount))
                : !tsWorkflowSection && tsCompareCandidates.length > 0
                    && (tsCompare.length !== tsCompareCandidates.length || tsCompare.length < TS_COMPARE_MIN_ITEMS)
                    ? this.tsBuildCompareHint(tsCompareCandidates, tsCompare) : "";
            this.tsRefs.tsSelectionStatus.hidden = !tsText;
            if (this.tsRefs.tsSelectionStatus.textContent !== tsText) this.tsRefs.tsSelectionStatus.textContent = tsText;
        }
    }

    tsDeleteSelectionLabel(tsCount, tsTotal) {
        if (tsTotal < 2) return this.tsT("button.moveToTrash", "Move to trash");
        if (tsCount < tsTotal) {
            return this.tsT("selection.deleteSubsetAction", "Move {count} of {total} to trash").replace("{count}", tsCount).replace("{total}", tsTotal);
        }
        return this.tsT("selection.deleteCount", "Move to trash ({count})").replace("{count}", tsCount);
    }

    tsRenderDownloadButton(tsSelectedItems, tsWorkflowSection) {
        const tsButton = this.tsRefs.tsDownloadSelected;
        if (!tsButton) {
            return;
        }
        const tsCount = tsWorkflowSection ? 0 : tsSelectedItems.length;
        let tsText = this.tsT("button.download", "Download");
        if (this.tsArchiveBusy) {
            tsText = this.tsT("status.archivePacking", "Packing...");
        }
        tsButton.disabled = tsCount === 0 || Boolean(this.tsArchiveBusy);
        tsButton.setAttribute?.("aria-label", this.tsArchiveBusy ? tsText : this.tsT("button.downloadSelected", "Download Selected"));
        if (tsButton.textContent !== tsText) {
            tsButton.textContent = tsText;
        }
    }

    tsDownloadSelected() {
        const tsSelectedItems = this.tsGetSelectedItems();
        if (tsSelectedItems.length === 1) {
            // One file needs no archive: the original downloads as it is.
            tsOpenDownload(tsSelectedItems[0]);
            return;
        }
        void this.tsDownloadAssetsAsArchive(tsSelectedItems);
    }

    async tsDownloadAssetsAsArchive(tsAssets) {
        this.tsClearActionFeedback();
        const tsIds = (Array.isArray(tsAssets) ? tsAssets : [])
            .map((tsAsset) => Number(tsAsset?.id))
            .filter((tsId) => Number.isInteger(tsId) && tsId > 0);
        if (tsIds.length === 0 || this.tsArchiveBusy) {
            return;
        }
        this.tsArchiveBusy = true;
        this.tsRenderSelectionButtons();
        // A handful of images is packed before anyone could read a toast; it
        // only appears when the packing is long enough to need explaining.
        const tsPreparingTimer = window.setTimeout(() => {
            tsShowToast(
                "info",
                this.tsT("toast.archivePreparing", "Packing {count} files into a ZIP...").replace("{count}", String(tsIds.length)),
            );
        }, tsPanelSettings.archive.preparingToastDelayMs);
        try {
            const tsResult = await tsPostJSON(`${tsRouteBase}/archive`, { ids: tsIds });
            // A plain link to the finished file, so the browser's own download
            // manager takes it: progress, pause, no copy of the archive in
            // page memory.
            tsOpenDownload({ file_url: tsResult?.url, filename: tsResult?.filename || "artius-browser.zip" });
            const tsSkipped = Number(tsResult?.skipped) || 0;
            if (tsSkipped > 0) {
                tsShowToast(
                    "warn",
                    this.tsT("toast.archiveSkipped", "{count} files were not added to the archive").replace("{count}", String(tsSkipped)),
                    this.tsT("toast.archiveSkippedHint", "They were moved or deleted, are open in another program, or their folder is no longer configured."),
                );
            }
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser failed to build the ZIP archive", tsError);
            const tsStatus = String(tsError?.message || "").split(" ", 1)[0];
            if (tsStatus === "507") {
                this.tsReportActionFailure(this.tsT("toast.archiveNoSpace", "Not enough disk space for the archive"), tsError);
            } else if (tsStatus === "404") {
                this.tsReportActionFailure(this.tsT("toast.archiveEmpty", "None of the selected files could be found"), tsError);
            } else {
                this.tsReportActionFailure(this.tsT("toast.archiveFailed", "Could not create the ZIP archive"), tsError);
            }
        } finally {
            window.clearTimeout(tsPreparingTimer);
            this.tsArchiveBusy = false;
            this.tsRenderSelectionButtons();
        }
    }

    // Pictures always may carry a prompt (the detail fetch finds out); video
    // and audio only when the card already says so - the same rule as "P".
    tsResolvePromptExportItems(tsItems) {
        return (Array.isArray(tsItems) ? tsItems : [])
            .filter((tsItem) => tsItem && (tsItem.type === "image" || Boolean(tsItem.has_prompt)));
    }

    tsRenderExportPromptsButton(tsSelectedItems, tsWorkflowSection) {
        const tsButton = this.tsRefs.tsExportPrompts;
        if (!tsButton) {
            return;
        }
        const tsCount = tsWorkflowSection ? 0 : this.tsResolvePromptExportItems(tsSelectedItems).length;
        let tsText = tsCount > 1
            ? this.tsT("menu.exportPrompts", "Download prompt text ({count})").replace("{count}", tsCount)
            : this.tsT("button.exportPrompts", "Download prompt text");
        if (this.tsPromptExportBusy) {
            tsText = this.tsT("status.archivePacking", "Packing...");
        }
        tsButton.disabled = tsCount === 0 || Boolean(this.tsPromptExportBusy);
        if (tsButton.textContent !== tsText) {
            tsButton.textContent = tsText;
        }
    }

    // One asset -> "<name>.txt"; several -> one ZIP with a .txt per asset,
    // built by the backend (POST /prompt_archive) and fetched like the
    // "Download selected" archive.
    async tsExportPrompts(tsAssets) {
        this.tsClearActionFeedback();
        const tsItems = this.tsResolvePromptExportItems(tsAssets);
        if (tsItems.length === 0 || this.tsPromptExportBusy) {
            return;
        }
        const tsSingle = tsItems.length === 1;
        this.tsPromptExportBusy = true;
        this.tsRenderSelectionButtons();
        try {
            if (tsSingle) {
                await this.tsExportSinglePrompt(tsItems[0]);
                return;
            }
            const tsResult = await tsPostJSON(`${tsRouteBase}/prompt_archive`, { ids: tsItems.map((tsItem) => tsItem.id) });
            tsOpenDownload({ file_url: tsResult?.url, filename: tsResult?.filename || "artius-browser-prompts.zip" });
            const tsSkipped = Number(tsResult?.skipped) || 0;
            if (tsSkipped > 0) {
                tsShowToast(
                    "warn",
                    this.tsT("toast.promptExportSkipped", "{count} selected files have no prompt and were left out").replace("{count}", String(tsSkipped)),
                );
            }
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser failed to export prompts", tsError);
            const tsStatus = String(tsError?.message || "").split(" ", 1)[0];
            if (tsSingle) {
                if (this.tsRefs.tsSelectionOptions.matches(":popover-open")) this.tsRefs.tsSelectionOptions.hidePopover();
                this.tsReportActionFailure(
                    this.tsT("toast.promptReadFailed", "Could not read the file details"),
                    tsError,
                    () => void this.tsExportPrompts(tsItems),
                );
            } else if (tsStatus === "404") {
                tsShowToast("info", this.tsT("toast.noPromptsToExport", "None of the selected files has a prompt"));
            } else if (tsStatus === "507") {
                this.tsReportActionFailure(this.tsT("toast.archiveNoSpace", "Not enough disk space for the archive"), tsError);
            } else {
                this.tsReportActionFailure(this.tsT("toast.promptExportFailed", "Could not export the prompts"), tsError);
            }
        } finally {
            this.tsPromptExportBusy = false;
            this.tsRenderSelectionButtons();
        }
    }

    async tsExportSinglePrompt(tsItem) {
        const tsAsset = this.tsFindItemById(tsItem.id)
            ? await this.tsEnsureAssetDetail(tsItem.id, { tsThrowOnError: true })
            : tsItem.detail_loaded ? tsItem : await tsFetchAssetDetail(tsItem.id);
        const tsPromptText = String(tsAsset?.prompt_text || "");
        if (!tsPromptText.trim()) {
            tsShowToast("info", this.tsT("toast.noPromptToExport", "This file has no prompt"));
            return;
        }
        const tsURL = URL.createObjectURL(new Blob([tsPromptText], { type: "text/plain;charset=utf-8" }));
        tsOpenDownload({ file_url: tsURL, filename: tsBuildPromptFileName(tsAsset.filename) });
        // The click has handed the blob to the download manager; the URL
        // itself is not needed after that.
        window.setTimeout(() => URL.revokeObjectURL(tsURL), 60_000);
    }

    tsRenderCopyPathsButton(tsSelectedItems, tsWorkflowSection) {
        const tsButton = this.tsRefs.tsCopyPaths;
        if (!tsButton) {
            return;
        }
        if (tsButton.dataset.copied) {
            tsButton.textContent = this.tsT("toast.copied", "Copied");
            return;
        }
        const tsCount = tsWorkflowSection ? 0 : tsSelectedItems.filter((tsItem) => tsItem?.native_path || tsItem?.path).length;
        const tsLabel = this.tsT("button.copyPaths", "Copy Paths");
        const tsText = tsCount > 1 ? `${tsLabel} (${tsCount})` : tsLabel;
        tsButton.disabled = tsCount === 0;
        if (tsButton.textContent !== tsText) {
            tsButton.textContent = tsText;
        }
    }

    // Paths on the machine running ComfyUI as the file system spells them
    // (native_path; the lower-cased `path` key only as a fallback for cards
    // from before it existed), in selection order, one per line.
    async tsCopyAssetPaths(tsAssets, tsButton = null) {
        const tsPaths = (Array.isArray(tsAssets) ? tsAssets : [])
            .map((tsAsset) => String(tsAsset?.native_path || tsAsset?.path || ""))
            .filter(Boolean);
        if (tsPaths.length === 0) {
            return;
        }
        const tsCopied = await tsCopyText(tsPaths.join("\n"));
        if (!tsCopied || !tsButton?.isConnected) tsShowToast(
            tsCopied ? "success" : "error",
            tsCopied
                ? (tsPaths.length > 1
                    ? this.tsT("toast.pathsCopied", "{count} paths copied").replace("{count}", String(tsPaths.length))
                    : this.tsT("toast.pathCopied", "Path copied"))
                : this.tsT("toast.copyFailed", "Copy failed"),
        );
        if (tsCopied && tsButton?.isConnected && !tsButton.dataset.copied) {
            // The button confirms where the eye already is; it re-renders
            // with the current count once the moment is over.
            tsButton.dataset.copied = "true";
            tsButton.textContent = this.tsT("toast.copied", "Copied");
            window.setTimeout(() => {
                delete tsButton.dataset.copied;
                this.tsRenderSelectionButtons();
            }, 1200);
        }
    }

    tsRenderCompareButton(tsSelectedItems, tsWorkflowSection) {
        const tsButton = this.tsRefs.tsCompareSelected;
        if (!tsButton) {
            return;
        }
        const tsCompareSelection = tsWorkflowSection ? [] : this.tsResolveCompareSelection(tsSelectedItems);
        const tsLabel = this.tsT("button.compareSelected", "Compare");
        // Keep the comparison hint available after the first selection.
        tsButton.textContent = tsCompareSelection.length >= TS_COMPARE_MIN_ITEMS
            ? tsCompareSelection.length < tsSelectedItems.length
                ? this.tsT("selection.compareSubset", "Compare {count} of {total}")
                    .replace("{count}", String(tsCompareSelection.length)).replace("{total}", String(tsSelectedItems.length))
                : `${tsLabel} (${tsCompareSelection.length})`
            : tsLabel;
        tsButton.disabled = tsCompareSelection.length < TS_COMPARE_MIN_ITEMS;
        tsButton.title = tsSelectedItems.length === 0
            ? this.tsT("tooltip.compareSelected", "Select 2–4 images or videos to compare them.")
            : this.tsBuildCompareHint(tsSelectedItems, tsCompareSelection);
        tsButton.setAttribute?.("aria-label", `${tsButton.textContent}. ${tsButton.title}`);
    }

    tsBuildCompareHint(tsSelectedItems, tsCompareSelection) {
        if (tsCompareSelection.length < TS_COMPARE_MIN_ITEMS) {
            return this.tsT("selection.compareRequires", "Select two photos or two videos to compare.");
        }
        const tsHint = tsCompareSelection[0].type === "image"
            ? this.tsT("selection.compareImages", "Images to compare: {count} of {total} selected files.")
            : this.tsT("selection.compareVideos", "Videos to compare: {count} of {total} selected files.");
        const tsSummary = tsHint.replace("{count}", String(tsCompareSelection.length)).replace("{total}", String(tsSelectedItems.length));
        if (tsSelectedItems.length <= TS_COMPARE_MAX_ITEMS) return tsSummary;
        return [tsSummary, ...tsDisambiguateCompareNames(tsCompareSelection)].join("\n");
    }

    tsResolveCompareSelection(tsSelectedItems = this.tsGetSelectedItems()) {
        // Compare needs one type: the first selected asset decides which, and
        // anything else is ignored rather than refused, so a mixed selection
        // still does something predictable.
        const tsComparable = tsSelectedItems.filter((tsItem) => tsItem?.type === "image" || tsItem?.type === "video");
        if (tsComparable.length < TS_COMPARE_MIN_ITEMS) {
            return [];
        }
        const tsType = tsComparable[0].type;
        const tsSameType = tsComparable.filter((tsItem) => tsItem.type === tsType);
        if (tsSameType.length < TS_COMPARE_MIN_ITEMS) {
            return [];
        }
        return tsSameType.slice(0, TS_COMPARE_MAX_ITEMS);
    }

    tsHoldSearchSelection() {
        const tsCandidates = [...this.tsCompareFromSearch.values(), ...this.tsGetSelectedItems()]
            .filter((tsItem) => tsItem.type === "video" || tsItem.type === "image");
        const tsType = tsCandidates[0]?.type;
        this.tsCompareFromSearch = new Map(tsCandidates.filter((tsItem) => tsItem.type === tsType)
            .slice(0, TS_COMPARE_MAX_ITEMS).map((tsItem) => [tsItem.id, tsItem]));
    }

    tsCompareSelected() {
        const tsCompareSelection = this.tsResolveCompareSelection([...this.tsCompareFromSearch.values(), ...this.tsGetSelectedItems()]);
        if (tsCompareSelection.length < TS_COMPARE_MIN_ITEMS) {
            return;
        }
        this.tsOpenViewer(tsCompareSelection[0].id, tsCompareSelection);
    }

    tsGetSelectedItems() {
        return tsGetSelectedItems(this.tsState.tsItems, this.tsItemIndexById, this.tsState.tsSelection);
    }

    tsFindItemById(tsAssetId) {
        return tsFindItemById(this.tsState.tsItems, this.tsItemIndexById, tsAssetId);
    }

    async tsEnsureAssetDetail(tsAssetId, tsOptions = {}) {
        const tsIndex = this.tsItemIndexById.get(tsAssetId);
        if (tsIndex === undefined || tsIndex < 0) {
            return null;
        }
        const tsAsset = this.tsState.tsItems[tsIndex];
        if (tsAsset.detail_loaded) {
            return tsAsset;
        }
        try {
            const tsDetail = await tsFetchAssetDetail(tsAssetId);
            if (!tsDetail) {
                return tsAsset;
            }
            const tsCurrentIndex = this.tsItemIndexById.get(tsAssetId);
            if (tsCurrentIndex === undefined || this.tsState.tsItems[tsCurrentIndex]?.id !== tsAssetId
                || this.tsState.tsItems[tsCurrentIndex].file_url !== tsAsset.file_url) {
                // The copy still belongs to the clicked file, but a new query
                // may now own its old grid index. Never write over that row.
                return { ...tsAsset, ...tsDetail };
            }
            this.tsState.tsItems[tsCurrentIndex] = { ...this.tsState.tsItems[tsCurrentIndex], ...tsDetail };
            this.tsItemsRevision += 1;
            if (tsCanCopyPrompt(tsAsset) !== tsCanCopyPrompt(this.tsState.tsItems[tsCurrentIndex])) this.tsScheduleGridRender();
            return this.tsState.tsItems[tsCurrentIndex];
        } catch (tsError) {
            if (tsOptions.tsThrowOnError) throw tsError;
            return tsAsset;
        }
    }

    async tsCopyAssetPrompt(tsAssetId, tsButton = null) {
        return this.tsCopyAssetField(tsAssetId, "prompt_text", this.tsT("toast.promptCopied", "Prompt copied"), this.tsT("toast.noPrompt", "No prompt to copy"), tsButton);
    }

    async tsCopyAssetWorkflow(tsAssetId, tsButton = null) {
        return this.tsCopyAssetField(tsAssetId, "workflow_text", this.tsT("toast.workflowCopied", "Workflow copied"), this.tsT("toast.noWorkflow", "No workflow to copy"), tsButton);
    }

    async tsCopyAssetField(tsAssetId, tsField, tsSuccess, tsEmpty, tsButton) {
        if (tsButton?.hasAttribute("aria-busy")) return;
        this.tsClearActionFeedback();
        tsButton?.setAttribute("aria-busy", "true");
        try {
            const tsAsset = await this.tsEnsureAssetDetail(tsAssetId, { tsThrowOnError: true });
            if (!tsAsset?.[tsField]) {
                tsShowToast("info", tsEmpty);
                return;
            }
            const tsCopied = await tsCopyText(tsAsset[tsField]);
            if (!tsCopied) {
                this.tsReportActionFailure(this.tsT("toast.copyFailed", "Copy failed"), { code: "CLIPBOARD" });
                return;
            }
            if (tsButton?.isConnected) {
                tsButton.textContent = "✓";
                tsButton.setAttribute("aria-label", this.tsT("toast.copied", "Copied"));
                tsButton.title = this.tsT("toast.copied", "Copied");
                window.setTimeout(() => {
                    if (!tsButton.isConnected) return;
                    tsButton.innerHTML = tsCardIcon(tsButton.dataset.action);
                    tsButton.title = tsButton.dataset.action === "workflow"
                        ? this.tsT("button.copyWorkflow", "Copy Workflow")
                        : this.tsT("button.copyPrompt", "Copy Prompt");
                    tsButton.setAttribute("aria-label", tsButton.title);
                }, 1200);
            } else {
                tsShowToast("success", tsSuccess);
            }
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser copy failed", tsError);
            this.tsReportActionFailure(this.tsT("toast.copyFailed", "Copy failed"), tsError);
        } finally {
            tsButton?.removeAttribute("aria-busy");
        }
    }
    tsRefreshCardSelection(tsOnlyIds = null) {
        const tsCards = Array.isArray(tsOnlyIds)
            ? tsOnlyIds
                .map((tsId) => this.tsRefs.tsGalleryContent.querySelector(`[data-card-id="${Number(tsId)}"]`))
                .filter(Boolean)
            : this.tsRefs.tsGalleryContent.querySelectorAll("[data-card-id]");
        tsCards.forEach((tsCard) => {
            const tsCardId = Number(tsCard.dataset.cardId);
            const tsIsSelected = this.tsState.tsSelection.has(tsCardId);
            tsCard.dataset.selected = String(tsIsSelected);
            tsCard.setAttribute("aria-selected", String(tsIsSelected));
        });
    }

    tsHandleGalleryClick(tsEvent) {
        const tsActionButton = tsEvent.target.closest("[data-action]");
        if (tsActionButton) {
            const tsAsset = this.tsFindItemById(Number(tsActionButton.dataset.cardId));
            if (!tsAsset) {
                return;
            }
            const tsAction = tsActionButton.dataset.action;
            this.tsClearActionFeedback();
            if (tsAction === "copy") {
                void this.tsCopyAssetPrompt(tsAsset.id, tsActionButton);
            } else if (tsAction === "workflow") {
                void this.tsCopyAssetWorkflow(tsAsset.id, tsActionButton);
            } else if (tsAction === "load-workflow") {
                void this.tsOpenWorkflowById(tsAsset.id);
            } else if (tsAction === "favorite") {
                void this.tsToggleAssetFavorite(tsAsset.id);
            } else if (tsAction === "download") {
                tsOpenDownload(tsAsset);
            } else if (tsAction === "delete") {
                if (this.tsIsWorkflowSection()) {
                    void this.tsDeleteWorkflowById(tsAsset.id);
                } else {
                    this.tsDeleteAssets([tsAsset]);
                }
            }
            return;
        }

        const tsCard = tsEvent.target.closest("[data-card-id]");
        if (!tsCard) {
            // A click on the empty space between and below the cards clears
            // the selection, as it does in a file manager.
            if (!tsEvent.shiftKey && !tsEvent.ctrlKey && !tsEvent.metaKey) {
                this.tsClearSelection();
            }
            return;
        }
        const tsCardId = Number(tsCard.dataset.cardId);
        const tsCardIndex = Number(tsCard.dataset.cardIndex);
        if (this.tsIsWorkflowSection() && !tsEvent.shiftKey && !tsEvent.ctrlKey && !tsEvent.metaKey) {
            if (tsEvent.detail <= 1) {
                tsCard.focus({ preventScroll: true });
                this.tsSelectSingleIndex(tsCardIndex);
                void this.tsOpenWorkflowById(tsCardId);
            }
            return;
        }
        if (tsPref("Click") === "single" && !tsEvent.shiftKey && !tsEvent.ctrlKey && !tsEvent.metaKey) {
            if (tsEvent.detail <= 1) this.tsOpenViewer(tsCardId);
            return;
        }
        if (tsEvent.shiftKey) {
            this.tsSelectRange(tsCardIndex);
        } else if (tsEvent.ctrlKey || tsEvent.metaKey) {
            if (this.tsState.tsSelection.has(tsCardId)) {
                this.tsState.tsSelection.delete(tsCardId);
            } else {
                this.tsState.tsSelection.add(tsCardId);
            }
            this.tsState.tsLastSelectedIndex = tsCardIndex;
            this.tsState.tsSelectionAnchorId = tsCardId;
        } else if (tsEvent.detail <= 1 && this.tsState.tsSelection.size === 1 && this.tsState.tsSelection.has(tsCardId)) {
            this.tsClearSelection();
            return;
        } else {
            this.tsState.tsSelection.clear();
            this.tsState.tsSelection.add(tsCardId);
            this.tsState.tsLastSelectedIndex = tsCardIndex;
            this.tsState.tsSelectionAnchorId = tsCardId;
        }
        this.tsRenderSelectionButtons();
        this.tsRefreshCardSelection();
    }

    // ── external asset actions ──────────────────────────────────────────── //
    // Other packs can publish commands in window.tsAssetActions. The browser
    // passes a plain descriptor and shows the result without owning the action.

    tsExternalAssetPayload(tsAsset) {
        return {
            id: tsAsset?.id,
            filename: tsAsset?.filename || "",
            url: tsAssetFileURL(tsAsset),
            type: tsAsset?.type || "",
            extension: tsAsset?.extension || "",
        };
    }

    tsExternalAssetActions(tsAsset) {
        const tsRegistry = Array.isArray(window.tsAssetActions) ? window.tsAssetActions : [];
        if (!tsRegistry.length) {
            return [];
        }
        const tsPayload = this.tsExternalAssetPayload(tsAsset);
        return tsRegistry.filter((tsAction) => {
            if (!tsAction?.id || typeof tsAction.run !== "function") {
                return false;
            }
            if (typeof tsAction.supports !== "function") {
                return true;
            }
            try {
                return Boolean(tsAction.supports(tsPayload));
            } catch (tsError) {
                // A third-party filter that throws costs that one entry, never
                // the user's right-click.
                tsConsoleWarn(`Timesaver Artius Browser asset action '${tsAction.id}' failed`, tsError);
                return false;
            }
        });
    }

    tsExternalActionLabel(tsAction) {
        const tsLabel = tsAction?.label;
        if (typeof tsLabel === "string") {
            return tsLabel;
        }
        const tsCode = tsResolveBrowserLocale(this.tsState.tsLanguage);
        return tsLabel?.[tsCode] || tsLabel?.[tsCode.split("-")[0]] || tsLabel?.en || tsAction?.id || "";
    }

    async tsRunExternalAction(tsActionId, tsAsset) {
        const tsAction = this.tsExternalAssetActions(tsAsset)
            .find((tsCandidate) => tsCandidate.id === tsActionId);
        if (!tsAction) {
            return;
        }
        const tsLabel = this.tsExternalActionLabel(tsAction);
        try {
            const tsResult = await tsAction.run(this.tsExternalAssetPayload(tsAsset));
            if (tsResult && tsResult.ok === false) {
                tsShowToast("info", tsLabel, String(tsResult.message || ""));
            } else if (tsResult?.message) {
                tsShowToast("success", tsLabel, String(tsResult.message));
            }
        } catch (tsError) {
            tsConsoleWarn(`Timesaver Artius Browser asset action '${tsActionId}' failed`, tsError);
            tsShowToast("error", tsLabel, String(tsError?.message || tsError || ""));
        }
    }

    tsBuildContextMenuItems(tsAsset) {
        // Larger, discoverable click targets that mirror the tiny hover buttons.
        if (this.tsIsWorkflowSection()) {
            return [
                { tsAction: "load-workflow", tsLabel: this.tsT("menu.loadWorkflow", "Load workflow") },
                { tsAction: "download", tsLabel: this.tsT("menu.download", "Download") },
                { tsAction: "reveal", tsLabel: this.tsT("menu.showInFolder", "Show in folder") },
                { tsAction: "delete", tsLabel: this.tsT("menu.delete", "Move to trash"), tsDanger: true },
            ];
        }
        const tsItems = [];
        tsItems.push({
            tsAction: "favorite",
            tsLabel: tsAsset.is_favorite
                ? this.tsT("menu.unfavorite", "Remove from favorites")
                : this.tsT("menu.favorite", "Add to favorites"),
        });
        if (tsCanCopyPrompt(tsAsset)) {
            tsItems.push({ tsAction: "copy", tsLabel: this.tsT("menu.copyPrompt", "Copy prompt") });
        }
        if (tsAsset.has_workflow) {
            tsItems.push({ tsAction: "workflow", tsLabel: this.tsT("menu.copyWorkflow", "Copy workflow") });
        }
        // [AI agent] Published by other packs; sits above the plain file
        // commands because it acts on what the asset IS, not on the file.
        for (const tsExternal of this.tsExternalAssetActions(tsAsset)) {
            tsItems.push({
                tsAction: `ext:${tsExternal.id}`,
                tsLabel: this.tsExternalActionLabel(tsExternal),
            });
        }
        tsItems.push({ tsAction: "download", tsLabel: this.tsT("menu.download", "Download") });
        if (tsAsset.type === "video") {
            tsItems.push(
                { tsAction: "first-frame", tsLabel: this.tsT("menu.firstFramePNG", "Save first frame") },
                { tsAction: "last-frame", tsLabel: this.tsT("menu.lastFramePNG", "Save last frame") },
            );
        }
        // Right-clicking inside a multi-selection keeps it, so the menu can
        // offer the whole selection as one archive.
        const tsSelection = this.tsState.tsSelection.has(tsAsset.id) ? this.tsGetSelectedItems() : [tsAsset];
        const tsSelectionCount = tsSelection.length;
        if (tsSelectionCount > 1) {
            tsItems.push({
                tsAction: "download-zip",
                tsSelection: true,
                tsLabel: this.tsT("menu.downloadZip", "Download selected as ZIP ({count})").replace("{count}", String(tsSelectionCount)),
                tsDisabled: Boolean(this.tsArchiveBusy),
            });
        }
        // Same scope rule as the ZIP above: the whole selection when the click
        // landed inside it, otherwise just this card.
        const tsPromptExportCount = this.tsResolvePromptExportItems(tsSelection).length;
        if (tsPromptExportCount > 0) {
            tsItems.push({
                tsAction: "export-prompts",
                tsSelection: tsSelectionCount > 1,
                tsLabel: tsPromptExportCount > 1
                    ? this.tsT("menu.exportPrompts", "Download prompt text ({count})").replace("{count}", String(tsPromptExportCount))
                    : this.tsT("menu.exportPrompt", "Download prompt text"),
                tsDisabled: Boolean(this.tsPromptExportBusy),
            });
        }
        tsItems.push({
            tsAction: "copy-paths",
            tsSelection: tsSelectionCount > 1,
            tsLabel: tsSelectionCount > 1
                ? this.tsT("menu.copyPaths", "Copy paths ({count})").replace("{count}", String(tsSelectionCount))
                : this.tsT("menu.copyPath", "Copy path"),
            tsDisabled: !tsSelection.some((tsItem) => tsItem.native_path || tsItem.path),
        });
        if (tsAsset.type !== "3d") {
            tsItems.push({ tsAction: "open-tab", tsLabel: this.tsT("menu.openInNewTab", "Open in new tab") });
        }
        if (tsAsset.root_id) {
            tsItems.push({ tsAction: "browse-folder", tsLabel: this.tsT("menu.browseFolder", "Open folder in Artius Browser") });
        }
        tsItems.push({ tsAction: "reveal", tsLabel: this.tsT("menu.showInFolder", "Show in folder") });
        const tsDeletable = tsSelection.filter((tsItem) => tsItem.allow_delete).length;
        tsItems.push({
            tsAction: "delete",
            tsSelection: tsSelectionCount > 1,
            tsLabel: this.tsDeleteSelectionLabel(tsDeletable, tsSelectionCount),
            tsDisabled: !tsDeletable,
            tsDanger: true,
        });
        return tsItems;
    }

    tsHandleGalleryContextMenu(tsEvent) {
        const tsCard = tsEvent.target.closest("[data-card-id]");
        if (!tsCard) {
            this.tsCloseContextMenu();
            return;
        }
        const tsAsset = this.tsFindItemById(Number(tsCard.dataset.cardId));
        if (!tsAsset) {
            return;
        }
        tsEvent.preventDefault();
        this.tsOpenContextMenu(tsEvent.clientX, tsEvent.clientY, tsAsset);
    }

    // The keyboard route to the same menu (the Menu key or Shift+F10), opened
    // at the focused card and with its first item focused.
    tsOpenContextMenuForIndex(tsIndex) {
        const tsAsset = this.tsState.tsItems[tsIndex];
        if (!tsAsset) {
            return;
        }
        this.tsEnsureIndexVisible(tsIndex);
        const tsCard = this.tsRefs.tsGalleryContent.querySelector(`[data-card-id="${Number(tsAsset.id)}"]`);
        const tsRect = tsCard?.getBoundingClientRect?.() || this.tsRefs.tsGalleryScroll.getBoundingClientRect();
        this.tsOpenContextMenu(tsRect.left + Math.min(24, tsRect.width / 2), tsRect.top + Math.min(24, tsRect.height / 2), tsAsset, true);
    }

    tsHandleContextMenuKeydown(tsEvent) {
        const tsItems = [...this.tsRefs.tsContextMenu.querySelectorAll(".ts-context-item:not([disabled])")];
        if (!tsItems.length) {
            return;
        }
        const tsPath = typeof tsEvent.composedPath === "function" ? tsEvent.composedPath() : [];
        const tsCurrent = tsItems.indexOf(tsPath[0]);
        let tsNext = -1;
        if (tsEvent.key === "ArrowDown") {
            tsNext = tsCurrent < 0 ? 0 : (tsCurrent + 1) % tsItems.length;
        } else if (tsEvent.key === "ArrowUp") {
            tsNext = tsCurrent < 0 ? tsItems.length - 1 : (tsCurrent - 1 + tsItems.length) % tsItems.length;
        } else if (tsEvent.key === "Home") {
            tsNext = 0;
        } else if (tsEvent.key === "End") {
            tsNext = tsItems.length - 1;
        } else if (tsEvent.key === "Tab") {
            // A menu is not a tab stop: Tab leaves it, the way it does in a
            // native context menu.
            this.tsCloseContextMenu(true);
            return;
        }
        if (tsNext >= 0) {
            tsEvent.preventDefault();
            tsEvent.stopPropagation();
            tsItems[tsNext].focus();
        }
    }

    tsOpenContextMenu(tsClientX, tsClientY, tsAsset, tsFocusFirst = false) {
        const tsMenu = this.tsRefs.tsContextMenu;
        const tsItems = this.tsBuildContextMenuItems(tsAsset);
        const tsMenuButton = (tsItem) => `
                <button
                    class="ts-context-item"
                    type="button"
                    role="menuitem"
                    data-menu-action="${this.tsEscapeAttribute(tsItem.tsAction)}"
                    data-menu-asset-id="${tsAsset.id}"
                    data-menu-selection="${Boolean(tsItem.tsSelection)}"
                    data-danger="${String(Boolean(tsItem.tsDanger))}"
                    ${tsItem.tsDisabled ? "disabled" : ""}
                >${this.tsEscapeHTML(tsItem.tsLabel)}</button>
            `;
        const tsGroup = (tsLabel, tsEntries) => `
            <div class="ts-context-group" role="group" aria-label="${this.tsEscapeAttribute(tsLabel)}">
                <div class="ts-context-label" aria-hidden="true">${this.tsEscapeHTML(tsLabel)}</div>
                ${tsEntries.map(tsMenuButton).join("")}
            </div>`;
        if (tsItems.some((tsItem) => tsItem.tsSelection)) {
            this.tsContextSelectionIds = this.tsGetSelectedItems().map((tsItem) => tsItem.id);
            const tsCount = this.tsContextSelectionIds.length;
            tsMenu.innerHTML = tsGroup(this.tsT("menu.thisFile", "This file"), tsItems.filter((tsItem) => !tsItem.tsSelection))
                + tsGroup(this.tsT("selection.count", "Selected: {count}").replace("{count}", tsCount), tsItems.filter((tsItem) => tsItem.tsSelection));
        } else {
            this.tsContextSelectionIds = [];
            tsMenu.innerHTML = tsItems.map(tsMenuButton).join("");
        }
        tsMenu.hidden = false;
        tsMenu.dataset.open = "true";
        // Position within the shell, flipping if it would overflow the viewport.
        const tsShellRect = this.tsRefs.tsShell.getBoundingClientRect();
        const tsMenuRect = tsMenu.getBoundingClientRect();
        let tsLeft = tsClientX - tsShellRect.left;
        let tsTop = tsClientY - tsShellRect.top;
        if (tsLeft + tsMenuRect.width > tsShellRect.width) {
            tsLeft = Math.max(0, tsShellRect.width - tsMenuRect.width - 4);
        }
        if (tsTop + tsMenuRect.height > tsShellRect.height) {
            tsTop = Math.max(0, tsShellRect.height - tsMenuRect.height - 4);
        }
        tsMenu.style.left = `${Math.max(0, tsLeft)}px`;
        tsMenu.style.top = `${Math.max(0, tsTop)}px`;
        // Focus moves into the menu for the keyboard route; a right-click
        // leaves the pointer in charge, and the arrow keys still reach the
        // items from there (tsHandleContextMenuKeydown).
        if (tsFocusFirst) {
            tsMenu.querySelector(".ts-context-item:not([disabled])")?.focus();
        }
        // Dismissal listeners live only while the menu is open (teardown: they
        // are removed in tsCloseContextMenu). Bound once and reused.
        if (!this.tsContextMenuDismiss) {
            this.tsContextMenuDismiss = (tsDismissEvent) => {
                if (tsDismissEvent.type === "keydown") {
                    if (tsDismissEvent.key !== "Escape") {
                        // Arrow keys walk the items even when the menu was
                        // opened with the mouse and nothing inside is focused.
                        this.tsHandleContextMenuKeydown(tsDismissEvent);
                        return;
                    }
                    // The same Escape must not also clear the grid selection.
                    tsDismissEvent.stopPropagation();
                    tsDismissEvent.preventDefault();
                    this.tsCloseContextMenu(true);
                    return;
                }
                if (tsDismissEvent.type === "pointerdown") {
                    // The menu lives in this component's shadow DOM, so a real
                    // pointerdown is retargeted to the host and `tsMenu.contains`
                    // (which also throws on a non-Node target such as window)
                    // cannot see clicks inside the menu. composedPath() pierces
                    // the shadow boundary, so a click ON the menu is correctly
                    // treated as "inside" and does not dismiss it before the
                    // item's own click handler runs.
                    const tsPath = typeof tsDismissEvent.composedPath === "function"
                        ? tsDismissEvent.composedPath()
                        : [];
                    if (tsPath.includes(tsMenu)) {
                        return;
                    }
                }
                this.tsCloseContextMenu();
            };
        }
        window.addEventListener("pointerdown", this.tsContextMenuDismiss, true);
        window.addEventListener("keydown", this.tsContextMenuDismiss, true);
        window.addEventListener("resize", this.tsContextMenuDismiss, true);
        this.tsRefs.tsGalleryScroll.addEventListener("scroll", this.tsContextMenuDismiss, true);
    }

    tsCloseContextMenu(tsRestoreFocus = false) {
        const tsMenu = this.tsRefs?.tsContextMenu;
        if (!tsMenu || tsMenu.dataset.open !== "true") {
            return;
        }
        // Focus that was inside the menu goes back to the grid, not to the
        // document body, so the arrow keys keep working.
        const tsFocusWasInside = tsMenu.contains(this.shadowRoot?.activeElement);
        if (tsRestoreFocus || tsFocusWasInside) {
            this.tsRefs.tsShell?.focus?.({ preventScroll: true });
        }
        tsMenu.dataset.open = "false";
        tsMenu.hidden = true;
        tsMenu.innerHTML = "";
        if (this.tsContextMenuDismiss) {
            window.removeEventListener("pointerdown", this.tsContextMenuDismiss, true);
            window.removeEventListener("keydown", this.tsContextMenuDismiss, true);
            window.removeEventListener("resize", this.tsContextMenuDismiss, true);
            this.tsRefs.tsGalleryScroll?.removeEventListener("scroll", this.tsContextMenuDismiss, true);
        }
    }

    tsHandleContextMenuClick(tsEvent) {
        const tsButton = tsEvent.target.closest("[data-menu-action]");
        if (!tsButton || tsButton.disabled) {
            return;
        }
        const tsAsset = this.tsFindItemById(Number(tsButton.dataset.menuAssetId));
        const tsTargets = tsButton.dataset.menuSelection === "true"
            ? this.tsContextSelectionIds.map((tsId) => this.tsFindItemById(tsId)).filter(Boolean)
            : [tsAsset];
        this.tsCloseContextMenu();
        if (!tsAsset) {
            return;
        }
        const tsAction = tsButton.dataset.menuAction;
        if (tsAction.startsWith("ext:")) {
            // [AI agent] Published by another pack — see tsExternalAssetActions.
            void this.tsRunExternalAction(tsAction.slice(4), tsAsset);
        } else if (tsAction === "favorite") {
            void this.tsToggleAssetFavorite(tsAsset.id);
        } else if (tsAction === "copy") {
            void this.tsCopyAssetPrompt(tsAsset.id);
        } else if (tsAction === "workflow") {
            void this.tsCopyAssetWorkflow(tsAsset.id);
        } else if (tsAction === "load-workflow") {
            void this.tsOpenWorkflowById(tsAsset.id);
        } else if (tsAction === "download") {
            tsOpenDownload(tsAsset);
        } else if (tsAction === "download-zip") {
            void this.tsDownloadAssetsAsArchive(tsTargets);
        } else if (tsAction === "first-frame" || tsAction === "last-frame") {
            void tsSaveVideoFrame(tsAsset, tsAction === "first-frame" ? "first" : "last");
        } else if (tsAction === "export-prompts") {
            void this.tsExportPrompts(tsTargets);
        } else if (tsAction === "copy-paths") {
            void this.tsCopyAssetPaths(tsTargets);
        } else if (tsAction === "open-tab") {
            tsOpenAssetInNewTab(tsAsset);
        } else if (tsAction === "browse-folder") {
            void this.tsBrowseAssetFolder(tsAsset);
        } else if (tsAction === "reveal") {
            if (this.tsIsWorkflowSection()) {
                void tsRevealWorkflowInFolder(tsAsset.relative_path);
            } else {
                void tsRevealAssetInFolder(tsAsset);
            }
        } else if (tsAction === "delete") {
            if (this.tsIsWorkflowSection()) {
                void this.tsDeleteWorkflowById(tsAsset.id);
            } else {
                this.tsDeleteAssets(tsTargets);
            }
        }
    }

    tsRenderShortcutHelp() {
        const tsSections = [
            {
                tsHeading: this.tsT("shortcuts.grid", "Asset grid"),
                tsRows: [
                    ["↑ ↓ ← →", this.tsT("shortcuts.move", "Move the selection")],
                    ["Shift + ↑ ↓ ← →", this.tsT("shortcuts.extend", "Extend the selection")],
                    ["Enter", this.tsT("shortcuts.open", "Open the lightbox / load the workflow")],
                    ["Esc", this.tsT("shortcuts.clearSelection", "Clear the selection")],
                    ["Menu / Shift + F10", this.tsT("shortcuts.menu", "Open the context menu")],
                    [`Ctrl + ${this.tsT("shortcuts.clickKey", "Click")}`, this.tsT("shortcuts.clickToggle", "Add to or remove from the selection")],
                    [`Shift + ${this.tsT("shortcuts.clickKey", "Click")}`, this.tsT("shortcuts.clickRange", "Select a range")],
                ],
            },
            {
                tsHeading: this.tsT("shortcuts.lightbox", "Lightbox"),
                tsRows: [
                    ["Esc", this.tsT("shortcuts.closeOrReset", "Back to the whole picture, then close")],
                    ["← →", this.tsT("shortcuts.nav", "Previous / next asset")],
                    ["↑ ↓", this.tsT("shortcuts.frame", "Step one video frame")],
                    ["Home / End", this.tsT("shortcuts.firstLastFrame", "First / last frame")],
                    ["[ / ]", this.tsT("shortcuts.videoRange", "Mark start / end of playback range")],
                    ["Space", this.tsT("shortcuts.playPause", "Play / pause")],
                    ["+ − / 1 / 0", this.tsT("shortcuts.zoomSingle", "Zoom / actual pixels / fit")],
                    [this.tsT("shortcuts.clickKey", "Click"), this.tsT("shortcuts.clickZoom", "Actual pixels at that point, click again to fit")],
                    [this.tsT("shortcuts.pinchKey", "Wheel / pinch"), this.tsT("shortcuts.zoomGesture", "Zoom around the pointer")],
                    ["Delete", this.tsT("shortcuts.trash", "Send to system trash")],
                ],
            },
            {
                tsHeading: this.tsT("shortcuts.cardButtons", "Card buttons (hover)"),
                tsIcons: true,
                tsRows: [
                    ["copy", this.tsT("shortcuts.copyPrompt", "Copy prompt")],
                    ["workflow", this.tsT("shortcuts.copyWorkflow", "Copy embedded workflow")],
                    ["download", this.tsT("shortcuts.download", "Download")],
                    ["delete", this.tsT("shortcuts.delete", "Send to trash")],
                    ["load-workflow", this.tsT("shortcuts.loadWorkflow", "Load workflow")],
                ],
            },
            {
                tsHeading: this.tsT("shortcuts.compareHeading", "Compare"),
                tsRows: [
                    [this.tsT("shortcuts.selectN", "Select 2-4"), this.tsT("shortcuts.compare", "Compare images or videos in the lightbox")],
                    [this.tsT("shortcuts.wheelKey", "Wheel / + −"), this.tsT("shortcuts.zoom", "Zoom all items together")],
                    ["1 / 0", this.tsT("shortcuts.zoomNative", "Actual pixels / fit to view")],
                    [this.tsT("shortcuts.comparePanKeys", "Middle-button drag / arrows for images"), this.tsT("shortcuts.pan", "Pan the zoomed comparison")],
                ],
            },
        ];
        this.tsRefs.tsShortcutsBody.innerHTML = tsSections
            .map((tsSection) => `
                <div class="ts-shortcuts-section">
                    <h4>${this.tsEscapeHTML(tsSection.tsHeading)}</h4>
                    ${tsSection.tsRows.map(([tsKeys, tsDesc]) => `
                        <div class="ts-shortcuts-row">
                            <kbd>${tsSection.tsIcons ? tsCardIcon(tsKeys) : this.tsEscapeHTML(tsKeys)}</kbd>
                            <span>${this.tsEscapeHTML(tsDesc)}</span>
                        </div>
                    `).join("")}
                </div>
            `)
            .join("");
    }

    tsToggleShortcutHelp(tsForce = undefined) {
        const tsOverlay = this.tsRefs?.tsShortcuts;
        if (!tsOverlay) {
            return;
        }
        const tsNextOpen = typeof tsForce === "boolean" ? tsForce : tsOverlay.dataset.open !== "true";
        if (tsNextOpen) {
            this.tsCloseContextMenu();
            this.tsRenderShortcutHelp();
        }
        tsOverlay.dataset.open = String(tsNextOpen);
        tsOverlay.hidden = !tsNextOpen;
    }

    tsHandleGalleryDoubleClick(tsEvent) {
        if (tsEvent.target.closest("[data-action]")) return;
        const tsCard = tsEvent.target.closest("[data-card-id]");
        if (!tsCard) {
            return;
        }
        tsEvent.preventDefault();
        tsEvent.stopPropagation();
        const tsAssetId = Number(tsCard.dataset.cardId);
        if (!this.tsIsWorkflowSection() && tsPref("Click") === "double") this.tsOpenViewer(tsAssetId);
    }

    tsResolveHoveredPreviewCard(tsEvent) {
        // Ignore movement WITHIN one card: pointerover/out fire for every
        // child element, and restarting the clip on each of them would make a
        // hovered preview stutter instead of play.
        const tsCard = tsEvent?.target?.closest?.(".ts-card[data-card-id]");
        if (!tsCard || (tsEvent.relatedTarget && tsCard.contains(tsEvent.relatedTarget))) {
            return null;
        }
        return tsCard;
    }

    tsHandleGalleryPointerOver(tsEvent) {
        if (!tsPref("Preview")) return;
        const tsCard = this.tsResolveHoveredPreviewCard(tsEvent);
        if (!tsCard || tsEvent.pointerType === "touch" || tsCard === this.tsHoveredPreviewCard) {
            return;
        }
        this.tsStopGalleryPreview();
        const tsMedia = tsCard.querySelector(".ts-card-media");
        const tsWorkflowVideo = tsMedia?.querySelector("video.ts-workflow-preview");
        const tsAsset = this.tsFindItemById(Number(tsCard.dataset.cardId));
        const tsVideoURL = tsAsset?.type === "video" ? tsAssetFileURL(tsAsset) : "";
        if (!tsMedia || (!tsWorkflowVideo && !tsVideoURL)) return;
        this.tsHoveredPreviewCard = tsCard;
        this.tsPreviewHoverTimer = window.setTimeout(() => {
            this.tsPreviewHoverTimer = null;
            if (document.hidden || !tsCard.isConnected || !tsCard.matches(".ts-card:hover")) {
                this.tsStopGalleryPreview();
                return;
            }
            const tsVideo = tsWorkflowVideo || document.createElement("video");
            this.tsHoveredPreviewVideo = tsVideo;
            tsVideo.loop = tsPref("PreviewLoop");
            tsVideo.muted = true;
            if (tsWorkflowVideo) {
                void tsVideo.play().catch(() => {});
                return;
            }
            tsVideo.className = "ts-asset-hover-video";

            tsVideo.playsInline = true;
            tsVideo.setAttribute("aria-hidden", "true");
            tsMedia.append(tsVideo);
            const tsVersion = new URL(tsVideoURL, window.location.href).searchParams.get("v") || "";
            const tsPreviewQuery = new URLSearchParams({ hover: "1", v: tsVersion });
            const tsPreviewURL = tsApiURL(`${tsRouteBase}/display/${tsAsset.id}?${tsPreviewQuery}`);
            const tsProxyFirst = tsAsset.display_mode === "proxy" || this.tsLastProxyVideo === tsVideoURL;
            void this.tsPlayGalleryPreview(tsVideo, tsVideoURL, tsPreviewURL, tsProxyFirst);
        }, tsPref("Delay"));
    }

    async tsPlayGalleryPreview(tsVideo, tsVideoURL, tsPreviewURL, tsProxyFirst) {
        const tsSources = tsProxyFirst ? [tsPreviewURL, tsVideoURL] : [tsVideoURL, tsPreviewURL];
        for (const tsSource of tsSources) {
            if (this.tsHoveredPreviewVideo !== tsVideo) return;
            tsVideo.src = tsSource;
            try {
                await tsVideo.play();
            } catch (tsError) {
                if (tsError?.name === "NotAllowedError") break;
                continue;
            }
            if (this.tsHoveredPreviewVideo !== tsVideo) return;
            // Some MOVs play their audio but have no decodable picture.
            if (!tsVideo.videoWidth || !tsVideo.videoHeight) continue;
            if (tsSource === tsPreviewURL) this.tsLastProxyVideo = tsVideoURL;
            else if (this.tsLastProxyVideo === tsVideoURL) this.tsLastProxyVideo = null;
            tsVideo.addEventListener("error", () => {
                if (this.tsHoveredPreviewVideo === tsVideo) this.tsStopGalleryPreview();
            }, { once: true });
            const tsRevealFrame = () => {
                if (this.tsHoveredPreviewVideo === tsVideo) tsVideo.dataset.playing = "true";
            };
            if (typeof tsVideo.requestVideoFrameCallback === "function") {
                tsVideo.requestVideoFrameCallback(tsRevealFrame);
            } else {
                tsRevealFrame();
            }
            return;
        }
        if (this.tsHoveredPreviewVideo === tsVideo) this.tsStopGalleryPreview();
    }

    tsHandleGalleryPointerOut(tsEvent) {
        const tsCard = this.tsResolveHoveredPreviewCard(tsEvent);
        if (tsCard && tsCard === this.tsHoveredPreviewCard) this.tsStopGalleryPreview();
    }

    tsStopGalleryPreview() {
        window.clearTimeout(this.tsPreviewHoverTimer);
        this.tsPreviewHoverTimer = null;
        this.tsHoveredPreviewCard = null;
        const tsVideo = this.tsHoveredPreviewVideo;
        this.tsHoveredPreviewVideo = null;
        if (tsVideo) {
            if (!tsVideo.paused) tsVideo.pause();
            if (tsVideo.classList.contains("ts-asset-hover-video")) {
                tsVideo.remove();
                tsVideo.removeAttribute("src");
                tsVideo.load();
            } else if (tsVideo.currentTime > 0) {
                tsVideo.currentTime = 0;
            }
        }
    }

    tsHandleDragStart(tsEvent) {
        if (this.tsIsWorkflowSection()) {
            tsEvent.preventDefault();
            return;
        }
        const tsCard = tsEvent.target.closest("[data-card-id]");
        if (!tsCard) {
            return;
        }
        this.tsStopGalleryPreview();
        const tsDraggedId = Number(tsCard.dataset.cardId);
        // Drag the whole selection when the grabbed card is part of a
        // multi-selection; otherwise just the grabbed card. Single-asset
        // payload stays an object (unchanged); a multi payload is an array.
        const tsDragAssets = tsResolveDragAssets(
            this.tsState.tsItems,
            this.tsItemIndexById,
            this.tsState.tsSelection,
            tsDraggedId,
        );
        if (tsDragAssets.length === 0) {
            return;
        }
        const tsPayload = JSON.stringify(tsDragAssets.length === 1 ? tsDragAssets[0] : tsDragAssets);
        try {
            tsEvent.dataTransfer?.clearData();
        } catch {
            // no-op
        }
        tsEvent.stopPropagation();
        tsEvent.dataTransfer.setData(tsAssetDragMime, tsPayload);
        tsEvent.dataTransfer.effectAllowed = "copy";
        window.__tsArtiusDraggedAsset = tsPayload;
        this.tsMarkDraggedCards(tsDragAssets.map((tsAsset) => tsAsset.id));
        if (tsDragAssets.length > 1) {
            this.tsSetMultiDragImage(tsEvent, tsDragAssets.length);
        }
    }

    // The dragged cards dim while they are in flight, so it is visible what
    // the drop will carry; cleared on dragend.
    tsMarkDraggedCards(tsIds) {
        const tsIdSet = new Set((tsIds || []).map(Number));
        this.tsRefs.tsGalleryContent.querySelectorAll("[data-card-id]").forEach((tsCard) => {
            if (tsIdSet.has(Number(tsCard.dataset.cardId))) {
                tsCard.dataset.dragging = "true";
            } else {
                delete tsCard.dataset.dragging;
            }
        });
    }

    // A multi-card drag used to look exactly like a single one. The ghost is
    // a small "N files" chip; the browser snapshots it synchronously, so it
    // lives in the document for one task only.
    tsSetMultiDragImage(tsEvent, tsCount) {
        if (typeof tsEvent.dataTransfer?.setDragImage !== "function" || !document.body) {
            return;
        }
        const tsGhost = document.createElement("div");
        tsApplyLocaleAttributes(tsGhost, this.lang);
        tsGhost.textContent = this.tsT("toast.filesCount", "{count} files").replace("{count}", String(tsCount));
        Object.assign(tsGhost.style, {
            position: "fixed",
            top: "-1000px",
            left: "-1000px",
            padding: "6px 12px",
            borderRadius: "999px",
            font: "inherit",
            color: "var(--input-text, var(--foreground, CanvasText))",
            background: "var(--popover, var(--comfy-menu-bg, Canvas))",
            boxShadow: "0 6px 18px var(--shadow-color, #0005)",
            whiteSpace: "nowrap",
            pointerEvents: "none",
        });
        document.body.append(tsGhost);
        tsEvent.dataTransfer.setDragImage(tsGhost, -12, -12);
        window.setTimeout(() => tsGhost.remove(), 0);
    }

    tsHandleTreeClick(tsEvent) {
        const tsToggleKey = tsEvent.target.closest("[data-toggle-key]")?.dataset.toggleKey;
        if (tsToggleKey) {
            if (this.tsState.tsExpandedFolders.has(tsToggleKey)) {
                this.tsState.tsExpandedFolders.delete(tsToggleKey);
            } else {
                this.tsState.tsExpandedFolders.add(tsToggleKey);
            }
            this.tsQueueSaveUISettings();
            this.tsRenderTree();
            return;
        }
        const tsFolderButton = tsEvent.target.closest("[data-tree-folder]");
        if (!tsFolderButton) {
            return;
        }
        this.tsSelectTreeFolder(tsFolderButton.dataset.treeRoot || this.tsState.tsRootId, tsFolderButton.dataset.treeFolder || "");
    }

    tsSelectTreeFolder(tsRootId, tsFolder) {
        this.tsState.tsRootId = tsRootId;
        this.tsState.tsFolder = tsFolder;
        this.tsRenderAssetViewOptions();
        if (this.tsIsWorkflowSection()) {
            this.tsWorkflowSelectedFolder = this.tsState.tsFolder;
        }
        this.tsRememberAssetLocation();
        this.tsQueueSaveUISettings();
        return this.tsFetchAssets(true);
    }

    async tsBrowseAssetFolder(tsAsset) {
        const tsFolder = tsAsset.folder_path || "";
        const tsRoot = tsAsset.root_id;
        const tsState = this.tsState;
        this.tsDebouncedSearch.cancel();
        tsState.tsMode = "tree";
        tsState.tsSearch = "";
        this.tsSyncSectionSettingsFromActive();
        this.tsRenderSearchHint();
        this.tsRefs.tsSearch.value = "";
        tsState.tsExpandedFolders.add(`root:${tsRoot}`);
        let tsAncestor = "";
        for (const tsSegment of tsFolder.split("/").filter(Boolean).slice(0, -1)) {
            tsAncestor = tsAncestor ? `${tsAncestor}/${tsSegment}` : tsSegment;
            tsState.tsExpandedFolders.add(`${tsRoot}:${tsAncestor}`);
        }
        this.tsRenderModeButtons();
        const tsPending = this.tsSelectTreeFolder(tsRoot, tsFolder);
        let tsQuery = this.tsBuildRequestPath(null);
        const tsStillHere = () => this.isConnected && !this.tsIsWorkflowSection() && tsQuery === this.tsBuildRequestPath(null);
        await tsPending;
        // Don't walk hundreds of pages in a large folder. If the file isn't
        // close to the top, focus the list with its filename as the query.
        if (tsStillHere() && !this.tsItemIndexById.has(tsAsset.id) && tsState.tsHasMore && !tsState.tsFetchError && tsAsset.filename) {
            tsState.tsSearch = tsAsset.filename;
            tsState.tsSearchScope = "filename";
            this.tsRefs.tsSearch.value = tsAsset.filename;
            this.tsSyncSectionSettingsFromActive();
            this.tsRenderSearchHint();
            this.tsQueueSaveUISettings();
            tsQuery = this.tsBuildRequestPath(null);
            await this.tsFetchAssets(true);
        }
        if (!tsStillHere()) return;
        const tsIndex = this.tsItemIndexById.get(tsAsset.id);
        if (tsIndex === undefined) {
            tsShowToast("warn", this.tsT("toast.folderAssetNotFound", "Folder opened. The file is not in the current results."), tsAsset.filename);
            return;
        }
        this.tsSelectSingleIndex(tsIndex);
        this.tsFocusViewedCard(tsAsset.id);
    }

    tsIsEditableKeyTarget(tsEvent) {
        // composedPath()[0] is the real inner element even across a shadow
        // boundary; tsEvent.target alone would be retargeted to the host.
        const tsPath = typeof tsEvent.composedPath === "function" ? tsEvent.composedPath() : [];
        const tsTarget = tsPath[0] || tsEvent.target;
        if (!tsTarget || typeof tsTarget !== "object") {
            return false;
        }
        if (tsTarget.isContentEditable) {
            return true;
        }
        const tsTagName = String(tsTarget.tagName || "").toUpperCase();
        return tsTagName === "INPUT" || tsTagName === "TEXTAREA" || tsTagName === "SELECT";
    }

    tsHandleKeydown(tsEvent) {
        // The search box and the filter inputs live inside .ts-shell, so their
        // keydown bubbles into this handler. Without this guard "?" cannot be
        // typed, the arrow keys move the grid selection instead of the caret,
        // and Enter opens the lightbox.
        if (this.tsIsEditableKeyTarget(tsEvent)) {
            return;
        }
        // The lightbox owns the keyboard while it is open. Its own handler is
        // on window, i.e. AFTER this one in the bubble path, so it cannot stop
        // us - the panel has to stand down here instead. Otherwise every key is
        // handled twice and the grid selection drifts away from the viewed asset.
        if (this.tsViewer?.tsIsViewerOpen?.()) {
            return;
        }
        // A modified arrow is somebody else's shortcut. On macOS Cmd+Left /
        // Cmd+Right are Back / Forward, and this handler preventDefault()s the
        // arrows — so without this guard the grid silently swallows them.
        // (Windows uses Alt+Left, which is why it never showed up there.)
        if (tsEvent.metaKey || tsEvent.ctrlKey || tsEvent.altKey) {
            return;
        }
        // "?" toggles the shortcut help; Escape closes it. Handled before the
        // empty-list guard so help works even with no assets loaded.
        if (tsEvent.key === "?") {
            tsEvent.preventDefault();
            this.tsToggleShortcutHelp();
            return;
        }
        if (tsEvent.key === "Escape" && this.tsRefs.tsShortcuts?.dataset.open === "true") {
            tsEvent.preventDefault();
            this.tsToggleShortcutHelp(false);
            return;
        }
        // Grid keys belong to the grid. Enter on Rescan, a type chip, a tree
        // folder or a context-menu item used to open the lightbox instead of
        // pressing that control (its click was preventDefault-ed away).
        const tsGridTarget = this.tsResolveGridKeyTarget(tsEvent);
        if (!tsGridTarget) {
            return;
        }
        if (tsEvent.key === "Escape" && (this.tsState.tsSelection.size > 0 || this.tsCompareFromSearch.size > 0)) {
            tsEvent.preventDefault();
            this.tsClearSelection();
            return;
        }
        if (this.tsState.tsItems.length === 0) return;
        if (tsEvent.key === "ContextMenu" || (tsEvent.shiftKey && tsEvent.key === "F10")) {
            const tsFocusItem = this.tsState.tsItems[this.tsState.tsLastSelectedIndex];
            if (tsFocusItem) {
                tsEvent.preventDefault();
                this.tsOpenContextMenuForIndex(this.tsState.tsLastSelectedIndex);
            }
            return;
        }
        // Nothing selected yet: the first arrow press selects the FIRST card
        // rather than jumping straight past it to the second.
        const tsHasFocus = this.tsState.tsLastSelectedIndex >= 0;
        const tsCurrentIndex = tsHasFocus ? this.tsState.tsLastSelectedIndex : 0;
        let tsNextIndex = tsCurrentIndex;
        if (!tsHasFocus && ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(tsEvent.key)) {
            tsEvent.preventDefault();
            this.tsSelectSingleIndex(0);
            return;
        }
        if (tsEvent.key === "ArrowRight") {
            tsNextIndex = Math.min(this.tsState.tsItems.length - 1, tsCurrentIndex + 1);
        }
        if (tsEvent.key === "ArrowLeft") {
            tsNextIndex = Math.max(0, tsCurrentIndex - 1);
        }
        if (tsEvent.key === "ArrowDown") {
            tsNextIndex = Math.min(this.tsState.tsItems.length - 1, tsCurrentIndex + this.tsState.tsGridColumns);
        }
        if (tsEvent.key === "ArrowUp") {
            tsNextIndex = Math.max(0, tsCurrentIndex - this.tsState.tsGridColumns);
        }
        if (tsNextIndex !== tsCurrentIndex) {
            tsEvent.preventDefault();
            if (tsEvent.shiftKey) {
                this.tsSelectRange(tsNextIndex);
                this.tsEnsureIndexVisible(tsNextIndex);
                return;
            }
            this.tsSelectSingleIndex(tsNextIndex);
            return;
        }
        // Enter/Space on a button INSIDE a card (P, D, the star...) is that
        // button's own click; only the grid itself opens the lightbox.
        if (tsEvent.key === "Enter" && tsGridTarget === "grid") {
            tsEvent.preventDefault();
            const tsFocusedItem = this.tsState.tsItems[tsCurrentIndex];
            if (tsFocusedItem) {
                if (this.tsIsWorkflowSection()) {
                    void this.tsOpenWorkflowById(tsFocusedItem.id);
                } else {
                    this.tsOpenViewer(tsFocusedItem.id);
                }
            }
        }
    }

    // "grid" when the key was pressed on the grid itself (the focused panel
    // shell or a card), "card-control" for a button inside a card, null for
    // anything else - toolbar, tree, menus - whose keys are its own.
    tsResolveGridKeyTarget(tsEvent) {
        const tsPath = typeof tsEvent.composedPath === "function" ? tsEvent.composedPath() : [];
        const tsTarget = tsPath[0] || tsEvent.target;
        if (!tsTarget || tsTarget === this.tsRefs.tsShell || tsTarget === this) {
            return "grid";
        }
        const tsInGallery = tsPath.includes(this.tsRefs.tsGalleryScroll);
        if (!tsInGallery) {
            return null;
        }
        const tsTagName = String(tsTarget.tagName || "").toUpperCase();
        return tsTagName === "BUTTON" || tsTagName === "A" ? "card-control" : "grid";
    }

    tsSelectSingleIndex(tsIndex) {
        const tsItem = this.tsState.tsItems[tsIndex];
        if (!tsItem) {
            return;
        }
        this.tsState.tsSelection.clear();
        this.tsState.tsSelection.add(tsItem.id);
        this.tsState.tsLastSelectedIndex = tsIndex;
        this.tsState.tsSelectionAnchorId = tsItem.id;
        this.tsRenderSelectionButtons();
        this.tsRefreshCardSelection();
        this.tsEnsureIndexVisible(tsIndex);
    }

    tsClearSelection() {
        if (this.tsState.tsSelection.size === 0 && this.tsCompareFromSearch.size === 0) {
            return;
        }
        this.tsCompareFromSearch.clear();
        this.tsState.tsSelection.clear();
        this.tsState.tsSelectionAnchorId = null;
        this.tsRenderSelectionButtons();
        this.tsRefreshCardSelection();
    }

    tsSelectRange(tsTargetIndex) {
        // The range grows from the ANCHOR - the last plain or Ctrl click - so
        // click 5, Shift-click 10, Shift-click 8 selects 5-8, as in every file
        // manager. It used to restart from the previous Shift-click.
        const tsAnchorIndex = this.tsItemIndexById.get(this.tsState.tsSelectionAnchorId);
        const tsStartIndex = tsAnchorIndex !== undefined
            ? tsAnchorIndex
            : (this.tsState.tsLastSelectedIndex >= 0 ? this.tsState.tsLastSelectedIndex : tsTargetIndex);
        if (tsAnchorIndex === undefined) {
            this.tsState.tsSelectionAnchorId = this.tsState.tsItems[tsStartIndex]?.id ?? null;
        }
        const tsRangeStart = Math.min(tsStartIndex, tsTargetIndex);
        const tsRangeEnd = Math.max(tsStartIndex, tsTargetIndex);
        this.tsState.tsSelection.clear();
        for (let tsIndex = tsRangeStart; tsIndex <= tsRangeEnd; tsIndex += 1) {
            this.tsState.tsSelection.add(this.tsState.tsItems[tsIndex].id);
        }
        this.tsState.tsLastSelectedIndex = tsTargetIndex;
        this.tsRenderSelectionButtons();
        this.tsRefreshCardSelection();
    }

    tsOpenViewer(tsAssetId, tsExplicitCompare = null) {
        const tsIndex = this.tsItemIndexById.get(tsAssetId);
        if (!tsExplicitCompare && (tsIndex === undefined || tsIndex < 0)) {
            return;
        }
        this.tsStopGalleryPreview();
        const tsCompareItems = tsExplicitCompare || (this.tsState.tsSelection.has(tsAssetId)
            ? this.tsResolveCompareSelection([...this.tsCompareFromSearch.values(), ...this.tsGetSelectedItems()])
            : []);
        const tsCompareIndex = tsCompareItems.length > 0
            ? Math.max(0, tsCompareItems.findIndex((tsItem) => tsItem.id === tsAssetId))
            : -1;
        const tsViewerItems = tsCompareItems.length > 0 ? tsCompareItems : this.tsState.tsItems;
        const tsViewerIndex = tsCompareItems.length > 0 ? (tsCompareIndex >= 0 ? tsCompareIndex : 0) : tsIndex;
        this.tsViewer?.tsOpen(tsViewerItems, tsViewerIndex, (tsNextIndex, tsNextItem = null) => {
            const tsItem = tsNextItem || tsViewerItems[tsNextIndex];
            const tsGlobalIndex = tsItem ? this.tsItemIndexById.get(tsItem.id) : undefined;
            if (!tsItem || tsGlobalIndex === undefined || tsGlobalIndex < 0) {
                return;
            }
            // Only the two cards whose state changed are touched, and the
            // grid follows the lightbox, so closing it lands on the picture
            // the user was looking at.
            const tsPreviousIds = [...this.tsState.tsSelection];
            this.tsState.tsSelection.clear();
            this.tsState.tsSelection.add(tsItem.id);
            this.tsState.tsLastSelectedIndex = tsGlobalIndex;
            this.tsState.tsSelectionAnchorId = tsItem.id;
            this.tsRenderSelectionButtons();
            this.tsRefreshCardSelection([...tsPreviousIds, tsItem.id]);
            this.tsEnsureIndexVisible(tsGlobalIndex);
        }, {
            tsCompareItems,
            tsOnReturnFocus: tsCompareItems.length ? null : (tsItem) => this.tsFocusViewedCard(tsItem?.id),
            tsOnDetail: (tsDetail) => {
                if (tsDetail.type !== "image" || tsDetail.prompt_checked === false) return;
                const tsCard = this.tsFindItemById(tsDetail.id);
                if (!tsCard || tsCard.file_url !== tsDetail.file_url) return;
                const tsWasAvailable = tsCanCopyPrompt(tsCard);
                tsCard.prompt_checked = true;
                tsCard.has_prompt = Boolean(tsDetail.prompt_text?.trim());
                if (tsWasAvailable !== tsCanCopyPrompt(tsCard)) {
                    this.tsItemsRevision += 1;
                    this.tsScheduleGridRender();
                }
            },
            tsOnDeleted: (tsIds) => this.tsRemoveItemsByIds(tsIds),
            tsOnToggleFavorite: (tsItem) => this.tsToggleAssetFavorite(tsItem.id, tsItem),
            tsGetRevision: tsCompareItems.length ? null : () => this.tsItemsRevision,
            tsGetItems: tsCompareItems.length ? null : () => this.tsState.tsItems,
            tsCanLoadMore: tsCompareItems.length ? null : () => Boolean(this.tsState.tsHasMore || this.tsState.tsLoading || this.tsState.tsQueuedFetchAppend),
            tsRequestMore: tsCompareItems.length ? null : async () => {
                const tsBefore = this.tsState.tsItems.length;
                await this.tsFetchAssets(false);
                return this.tsState.tsItems.length > tsBefore;
            },
        });
    }

    tsFocusViewedCard(tsId) {
        if (!this.isConnected || !this.tsRefs.tsGalleryScroll.clientHeight) return false;
        const tsIndex = this.tsItemIndexById.get(tsId);
        if (tsIndex !== undefined) {
            this.tsEnsureIndexVisible(tsIndex);
            this.tsRenderGrid();
        }
        const tsCard = tsIndex === undefined ? null : this.tsRefs.tsGalleryContent.querySelector(`[data-card-id="${tsId}"]`);
        (tsCard || this.tsRefs.tsShell).focus({ preventScroll: true });
        return true;
    }

    async tsOpenWorkflowById(tsWorkflowId) {
        this.tsClearActionFeedback();
        const tsWorkflow = this.tsFindItemById(tsWorkflowId);
        if (!tsWorkflow?.relative_path) {
            return;
        }
        try {
            const tsLoaded = await tsLoadWorkflowIntoComfy(tsWorkflow.relative_path);
            if (!tsLoaded) {
                tsConsoleWarn("Timesaver Artius Browser workflow load API is unavailable");
                tsShowToast("error", this.tsT("toast.workflowLoadFailed", "Failed to load workflow"));
            } else {
                this.tsSyncWorkflowTabs();
            }
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser failed to load workflow", tsError);
            this.tsReportActionFailure(this.tsT("toast.workflowLoadFailed", "Failed to load workflow"), tsError);
        }
    }


    async tsDeleteWorkflowById(tsWorkflowId) {
        this.tsClearActionFeedback();
        const tsWorkflow = this.tsFindItemById(tsWorkflowId);
        if (!tsWorkflow?.relative_path || this.tsDeleteInFlight) {
            return;
        }
        this.tsDeleteInFlight = true;
        try {
            if (!await tsConfirmBrowserTrash([tsWorkflow], this.tsT.bind(this), this)) return;
            const tsResult = await tsDeleteWorkflowFile(tsWorkflow.relative_path);
            const tsFailed = Array.isArray(tsResult?.failed) ? tsResult.failed : [];
            const tsName = tsWorkflow.relative_path.split("/").pop();
            if (!Array.isArray(tsResult?.deleted) || !tsResult.deleted.includes(tsName)) {
                const tsFailure = tsFailed.find(tsItem => tsItem?.name === tsName) || tsFailed[0];
                throw new Error(tsFailure?.error || "Workflow deletion was not confirmed");
            }
            if (tsFailed.length) {
                tsConsoleWarn("Workflow sidecar deletion failed", JSON.stringify(tsFailed));
                tsShowToast("warn", this.tsT("toast.deleteSkipped", "{count} could not be moved to the trash")
                    .replace("{count}", String(tsFailed.length)), tsFailed.map(tsItem => tsItem?.name).join(", "));
            }
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser failed to delete workflow", tsError);
            this.tsReportActionFailure(this.tsT("toast.workflowDeleteFailed", "Failed to delete workflow"), tsError);
            return;
        } finally {
            this.tsDeleteInFlight = false;
        }
        // Surgically remove from the workflow library cache so re-entering the
        // section / folder does not re-show the deleted entry.
        const tsLibraryIndex = this.tsWorkflowLibrary.findIndex(
            (tsEntry) => tsEntry?.relative_path === tsWorkflow.relative_path,
        );
        if (tsLibraryIndex >= 0) {
            this.tsWorkflowLibrary.splice(tsLibraryIndex, 1);
            // Mutated in place, so the memoized query result is stale.
            this.tsWorkflowQueryCache = null;
        }
        // Drop from current list without refetching — preserves scroll position.
        if (this.tsIsWorkflowSection() && this.tsFindItemById(tsWorkflowId)?.relative_path === tsWorkflow.relative_path) {
            this.tsRemoveItemsByIds([tsWorkflowId]);
        }
        tsShowToast("success", this.tsT("toast.movedToTrash", "Moved to trash"), String(tsWorkflow.filename || ""));
    }

    async tsDeleteAssets(tsAssets) {
        if (this.tsDeleteInFlight) return;
        this.tsClearActionFeedback();
        const tsDeletableAssets = tsAssets.filter((tsAsset) => tsAsset.allow_delete);
        const tsProtectedCount = tsAssets.length - tsDeletableAssets.length;
        if (tsDeletableAssets.length === 0) {
            if (tsProtectedCount > 0) {
                tsShowToast("info", this.tsT("toast.deleteNotAllowed", "Deleting is turned off for this folder"));
            }
            return;
        }
        const tsRequestedIds = tsDeletableAssets.map((tsAsset) => tsAsset.id);
        let tsResult;
        this.tsDeleteInFlight = true;
        try {
            if (!await tsConfirmBrowserTrash(tsDeletableAssets, this.tsT.bind(this), this)) return;
            tsResult = await tsPostJSON(`${tsRouteBase}/delete`, { ids: tsRequestedIds });
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser failed to delete assets", tsError);
            this.tsReportActionFailure(this.tsT("toast.deleteFailed", "Delete failed"), tsError);
            return;
        } finally {
            this.tsDeleteInFlight = false;
        }
        const tsOutcome = tsResolveDeleteOutcome(tsRequestedIds, tsResult);
        // Only what the backend really removed leaves the grid. A file that is
        // open in another program stays - it used to vanish and then come
        // back on the next refresh. Surgical removal instead of a refetch
        // keeps the scroll position; the backend's asset-remove events are a
        // safety net.
        this.tsRemoveItemsByIds(tsOutcome.tsRemovedIds);
        this.tsReportDeleteOutcome(tsOutcome, tsDeletableAssets, tsProtectedCount);
    }

    tsReportDeleteOutcome(tsOutcome, tsAssets, tsProtectedCount = 0) {
        const tsDeletedCount = tsOutcome.tsDeletedIds.length;
        if (tsDeletedCount > 0) {
            const tsSingle = tsDeletedCount === 1
                ? tsAssets.find((tsAsset) => tsAsset.id === tsOutcome.tsDeletedIds[0])
                : null;
            tsShowToast(
                "success",
                this.tsT("toast.movedToTrash", "Moved to trash"),
                tsSingle
                    ? String(tsSingle.filename || "")
                    : this.tsT("toast.filesCount", "{count} files").replace("{count}", String(tsDeletedCount)),
            );
        }
        const tsFailedCount = tsOutcome.tsFailedIds.length + tsProtectedCount;
        if (tsFailedCount > 0) {
            tsShowToast(
                "warn",
                this.tsT("toast.deleteSkipped", "{count} could not be moved to the trash")
                    .replace("{count}", String(tsFailedCount)),
                this.tsT("toast.deleteSkippedHint", "The file may be open in another program, or deleting is turned off for its folder."),
            );
        }
    }

    tsRemoveItemsByIds(tsIds) {
        if (!Array.isArray(tsIds) || tsIds.length === 0) {
            return;
        }
        const tsRemovalSet = new Set(tsIds.map((tsId) => Number(tsId)));
        let tsHeldRemoved = false;
        for (const tsId of tsRemovalSet) tsHeldRemoved = this.tsCompareFromSearch.delete(tsId) || tsHeldRemoved;
        // Partition the current items into removed / kept so the folder-
        // count decrement step can read root_id / folder_path off the
        // removed entries before they are dropped.
        const tsRemovedItems = [];
        const tsNextItems = [];
        const tsActive = this.shadowRoot?.activeElement;
        const tsActiveCardId = Number(tsActive?.closest?.(".ts-card")?.dataset.cardId);
        const tsFocusId = tsRemovalSet.has(tsActiveCardId) ? tsActiveCardId
            : this.tsState.tsItems[this.tsState.tsLastSelectedIndex]?.id;
        const tsLosingDOMFocus = tsActive === this.tsRefs?.tsShell || tsRemovalSet.has(tsActiveCardId)
            || Boolean(this.tsRefs?.tsSelectionBar?.contains(tsActive));
        let tsFocusGap = -1;
        for (const tsItem of this.tsState.tsItems) {
            if (tsRemovalSet.has(Number(tsItem.id))) {
                if (tsItem.id === tsFocusId) tsFocusGap = tsNextItems.length;
                tsRemovedItems.push(tsItem);
            } else {
                tsNextItems.push(tsItem);
            }
        }
        if (tsRemovedItems.length === 0) {
            if (tsHeldRemoved) this.tsRenderSelectionButtons();
            return;
        }
        this.tsState.tsItems = tsNextItems;
        this.tsItemsRevision += 1;
        this.tsRebuildItemIndex();
        for (const tsId of tsRemovalSet) {
            this.tsState.tsSelection.delete(tsId);
        }
        // Items before the focus may have gone, shifting every index after
        // them, so the focus and the Shift-click anchor are re-found by id.
        const tsReplacement = tsFocusGap < 0 ? null : tsNextItems[Math.min(tsFocusGap, tsNextItems.length - 1)];
        this.tsApplyPreservedSelection(tsReplacement?.id ?? tsFocusId);
        this.tsApplyFolderCountDecrements(tsRemovedItems);
        this.tsInvalidateResponseCache();
        this.tsDebouncedAssetEventRefresh();
        if (tsLosingDOMFocus && (tsReplacement || tsRemovalSet.has(tsActiveCardId))) {
            this.tsFocusViewedCard(tsReplacement?.id ?? tsFocusId);
        }
        // If removal drained the visible page but the backend still has
        // more rows, pull the next page so the gallery doesn't get stuck
        // showing the empty state despite tsHasMore=true (the scroll
        // handler short-circuits when tsItems is empty).
        if (this.tsState.tsHasMore
            && !this.tsState.tsAppendFailed
            && !this.tsState.tsLoading
            && this.tsState.tsItems.length === 0
            && !this.tsIsWorkflowSection()) {
            this.tsFetchAssets(false);
        }
    }

    tsApplyFolderCountDecrements(tsRemovedItems) {
        if (!Array.isArray(this.tsState.tsFolders) || this.tsState.tsFolders.length === 0) {
            return;
        }
        // Uses the imported tsNormalizeFolderPath. This function used to shadow
        // it with a byte-identical local copy, so hardening one would silently
        // desynchronize the folder-count bucket keys from the tree state.
        const tsBuckets = new Map();
        for (const tsItem of tsRemovedItems) {
            const tsRootId = String(tsItem?.root_id || "");
            if (!tsRootId) {
                continue;
            }
            const tsKey = `${tsRootId}::${tsNormalizeFolderPath(tsItem?.folder_path)}`;
            tsBuckets.set(tsKey, (tsBuckets.get(tsKey) || 0) + 1);
        }
        if (tsBuckets.size === 0) {
            return;
        }
        let tsChanged = false;
        for (const tsFolder of this.tsState.tsFolders) {
            const tsRootId = String(tsFolder?.root_id || "");
            const tsKey = `${tsRootId}::${tsNormalizeFolderPath(tsFolder?.folder_path)}`;
            const tsDelta = tsBuckets.get(tsKey);
            if (!tsDelta) {
                continue;
            }
            const tsCurrent = Number(tsFolder.asset_count || 0);
            tsFolder.asset_count = Math.max(0, tsCurrent - tsDelta);
            tsChanged = true;
        }
        if (tsChanged) {
            this.tsFoldersRevision += 1;
            // Debounced asset refresh only re-renders the grid; the tree
            // panel needs its own kick so counts in the sidebar move in
            // lockstep with the gallery.
            this.tsRenderTree(true);
        }
    }

    tsDeleteSelected() {
        this.tsDeleteAssets(this.tsGetSelectedItems());
    }

    tsEscapeHTML(tsText) {
        return tsEscapeHTML(tsText);
    }

    tsEscapeAttribute(tsText) {
        return tsEscapeAttribute(tsText);
    }
}

let tsPanelSingleton = null;

export function tsEnsurePanelElement() {
    if (!customElements.get("ts-artius-browser-panel")) {
        customElements.define("ts-artius-browser-panel", TSArtiusBrowserPanel);
    }
}

export function tsGetPanelSingleton(tsCreate = true) {
    if (!tsCreate) return tsPanelSingleton;
    tsEnsurePanelElement();
    if (!tsPanelSingleton) {
        tsPanelSingleton = document.createElement("ts-artius-browser-panel");
        tsPanelSingleton.style.display = "flex";
        tsPanelSingleton.style.flex = "1 1 auto";
        tsPanelSingleton.style.height = "100%";
        tsPanelSingleton.style.minHeight = "0";
    }
    return tsPanelSingleton;
}







































