import { tsOptionSettings } from "./ts-artius-browser-options.js";
import { app } from "/scripts/app.js";
import { tsResolveComfyLocale } from "./ts-artius-browser-api.js";
import { tsNormalizeLocale, tsSupportedLocales } from "./ts-artius-browser-locales.js";
import { tsResolveLocaleCode } from "./ts-artius-browser-panel-state.js";
import { tsConfirmTrash } from "./ts-artius-browser-panel-selection.js";
import { tsApplyThemePreference } from "./ts-artius-browser-theme.js";


const tsPreferencePrefix = "ArtiusBrowser";
const tsConfirmTrashPreference = "ConfirmTrash";
const tsConfirmTrashDefault = false;
const tsLanguageNames = {
    en: "English", zh: "简体中文", "zh-TW": "繁體中文", ru: "Русский", ja: "日本語",
    ko: "한국어", fr: "Français", es: "Español", ar: "العربية", tr: "Türkçe",
    "pt-BR": "Português (Brasil)", fa: "فارسی", he: "עברית", it: "Italiano",
};
const tsAccentPresets = {
    blue: ["Blue", "#2563c9", "#79afff"],
    teal: ["Teal", "#087d76", "#4ed1bc"],
    green: ["Green", "#46751c", "#97d260"],
    violet: ["Violet", "#7352bd", "#b9a1ff"],
    rose: ["Rose", "#b63768", "#f497b6"],
    amber: ["Amber", "#a2600c", "#edb863"],
};

const tsToolbarControls = [
    ["Title", "Browser title", ".ts-panel-title"],
    ["Donate", "Donate link", ".ts-donate"],
    ["Updates", "Update badge", ".ts-update-badge"],
    ["Help", "Keyboard shortcuts", ".ts-help-toggle"],
    ["Project", "Project menu", ".ts-project-toggle"],
    ["Version", "Version in project menu", ".ts-version"],
    ["GitHub", "GitHub link in project menu", ".ts-title-link"],
    ["RebuildCache", "Rebuild cache in project menu", ".ts-rebuild-cache"],
    ["Assets", "Assets tab", ".ts-section-assets"],
    ["Workflows", "Workflows tab", ".ts-section-workflows"],
    ["Search", "Search field", ".ts-search"],
    ["SearchScope", "Search scope", ".ts-search-scope"],
    ["Root", "Folder selector", ".ts-root-select"],
    ["Image", "Image filter", '.ts-chip[data-type="image"]'],
    ["Video", "Video filter", '.ts-chip[data-type="video"]'],
    ["Audio", "Audio filter", '.ts-chip[data-type="audio"]'],
    ["Model", "3D filter", '.ts-chip[data-type="3d"]'],
    ["ViewMenu", "Compact View menu", ".ts-view-toggle"],
    ["SortBy", "Sort by", ".ts-sort-select"],
    ["SortDirection", "Sort direction", ".ts-sort-direction"],
    ["FlatView", "List view", ".ts-mode-flat"],
    ["TreeView", "Tree view", ".ts-mode-tree"],
    ["ThumbnailSize", "Thumbnail size", ".ts-preview-size"],
    ["ShowFilenames", "Show filenames toggle", ".ts-show-filenames"],
    ["IncludeSubfolders", "Include subfolders toggle", ".ts-include-subfolders"],
    ["Favorites", "Favorites", ".ts-favorites-toggle"],
    ["Filters", "Filters", ".ts-filters-toggle"],
    ["OpenedWorkflows", "Opened workflows filter", ".ts-workflow-opened-toggle"],
    ["ClearSelection", "Selection count and clear button", ".ts-selection-count"],
    ["Compare", "Compare selected files", ".ts-compare-selected"],
    ["Download", "Download selected files", ".ts-download-selected"],
    ["Delete", "Delete selected files", ".ts-delete-selected"],
    ["Autoscan", "Autoscan", ".ts-autoscan"],
    ["Scan", "Scan", ".ts-rescan"],
    ["Resize", "Toolbar density handle", ".ts-toolbar-resizer"],
];

function tsReadPreference(tsName) {
    try {
        return app?.extensionManager?.setting?.get?.(`${tsPreferencePrefix}.${tsName}`);
    } catch {
        return undefined;
    }
}

export async function tsConfirmBrowserTrash(tsItems, tsT, tsHost) {
    const tsAsk = tsReadPreference(tsConfirmTrashPreference) ?? tsConfirmTrashDefault;
    return tsAsk === false || tsConfirmTrash(tsItems, tsT, tsHost);
}

export function tsResolveBrowserLocale(tsUILanguage) {
    return tsNormalizeLocale(tsReadPreference("Language")) || tsResolveLocaleCode(tsUILanguage, tsResolveComfyLocale());
}

export function tsApplyBrowserAppearance() {
    const tsTheme = tsReadPreference("Theme");
    const tsAccent = tsReadPreference("Accent");
    const tsPreset = typeof tsAccent === "string" && Object.hasOwn(tsAccentPresets, tsAccent)
        ? tsAccentPresets[tsAccent]
        : null;
    const tsCustomValue = tsReadPreference("CustomAccent");
    const tsCustom = typeof tsCustomValue === "string" ? tsCustomValue.trim().replace(/^#/, "") : "";
    const tsAccentColor = tsPreset
        ? `light-dark(${tsPreset[1]}, ${tsPreset[2]})`
        : tsAccent === "custom" && /^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(tsCustom) ? `#${tsCustom.slice(0, 6)}` : "";
    tsApplyThemePreference(tsTheme, tsAccentColor, document.documentElement.style);
}

export function tsApplyToolbarPreferences(tsRoot) {
    for (const [tsKey, , tsSelector] of tsToolbarControls) {
        const tsElement = tsRoot.querySelector(tsSelector);
        if (!tsElement) continue;
        tsElement.setAttribute("data-ts-toolbar-item", "");
        tsElement.toggleAttribute("data-ts-toolbar-hidden", tsReadPreference(`Toolbar.${tsKey}`) === false);
    }
    const tsVisibleItem = "[data-ts-toolbar-item]:not([data-ts-toolbar-hidden])";
    for (const [tsTrigger, tsOptions] of [[".ts-project-toggle", ".ts-project-menu"], [".ts-view-toggle", ".ts-view-options"]]) {
        const tsButton = tsRoot.querySelector(tsTrigger);
        const tsMenu = tsRoot.querySelector(tsOptions);
        const tsHide = tsButton.hasAttribute("data-ts-toolbar-hidden") || !tsMenu.querySelector(`${tsVisibleItem}:not([hidden])`);
        tsButton.toggleAttribute("data-ts-toolbar-unavailable", tsHide);
        if (tsHide && tsMenu.matches(":popover-open")) tsMenu.hidePopover();
    }
    const tsFiltersHidden = tsRoot.querySelector(".ts-filters-toggle").hasAttribute("data-ts-toolbar-hidden");
    tsRoot.querySelector(".ts-filter-panel").toggleAttribute("data-ts-toolbar-hidden", tsFiltersHidden);
}

export function tsBuildBrowserSettings(tsOnLanguage, tsOnToolbar) {
    const tsOption = (value, text) => ({ value, text });
    const tsAuto = tsOption("auto", "Auto (ComfyUI)");
    const tsSetting = (tsId, name, tsSection, tsFields) => ({
        id: `${tsPreferencePrefix}.${tsId}`,
        name,
        category: ["Artius Browser", tsSection, tsId],
        ...tsFields,
    });
    const tsAppearance = (tsId, name, options, onChange) => tsSetting(tsId, name, "ArtiusAppearance", {
        type: "combo", defaultValue: "auto", options: [tsAuto, ...options], onChange,
    });
    const tsAppearanceSettings = [
        tsAppearance("Theme", "Theme", [tsOption("light", "Light"), tsOption("dark", "Dark")], tsApplyBrowserAppearance),
        tsAppearance("Language", "Language", tsSupportedLocales.map((tsCode) => tsOption(tsCode, tsLanguageNames[tsCode])), tsOnLanguage),
        tsAppearance("Accent", "Accent color", [
            ...Object.entries(tsAccentPresets).map(([tsKey, [tsName]]) => tsOption(tsKey, tsName)),
            tsOption("custom", "Custom"),
        ], tsApplyBrowserAppearance),
        tsSetting("CustomAccent", "Custom accent color", "ArtiusAppearance", {
            type: "color", defaultValue: "79afff", onChange: tsApplyBrowserAppearance,
            tooltip: "Used when Accent color is set to Custom.",
        }),
    ];
    // ComfyUI prepends settings within each group.
    return [
        ...tsOptionSettings(tsSetting),
        ...tsAppearanceSettings.reverse(),
        tsSetting(tsConfirmTrashPreference, "Confirm deletion", "ArtiusFileActions", {
            type: "boolean", defaultValue: tsConfirmTrashDefault,
            tooltip: "Ask before moving files and workflows to the system trash.",
        }),
        ...[...tsToolbarControls].reverse().map(([tsKey, tsName]) => tsSetting(`Toolbar.${tsKey}`, tsName, "ArtiusToolbar", {
            type: "boolean", defaultValue: true, onChange: tsOnToolbar,
        })),
    ];
}
