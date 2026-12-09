import { tsApiSettings, tsProjectSettings } from "./ts-artius-browser-settings.js";

const tsAppWorkspace = '[data-testid="linear-workspace-column"]';
const tsAppInput = '[data-testid="app-mode-widget-item"][data-widget-key]';
const tsDropSurface = '[data-testid="linear-widgets"], [data-testid="linear-center-panel"]';
const tsAppLoaders = new Map(Object.entries(tsApiSettings.nativeWorkflowTargets).map(
    ([tsType, tsTarget]) => [tsTarget.tsNodeType, { ...tsTarget, tsType }],
));
for (const [tsType, tsTargets] of Object.entries(tsApiSettings.preferredWorkflowTargets)) {
    for (const tsTarget of tsTargets) tsAppLoaders.set(tsTarget.tsNodeType, { ...tsTarget, tsType });
}
tsAppLoaders.set("Load3DAdvanced", tsAppLoaders.get("Load3D"));

function tsReadAppField(tsGraph, tsElement) {
    const tsParts = tsElement.dataset.widgetKey?.split(":");
    if (tsParts?.length !== 3) return null;
    const tsNode = tsGraph?.getNodeById?.(decodeURIComponent(tsParts[1]));
    const tsName = decodeURIComponent(tsParts[2]);
    const tsWidget = tsNode?.widgets?.find((tsCandidate) => tsCandidate.name === tsName);
    if (!tsWidget) return null;
    const tsClass = tsNode.comfyClass ?? tsNode.constructor?.comfyClass ?? tsNode.type;
    const tsTarget = tsAppLoaders.get(tsClass);
    if (!tsTarget?.tsWidgetNames.includes(tsName)) return null;
    return { tsNode, tsWidget, tsTarget, tsElement };
}

function tsCreateAppBrowserButton(tsNativeButton, tsToggle) {
    const tsButton = document.createElement("button");
    tsButton.type = "button";
    tsButton.className = tsNativeButton.className;
    tsButton.dataset.testid = `${tsProjectSettings.sidebarId}-tab-button`;
    const tsContent = document.createElement("span");
    tsContent.className = "side-bar-button-content flex flex-col items-center gap-2";
    const tsIcon = document.createElement("i");
    tsIcon.className = `${tsProjectSettings.sidebarIcon} side-bar-button-icon`;
    tsIcon.setAttribute("aria-hidden", "true");
    const tsLabel = document.createElement("span");
    tsLabel.className = tsNativeButton.querySelector(".side-bar-button-label")?.className || "side-bar-button-label text-2xs";
    tsContent.append(tsIcon, tsLabel);
    tsButton.append(tsContent);
    tsButton.addEventListener("click", tsToggle);
    tsNativeButton.after(tsButton);
    return tsButton;
}

export function tsInstallAppModeBrowser(tsApp, { tsGetStrings, tsLoad, tsReport }) {
    let tsButton = null;
    let tsHover = null;
    const tsPending = new WeakMap();
    const tsTabId = tsProjectSettings.sidebarId;
    const tsGetStore = () => tsApp.extensionManager?.sidebarTab;

    function tsSyncAppSidebar() {
        const tsWorkspace = document.querySelector(tsAppWorkspace);
        const tsRail = tsWorkspace?.querySelector('[data-testid="side-toolbar"]');
        const tsNative = tsRail?.querySelector('[data-testid="apps-tab-button"], [data-testid="assets-tab-button"]');
        if (!tsNative || !tsGetStore()) return;
        if (!tsButton?.isConnected) {
            tsButton = tsCreateAppBrowserButton(tsNative, () => tsGetStore()?.toggleSidebarTab?.(tsTabId));
        }
        const { label, tooltip } = tsGetStrings();
        const tsLabel = tsButton.querySelector(".side-bar-button-label");
        if (tsLabel.textContent !== label) tsLabel.textContent = label;
        tsLabel.hidden = !tsNative.querySelector(".side-bar-button-label");
        tsButton.title = tooltip;
        tsButton.setAttribute("aria-label", tooltip);
        const tsSelected = tsGetStore().activeSidebarTabId === tsTabId;
        tsButton.setAttribute("aria-pressed", String(tsSelected));
        tsButton.classList.toggle("side-bar-button-selected", tsSelected);
    }

    const tsRoot = document.querySelector(".comfyui-body") || document.body;
    const tsObserver = new MutationObserver((tsChanges) => {
        if (!tsButton?.isConnected || tsChanges.some(({ target }) => target.closest?.('[data-testid="side-toolbar"]'))) {
            tsSyncAppSidebar();
        }
    });
    tsObserver.observe(tsRoot, { childList: true, subtree: true });
    tsGetStore()?.$subscribe?.(tsSyncAppSidebar);
    window.addEventListener("tsab:locale-changed", tsSyncAppSidebar);
    tsSyncAppSidebar();

    function tsClearHover() {
        tsHover?.removeAttribute("data-ts-artius-app-drop");
        tsHover = null;
    }

    function tsDropContext(tsEvent) {
        const tsTarget = tsEvent.target;
        const tsWorkspace = tsTarget?.closest?.(tsAppWorkspace);
        if (!tsWorkspace || !tsEvent.dataTransfer?.types.includes(tsApiSettings.assetDragMime)) return null;
        const tsSurface = tsTarget.closest(tsDropSurface);
        return tsSurface ? { tsWorkspace, tsSurface, tsInput: tsTarget.closest(tsAppInput) } : null;
    }

    window.addEventListener("dragover", (tsEvent) => {
        const tsContext = tsDropContext(tsEvent);
        const tsTarget = tsContext?.tsInput || tsContext?.tsSurface;
        if (tsHover !== tsTarget) tsClearHover();
        if (!tsTarget) return;
        tsEvent.preventDefault();
        tsEvent.dataTransfer.dropEffect = "copy";
        tsHover = tsTarget;
        tsHover.setAttribute("data-ts-artius-app-drop", "");
    }, true);
    window.addEventListener("dragend", tsClearHover, true);
    window.addEventListener("dragleave", (tsEvent) => {
        if (tsHover && !tsHover.contains(tsEvent.relatedTarget)) tsClearHover();
    }, true);
    window.addEventListener("drop", (tsEvent) => {
        tsClearHover();
        const tsContext = tsDropContext(tsEvent);
        if (!tsContext) return;
        tsEvent.preventDefault();
        tsEvent.stopImmediatePropagation();
        const tsRaw = tsEvent.dataTransfer.getData(tsApiSettings.assetDragMime) || window.__tsArtiusDraggedAsset;
        window.__tsArtiusDraggedAsset = "";
        try {
            const tsPayload = JSON.parse(tsRaw);
            const tsAssets = (Array.isArray(tsPayload) ? tsPayload : [tsPayload]).filter(Boolean);
            const tsGraph = tsApp.rootGraphOrUndefined ?? tsApp.rootGraph;
            const tsFields = [...tsContext.tsWorkspace.querySelectorAll(tsAppInput)]
                .map((tsElement) => tsReadAppField(tsGraph, tsElement)).filter(Boolean);
            const tsDirectField = tsFields.find((tsField) => tsField.tsElement === tsContext.tsInput);
            if (tsContext.tsInput) {
                const tsDirectIndex = tsAssets.findIndex((tsAsset) => tsAsset.type === tsDirectField?.tsTarget.tsType);
                if (tsDirectIndex < 0) {
                    tsReport("incompatible", tsAssets[0]?.filename);
                    return;
                }
                const [tsDirectAsset] = tsAssets.splice(tsDirectIndex, 1);
                tsAssets.unshift(tsDirectAsset);
            }
            const tsUsed = new Set();
            for (const [tsIndex, tsAsset] of tsAssets.entries()) {
                const tsField = tsIndex === 0 && tsDirectField ? tsDirectField
                    : tsFields.find((tsCandidate) => tsCandidate.tsTarget.tsType === tsAsset.type && !tsUsed.has(tsCandidate.tsWidget));
                if (!tsField) {
                    tsReport("incompatible", tsAsset.filename);
                    continue;
                }
                tsUsed.add(tsField.tsWidget);
                const tsToken = {};
                tsPending.set(tsField.tsWidget, tsToken);
                const tsStillCurrent = () => tsField.tsElement.isConnected && tsPending.get(tsField.tsWidget) === tsToken
                    && (tsApp.rootGraphOrUndefined ?? tsApp.rootGraph) === tsGraph;
                void tsLoad(tsAsset, tsField, tsStillCurrent).then((tsLoaded) => {
                    if (!tsLoaded && tsStillCurrent()) tsReport("failed", tsAsset.filename);
                }).catch(() => {
                    if (tsStillCurrent()) tsReport("failed", tsAsset.filename);
                });
            }
        } catch {
            tsReport("failed", "");
        }
    }, true);
}
