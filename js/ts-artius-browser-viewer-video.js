import { tsResolveLastFrameTime, tsResolveVideoFrameIndex } from "./ts-artius-browser-viewer-state.js";

// Container presentation timestamps can start above zero. Record the initial
// decoded position before issuing any seek and expose clip-relative time.
export function tsBindClipTimeline(tsVideo) {
    let tsOrigin = null;
    let tsPendingTime = null;
    const tsGetDuration = () => {
        const tsDuration = Number(tsVideo.duration) - (tsOrigin ?? 0);
        return Number.isFinite(tsDuration) && tsDuration > 0 ? tsDuration : 0;
    };
    const tsSetTime = (tsTarget, tsEndMargin = 0) => {
        if (tsOrigin === null) {
            tsPendingTime = [tsTarget, tsEndMargin];
            return;
        }
        const tsDuration = tsGetDuration();
        const tsMax = tsDuration > 0 ? Math.max(0, tsDuration - tsEndMargin) : Infinity;
        const tsTime = tsOrigin + Math.max(0, Math.min(tsMax, Number(tsTarget) || 0));
        if (Math.abs(tsVideo.currentTime - tsTime) > 0.0001) tsVideo.currentTime = tsTime;
    };
    const tsCaptureOrigin = () => {
        if (tsOrigin !== null) return;
        tsOrigin = Math.max(0, Number(tsVideo.currentTime) || 0);
        if (tsPendingTime) {
            tsSetTime(...tsPendingTime);
            tsPendingTime = null;
        }
    };
    const tsResetOrigin = () => { tsOrigin = null; };
    tsVideo.addEventListener("loadeddata", tsCaptureOrigin);
    tsVideo.addEventListener("canplay", tsCaptureOrigin);
    tsVideo.addEventListener("emptied", tsResetOrigin);
    if (tsVideo.readyState >= 2) tsCaptureOrigin();
    return {
        tsGetDuration,
        tsGetTime: () => tsOrigin === null ? (tsPendingTime?.[0] ?? 0) : Math.max(0, tsVideo.currentTime - tsOrigin),
        tsSetTime,
        tsCleanup: () => {
            tsVideo.removeEventListener("loadeddata", tsCaptureOrigin);
            tsVideo.removeEventListener("canplay", tsCaptureOrigin);
            tsVideo.removeEventListener("emptied", tsResetOrigin);
        },
    };
}

// A marker identifies a frame, so the end of the range is the boundary
// AFTER its marked frame. The marker times survive a comparison rearrange.
export function tsBindVideoRange(tsStage, { tsMarks, tsReadTime, tsReadDuration, tsReadFPS, tsT, tsOnChange }) {
    const tsControls = tsStage.querySelector(".ts-video-range-controls");
    const tsButtons = Array.from(tsControls.querySelectorAll("[data-range-action]"));
    const tsLabel = tsControls.querySelector(".ts-video-range-label");
    const tsSeek = tsStage.querySelector(".ts-video-seek");
    const tsBounds = () => {
        const tsDuration = tsReadDuration();
        const tsFPS = tsReadFPS();
        const tsLast = tsResolveLastFrameTime(tsDuration, tsFPS);
        const tsIn = tsMarks.in === null ? 0 : Math.min(tsLast, tsMarks.in);
        const tsOut = tsMarks.out === null ? tsDuration : Math.min(tsDuration, Math.floor(tsMarks.out * tsFPS + 1e-6) / tsFPS + 1 / tsFPS);
        return { tsIn, tsOut, tsStop: Math.max(tsIn, tsOut - 0.5 / tsFPS) };
    };
    const tsHasMarkers = () => tsMarks.in !== null || tsMarks.out !== null;
    const tsRender = () => {
        const tsDuration = tsReadDuration();
        const { tsIn, tsOut } = tsBounds();
        const tsHasRange = tsHasMarkers() && tsDuration > 0;
        const tsFPS = tsReadFPS();
        for (const tsButton of tsButtons) {
            const tsAction = tsButton.dataset.rangeAction;
            if (tsAction === "clear") tsButton.hidden = !tsHasRange;
            else {
                tsButton.disabled = tsDuration <= 0;
                tsButton.setAttribute("aria-pressed", String(tsMarks[tsAction] !== null));
            }
        }
        tsLabel.hidden = !tsHasRange;
        if (tsHasRange) {
            tsLabel.textContent = tsT("label.videoFrameRange", "Frames {start}–{end}")
                .replace("{start}", String(tsResolveVideoFrameIndex(tsIn, tsFPS)))
                .replace("{end}", String(tsResolveVideoFrameIndex(Math.max(tsIn, tsOut - 0.5 / tsFPS), tsFPS)));
        }
        if (tsSeek) {
            tsSeek.dataset.markedRange = String(tsHasRange);
            if (tsHasRange) {
                tsSeek.style.setProperty("--ts-range-in", `${100 * tsIn / tsDuration}%`);
                tsSeek.style.setProperty("--ts-range-out", `${100 * tsOut / tsDuration}%`);
            }
        }
    };
    const tsMark = (tsAction) => {
        const tsDuration = tsReadDuration();
        if (tsDuration <= 0) return false;
        if (tsAction === "clear") {
            tsMarks.in = tsMarks.out = null;
        } else {
            const tsFPS = tsReadFPS();
            const tsFrame = tsResolveVideoFrameIndex(Math.min(tsReadTime(), tsResolveLastFrameTime(tsDuration, tsFPS)), tsFPS);
            const tsTime = tsFrame / tsFPS;
            tsMarks[tsAction] = tsMarks[tsAction] !== tsTime ? tsTime : null;
            if (tsMarks.in !== null && tsMarks.out !== null && tsMarks.in > tsMarks.out) {
                tsMarks[tsAction === "in" ? "out" : "in"] = null;
            }
        }
        tsRender();
        tsOnChange?.();
        return true;
    };
    const tsClick = (tsEvent) => {
        const tsAction = tsEvent.target.closest("[data-range-action]")?.dataset.rangeAction;
        if (tsAction) tsMark(tsAction);
    };
    tsControls.addEventListener("click", tsClick);
    tsRender();
    return {
        tsHasMarkers,
        tsBounds,
        tsHasOut: () => tsMarks.out !== null,
        tsRender,
        tsMark,
        tsCleanup: () => tsControls.removeEventListener("click", tsClick),
    };
}
