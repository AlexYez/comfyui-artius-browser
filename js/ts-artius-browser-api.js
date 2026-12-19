import { tsPref } from "./ts-artius-browser-options.js";
import { tsNormalizeLocale } from "./ts-artius-browser-locales.js";
import { app } from "/scripts/app.js";
import { api } from "/scripts/api.js";
import { tsCaptureBrowserFrame } from "./ts-artius-browser-video-frame.js";

import {
    tsApiSettings,
    tsBrowserRuntimeSettings,
    tsProjectSettings,
} from "./ts-artius-browser-settings.js";
import {
    tsOpenAssetInNewTab as tsOpenAssetInNewTabImpl,
    tsOpenDownload as tsOpenDownloadImpl,
    tsResolveOpenableURL as tsResolveOpenableURLImpl,
} from "./ts-artius-browser-api-open.js";
import { tsBuildFolderTree as tsBuildFolderTreeImpl } from "./ts-artius-browser-api-tree.js";
import {
    tsClamp as tsClampImpl,
    tsDebounce as tsDebounceImpl,
    tsEscapeAttribute as tsEscapeAttributeImpl,
    tsEscapeHTML as tsEscapeHTMLImpl,
    tsFormatBytes as tsFormatBytesImpl,
} from "./ts-artius-browser-api-utils.js";
import {
    tsAddComfyGraphNode,
    tsBuildAssetFetchPath,
    tsComputeDropGridOffsets,
    tsCreateComfyGraphNode,
    tsGetComfyCanvasDropGraphPosition,
    tsGetComfySelectedNodes,
    tsGetComfyVisibleNodes,
    tsGetComfyVueDropNode,
    tsGetRelativeAssetPath,
    tsIsComfyGraphDropTarget,
    tsIsComfyNodeTypeRegistered,
    tsIsGraphPointInsideNode,
    tsMarkComfyGraphDirty,
    tsRemoveComfyGraphNode,
    tsResolveNodeComfyClass,
    tsResolveWorkflowTarget,
    tsSplitRelativePath,
} from "./ts-artius-browser-api-workflow.js";
import {
    tsEnsureWidgetOptionValue as tsEnsureWidgetOptionValueImpl,
    tsFindWidget as tsFindWidgetImpl,
    tsSetWidgetValue as tsSetWidgetValueImpl,
} from "./ts-artius-browser-api-widgets.js";
import {
    tsBuildUserdataFilePath,
    tsBuildUserdataFileURL as tsBuildUserdataFileURLBase,
    tsBuildWorkflowBrowserLibraryItems,
    tsNormalizeRelativePath,
    tsToWorkflowBrowserFolderPath,
    tsToWorkflowStorePath,
} from "./ts-artius-browser-api-paths.js";

export const tsRouteBase = tsApiSettings.routeBase;
export const tsAssetDragMime = tsApiSettings.assetDragMime;

const tsNativeWorkflowTargets = tsApiSettings.nativeWorkflowTargets;
const tsFallbackWorkflowTargets = tsApiSettings.fallbackWorkflowTargets;
const tsPreferredWorkflowTargets = tsApiSettings.preferredWorkflowTargets || {};
const tsLocaleCache = new Map();
const tsLocaleRequests = new Map();
let tsLocaleRequestId = 0;
const tsEnableConsoleDebug = Boolean(tsBrowserRuntimeSettings.enableConsoleDebug);
const tsWorkflowUserdataRoot = "workflows";

function tsComfyAdapterDeps() {
    return {
        app,
        consoleDebug: tsConsoleDebug,
        window,
    };
}

const TS_MAX_RECENT_ERRORS = 50;
const tsRecentErrors = [];

const tsPendingClientLog = [];
let tsClientLogTimer = 0;

function tsFlushClientLog() {
    if (tsPendingClientLog.length === 0) {
        return;
    }
    const tsBatch = tsPendingClientLog.splice(0, tsPendingClientLog.length);
    // Raw request that NEVER routes failures back through tsConsoleWarn /
    // tsRecordError — otherwise a failing client-log POST would record its own
    // failure and loop. A dropped batch is acceptable; this is best-effort
    // diagnostics.
    tsFetchResponse(`${tsRouteBase}/client_log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ errors: tsBatch }),
    }).catch(() => {});
}

function tsScheduleClientLogFlush(tsEntry) {
    if (typeof window === "undefined") {
        return;
    }
    tsPendingClientLog.push(tsEntry);
    if (tsPendingClientLog.length > TS_MAX_RECENT_ERRORS) {
        tsPendingClientLog.splice(0, tsPendingClientLog.length - TS_MAX_RECENT_ERRORS);
    }
    window.clearTimeout(tsClientLogTimer);
    tsClientLogTimer = window.setTimeout(tsFlushClientLog, 1500);
}

export function tsRecordError(...tsArgs) {
    // Capture non-fatal warnings into a bounded in-memory ring — ALWAYS, even
    // when the debug console is off — so a bug report can dump the last N
    // errors from `window.__tsArtiusErrors`. The same entries are mirrored to
    // the backend (debounced) so `GET /asset_browser/version` diagnostics are
    // self-contained without opening the browser console.
    try {
        const tsMessage = tsArgs
            .map((tsArg) => (tsArg instanceof Error
                ? `${tsArg.name}: ${tsArg.message}${tsArg.detail ? ` (${String(tsArg.detail).slice(0, 1024)})` : ""}`
                : String(tsArg)))
            .join(" ");
        const tsEntry = { at: new Date().toISOString(), message: tsMessage };
        tsRecentErrors.push(tsEntry);
        if (tsRecentErrors.length > TS_MAX_RECENT_ERRORS) {
            tsRecentErrors.splice(0, tsRecentErrors.length - TS_MAX_RECENT_ERRORS);
        }
        if (typeof window !== "undefined") {
            window.__tsArtiusErrors = tsRecentErrors;
        }
        tsScheduleClientLogFlush(tsEntry);
    } catch {
        // Diagnostics capture must never throw into a caller's error path.
    }
}

export function tsGetRecentErrors() {
    return tsRecentErrors.map((tsEntry) => ({ ...tsEntry }));
}

export function tsConsoleWarn(...tsArgs) {
    tsRecordError(...tsArgs);
    if (tsEnableConsoleDebug) {
        console.warn(...tsArgs);
    }
}

const TS_TOAST_SEVERITIES = new Set(["success", "info", "warn", "error"]);


export function tsShowToast(tsSeverity, tsSummary, tsDetail = "", tsLifeMs = undefined) {
    if (tsSeverity === "success" && (tsPref("Notices") === "off"
        || (tsPref("Notices") === "important" && !tsDetail))) return;
    // Surface a short user-facing notification through ComfyUI's native toast
    // service. Guarded on every access: on an older ComfyUI build (or a
    // headless context) the service is absent and this is a silent no-op, so
    // callers can fire it unconditionally.
    try {
        const tsToast = app?.extensionManager?.toast;
        if (!tsToast || typeof tsToast.add !== "function") {
            return false;
        }
        const tsResolvedSeverity = TS_TOAST_SEVERITIES.has(tsSeverity) ? tsSeverity : "info";
        tsToast.add({
            severity: tsResolvedSeverity,
            summary: String(tsSummary || ""),
            detail: tsDetail ? String(tsDetail) : undefined,
            life: Number.isFinite(tsLifeMs) ? tsLifeMs : (tsResolvedSeverity === "error" ? 6000 : 3000),
        });
        return true;
    } catch (tsError) {
        tsRecordError("Timesaver Artius Browser toast failed", tsError);
        return false;
    }
}

export function tsConsoleDebug(...tsArgs) {
    if (tsEnableConsoleDebug) {
        console.debug(...tsArgs);
    }
}

export function tsApiURL(tsPath) {
    return typeof api?.apiURL === "function" ? api.apiURL(tsPath) : tsPath;
}

export function tsResolveComfyLocale() {
    // Best-effort read of ComfyUI's own locale setting; any failure (older
    // build, setting service absent) degrades to "" so the caller falls back.
    try {
        const tsSetting = app?.extensionManager?.setting;
        const tsValue = typeof tsSetting?.get === "function"
            ? tsSetting.get("Comfy.Locale")
            : app?.ui?.settings?.getSettingValue?.("Comfy.Locale");
        return typeof tsValue === "string" ? tsValue : "";
    } catch {
        return "";
    }
}

function tsBuildUserdataFileURL(tsRelativePath) {
    return tsBuildUserdataFileURLBase(tsRelativePath, tsApiURL);
}

async function tsFetchResponse(tsPath, tsOptions = undefined) {
    if (typeof api?.fetchApi === "function") {
        return api.fetchApi(tsPath, tsOptions);
    }
    return fetch(tsApiURL(tsPath), tsOptions);
}

export async function tsFetchJSON(tsPath, tsOptions = undefined) {
    const tsResponse = await tsFetchResponse(tsPath, tsOptions);
    if (!tsResponse.ok) {
        throw await tsBuildResponseError(tsResponse);
    }
    return tsResponse.json();
}

async function tsBuildResponseError(tsResponse) {
    const tsError = new Error(`${tsResponse.status} ${tsResponse.statusText}`);
    tsError.status = Number(tsResponse.status);
    try {
        const tsBody = typeof tsResponse.text === "function" ? await tsResponse.text() : await tsResponse.json?.();
        tsError.detail = String(typeof tsBody === "string" ? tsBody : JSON.stringify(tsBody) || "").slice(0, 4096);
    } catch {
        // Status alone is enough when the response body is unavailable.
    }
    return tsError;
}

// Keep technical diagnostics in the warning ring. UI text explains recovery.
export function tsExplainError(tsError) {
    const tsStatus = Number(tsError?.status) || Number(String(tsError?.message || "").match(/^\d{3}\b/)?.[0]);
    const tsDetails = `${tsError?.code || ""} ${tsError?.message || ""} ${tsError?.detail || ""}`;
    if (tsError?.code === "CLIPBOARD" || tsError?.name === "NotAllowedError") {
        if (globalThis.isSecureContext === false) {
            return tsT("error.clipboardHttp", "The browser blocked copying over HTTP. Open ComfyUI over HTTPS and try again.");
        }
        return tsT("error.clipboard", "Keep this tab active and allow clipboard access in the browser, then try again.");
    }
    if (tsStatus === 507 || /ENOSPC|no space left|disk full/i.test(tsDetails)) {
        return tsT("error.diskSpace", "Free space on the computer running ComfyUI, then try again.");
    }
    if ([409, 423].includes(tsStatus) || /EBUSY|ETXTBSY|WinError 32|used by another process|sharing violation/i.test(tsDetails)) {
        return tsT("error.fileBusy", "Close the file in other applications, wait for active operations to finish, then try again.");
    }
    if (tsStatus === 401) {
        return tsT("error.session", "Reconnect to ComfyUI using your active profile, then try again.");
    }
    if (tsStatus === 403 || /EACCES|EPERM|permission denied|access is denied/i.test(tsDetails)) {
        return tsT("error.permission", "Check access to this folder and whether the action is allowed for it, then try again.");
    }
    if (tsStatus === 404 || /ENOENT|file not found/i.test(tsDetails)) {
        return tsT("error.missingFile", "The file may have moved or been deleted. Rescan the folder and try again.");
    }
    if (tsStatus === 413) {
        return tsT("error.tooLarge", "The server could not accept this amount of data. Try a smaller selection or check its upload limit.");
    }
    if (tsStatus === 429 || tsStatus === 503) {
        return tsT("error.serverBusy", "ComfyUI is busy or temporarily unavailable. Wait a moment and try again.");
    }
    if ([408, 504].includes(tsStatus) || /timeout|timed out/i.test(tsDetails)) {
        return tsT("error.timeout", "ComfyUI took too long to respond. Check the connection and try again.");
    }
    if (/failed to fetch|networkerror|network error|fetch failed|connection refused|load failed/i.test(tsDetails)) {
        return tsT("error.connection", "Check that ComfyUI is running and that your connection is available, then try again.");
    }
    if (tsStatus === 400 || tsStatus === 422) {
        return tsT("error.invalidRequest", "Check the selection and filter values, then try again.");
    }
    return tsT("error.retry", "Try the action again. If it keeps failing, check the ComfyUI log for details.");
}

export async function tsPostJSON(tsPath, tsBody = {}) {
    return tsFetchJSON(tsPath, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tsBody),
    });
}

export async function tsFetchAssetDetail(tsAssetId, tsSignal) {
    return tsFetchJSON(`${tsRouteBase}/asset/${tsAssetId}`, { signal: tsSignal });
}

export async function tsDeleteAssetIds(tsAssetIds) {
    return tsPostJSON(`${tsRouteBase}/delete`, { ids: tsAssetIds });
}

export async function tsFetch3DViewerSupport() {
    return tsFetchJSON(`${tsRouteBase}/3d/viewer`);
}

export async function tsSave3DThumbnail(tsAssetId, tsImageDataURL, tsFileURL) {
    return tsPostJSON(`${tsRouteBase}/3d/thumbnail/${tsAssetId}`, { image_data_url: tsImageDataURL, expected_file_url: tsFileURL });
}

export async function tsSetAssetFavorite(tsAssetId, tsIsFavorite) {
    return tsPostJSON(`${tsRouteBase}/favorite/${tsAssetId}`, { favorite: Boolean(tsIsFavorite) });
}

export async function tsStage3DAssetForLoad3D(tsAssetId) {
    return tsPostJSON(`${tsRouteBase}/3d/stage/${tsAssetId}`, {});
}

export async function tsFetchBrowserSettings() {
    return tsFetchJSON(`${tsRouteBase}/settings`);
}

export async function tsFetchVersionInfo() {
    return tsFetchJSON(`${tsRouteBase}/version?diagnostics=0`, { cache: "no-store" });
}

export async function tsSaveBrowserSettings(tsUISettings = {}) {
    return tsPostJSON(`${tsRouteBase}/settings`, { ui: tsUISettings });
}

export async function tsFetchWorkflowBrowserLibrary() {
    const tsParams = new URLSearchParams({ path: tsWorkflowUserdataRoot });
    const tsPayload = await tsFetchJSON(`/v2/userdata?${tsParams.toString()}`);
    const tsEntries = Array.isArray(tsPayload) ? tsPayload : [];
    return tsBuildWorkflowBrowserLibraryItems(tsEntries, tsBuildUserdataFileURL);
}

function tsSavedWorkflowPath(tsWorkflow) {
    if (tsWorkflow?.isTemporary || tsWorkflow?.isPersisted === false || typeof tsWorkflow?.path !== "string") return "";
    const tsPath = tsNormalizeRelativePath(tsWorkflow.path);
    return tsPath.startsWith(`${tsWorkflowUserdataRoot}/`) ? tsPath : "";
}

export function tsReadOpenWorkflowTabs() {
    try {
        const tsStore = app?.extensionManager?.workflow;
        const tsOpenWorkflows = tsStore?.openWorkflows;
        if (!Array.isArray(tsOpenWorkflows)) return null;
        const tsPaths = new Set(tsOpenWorkflows.map(tsSavedWorkflowPath).filter(Boolean));
        return { tsPaths, tsActivePath: tsSavedWorkflowPath(tsStore.activeWorkflow) };
    } catch {
        return null;
    }
}

function tsActivateNativeWorkflowTab(tsStore, tsOpenWorkflows, tsIndex) {
    // The native strip follows openWorkflows order, including unsaved tabs.
    // Check the active position too before handing it the activation.
    const tsStrip = document.querySelector('[data-testid="workflow-tabs-list"], [data-testid="workflow-tab-strip"]');
    const tsButtons = tsStrip?.querySelectorAll('[data-testid="workflow-tab"] button[role="tab"]');
    if (tsButtons?.length !== tsOpenWorkflows.length) return false;
    const tsActivePath = tsStore.activeWorkflow?.path;
    const tsActiveIndex = tsOpenWorkflows.findIndex((tsWorkflow) => tsWorkflow?.path && tsWorkflow.path === tsActivePath);
    if (tsActiveIndex >= 0 && tsButtons[tsActiveIndex]?.getAttribute("aria-selected") !== "true") return false;
    const tsButton = tsButtons[tsIndex];
    if (!tsButton || tsButton.disabled) return false;
    // Enter follows ComfyUI's usual tab activation and retains the live graph,
    // including unsaved edits and undo history. Click also opens its popover.
    tsButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true }));
    return true;
}

export async function tsLoadWorkflowIntoComfy(tsRelativePath) {
    const tsWorkflowPath = tsNormalizeRelativePath(tsRelativePath);
    if (!tsWorkflowPath) {
        return false;
    }
    const tsGraphOptions = {
        openSource: "workflow_browser",
        deferWarnings: false,
        showMissingModelsDialog: true,
        showMissingNodesDialog: true,
    };
    const tsStore = app?.extensionManager?.workflow;
    const tsOpenWorkflows = tsStore?.openWorkflows;
    const tsOpenIndex = Array.isArray(tsOpenWorkflows)
        ? tsOpenWorkflows.findIndex((tsWorkflow) => tsSavedWorkflowPath(tsWorkflow) === tsWorkflowPath)
        : -1;
    if (tsOpenIndex >= 0) {
        if (tsSavedWorkflowPath(tsStore.activeWorkflow) === tsWorkflowPath
            || tsActivateNativeWorkflowTab(tsStore, tsOpenWorkflows, tsOpenIndex)) return true;
    }
    if (typeof app?.loadGraphData === "function" && tsStore) {
        let tsNative = tsOpenIndex >= 0 ? tsOpenWorkflows[tsOpenIndex] : tsStore.getWorkflowByPath?.(tsWorkflowPath);
        if (!tsNative && typeof tsStore.getWorkflowByPath === "function" && typeof tsStore.syncWorkflows === "function") {
            await tsStore.syncWorkflows(tsToWorkflowBrowserFolderPath(tsWorkflowPath));
            tsNative = tsStore.getWorkflowByPath?.(tsWorkflowPath);
        }
        if (tsNative && tsSavedWorkflowPath(tsNative) === tsWorkflowPath && typeof tsNative.load === "function") {
            // Older layouts can lack the native tab trigger. Use their stored
            // workflow object and in-memory state, including unsaved changes.
            if (!tsNative.activeState) await tsNative.load();
            if (tsNative.activeState) {
                return (await app.loadGraphData(tsNative.activeState, true, true, tsNative, tsGraphOptions)) !== false;
            }
        }
    }
    const tsResponse = typeof api?.getUserData === "function"
        ? await api.getUserData(tsWorkflowPath)
        : await tsFetchResponse(tsBuildUserdataFilePath(tsWorkflowPath));
    if (!tsResponse.ok) {
        throw new Error(`${tsResponse.status} ${tsResponse.statusText}`);
    }
    if (typeof app?.loadGraphData === "function") {
        const tsWorkflowData = await tsResponse.json();
        const tsWorkflowStorePath = tsToWorkflowStorePath(tsWorkflowPath);
        return (await app.loadGraphData(tsWorkflowData, true, true, tsWorkflowStorePath, tsGraphOptions)) !== false;
    }
    const tsWorkflowName = tsWorkflowPath.split("/").at(-1) || "workflow.json";
    const tsWorkflowBlob = await tsResponse.blob();
    if (typeof app?.handleFile === "function") {
        const tsWorkflowFile = new File([tsWorkflowBlob], tsWorkflowName, {
            type: tsWorkflowBlob.type || "application/json",
        });
        await app.handleFile(tsWorkflowFile, "workflow_browser", { deferWarnings: false });
        return true;
    }
    return false;
}

export async function tsDeleteWorkflowFile(tsRelativePath) {
    return tsPostJSON(`${tsRouteBase}/workflow/delete`, { path: tsNormalizeRelativePath(tsRelativePath) });
}

// "Show in folder": the backend opens the system file manager with the file
// selected. It opens on the machine that runs ComfyUI, which is the user's own
// machine in the usual local setup. The only answer worth a toast is failure.
async function tsRevealInFolder(tsRequest) {
    let tsFailure = null;
    try {
        const tsResult = await tsRequest();
        if (tsResult?.revealed) {
            return true;
        }
    } catch (tsError) {
        tsFailure = tsError;
        tsConsoleWarn("Timesaver Artius Browser could not show the file in its folder", tsError);
    }
    tsShowToast("error", tsT("toast.revealFailed", "Could not open the folder"), tsExplainError(tsFailure));
    return false;
}

export function tsRevealAssetInFolder(tsAsset) {
    if (!tsAsset?.id) {
        return Promise.resolve(false);
    }
    return tsRevealInFolder(() => tsPostJSON(`${tsRouteBase}/reveal/${tsAsset.id}`, {}));
}

export function tsRevealWorkflowInFolder(tsRelativePath) {
    if (!tsRelativePath) {
        return Promise.resolve(false);
    }
    return tsRevealInFolder(() => tsPostJSON(`${tsRouteBase}/workflow/reveal`, { path: tsNormalizeRelativePath(tsRelativePath) }));
}

// Mirror of the locale most recently loaded here. The panel and the sidebar
// both go through tsLoadLocale, so this module always holds the strings the
// user is currently seeing - which is what lets the canvas drop bridge, which
// runs with no panel instance in reach, phrase its own failure toast.
let tsActiveLocale = {};

function tsT(tsKey, tsFallback) {
    return tsActiveLocale?.[tsKey] || tsFallback;
}

export async function tsLoadLocale(tsLocaleCode = tsProjectSettings.defaultLocale) {
    const tsResolvedCode = tsNormalizeLocale(tsLocaleCode) || tsProjectSettings.defaultLocale;
    const tsRequestId = ++tsLocaleRequestId;
    const tsTable = await tsReadLocaleTable(tsResolvedCode);
    // A slow previous language must not change canvas-drop toasts back.
    if (tsRequestId === tsLocaleRequestId) {
        tsActiveLocale = tsTable;
    }
    return tsTable;
}

export function tsIsLocaleReady(tsCode) {
    return tsLocaleCache.has(tsCode);
}

async function tsReadLocaleTable(tsCode) {
    if (tsLocaleCache.has(tsCode)) {
        return tsLocaleCache.get(tsCode);
    }
    if (tsLocaleRequests.has(tsCode)) {
        return tsLocaleRequests.get(tsCode);
    }
    const tsRequest = (async () => {
        const tsDefault = tsProjectSettings.defaultLocale;
        const tsBase = tsCode === tsDefault ? {} : await tsReadLocaleTable(tsDefault);
        try {
            const tsResponse = await fetch(new URL(`./localization/${tsCode}.json`, import.meta.url));
            if (!tsResponse.ok) {
                if (tsResponse.status === 404 && tsCode !== tsDefault) {
                    if (tsLocaleCache.has(tsDefault)) tsLocaleCache.set(tsCode, tsBase);
                    return tsBase;
                }
                throw new Error(`Locale ${tsCode}: HTTP ${tsResponse.status}`);
            }
            const tsPayload = await tsResponse.json();
            if (!tsPayload || typeof tsPayload !== "object" || Array.isArray(tsPayload)) {
                throw new Error(`Invalid locale ${tsCode}`);
            }
            const tsStrings = Object.fromEntries(Object.entries(tsPayload).filter(([, tsValue]) => typeof tsValue === "string" && tsValue.trim()));
            const tsTable = { ...tsBase, ...tsStrings };
            tsLocaleCache.set(tsCode, tsTable);
            return tsTable;
        } catch (tsError) {
            // Transient failures are not cached: a later switch can retry.
            tsConsoleWarn("Timesaver Artius Browser locale load failed", tsError);
            return tsBase;
        }
    })();
    tsLocaleRequests.set(tsCode, tsRequest);
    try {
        return await tsRequest;
    } finally {
        tsLocaleRequests.delete(tsCode);
    }
}

export function tsDebounce(tsFunction, tsWaitMs = 250) {
    return tsDebounceImpl(tsFunction, tsWaitMs, window);
}

export function tsClamp(tsValue, tsMin, tsMax) {
    return tsClampImpl(tsValue, tsMin, tsMax);
}

export function tsFormatBytes(tsBytes) {
    return tsFormatBytesImpl(tsBytes);
}

export function tsEscapeHTML(tsText) {
    return tsEscapeHTMLImpl(tsText);
}

export function tsEscapeAttribute(tsText) {
    return tsEscapeAttributeImpl(tsText);
}

export async function tsCopyText(tsText) {
    if (!tsText) {
        return false;
    }
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(tsText);
            return true;
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser clipboard write failed", tsError);
        }
    }
    // The async clipboard is unavailable on plain HTTP outside localhost.
    const tsField = document.createElement("textarea");
    tsField.value = tsText;
    tsField.readOnly = true;
    tsField.tabIndex = -1;
    tsField.style.cssText = "position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none";
    let tsFocus = document.activeElement;
    while (tsFocus?.shadowRoot?.activeElement) tsFocus = tsFocus.shadowRoot.activeElement;
    const tsSelection = tsFocus?.getRootNode?.().getSelection?.() || document.getSelection();
    const tsRanges = Array.from({ length: tsSelection?.rangeCount || 0 }, (_, tsIndex) => tsSelection.getRangeAt(tsIndex).cloneRange());
    const tsCopyEvent = (tsEvent) => {
        tsEvent.clipboardData?.setData("text/plain", tsText);
        if (tsEvent.clipboardData) tsEvent.preventDefault();
        tsEvent.stopImmediatePropagation();
    };
    (document.fullscreenElement || document.body).append(tsField);
    window.addEventListener("copy", tsCopyEvent, true);
    try {
        tsField.focus({ preventScroll: true });
        tsField.select();
        return document.execCommand("copy");
    } catch (tsError) {
        tsConsoleWarn("Timesaver Artius Browser clipboard fallback failed", tsError);
        return false;
    } finally {
        window.removeEventListener("copy", tsCopyEvent, true);
        tsField.remove();
        tsFocus?.focus?.({ preventScroll: true });
        if (tsRanges.length) {
            tsSelection.removeAllRanges();
            tsRanges.forEach((tsRange) => tsSelection.addRange(tsRange));
        }
    }
}

export function tsOpenDownload(tsAsset) {
    return tsOpenDownloadImpl(tsAsset, { document, apiURL: tsApiURL });
}

const tsFrameSaves = new Set();

export async function tsSaveVideoFrame(tsAsset, tsPosition, tsPlayer = null) {
    const tsKey = `${tsAsset.id}:${tsPosition}`;
    if (tsAsset.type !== "video" || tsFrameSaves.has(tsKey)) {
        return;
    }
    tsFrameSaves.add(tsKey);
    const tsNotify = (...tsArgs) => {
        if (!tsPlayer?.isConnected) tsShowToast(...tsArgs);
    };
    try {
        tsNotify("info", tsT("status.extractingFrame", "Extracting video frame…"), tsAsset.filename);
        const tsURL = `${tsRouteBase}/frame/${tsAsset.id}/save?position=${encodeURIComponent(tsPosition)}`;
        let tsResponse = await tsFetchResponse(tsURL, { method: "POST" });
        if (!tsResponse.ok) {
            const tsError = await tsBuildResponseError(tsResponse);
            if (tsError.status !== 503 || (tsResponse.headers.get("X-Artius-Frame-Error") !== "ffmpeg_unavailable"
                && !tsError.detail?.includes("FFmpeg is unavailable"))) {
                throw tsError;
            }
            let tsCapture;
            try {
                const tsFPS = Number(tsAsset.technical_info?.fps || tsAsset.fps || 30);
                tsCapture = await tsCaptureBrowserFrame(tsAssetFileURL(tsAsset), tsPosition, tsPlayer, tsFPS);
            } catch {
                const tsDetail = tsT("error.browserFrame", "The browser could not read this frame. Install FFmpeg on the computer running ComfyUI and try again.");
                tsNotify("error", tsT("toast.frameFailed", "Could not save the frame"), tsDetail);
                return { error: tsDetail };
            }
            tsResponse = await tsFetchResponse(`${tsURL}&frame=${tsCapture.tsHint}`, {
                method: "POST", headers: { "Content-Type": "image/png" }, body: tsCapture.tsBlob,
            });
            if (!tsResponse.ok) throw await tsBuildResponseError(tsResponse);
        }
        const tsSaved = await tsResponse.json();
        const tsSummary = tsSaved.indexed
            ? tsT("toast.frameSaved", "Frame saved to library")
            : tsT("toast.frameNotIndexed", "Frame saved. Rescan to show it in the library.");
        const tsNote = tsSaved.approximate ? tsT("label.frameApproximate", "Estimated frame number") : "";
        tsNotify(tsSaved.indexed ? "success" : "warn", tsSummary, [tsSaved.path, tsNote].filter(Boolean).join(" · "));
        return tsSaved;
    } catch (tsError) {
        let tsDetail = tsExplainError(tsError);
        if (tsError.status === 409 && tsError.detail?.includes("Output library is disabled")) {
            tsDetail = tsT("error.frameOutput", "Enable the output folder in the asset library.");
        } else if (tsError.status === 422) {
            tsDetail = tsT("error.frameDecode", "Check that FFmpeg is available to ComfyUI and can read this video.");
        }
        tsNotify("error", tsT("toast.frameFailed", "Could not save the frame"), tsDetail);
        return { error: tsDetail };
    } finally {
        tsFrameSaves.delete(tsKey);
    }
}

export function tsOpenAssetInNewTab(tsAsset) {
    return tsOpenAssetInNewTabImpl(tsAsset, { document, apiURL: tsApiURL });
}

// A fetchable address for an asset's own file. Used where something other
// than the browser has to read the bytes — external asset actions, which get
// a plain descriptor and no access to this module's URL rules.
export function tsAssetFileURL(tsAsset) {
    return tsResolveOpenableURLImpl(tsAsset?.file_url, tsApiURL);
}
export function tsEnsureSidebarIconStyle() {
    if (document.getElementById("ts-artius-sidebar-icon-style")) {
        return;
    }
    const tsIconURL = new URL("./icons/ts-browser-icon.svg", import.meta.url).href;
    const tsStyle = document.createElement("style");
    tsStyle.id = "ts-artius-sidebar-icon-style";
    tsStyle.textContent = `
        .tsArtiusSidebarIcon::before {
            content: '';
            display: inline-block;
            width: 1.25em;
            height: 1.25em;
            background-color: currentColor;
            -webkit-mask-image: url("${tsIconURL}");
            mask-image: url("${tsIconURL}");
            -webkit-mask-size: contain;
            mask-size: contain;
            -webkit-mask-repeat: no-repeat;
            mask-repeat: no-repeat;
            -webkit-mask-position: center;
            mask-position: center;
            vertical-align: middle;
        }
        [data-ts-artius-app-drop] {
            outline: 2px solid var(--primary, Highlight);
            outline-offset: -2px;
        }
    `;
    document.head.append(tsStyle);
}

export function tsBuildFolderTree(tsFolders, tsRoots) {
    return tsBuildFolderTreeImpl(tsFolders, tsRoots);
}

function tsGetSelectedNodes() {
    return tsGetComfySelectedNodes(tsComfyAdapterDeps());
}

function tsFindWidget(tsNode, tsNames) {
    return tsFindWidgetImpl(tsNode, tsNames);
}

function tsEnsureWidgetOptionValue(tsWidget, tsValue) {
    return tsEnsureWidgetOptionValueImpl(tsWidget, tsValue);
}

async function tsWaitForWidget(tsNode, tsNames, tsAttempts = 40) {
    for (let tsAttempt = 0; tsAttempt < tsAttempts; tsAttempt += 1) {
        const tsWidget = tsFindWidget(tsNode, tsNames);
        if (tsWidget) {
            return tsWidget;
        }
        await tsDelay(50);
    }
    return null;
}
function tsSetWidgetValue(tsNode, tsWidget, tsValue) {
    return tsSetWidgetValueImpl(tsNode, tsWidget, tsValue, {
        app,
        consoleDebug: tsConsoleDebug,
        markDirty: () => tsMarkComfyGraphDirty(tsComfyAdapterDeps()),
    });
}

function tsDelay(tsTimeoutMs) {
    return new Promise((tsResolve) => {
        window.setTimeout(tsResolve, tsTimeoutMs);
    });
}

async function tsEnsureNativeInputPath(tsAsset) {
    const tsRelativePath = tsGetRelativeAssetPath(tsAsset);
    if ((tsAsset?.root_id === "input" || tsAsset?.scope === "input") && tsRelativePath) {
        return tsRelativePath;
    }
    const tsSourcePath = tsBuildAssetFetchPath(tsAsset, tsRouteBase);
    if (!tsSourcePath) {
        return "";
    }
    const tsSourceResponse = await tsFetchResponse(tsSourcePath);
    if (!tsSourceResponse.ok) {
        throw new Error(`${tsSourceResponse.status} ${tsSourceResponse.statusText}`);
    }
    const tsBlob = await tsSourceResponse.blob();
    const tsFile = new File([tsBlob], String(tsAsset?.filename || "asset"), {
        type: tsBlob.type || "application/octet-stream",
    });
    const tsFormData = new FormData();
    tsFormData.append("image", tsFile);
    tsFormData.append("type", "input");
    const tsUploadResponse = await tsFetchResponse("/upload/image", {
        method: "POST",
        body: tsFormData,
    });
    if (!tsUploadResponse.ok) {
        throw new Error(`${tsUploadResponse.status} ${tsUploadResponse.statusText}`);
    }
    const tsUploadPayload = await tsUploadResponse.json();
    const tsUploadedPath = [
        String(tsUploadPayload?.subfolder || "").replaceAll("\\", "/").replace(/^\/+|\/+$/g, ""),
        String(tsUploadPayload?.name || ""),
    ].filter(Boolean).join("/");
    return tsUploadedPath;
}

async function tsApplyNativeAssetToNode(tsNode, tsAsset, tsWidgetNames) {
    const tsNativeValue = await tsResolveNativeWidgetValue(tsAsset, tsNode);
    if (!tsNativeValue) {
        return false;
    }
    const tsNativeWidget = await tsWaitForWidget(tsNode, tsWidgetNames);
    if (!tsNativeWidget) {
        return false;
    }
    tsEnsureWidgetOptionValue(tsNativeWidget, tsNativeValue);
    return tsSetWidgetValue(tsNode, tsNativeWidget, tsNativeValue);
}

function tsResolveTargetForAsset(tsAssetType) {
    const tsNativeTarget = tsNativeWorkflowTargets[tsAssetType] || tsFallbackWorkflowTargets[tsAssetType] || null;
    return tsResolveWorkflowTarget(
        tsAssetType,
        tsPreferredWorkflowTargets,
        tsNativeTarget,
        (tsNodeType) => tsIsComfyNodeTypeRegistered(tsNodeType, tsComfyAdapterDeps()),
    );
}

function tsFindTargetWidget(tsNode, tsTarget) {
    const tsWidget = tsFindWidget(tsNode, tsTarget.tsWidgetNames);
    if (tsWidget) {
        return tsWidget;
    }
    // A node that renders its own interface may have taken the input out of
    // node.widgets and stashed it elsewhere; that stashed widget is still the
    // one its workflow serialization reads, so writing node.properties alone
    // fills the visible interface and queues an EMPTY input.
    const tsStash = tsTarget.tsHiddenWidgetStash ? tsNode?.[tsTarget.tsHiddenWidgetStash] : null;
    if (!tsStash || typeof tsStash !== "object") {
        return null;
    }
    for (const tsName of tsTarget.tsWidgetNames) {
        if (tsStash[tsName]) {
            return tsStash[tsName];
        }
    }
    return null;
}

async function tsWaitForTargetWidget(tsNode, tsTarget, tsAttempts = 40) {
    // Same poll as tsWaitForWidget, but through the stash-aware lookup: a node
    // that builds its own interface removes the input from node.widgets during
    // creation, so both places have to be watched at once.
    for (let tsAttempt = 0; tsAttempt < tsAttempts; tsAttempt += 1) {
        const tsWidget = tsFindTargetWidget(tsNode, tsTarget);
        if (tsWidget) {
            return tsWidget;
        }
        await tsDelay(50);
    }
    return null;
}

async function tsApplyPathTargetToNode(tsNode, tsAsset, tsTarget, tsStillCurrent) {
    // The node reads the file straight off the ComfyUI machine, so there is no
    // copy into input/ and no combo list to keep in step - just the absolute
    // path the index already holds.
    const tsPathValue = String(tsAsset?.path || "");
    if (!tsNode || !tsPathValue) {
        return false;
    }
    const tsWidget = await tsWaitForTargetWidget(tsNode, tsTarget);
    if (!tsWidget || tsStillCurrent?.() === false) {
        return false;
    }
    tsSetWidgetValue(tsNode, tsWidget, tsPathValue);
    // Second channel: nodes that hide their inputs mirror them into properties
    // and restore from there. Writing both keeps the two in step whichever one
    // the node consults.
    tsNode.properties = tsNode.properties || {};
    for (const tsName of tsTarget.tsWidgetNames) {
        if (tsName === tsWidget.name) {
            tsNode.properties[tsName] = tsPathValue;
        }
    }
    const tsRefresh = tsTarget.tsRefreshHook ? tsNode?.[tsTarget.tsRefreshHook] : null;
    if (typeof tsRefresh === "function") {
        try {
            tsRefresh.call(tsNode);
        } catch (tsError) {
            // The value is already in place; only the node's own redraw failed.
            tsConsoleWarn("Timesaver Artius Browser preferred target refresh failed", tsError);
        }
    }
    tsMarkComfyGraphDirty(tsComfyAdapterDeps());
    return true;
}

function tsApplyTargetAssetToNode(tsNode, tsAsset, tsTarget) {
    if (tsTarget?.tsValueKind === "path") {
        return tsApplyPathTargetToNode(tsNode, tsAsset, tsTarget);
    }
    return tsApplyNativeAssetToNode(tsNode, tsAsset, tsTarget.tsWidgetNames);
}

async function tsSyncNative3DNode(tsNode, tsAsset) {
    const tsNodeClass = String(tsNode?.comfyClass || tsNode?.constructor?.comfyClass || "");
    if (!tsNode || tsNodeClass !== tsNativeWorkflowTargets["3d"]?.tsNodeType || tsAsset?.type !== "3d") {
        return false;
    }
    const tsStagePayload = await tsStage3DAssetForLoad3D(tsAsset.id).catch((tsError) => {
        tsConsoleWarn("Timesaver Artius Browser failed to stage 3D asset for Load3D", tsError);
        return null;
    });
    const tsModelFile = String(tsStagePayload?.model_file || "");
    if (!tsModelFile) {
        return false;
    }
    const { tsSubfolder } = tsSplitRelativePath(tsModelFile);
    let tsModelWidget = null;
    for (let tsAttempt = 0; tsAttempt < 40; tsAttempt += 1) {
        tsModelWidget = tsFindWidget(tsNode, ["model_file"]);
        if (tsModelWidget) {
            break;
        }
        await tsDelay(100);
    }
    if (!tsModelWidget) {
        return false;
    }
    try {
        if (tsSubfolder) {
            const tsResourceFolder = tsSubfolder.replace(/^3d\/?/i, "");
            if (tsResourceFolder) {
                tsNode.properties = tsNode.properties || {};
                tsNode.properties["Resource Folder"] = tsResourceFolder;
            }
        }
        tsEnsureWidgetOptionValue(tsModelWidget, tsModelFile);
        tsModelWidget.value = tsModelFile;
        tsMarkComfyGraphDirty(tsComfyAdapterDeps());
        return true;
    } catch (tsError) {
        tsConsoleWarn("Timesaver Artius Browser failed to sync native Load3D node", tsError);
        return false;
    }
}

export async function tsLoadAppModeAsset(tsAsset, tsField, tsStillCurrent) {
    const { tsNode, tsWidget, tsTarget } = tsField;
    if (tsTarget.tsValueKind === "path") {
        return tsApplyPathTargetToNode(tsNode, tsAsset, tsTarget, tsStillCurrent);
    }
    let tsValue;
    if (tsAsset.type === "3d") {
        tsValue = (await tsStage3DAssetForLoad3D(tsAsset.id))?.model_file;
        if (tsValue && tsStillCurrent()) {
            const { tsSubfolder } = tsSplitRelativePath(tsValue);
            const tsResourceFolder = tsSubfolder.replace(/^3d\/?/i, "");
            tsNode.properties ??= {};
            tsNode.properties["Resource Folder"] = tsResourceFolder;
        }
    } else {
        tsValue = await tsResolveNativeWidgetValue(tsAsset, tsNode);
    }
    if (!tsValue || !tsStillCurrent()) return false;
    tsEnsureWidgetOptionValue(tsWidget, tsValue);
    return tsSetWidgetValue(tsNode, tsWidget, tsValue);
}

async function tsResolveNativeWidgetValue(tsAsset, tsNode) {
    if (!tsAsset || tsAsset?.type === "3d") {
        return "";
    }
    const tsNodeClass = tsResolveNodeComfyClass(tsNode);
    const tsNormalizedNodeClass = String(tsNodeClass || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (
        tsAsset?.type === "video"
        && (
            tsNormalizedNodeClass === "vhsloadvideopath"
            || tsNormalizedNodeClass === "vhsloadvideoffmpegpath"
            || tsNormalizedNodeClass === "loadvideopath"
        )
    ) {
        return String(tsAsset?.path || "");
    }
    try {
        return await tsEnsureNativeInputPath(tsAsset);
    } catch (tsError) {
        tsConsoleWarn("Timesaver Artius Browser failed to prepare native asset path", tsError);
        return "";
    }
}

function tsGetCanvasDropGraphPosition(tsEvent) {
    return tsGetComfyCanvasDropGraphPosition(tsEvent, tsComfyAdapterDeps());
}

function tsGetNodeAtDrop(tsEvent) {
    if (!tsEvent) {
        return null;
    }
    const tsDeps = tsComfyAdapterDeps();
    const tsVueNode = tsGetComfyVueDropNode(tsEvent, tsDeps);
    if (tsVueNode) {
        return tsVueNode;
    }
    const tsGraphPosition = tsGetComfyCanvasDropGraphPosition(tsEvent, tsDeps);
    if (!tsGraphPosition) {
        return null;
    }
    const [tsGraphX, tsGraphY] = tsGraphPosition;
    const tsCanvasNodes = tsGetComfyVisibleNodes(tsDeps);
    return tsCanvasNodes.findLast((tsNode) => tsIsGraphPointInsideNode(tsNode, tsGraphX, tsGraphY)) || null;
}

function tsResolveDropTargetNode(tsAsset, tsEvent) {
    const tsNode = tsGetNodeAtDrop(tsEvent);
    const tsTarget = tsNativeWorkflowTargets[tsAsset?.type];
    if (!tsNode || !tsTarget) return tsNode;
    return tsResolveNodeComfyClass(tsNode) === tsTarget.tsNodeType || tsFindWidget(tsNode, tsTarget.tsWidgetNames)
        ? tsNode : null;
}

// Custom nodes can handle the Artius payload through their own drop events.
// Only claim the canvas and our supported loaders in the window capture phase.
const tsManagedDropNodeTypes = new Set([
    ...Object.values(tsNativeWorkflowTargets),
    ...Object.values(tsPreferredWorkflowTargets).flat(),
].map((tsTarget) => tsTarget.tsNodeType));

function tsShouldDeferGraphDrop(tsEvent) {
    const tsNode = tsGetNodeAtDrop(tsEvent);
    if (!tsNode || tsManagedDropNodeTypes.has(tsResolveNodeComfyClass(tsNode))) return false;
    return typeof tsNode.onDragDrop === "function"
        || !tsFindWidget(tsNode, tsNativeWorkflowTargets.image.tsWidgetNames);
}

async function tsTryLoadIntoNodes(tsAsset, tsNodes) {
    if (tsAsset?.type === "3d") {
        return false;
    }
    const tsNativeTarget = tsNativeWorkflowTargets[tsAsset?.type];
    for (const tsNode of Array.isArray(tsNodes) ? tsNodes : []) {
        if (tsNativeTarget && await tsApplyNativeAssetToNode(tsNode, tsAsset, tsNativeTarget.tsWidgetNames)) {
            return true;
        }
        const tsAssetIdWidget = tsFindWidget(tsNode, ["asset_id"]);
        if (tsAssetIdWidget && tsSetWidgetValue(tsNode, tsAssetIdWidget, Number(tsAsset.id))) {
            const tsPathWidget = tsFindWidget(tsNode, ["path"]);
            if (tsPathWidget) {
                tsSetWidgetValue(tsNode, tsPathWidget, tsAsset.path);
            }
            return true;
        }
        const tsPathWidget = tsFindWidget(tsNode, ["path", "file_path", "asset_path"]);
        if (tsPathWidget && tsSetWidgetValue(tsNode, tsPathWidget, tsAsset.path)) {
            return true;
        }
    }
    return false;
}

async function tsTryLoadIntoSelectedNode(tsAsset, tsExcludedNodes = []) {
    const tsExcludedNodeSet = new Set((Array.isArray(tsExcludedNodes) ? tsExcludedNodes : []).filter(Boolean));
    const tsSelectedNodes = tsGetSelectedNodes().filter((tsNode) => !tsExcludedNodeSet.has(tsNode));
    return tsTryLoadIntoNodes(tsAsset, tsSelectedNodes);
}

async function tsCreateWorkflowNode(tsAsset, tsEvent = undefined, tsPositionOverride = null) {
    // A pack installed alongside the browser may publish a better loader for
    // this asset type; the native ComfyUI node is what everyone else gets.
    const tsTarget = tsResolveTargetForAsset(tsAsset.type);
    if (!tsTarget) {
        return false;
    }
    // Unchanged from before preferred targets existed: the asset_id/path branch
    // below is for a fallback descriptor, i.e. a type with no native loader.
    const tsIsLoaderTarget = tsTarget !== tsFallbackWorkflowTargets[tsAsset.type];
    const tsDeps = tsComfyAdapterDeps();
    const tsNode = tsCreateComfyGraphNode(tsTarget.tsNodeType, tsDeps);
    if (!tsNode) {
        return false;
    }
    if (!tsAddComfyGraphNode(tsNode, tsDeps)) {
        return false;
    }
    const tsPosition = Array.isArray(tsPositionOverride)
        ? tsPositionOverride
        : (tsGetComfyCanvasDropGraphPosition(tsEvent, tsDeps) || [160, 160]);
    tsNode.pos = tsPosition;
    window.setTimeout(async () => {
        if (tsIsLoaderTarget && tsAsset?.type === "3d") {
            await tsSyncNative3DNode(tsNode, tsAsset);
            return;
        }
        if (tsIsLoaderTarget) {
            if (await tsApplyTargetAssetToNode(tsNode, tsAsset, tsTarget)) {
                return;
            }
            // A loader node that could not be filled keeps the FIRST entry of
            // its own file list - an unrelated asset that looks exactly like
            // the browser having dropped the wrong file. Take the node back
            // out and say so instead.
            tsRemoveComfyGraphNode(tsNode, tsDeps);
            tsMarkComfyGraphDirty(tsDeps);
            tsShowToast(
                "error",
                tsT("toast.assetLoadFailed", "Could not load the asset into ComfyUI"),
                String(tsAsset?.filename || ""),
            );
            return;
        }
        const tsAssetIdWidget = tsFindWidget(tsNode, ["asset_id"]);
        const tsPathWidget = tsFindWidget(tsNode, ["path"]);
        if (tsAssetIdWidget) {
            tsSetWidgetValue(tsNode, tsAssetIdWidget, Number(tsAsset.id));
        }
        if (tsPathWidget) {
            tsSetWidgetValue(tsNode, tsPathWidget, tsAsset.path);
        }
    }, 0);
    tsMarkComfyGraphDirty(tsDeps);
    return true;
}

async function tsLoadSingleAssetIntoWorkflow(tsAsset, tsEvent = undefined) {
    if (!tsAsset) {
        return false;
    }
    if (tsAsset.type !== "image") {
        return tsCreateWorkflowNode(tsAsset, tsEvent);
    }
    const tsDropTargetNode = tsResolveDropTargetNode(tsAsset, tsEvent);
    if (await tsTryLoadIntoNodes(tsAsset, tsDropTargetNode ? [tsDropTargetNode] : [])) {
        return true;
    }
    if (await tsTryLoadIntoSelectedNode(tsAsset, tsDropTargetNode ? [tsDropTargetNode] : [])) {
        return true;
    }
    return tsCreateWorkflowNode(tsAsset, tsEvent);
}

export async function tsLoadAssetIntoWorkflow(tsAssetOrList, tsEvent = undefined) {
    // Accepts a single asset (object) or a multi-drag payload (array). The
    // single-asset path is unchanged; dropping several selected assets creates
    // one native node per asset, offset in a grid from the drop point so they
    // do not stack.
    const tsAssets = (Array.isArray(tsAssetOrList) ? tsAssetOrList : [tsAssetOrList]).filter(Boolean);
    if (tsAssets.length === 0) {
        return false;
    }
    if (tsAssets.length === 1) {
        return tsLoadSingleAssetIntoWorkflow(tsAssets[0], tsEvent);
    }
    const tsBasePosition = tsGetCanvasDropGraphPosition(tsEvent) || [160, 160];
    const tsOffsets = tsComputeDropGridOffsets(tsAssets.length);
    let tsCreatedAny = false;
    for (let tsIndex = 0; tsIndex < tsAssets.length; tsIndex += 1) {
        const [tsOffsetX, tsOffsetY] = tsOffsets[tsIndex] || [0, 0];
        const tsPosition = [tsBasePosition[0] + tsOffsetX, tsBasePosition[1] + tsOffsetY];
        // eslint-disable-next-line no-await-in-loop -- node creation must be
        // sequential so LiteGraph assigns stable ids and positions in order.
        const tsCreated = await tsCreateWorkflowNode(tsAssets[tsIndex], tsEvent, tsPosition);
        tsCreatedAny = tsCreated || tsCreatedAny;
    }
    return tsCreatedAny;
}

let tsCanvasDropBridgeBound = false;

export function tsEnsureCanvasDropBridge() {
    if (tsCanvasDropBridgeBound) {
        return;
    }
    tsCanvasDropBridgeBound = true;

    // Nodes 2.0 renders a DOM layer beside the canvas. Capture drags from
    // both surfaces and resolve the current graph on each event.
    const tsIsAssetGraphDrop = (tsEvent) => [...(tsEvent.dataTransfer?.types || [])].includes(tsAssetDragMime)
        && tsIsComfyGraphDropTarget(tsEvent, tsComfyAdapterDeps());
    const tsHandleDragOver = (tsEvent) => {
        if (!tsIsAssetGraphDrop(tsEvent)) {
            return;
        }
        tsEvent.preventDefault();
        tsEvent.dataTransfer.dropEffect = "copy";
        if (tsShouldDeferGraphDrop(tsEvent)) return;
        tsEvent.stopPropagation();
        tsEvent.stopImmediatePropagation?.();
    };

    const tsHandleDrop = (tsEvent) => {
        if (!tsIsAssetGraphDrop(tsEvent) || tsShouldDeferGraphDrop(tsEvent)) {
            return;
        }
        const tsRawPayload = tsEvent.dataTransfer?.getData(tsAssetDragMime) || window.__tsArtiusDraggedAsset || "";
        if (!tsRawPayload) {
            return;
        }
        tsEvent.preventDefault();
        tsEvent.stopPropagation();
        tsEvent.stopImmediatePropagation?.();
        try {
            const tsAsset = typeof tsRawPayload === "string" ? JSON.parse(tsRawPayload) : tsRawPayload;
            void tsLoadAssetIntoWorkflow(tsAsset, tsEvent);
        } catch (tsError) {
            tsConsoleWarn("Timesaver Artius Browser drag payload parse failed", tsError);
        } finally {
            window.__tsArtiusDraggedAsset = "";
        }
    };

    window.addEventListener("dragover", tsHandleDragOver, true);
    window.addEventListener("drop", tsHandleDrop, true);
}



