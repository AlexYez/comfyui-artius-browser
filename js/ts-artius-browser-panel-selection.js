import { tsControlRadius } from "./ts-artius-browser-theme.js";

export function tsBuildItemIndexById(tsItems) {
    const tsItemIndexById = new Map();
    tsItems.forEach((tsItem, tsIndex) => {
        tsItemIndexById.set(tsItem.id, tsIndex);
    });
    return tsItemIndexById;
}

export function tsFindItemById(tsItems, tsItemIndexById, tsAssetId) {
    const tsIndex = tsItemIndexById.get(tsAssetId);
    return tsIndex === undefined ? null : (tsItems[tsIndex] || null);
}

export function tsResolveDragAssets(tsItems, tsItemIndexById, tsSelection, tsDraggedId) {
    // Which assets a drag carries: if the grabbed card is part of a
    // multi-selection, drag the whole selection (preserving item order);
    // otherwise just the grabbed card.
    const tsDragged = tsFindItemById(tsItems, tsItemIndexById, tsDraggedId);
    if (!tsDragged) {
        return [];
    }
    if (tsSelection.has(tsDraggedId) && tsSelection.size > 1) {
        const tsSelected = tsItems.filter((tsItem) => tsSelection.has(tsItem.id));
        if (tsSelected.length > 1) {
            return tsSelected;
        }
    }
    return [tsDragged];
}

// What a POST /delete answer means for the grid. `deleted` went to the trash
// and `missing` had no row any more (another tab, a scan): both cards go.
// Anything else the backend skipped is a file that is still on disk - locked
// by another program, or in a root that does not allow deleting - and its card
// must stay. An older backend without the lists is taken at its word for the
// whole request, which is what the panel always assumed.
export function tsResolveDeleteOutcome(tsRequestedIds, tsResult) {
    const tsRequested = (Array.isArray(tsRequestedIds) ? tsRequestedIds : []).map(Number);
    if (!tsResult || !Array.isArray(tsResult.deleted)) {
        return { tsDeletedIds: tsRequested, tsRemovedIds: tsRequested, tsFailedIds: [] };
    }
    const tsDeletedIds = tsResult.deleted.map(Number);
    const tsMissingIds = Array.isArray(tsResult.missing) ? tsResult.missing.map(Number) : [];
    const tsRemoved = new Set([...tsDeletedIds, ...tsMissingIds]);
    return {
        tsDeletedIds,
        tsRemovedIds: [...tsRemoved],
        tsFailedIds: tsRequested.filter((tsId) => !tsRemoved.has(tsId)),
    };
}

export function tsConfirmTrash(tsItems, tsT, tsHost) {
    const tsTitle = tsT("button.moveToTrash", "Move to trash");
    const tsFilename = tsItems[0]?.filename || "";
    const tsMessage = tsItems.length === 1 && tsFilename
        ? tsT("confirm.deleteFile", "Move this file to the trash?")
        : tsT("confirm.deleteAssets", "Move {count} files to the trash?").replace("{count}", String(tsItems.length));
    const tsDialog = document.createElement("dialog");
    if (typeof tsDialog.showModal !== "function") {
        return Promise.resolve(window.confirm([tsMessage, tsFilename].filter(Boolean).join("\n")));
    }
    tsDialog.className = "ts-artius-trash-confirm";
    tsDialog.setAttribute("aria-label", tsTitle);
    tsDialog.dir = tsHost.dir || "auto";
    tsDialog.style.cssText = "max-inline-size:min(28rem, calc(100% - 24px));box-sizing:border-box;overflow-wrap:anywhere;"
        + "color-scheme:var(--ts-artius-color-scheme,inherit);font:inherit;padding:16px;"
        + "background:var(--ts-artius-bg-1,var(--popover,var(--comfy-menu-bg,Canvas)));"
        + "color:var(--ts-artius-text,var(--foreground,var(--fg-color,CanvasText)));"
        + "border:1px solid var(--border-color,var(--border,GrayText));border-radius:var(--ts-control-shape)";
    tsDialog.style.setProperty("--ts-control-shape", getComputedStyle(tsHost).getPropertyValue("--ts-control-shape").trim() || tsControlRadius);
    const tsText = document.createElement("p");
    tsText.textContent = tsMessage;
    tsText.style.marginBlockStart = "0";
    const tsActions = document.createElement("form");
    tsActions.method = "dialog";
    tsActions.style.cssText = "display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-block-start:16px";
    for (const [tsValue, tsLabel] of [["cancel", tsT("button.cancel", "Cancel")], ["trash", tsTitle]]) {
        const tsButton = document.createElement("button");
        tsButton.value = tsValue;
        tsButton.textContent = tsLabel;
        tsButton.autofocus = tsValue === "cancel";
        tsButton.style.cssText = "font:inherit;min-block-size:32px;padding:4px 10px;cursor:pointer;"
            + "border-radius:var(--ts-control-shape)";
        if (tsValue === "trash") tsButton.style.color = "var(--ts-artius-danger,var(--error-text,var(--destructive,currentColor)))";
        tsActions.append(tsButton);
    }
    tsDialog.append(tsText);
    if (tsItems.length === 1 && tsFilename) {
        const tsName = document.createElement("bdi");
        tsName.textContent = tsFilename;
        tsDialog.append(tsName);
    }
    tsDialog.append(tsActions);
    (document.fullscreenElement || document.body).append(tsDialog);
    return new Promise((tsResolve, tsReject) => {
        tsDialog.addEventListener("close", () => {
            tsDialog.remove();
            tsResolve(tsDialog.returnValue === "trash");
        }, { once: true });
        try {
            tsDialog.showModal();
        } catch (tsError) {
            tsDialog.remove();
            tsReject(tsError);
        }
    });
}

export function tsGetSelectedItems(tsItems, tsItemIndexById, tsSelection) {
    const tsSelectedItems = [];
    tsSelection.forEach((tsAssetId) => {
        const tsIndex = tsItemIndexById.get(tsAssetId);
        if (tsIndex === undefined) {
            return;
        }
        const tsItem = tsItems[tsIndex];
        if (tsItem) {
            tsSelectedItems.push(tsItem);
        }
    });
    return tsSelectedItems;
}
