import { tsPanelSettings } from "./ts-artius-browser-settings.js";

// Stable public setting IDs. Presentation strings are translated by ComfyUI.
const definitions = new Map();
function group(section, entries) {
    for (const [id, [name, defaultValue, choices, max, step]] of Object.entries(entries)) {
        const fields = { name, defaultValue, section: "Artius" + section };
        if (typeof defaultValue === "boolean") fields.type = "boolean";
        else if (typeof defaultValue === "number") {
            fields.type = "slider";
            fields.attrs = { min: choices, max, step };
        } else {
            fields.type = "combo";
            fields.options = Object.entries(choices).map(([value, text]) => ({ value, text }));
        }
        definitions.set(id, fields);
    }
}
const visibility = { always: "Always", hover: "On hover", never: "Never" };
const last = "Remember last";
group("Appearance", {
    Density: ["Spacing", "normal", { compact: "Compact", normal: "Normal", spacious: "Spacious" }],
    FontSize: ["Text size", "normal", { small: "Small", normal: "Normal", large: "Large" }],
    Corners: ["Corners", "theme", { theme: "Theme", minimal: "Minimal", normal: "Normal", round: "Rounded" }],
    Motion: ["Animations", "auto", { auto: "System", on: "On", off: "Off" }],
    Tips: ["Tooltips", true],
});
group("Gallery", {
    Fit: ["Thumbnail fit", "contain", { contain: "Fit", cover: "Fill" }],
    Shape: ["Shape", "auto", { auto: "Normal", square: "Square", wide: "Landscape", tall: "Portrait" }],
    Gap: ["Gap (px)", tsPanelSettings.gridLayout.spacing, 2, 16, 1],
    Info: ["Thumbnail details", "always", visibility],
    Filename: ["Filename", "toolbar", { toolbar: "Toolbar", ...visibility }],
    Type: ["File type", true],
    Resolution: ["Resolution", true],
    Duration: ["Duration", true],
    FPS: ["FPS", true],
    Folder: ["Workflow folder", true],
    Opened: ["Open workflow indicator", true],
});
group("Buttons", {
    Actions: ["Show buttons", "selected", { selected: "On hover or selection", hover: "On hover", always: "Always" }],
    Favorite: ["Favorite", true],
    CopyPrompt: ["Copy prompt", true],
    CopyWorkflow: ["Copy workflow", true],
    Download: ["Download", true],
    Trash: ["Move to trash", true],
    Load: ["Load workflow", true],
});
group("Playback", {
    Preview: ["Video on hover", true],
    Delay: ["Delay (ms)", tsPanelSettings.previewHoverDelayMs, 0, 1500, 50],
    PreviewLoop: ["Loop preview", true],
    Autoplay: ["Autoplay in Lightbox", true],
    Sound: ["Video sound", "last", { last, muted: "Muted", sound: "On" }],
    Speed: ["Speed (×)", 1, 0.25, 2, 0.25],
    Volume: ["Remember volume", true],
    Repeat: ["Remember loop", true],
});
group("Lightbox", {
    Zoom: ["Initial image zoom", "fit", { fit: "Fit", native: "100%" }],
    Sidebar: ["Details panel", "last", { last, show: "Show", hide: "Hide" }],
    Width: ["Panel width (px)", 360, 240, 600, 10],
    PromptFont: ["Prompt text (px)", 12, 11, 18, 1],
    PromptHeight: ["Prompt height", "compact", { compact: "Compact", medium: "Normal", large: "Large", full: "Full" }],
    Sensitivity: ["Wheel zoom", "normal", { low: "Slow", normal: "Normal", high: "Fast" }],
    Transition: ["Image transition", "fast", { instant: "Instant", fast: "Fast", smooth: "Smooth" }],
    Background: ["Background", "theme", { theme: "Theme", black: "Black", gray: "Gray", white: "White" }],
});
group("Metadata", {
    Positive: ["Positive prompt", true],
    Negative: ["Negative prompt", true],
    Seed: ["Seed", true],
    Models: ["Models", true],
    Parameters: ["Generation parameters", true],
    Technical: ["Technical details", true],
    Workflow: ["Workflow", true],
    Path: ["File path", true],
});
group("Compare", {
    Layout: ["Two videos", "last", { last, grid: "Side by side", wipe: "Wipe" }],
    Wipe: ["Divider (%)", 50, 10, 90, 1],
    Names: ["Filenames", "always", visibility],
    ComparePlay: ["Autoplay", false],
    CompareLoop: ["Loop", "last", { last, on: "On", off: "Off" }],
    CompareSound: ["Sound", "muted", { muted: "Muted", first: "First video" }],
    CompareZoom: ["Remember zoom", false],
});
group("Behavior", {
    Start: ["Start section", "last", { last, assets: "Assets", workflows: "Workflows" }],
    Root: ["Start folder", "last", { last, all: "All folders", input: "Input", output: "Output" }],
    Query: ["Remember search", true],
    Filters: ["Remember filters", true],
    Sort: ["Remember sorting", true],
    Size: ["Remember thumbnail size", true],
    Scroll: ["Remember scroll position", true],
    Click: ["Open asset", "double", { single: "Single click", double: "Double click" }],
    Notices: ["Success notifications", "all", { all: "All", important: "Important only", off: "Off" }],
});
group("Performance", {
    Performance: ["Preloading", "balanced", { eco: "Economical", balanced: "Balanced", fast: "Fast" }],
});

const values = new Map();
export function tsPref(id) {
    return values.get(id) ?? definitions.get(id)?.defaultValue;
}

export function tsOptionSettings(setting) {
    return Array.from(definitions, ([id, { section, name, ...fields }]) =>
        setting(id, name, section, {
            ...fields,
            onChange(value) {
                const valid = fields.attrs
                    ? Number.isFinite(value) && value >= fields.attrs.min && value <= fields.attrs.max
                    : fields.options ? fields.options.some(item => item.value === value) : typeof value === "boolean";
                const previous = tsPref(id);
                values.set(id, valid ? value : fields.defaultValue);
                if (previous !== tsPref(id)) window.dispatchEvent(new CustomEvent("tsab:options", { detail: section }));
            },
        })).reverse();
}

export function tsBudget(eco, balanced, fast) {
    return ({ eco, balanced, fast })[tsPref("Performance")];
}

export function tsStartupSettings(saved) {
    const ui = { ...saved };
    if (tsPref("Start") !== "last") ui.browser_section = tsPref("Start");
    if (tsPref("Root") !== "last") {
        ui.selected_root_id = tsPref("Root");
        ui.selected_folder_path = "";
    }
    for (const key of Object.keys(ui)) {
        if ((!tsPref("Query") && key.endsWith("_search"))
            || (!tsPref("Filters") && /^asset_(types|favorites_only|date_|min_|max_)/.test(key))
            || (!tsPref("Sort") && key.includes("_sort_"))
            || (!tsPref("Size") && key.endsWith("_preview_size"))) delete ui[key];
    }
    return ui;
}

// Only runtime choices go here. Native controls are persisted by ComfyUI
// itself. Never serialize its full settings object or touch another extension.
const key = "ArtiusBrowser.PlayerState";
let state = {};
let profileApi;
let pending = Promise.resolve();
let timer;
export function tsUsingProfile() {
    return Boolean(profileApi);
}

function local(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

export function tsStateValue(name) {
    return state[name];
}

async function save() {
    timer = null;
    if (!profileApi) return;
    const body = JSON.stringify(state);
    pending = pending.then(async () => {
        const response = await profileApi.fetchApi("/settings/" + key, {
            method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true,
        });
        if (!response.ok) throw new Error(String(response.status));
    }).catch(error => console.warn("Artius Browser: profile save failed", error));
    await pending;
}

export function tsRemember(name, value) {
    if (state[name] === value) return;
    state[name] = value;
    clearTimeout(timer);
    timer = setTimeout(save, name.startsWith("scroll_") ? 800 : 250);
}

export async function tsLoadProfile(api) {
    const volume = local("tsArtiusBrowser.lightboxVolume");
    const loop = local("tsArtiusBrowser.lightboxLoop");
    const legacy = {};
    if (Number.isFinite(volume?.volume) && volume.volume >= 0 && volume.volume <= 1) legacy.volume = volume;
    if (loop === 0 || loop === 1) legacy.loop = Boolean(loop);
    state = legacy;
    if (typeof api.getSettings !== "function") return;
    try {
        const settings = await api.getSettings();
        const saved = settings[key];
        // An unknown schema may belong to a newer extension. Leave it intact.
        if (saved !== undefined && saved?.schema !== 1) return;
        state = saved ? { ...saved } : { schema: 1, ...legacy };
        profileApi = api;
        if (!saved && Object.keys(legacy).length) await save();
        window.addEventListener("pagehide", () => {
            if (timer) { clearTimeout(timer); void save(); }
        });
    } catch (error) {
        console.warn("Artius Browser: profile unavailable", error);
    }
}

export function tsReducedMotion() {
    return tsPref("Motion") === "off" || (tsPref("Motion") === "auto"
        && globalThis.window?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

export function tsStyleHost(host) {
    const radius = { minimal: "2px", normal: "6px", round: "12px" }[tsPref("Corners")] || "";
    host.style.setProperty("--ts-control-radius", radius);
    host.style.setProperty("--ts-card-radius", radius);
    host.dataset.motion = tsPref("Motion");
    host.dataset.text = tsPref("FontSize");
    const root = host.shadowRoot;
    if (!root.querySelector("style[data-preferences]")) {
        const style = document.createElement("style");
        style.dataset.preferences = "";
        style.textContent = `
            :host([data-motion="off"]) * { transition-duration: 0s !important; animation-duration: 0s !important; }
            :host([data-text="small"]) :is(button,input,select,.ts-card-filename,.ts-meta) {font-size:11px}
            :host([data-text="large"]) :is(button,input,select,.ts-card-filename,.ts-meta) {font-size:14px}
        `;
        root.append(style);
        // Keep accessible labels and restore the latest localized title.
        root.addEventListener("pointerover", event => {
            if (tsPref("Tips")) return;
            for (const element of event.composedPath()) {
                if (element === host) break;
                if (!element.title) continue;
                const title = element.title;
                element.removeAttribute("title");
                element.addEventListener("pointerleave", () => {
                    if (!element.hasAttribute("title")) element.title = title;
                }, { once: true });
            }
        }, true);
    }
}
