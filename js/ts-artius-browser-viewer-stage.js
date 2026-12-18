// What the stage loads to SHOW an asset. display_url is the file itself when
// the browser can play or display it, and a converted copy made on demand
// when it cannot (ProRes, HEVC, AVI, EXR, TIFF...). Older payloads without the
// field fall back to the file.
export function tsResolveDisplayURL(tsAsset) {
    return tsAsset?.display_url || tsAsset?.file_url || "";
}

// "Preparing a playable copy" while the converted copy is being made. It can
// take a few seconds for a long ProRes clip, and an empty player with no
// explanation looked broken.
function tsBuildMediaStatusMarkup(tsAsset, tsDeps) {
    if (tsAsset?.display_mode !== "proxy") {
        return `<div class="ts-media-status" role="status" hidden></div>`;
    }
    return `<div class="ts-media-status" role="status">${tsDeps.escapeHTML(tsDeps.t("status.preparingPreview", "Preparing a viewable copy..."))}</div>`;
}

function tsBuildCompareLabel(tsItem, tsKind, tsFallback, tsDeps, tsSide = "", tsDisplayName = "") {
    const tsName = tsDisplayName || tsItem.filename || tsFallback;
    const tsTitle = tsItem.native_path || tsItem.path || tsName;
    const tsLocale = tsItem.filename ? "" : ` data-ts-i18n="type.${tsKind}" data-ts-i18n-title="type.${tsKind}"`;
    const tsCharacters = Array.from(tsName);
    const tsSuffixLength = 12;
    const tsText = tsItem.filename && tsCharacters.length > tsSuffixLength
        ? `<span class="ts-compare-filename-start">${tsDeps.escapeHTML(tsCharacters.slice(0, -tsSuffixLength).join(""))}</span><span class="ts-compare-filename-end">${tsDeps.escapeHTML(tsCharacters.slice(-tsSuffixLength).join(""))}</span>`
        : tsDeps.escapeHTML(tsName);
    return `<span class="ts-${tsKind}-compare-label" data-side="${tsSide}" dir="auto" title="${tsDeps.escapeAttribute(tsTitle)}"${tsLocale}>${tsText}</span>`;
}

function tsCompareNameParts(tsItem) {
    return [tsItem.root_label || tsItem.root_id, ...(tsItem.folder_path || "").split("/"), tsItem.filename].filter(Boolean);
}

export function tsDisambiguateCompareNames(tsItems) {
    const tsParts = tsItems.map(tsCompareNameParts);
    return tsParts.map((tsPath, tsIndex) => {
        for (let tsDepth = 1; tsDepth < tsPath.length; tsDepth += 1) {
            const tsName = tsPath.slice(-tsDepth).join("/");
            if (tsParts.every((tsOther, tsOtherIndex) => tsIndex === tsOtherIndex || tsOther.slice(-tsDepth).join("/") !== tsName)) return tsName;
        }
        const tsName = tsPath.join("/");
        return tsParts.some((tsOther, tsOtherIndex) => tsIndex !== tsOtherIndex && tsOther.join("/") === tsName)
            ? tsItems[tsIndex].native_path || tsItems[tsIndex].path || tsName : tsName;
    });
}

function tsBuildCompareClipList(tsItems, tsNames, tsDeps) {
    const tsActions = [
        ["earlier", "button.compareMoveEarlier", tsDeps.t("button.compareMoveEarlier", "Move earlier"), "↑"],
        ["later", "button.compareMoveLater", tsDeps.t("button.compareMoveLater", "Move later"), "↓"],
        ["remove", "button.compareRemoveClip", tsDeps.t("button.compareRemoveClip", "Remove from comparison"), "×"],
    ];
    return `<details class="ts-compare-clips">
        <summary data-ts-i18n="button.compareClips">${tsDeps.escapeHTML(tsDeps.t("button.compareClips", "Clips"))}</summary>
        <ol>${tsItems.map((tsItem, tsIndex) => `<li data-compare-clip="${Number(tsItem.id)}">
            <span dir="auto" title="${tsDeps.escapeAttribute(tsItem.native_path || tsItem.path || tsNames[tsIndex])}">${tsDeps.escapeHTML(tsNames[tsIndex])}</span>
            ${tsActions.map(([tsAction, tsKey, tsLabel, tsIcon]) => `<button type="button" data-clip-action="${tsAction}" data-ts-i18n-title="${tsKey}" data-ts-i18n-aria-label="${tsKey}" title="${tsDeps.escapeAttribute(tsLabel)}" aria-label="${tsDeps.escapeAttribute(tsLabel)}" ${(tsAction === "earlier" && tsIndex === 0) || (tsAction === "later" && tsIndex === tsItems.length - 1) ? "disabled" : ""}>${tsIcon}</button>`).join("")}
        </li>`).join("")}</ol>
    </details>`;
}

function tsBuildCompareDivider(tsVideo = false) {
    return `<div class="ts-image-compare-divider${tsVideo ? " ts-video-compare-divider" : ""}" aria-hidden="true">
        <span class="ts-compare-handle">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false">
                <path d="M9 7l-5 5 5 5m6-10 5 5-5 5M4 12h16"/>
            </svg>
        </span>
    </div>`;
}

function tsBuildCompareZoomButton(tsKind, tsDeps) {
    const tsLabel = tsDeps.escapeAttribute(tsDeps.t("button.fitCompare", "Fit to window"));
    const tsHint = tsDeps.escapeAttribute(tsDeps.t("tooltip.fitCompare", "Fit to window. Drag with the middle mouse button to pan when zoomed in."));
    return `<button class="ts-${tsKind}-compare-zoom" type="button" data-active="false" aria-label="${tsLabel}" title="${tsHint}" data-ts-i18n-aria-label="button.fitCompare" data-ts-i18n-title="tooltip.fitCompare" hidden></button>`;
}

// Jump-to-first/last-frame buttons, shared by the single and compare video
// stages. The arrows are plain text glyphs, not emoji: Windows draws
// U+23EE/U+23ED as coloured pictures.
function tsBuildEdgeButtonMarkup(tsEdge, tsDeps) {
    const tsFirst = tsEdge === "first";
    const tsLabel = tsFirst
        ? tsDeps.t("button.firstFrame", "First frame (Home)")
        : tsDeps.t("button.lastFrame", "Last frame (End)");
    return `<button class="ts-video-step ts-video-edge ts-video-${tsFirst ? "first" : "last"}-frame" type="button" data-ts-i18n-title="${tsFirst ? "button.firstFrame" : "button.lastFrame"}" data-ts-i18n-aria-label="${tsFirst ? "button.firstFrame" : "button.lastFrame"}" title="${tsDeps.escapeAttribute(tsLabel)}" aria-label="${tsDeps.escapeAttribute(tsLabel)}">${tsFirst ? "⇤" : "⇥"}</button>`;
}

// One "Loop" toggle for every player; its state is a single remembered
// preference, so turning it off once keeps every clip parked on its last
// frame from then on.
function tsBuildLoopButtonMarkup(tsClassName, tsDeps) {
    return `<button class="${tsClassName} ts-media-loop" type="button" aria-pressed="false" data-ts-i18n="button.loop" data-ts-i18n-title="tooltip.loop" title="${tsDeps.escapeAttribute(tsDeps.t("tooltip.loop", "Start again from the beginning when the end is reached"))}">${tsDeps.escapeHTML(tsDeps.t("button.loop", "Loop"))}</button>`;
}

function tsBuildVideoRangeControls(tsDeps) {
    const tsIn = tsDeps.t("button.markVideoIn", "Mark start ([)");
    const tsOut = tsDeps.t("button.markVideoOut", "Mark end (])");
    const tsClear = tsDeps.t("button.clearVideoRange", "Clear playback range");
    return `<div class="ts-video-range-controls">
        <button class="ts-video-range-mark" data-range-action="in" type="button" aria-pressed="false" title="${tsDeps.escapeAttribute(tsIn)}" aria-label="${tsDeps.escapeAttribute(tsIn)}" data-ts-i18n-title="button.markVideoIn" data-ts-i18n-aria-label="button.markVideoIn"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M2 2h2v12H2zM6 3l8 5-8 5z"/></svg></button>
        <button class="ts-video-range-mark" data-range-action="out" type="button" aria-pressed="false" title="${tsDeps.escapeAttribute(tsOut)}" aria-label="${tsDeps.escapeAttribute(tsOut)}" data-ts-i18n-title="button.markVideoOut" data-ts-i18n-aria-label="button.markVideoOut"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M12 2h2v12h-2zM10 3L2 8l8 5z"/></svg></button>
        <span class="ts-video-range-label" role="status" hidden></span>
        <button class="ts-video-range-mark" data-range-action="clear" type="button" title="${tsDeps.escapeAttribute(tsClear)}" aria-label="${tsDeps.escapeAttribute(tsClear)}" data-ts-i18n-title="button.clearVideoRange" data-ts-i18n-aria-label="button.clearVideoRange" hidden>×</button>
    </div>`;
}

function tsBuildFrameStepper(tsDeps) {
    const tsStep = (tsPrev) => {
        const tsKey = tsPrev ? "button.prevFrame" : "button.nextFrame";
        const tsLabel = tsDeps.escapeAttribute(tsPrev ? tsDeps.t("button.prevFrame", "Previous Frame") : tsDeps.t("button.nextFrame", "Next Frame"));
        return `<button class="ts-video-step ts-video-${tsPrev ? "prev" : "next"}-frame" type="button" title="${tsLabel}" aria-label="${tsLabel}" data-ts-i18n-title="${tsKey}" data-ts-i18n-aria-label="${tsKey}">${tsPrev ? "‹" : "›"}</button>`;
    };
    return `<div class="ts-video-stepper">
        ${tsBuildEdgeButtonMarkup("first", tsDeps)}${tsStep(true)}
        <div class="ts-video-frame">${tsDeps.escapeHTML(tsDeps.t("label.currentFrame", "Frame"))} 0</div>
        ${tsStep(false)}${tsBuildEdgeButtonMarkup("last", tsDeps)}
    </div>`;
}

export function tsBuildStageMarkup(tsAsset, tsDeps) {
    // Asset/preview URLs are backend-generated and safe today, but they are
    // interpolated into HTML attributes just like alt/aria-label — escape them
    // the same way so a future URL-format change cannot silently break out of
    // the attribute. Escaping is a no-op for the current "&"-free/id-based URLs.
    const tsFileURL = tsDeps.escapeAttribute(tsDeps.apiURL(tsResolveDisplayURL(tsAsset)));
    const tsPreviewURL = tsDeps.escapeAttribute(tsDeps.apiURL(tsAsset.preview_url));
    const tsSizeAttributes = `${Number(tsAsset.width) > 0 ? ` width="${Math.round(Number(tsAsset.width))}"` : ""}${Number(tsAsset.height) > 0 ? ` height="${Math.round(Number(tsAsset.height))}"` : ""}`;
    const tsAssetLabel = tsDeps.t("label.asset", "Asset");
    if (tsAsset.type === "image") {
        if (tsDeps.isImageCompareMode()) {
            const tsCompareItems = tsDeps.compareItems.slice(0, 4);
            const tsImageLabel = tsDeps.t("type.image", "Image");
            const tsNames = tsDisambiguateCompareNames(tsCompareItems);
            if (tsCompareItems.length === 2) {
                const [tsBeforeItem, tsAfterItem] = tsCompareItems;
                // Each image sits in its own layer, and the wipe clips the
                // LAYER rather than the image. clip-path is resolved in the
                // element's own coordinate space, so clipping a zoomed image
                // would drag the split away from the divider the moment the
                // user zooms.
                return `
                    <div class="ts-image-compare-shell" data-count="2">
                        <div class="ts-image-compare-wipe">
                            <div class="ts-image-compare-layer ts-image-compare-before">
                                <img class="ts-compare-image" src="${tsDeps.escapeAttribute(tsDeps.apiURL(tsResolveDisplayURL(tsBeforeItem)))}" alt="${tsDeps.escapeAttribute(tsBeforeItem.filename || tsImageLabel)}">
                            </div>
                            <div class="ts-image-compare-layer ts-image-compare-after">
                                <img class="ts-compare-image" src="${tsDeps.escapeAttribute(tsDeps.apiURL(tsResolveDisplayURL(tsAfterItem)))}" alt="${tsDeps.escapeAttribute(tsAfterItem.filename || tsImageLabel)}">
                            </div>
                            ${tsBuildCompareDivider()}
                            <input class="ts-image-compare-range" type="range" min="0" max="100" value="50" aria-label="${tsDeps.escapeAttribute(tsDeps.t("label.imageCompareWipe", "Image comparison slider"))}" data-ts-i18n-aria-label="label.imageCompareWipe">
                            ${tsBuildCompareLabel(tsAfterItem, "image", tsImageLabel, tsDeps, "left", tsNames[1])}
                            ${tsBuildCompareLabel(tsBeforeItem, "image", tsImageLabel, tsDeps, "right", tsNames[0])}
                        </div>
                        ${tsBuildCompareZoomButton("image", tsDeps)}
                    </div>
                `;
            }
            return `
                <div class="ts-image-compare-shell ts-image-compare-grid" data-count="${tsCompareItems.length}">
                    ${tsCompareItems.map((tsCompareItem, tsIndex) => `
                        <div class="ts-image-compare-card">
                            <img class="ts-compare-image" src="${tsDeps.escapeAttribute(tsDeps.apiURL(tsResolveDisplayURL(tsCompareItem)))}" alt="${tsDeps.escapeAttribute(tsCompareItem.filename || tsImageLabel)}">
                            ${tsBuildCompareLabel(tsCompareItem, "image", tsImageLabel, tsDeps, "", tsNames[tsIndex])}
                        </div>
                    `).join("")}
                    ${tsBuildCompareZoomButton("image", tsDeps)}
                </div>
            `;
        }
        // The index already knows the picture's size, so hand it to the element:
        // the browser reserves the right box before a single byte is decoded.
        // Without it a loading <img> is zero-sized, and every navigation
        // collapsed the stage for a frame before the picture snapped back.
        const tsImageMarkup = `<img${tsSizeAttributes} src="${tsFileURL}" alt="${tsDeps.escapeAttribute(tsAsset.filename || tsAssetLabel)}">`;
        // The status sits AFTER the <img>, so the image stays the stage's
        // first element (the zoom and crossfade code look it up that way).
        return tsAsset.display_mode === "proxy"
            ? `${tsImageMarkup}${tsBuildMediaStatusMarkup(tsAsset, tsDeps)}`
            : tsImageMarkup;
    }
    if (tsAsset.type === "video") {
        if (tsDeps.isVideoCompareMode()) {
            const tsCompareItems = tsDeps.compareItems.slice(0, 4);
            const tsVideoLabel = tsDeps.t("type.video", "Video");
            const tsClipNames = tsDisambiguateCompareNames(tsCompareItems).map((tsName) => tsName || tsVideoLabel);
            return `
                <div class="ts-video-compare-shell" data-count="${tsCompareItems.length}" data-layout="grid">
                    <div class="ts-video-compare-grid">
                        ${tsCompareItems.map((tsCompareItem, tsIndex) => {
                            const tsCompareURL = tsDeps.escapeAttribute(tsDeps.apiURL(tsResolveDisplayURL(tsCompareItem)));
                            const tsPrimary = tsCompareItem.id === tsAsset.id;
                            return `
                                <div class="ts-video-compare-card" data-primary="${String(tsPrimary)}">
                                    ${tsBuildCompareLabel(tsCompareItem, "video", tsVideoLabel, tsDeps, "", tsClipNames[tsIndex])}
                                    <div class="ts-video-compare-frame">
                                        <video class="ts-video-compare-video ts-compare-video" data-primary="${String(tsPrimary)}" src="${tsCompareURL}" ${tsPrimary ? "" : "muted"} playsinline preload="auto"></video>
                                    </div>
                                </div>
                            `;
                        }).join("")}
                        ${tsCompareItems.length === 2 ? `
                            ${tsBuildCompareDivider(true)}
                            <input class="ts-image-compare-range ts-video-compare-range" type="range" min="0" max="100" value="50" aria-label="${tsDeps.escapeAttribute(tsDeps.t("label.videoCompareWipe", "Video comparison slider"))}" data-ts-i18n-aria-label="label.videoCompareWipe">
                        ` : ""}
                        ${tsBuildCompareZoomButton("video", tsDeps)}
                    </div>
                    <div class="ts-video-compare-controls">
                        ${tsCompareItems.length === 2 ? `
                            <div class="ts-video-compare-modes" role="group" aria-label="${tsDeps.escapeAttribute(tsDeps.t("label.videoCompareMode", "Video comparison mode"))}" data-ts-i18n-aria-label="label.videoCompareMode">
                                <button class="ts-video-compare-mode" type="button" data-layout="grid" aria-pressed="true" data-ts-i18n="button.compareSideBySide">${tsDeps.escapeHTML(tsDeps.t("button.compareSideBySide", "Side by side"))}</button>
                                <button class="ts-video-compare-mode" type="button" data-layout="wipe" aria-pressed="false" data-ts-i18n="button.compareWipe">${tsDeps.escapeHTML(tsDeps.t("button.compareWipe", "Wipe"))}</button>
                            </div>
                        ` : ""}
                        <div class="ts-video-transport">
                            <button class="ts-video-play-toggle" type="button" data-ts-i18n="button.play">${tsDeps.escapeHTML(tsDeps.t("button.play", "Play"))}</button>
                            <input class="ts-video-seek" type="range" min="0" max="0" step="0.001" value="0" aria-label="${tsDeps.escapeAttribute(tsDeps.t("label.playbackPosition", "Playback position"))}" data-ts-i18n-aria-label="label.playbackPosition">
                            <div class="ts-video-time">0:00 / 0:00</div>
                            <button class="ts-video-mute" type="button" aria-pressed="false" data-ts-i18n="button.mute">${tsDeps.escapeHTML(tsDeps.t("button.mute", "Mute"))}</button>
                            ${tsBuildLoopButtonMarkup("ts-video-loop", tsDeps)}
                        </div>
                        <div class="ts-video-compare-status" data-active="false" role="status"></div>
                        <div class="ts-video-frame-controls">
                            ${tsBuildFrameStepper(tsDeps)}
                            ${tsBuildVideoRangeControls(tsDeps)}
                            ${tsBuildCompareClipList(tsCompareItems, tsClipNames, tsDeps)}
                        </div>
                    </div>
                </div>
            `;
        }
        // The poster fills the frame while the file loads (it used to be a
        // black box that jumped to the video's size); the size attributes
        // reserve the right shape up front. No loop attribute: whether the
        // clip repeats is the remembered Loop preference, applied by the stage
        // setup - a clip that always restarted hid its own last frame.
        const tsPosterAttribute = tsAsset.preview_url && !tsAsset.preview_is_placeholder ? ` poster="${tsPreviewURL}"` : "";
        return `
            <div class="ts-video-shell">
                <video${tsSizeAttributes}${tsPosterAttribute} src="${tsFileURL}" controls${tsDeps.autoplay === false ? "" : " autoplay"} playsinline preload="auto"></video>
                ${tsBuildMediaStatusMarkup(tsAsset, tsDeps)}
                <div class="ts-video-controls">
                    ${tsBuildFrameStepper(tsDeps)}
                    ${tsBuildVideoRangeControls(tsDeps)}
                    <button class="ts-video-step ts-save-frame" type="button" disabled data-ts-i18n="button.framePNG" data-ts-i18n-title="tooltip.saveFrame" title="${tsDeps.escapeAttribute(tsDeps.t("tooltip.saveFrame", "Save frame to library"))}">${tsDeps.escapeHTML(tsDeps.t("button.framePNG", "Save frame"))}</button>
                    ${tsBuildLoopButtonMarkup("ts-video-loop", tsDeps)}
                    <span class="ts-frame-save-status" role="status" hidden></span>
                </div>
            </div>
        `;
    }
    if (tsAsset.type === "audio") {
        return `
            <div class="ts-audio-shell">
                <div class="ts-audio-waveform-shell" data-audio-seek="true" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-label="${tsDeps.escapeAttribute(tsDeps.t("label.playbackPosition", "Playback position"))}" data-ts-i18n-aria-label="label.playbackPosition">
                    <div class="ts-audio-waveform-image" style="background-image:url('${tsPreviewURL}')" aria-label="${tsDeps.escapeAttribute(tsAsset.filename || tsDeps.t("label.audioWaveform", "Audio waveform"))}"></div>
                    <div class="ts-audio-progress"></div>
                    <div class="ts-audio-playhead"></div>
                </div>
                <div class="ts-audio-controls">
                    <button class="ts-audio-play" type="button" data-ts-i18n="button.play">${tsDeps.escapeHTML(tsDeps.t("button.play", "Play"))}</button>
                    <button class="ts-audio-stop" type="button" data-ts-i18n="button.stop">${tsDeps.escapeHTML(tsDeps.t("button.stop", "Stop"))}</button>
                    ${tsBuildLoopButtonMarkup("ts-audio-loop", tsDeps)}
                    <span class="ts-audio-time">0:00 / 0:00</span>
                </div>
                <audio class="ts-audio-element" src="${tsFileURL}" preload="metadata"></audio>
                ${tsBuildMediaStatusMarkup(tsAsset, tsDeps)}
            </div>
        `;
    }
    if (tsAsset.type === "3d") {
        return `
            <div class="ts-3d-shell" data-ready="false">
                <div class="ts-3d-viewer-host"></div>
                <img class="ts-3d-fallback" src="${tsPreviewURL}" alt="${tsDeps.escapeAttribute(tsAsset.filename || tsDeps.t("label.asset3d", "3D asset"))}">
                <div class="ts-3d-status" role="status">${tsDeps.escapeHTML(tsDeps.t("status.loading3dViewer", "Loading 3D viewer..."))}</div>
            </div>
        `;
    }
    return `<img src="${tsPreviewURL}" alt="${tsDeps.escapeAttribute(tsAsset.filename || tsAssetLabel)}">`;
}
