// The shadow hosts inherit the live ComfyUI palette, including user.css and
// custom palette overrides. Canvas/CanvasText are fallbacks for bare hosts.
const tsBrowserPalettes = {
    light: {
        "bg-0": "#f5f6f8", "bg-1": "#fff", "bg-2": "#edf0f4",
        text: "#182230", muted: "#4a586b", border: "#c1cad5",
        hover: "#e0e7ef", danger: "#a12635", warning: "#855405", shadow: "#1b2c472e",
    },
    dark: {
        "bg-0": "#181b22", "bg-1": "#1f242e", "bg-2": "#262d38",
        text: "#edf2fa", muted: "#aebbd0", border: "#465466",
        hover: "#303b4a", danger: "#ff9aa7", warning: "#f0c572", shadow: "#0008",
    },
};

export function tsApplyThemePreference(tsTheme, tsAccentColor, tsStyle) {
    const tsPalette = typeof tsTheme === "string" && Object.hasOwn(tsBrowserPalettes, tsTheme)
        ? tsBrowserPalettes[tsTheme]
        : null;
    // Only Artius styles consume these document-level tokens. A lightbox
    // opened or mounted after the change inherits the same palette.
    for (const tsKey of Object.keys(tsBrowserPalettes.light)) {
        tsStyle.setProperty(`--ts-artius-${tsKey}`, tsPalette?.[tsKey] || "");
    }
    tsStyle.setProperty("--ts-artius-color-scheme", tsPalette ? tsTheme : "");
    tsStyle.setProperty("--ts-artius-accent", tsAccentColor);
}

export const tsControlRadius = "var(--ts-control-radius, var(--p-button-border-radius, var(--radius, 6px)))";

export const tsThemeTokens = `
    color-scheme: var(--ts-artius-color-scheme, inherit);
    font-family: var(--font-family, inherit);
    color: var(--ts-text);
    accent-color: var(--ts-accent);
    --ts-bg-0: var(--ts-artius-bg-0, var(--comfy-menu-bg, var(--background, var(--bg-color, Canvas))));
    --ts-bg-1: var(--ts-artius-bg-1, var(--comfy-menu-secondary-bg, var(--card, var(--ts-bg-0))));
    --ts-bg-2: var(--ts-artius-bg-2, var(--comfy-input-bg, var(--input, var(--content-bg, var(--ts-bg-1)))));
    --ts-text: var(--ts-artius-text, var(--input-text, var(--foreground, var(--fg-color, CanvasText))));
    --ts-muted: var(--ts-artius-muted, var(--descrip-text, var(--muted-foreground, var(--ts-text))));
    --ts-border: var(--ts-artius-border, var(--border-color, var(--border, color-mix(in srgb, var(--ts-text) 20%, transparent))));
    --ts-accent: var(--ts-artius-accent, var(--theme-color, var(--primary, var(--p-button-primary-background, var(--ts-text)))));
    --ts-focus: var(--ts-artius-accent, var(--ring, var(--ts-accent)));
    --ts-control-shape: ${tsControlRadius};
    --ts-hover: var(--ts-artius-hover, var(--content-hover-bg, var(--accent, var(--ts-bg-1))));
    --ts-popover: var(--ts-artius-bg-1, var(--popover, var(--ts-bg-1)));
    --ts-danger: var(--ts-artius-danger, var(--error-text, var(--destructive, light-dark(#a52a2a, #ff8e8e))));
    --ts-warning: var(--ts-artius-warning, var(--warning, light-dark(#855600, #ecc76e)));
    --ts-danger-surface: color-mix(in srgb, var(--ts-danger) 14%, var(--ts-bg-2));
    --ts-danger-surface-hover: color-mix(in srgb, var(--ts-danger) 22%, var(--ts-bg-2));
    --ts-shadow-color: var(--ts-artius-shadow, var(--shadow-color, #0005));
    --ts-shadow: 0 4px 18px var(--ts-shadow-color);
    --ts-surface-ghost: color-mix(in srgb, var(--ts-text) 4%, transparent);
`;
