// The shadow hosts inherit the live ComfyUI palette, including user.css and
// custom palette overrides. Canvas/CanvasText are fallbacks for bare hosts.
export const tsThemeTokens = `
    color-scheme: inherit;
    font-family: var(--font-family, inherit);
    color: var(--ts-text);
    accent-color: var(--ts-accent);
    --ts-bg-0: var(--comfy-menu-bg, var(--background, var(--bg-color, Canvas)));
    --ts-bg-1: var(--comfy-menu-secondary-bg, var(--card, var(--ts-bg-0)));
    --ts-bg-2: var(--comfy-input-bg, var(--input, var(--content-bg, var(--ts-bg-1))));
    --ts-text: var(--input-text, var(--foreground, var(--fg-color, CanvasText)));
    --ts-muted: var(--descrip-text, var(--muted-foreground, var(--ts-text)));
    --ts-border: var(--border-color, var(--border, color-mix(in srgb, var(--ts-text) 20%, transparent)));
    --ts-accent: var(--theme-color, var(--primary, var(--p-button-primary-background, var(--ts-text))));
    --ts-focus: var(--ring, var(--ts-accent));
    --ts-hover: var(--content-hover-bg, var(--accent, var(--ts-bg-1)));
    --ts-popover: var(--popover, var(--ts-bg-1));
    --ts-danger: var(--error-text, var(--destructive, light-dark(#a52a2a, #ff8e8e)));
    --ts-warning: var(--warning, light-dark(#855600, #ecc76e));
    --ts-danger-surface: color-mix(in srgb, var(--ts-danger) 14%, var(--ts-bg-2));
    --ts-danger-surface-hover: color-mix(in srgb, var(--ts-danger) 22%, var(--ts-bg-2));
    --ts-shadow-color: var(--shadow-color, #0005);
    --ts-shadow: 0 4px 18px var(--ts-shadow-color);
    --ts-surface-ghost: color-mix(in srgb, var(--ts-text) 4%, transparent);
`;
