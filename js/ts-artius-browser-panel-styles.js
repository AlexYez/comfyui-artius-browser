import { tsThemeTokens } from "./ts-artius-browser-theme.js";

export const tsPanelStyles = `<style>
                :host {
                    display: flex;
                    flex: 1 1 auto;
                    min-height: 0;
                    height: 100%;
                    ${tsThemeTokens}
                    --ts-surface-soft: color-mix(in srgb, var(--ts-bg-0) 68%, var(--ts-bg-2));
                    --ts-surface-overlay: color-mix(in srgb, var(--ts-bg-0) 72%, transparent);
                    --ts-surface-overlay-strong: color-mix(in srgb, var(--ts-bg-0) 82%, transparent);
                    --ts-surface-overlay-soft: color-mix(in srgb, var(--ts-bg-0) 58%, transparent);
                    --ts-folder-icon: var(--ts-muted);
                    --ts-progress-track: color-mix(in srgb, var(--ts-text) 10%, transparent);
                    --ts-progress-glow: color-mix(in srgb, var(--ts-accent) 72%, var(--ts-text));
                    --ts-card-overlay-top: color-mix(in srgb, var(--ts-bg-0) 16%, transparent);
                    --ts-card-overlay-bottom: color-mix(in srgb, var(--ts-bg-0) 88%, transparent);
                }

                /* The virtual grid and pointer coordinates use a physical X axis. */
                .ts-gallery-scroll { direction: ltr; }
                :host([dir="rtl"]) .ts-card { direction: rtl; }
                :host([dir="rtl"]) [data-toggle-key][aria-expanded="false"] { transform: scaleX(-1); }
                :host([dir="rtl"]) .ts-filter-label { letter-spacing: normal; }
                .ts-card-actions { direction: ltr; }

                .ts-shell {
                    flex: 1 1 auto;
                    min-height: 0;
                    height: 100%;
                    display: grid;
                    grid-template-rows: auto 1fr;
                    background: var(--ts-bg-0);
                    container: ts-shell / inline-size;
                }

                .ts-shell:focus-visible {
                    outline: 2px solid var(--ts-focus);
                    outline-offset: -2px;
                }

                .ts-filter-panel {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: center;
                    gap: 10px;
                    padding: 8px 10px;
                    border-top: 1px solid var(--ts-border);
                    background: var(--ts-surface-ghost);
                }

                .ts-filter-panel[data-open="false"] {
                    display: none;
                }

                .ts-filter-field {
                    display: flex;
                    align-items: center;
                    gap: 5px;
                }

                .ts-filter-label {
                    font-size: 11px;
                    color: var(--ts-muted);
                    text-transform: uppercase;
                    letter-spacing: 0.04em;
                }

                .ts-filter-dash {
                    color: var(--ts-muted);
                }

                .ts-filter-panel input {
                    background: var(--ts-bg-2);
                    color: var(--ts-text);
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    padding: 3px 6px;
                    font: inherit;
                    font-size: 12px;
                }

                .ts-filter-panel input[type="number"] {
                    width: 68px;
                }

                .ts-filter-clear {
                    appearance: none;
                    border: 1px solid var(--ts-border);
                    background: var(--ts-bg-2);
                    color: var(--ts-text);
                    border-radius: var(--ts-control-shape);
                    padding: 4px 12px;
                    font: inherit;
                    font-size: 12px;
                    cursor: pointer;
                }

                .ts-filter-clear:hover {
                    border-color: var(--ts-accent);
                }

                .ts-filter-panel input[aria-invalid="true"] { border-color: var(--ts-danger); }
                .ts-filter-error { flex-basis: 100%; font-size: 12px; color: var(--ts-text); }
                .ts-toolbar .ts-filters-toggle[data-filtered="true"] {
                    box-shadow: inset 0 -2px var(--ts-accent);
                    border-color: var(--ts-accent);
                }
                .ts-filter-panel input:focus-visible { outline: 2px solid var(--ts-accent); }
                .ts-filter-error:empty { display: none; }

                .ts-context-menu {
                    position: absolute;
                    z-index: 40;
                    min-width: 168px;
                    max-width: calc(100% - 8px);
                    max-height: calc(100% - 8px);
                    overflow: auto;
                    box-sizing: border-box;
                    padding: 4px;
                    display: flex;
                    flex-direction: column;
                    gap: 1px;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-surface-overlay-strong);
                    backdrop-filter: blur(10px);
                    box-shadow: var(--ts-shadow);
                }

                .ts-context-menu[data-open="false"] {
                    display: none;
                }

                .ts-context-item {
                    appearance: none;
                    border: 0;
                    background: transparent;
                    color: var(--ts-text);
                    text-align: start;
                    font: inherit;
                    font-size: 12px;
                    padding: 7px 10px;
                    border-radius: var(--ts-control-shape);
                    cursor: pointer;
                }

                .ts-context-item:hover:not(:disabled),
                .ts-context-item:focus-visible {
                    background: color-mix(in srgb, var(--ts-accent) 18%, transparent);
                    outline: none;
                }

                .ts-context-item[data-danger="true"] {
                    color: var(--ts-danger);
                    border-top: 1px solid var(--ts-border);
                    margin-top: 3px;
                }

                .ts-context-group {
                    display: grid;
                }
                .ts-context-label {
                    padding: 5px 10px 2px;
                    color: var(--ts-muted);
                    font-size: 11px;
                    font-weight: 600;
                }
                .ts-context-group + .ts-context-group {
                    border-top: 1px solid var(--ts-border);
                    margin-top: 3px;
                }

                .ts-context-item[data-danger="true"]:hover:not(:disabled) {
                    background: var(--ts-danger-surface);
                }

                .ts-context-item:disabled {
                    opacity: 0.4;
                    cursor: default;
                }

                .ts-shortcuts {
                    position: absolute;
                    inset: 0;
                    z-index: 60;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    padding: 20px;
                    background: color-mix(in srgb, var(--ts-bg-0) 55%, transparent);
                    backdrop-filter: blur(3px);
                }

                .ts-shortcuts[data-open="false"] {
                    display: none;
                }

                .ts-shortcuts-panel {
                    width: min(440px, 100%);
                    max-height: 100%;
                    overflow: auto;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-bg-1);
                    box-shadow: var(--ts-shadow);
                }

                .ts-shortcuts-head {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 12px 16px;
                    border-bottom: 1px solid var(--ts-border);
                }

                .ts-shortcuts-head h3 {
                    margin: 0;
                    font-size: 13px;
                    font-weight: 600;
                }

                .ts-shortcuts-close {
                    appearance: none;
                    border: 0;
                    background: transparent;
                    color: var(--ts-muted);
                    font-size: 20px;
                    line-height: 1;
                    cursor: pointer;
                    padding: 2px 6px;
                    border-radius: var(--ts-control-shape);
                }

                .ts-shortcuts-close:hover {
                    color: var(--ts-text);
                    background: var(--ts-surface-ghost);
                }

                .ts-shortcuts-body {
                    padding: 8px 16px 16px;
                    display: grid;
                    gap: 14px;
                }

                .ts-shortcuts-section h4 {
                    margin: 8px 0 6px;
                    font-size: 11px;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: 0.06em;
                    color: var(--ts-muted);
                }

                .ts-shortcuts-row {
                    display: grid;
                    grid-template-columns: 108px 1fr;
                    gap: 10px;
                    align-items: baseline;
                    padding: 3px 0;
                    font-size: 12px;
                }

                .ts-shortcuts-row kbd {
                    justify-self: start;
                    padding: 2px 7px;
                    border: 1px solid var(--ts-border);
                    border-bottom-width: 2px;
                    border-radius: 6px;
                    background: var(--ts-bg-2);
                    font: 600 11px/1.4 "Cascadia Code", "Consolas", monospace;
                    color: var(--ts-text);
                }

                .ts-toolbar {
                    display: grid;
                    gap: 3px;
                    padding: 6px 8px;
                    border-bottom: 1px solid var(--ts-border);
                    background: var(--ts-bg-1);
                }

                .ts-title {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    font-size: 13px;
                    font-weight: 600;
                    letter-spacing: 0.02em;
                }

                .ts-title-link {
                    color: inherit;
                    text-decoration: none;
                }

                .ts-help-toggle {
                    margin-inline-start: auto;
                    min-height: 26px;
                    width: 26px;
                    padding: 0;
                    border-radius: var(--ts-control-shape);
                    font-size: 12px;
                    font-weight: 700;
                    line-height: 1;
                    color: var(--ts-muted);
                }

                .ts-title-link:hover {
                    text-decoration: underline;
                }
                .ts-project-toggle {
                    min-width: 28px;
                    min-height: 26px;
                    padding: 0 6px;
                    font-size: 16px;
                }
                .ts-project-menu {
                    position: fixed;
                    inset: auto;
                    margin: 0;
                    padding: 8px;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-popover);
                    color: var(--ts-text);
                    box-shadow: var(--ts-shadow);
                }
                .ts-project-menu:popover-open {
                    display: grid;
                    gap: 4px;
                }
                .ts-project-menu > * {
                    padding: 5px 8px;
                    text-align: start;
                }

                .ts-donate {
                    display: inline-flex;
                    align-items: center;
                    padding: 1px 7px;
                    border-radius: var(--ts-control-shape);
                    border: 1px solid transparent;
                    background: var(--ts-bg-1);
                    color: var(--ts-text);
                    font-size: 10px;
                    font-weight: 500;
                    letter-spacing: 0.02em;
                    text-decoration: none;
                    transition: background 0.14s ease, transform 0.06s ease;
                }

                .ts-donate:hover {
                    background: var(--ts-hover);
                    text-decoration: none;
                }

                .ts-donate:active {
                    transform: translateY(1px);
                }

                .ts-version {
                    display: inline-flex;
                    align-items: center;
                    font-size: 10px;
                    font-weight: 500;
                    letter-spacing: 0.02em;
                    color: inherit;
                    opacity: 0.55;
                    user-select: text;
                }

                .ts-version[hidden] {
                    display: none;
                }

                .ts-update-badge {
                    display: inline-flex;
                    align-items: center;
                    padding: 1px 7px;
                    border-radius: var(--ts-control-shape);
                    border: 1px solid transparent;
                    background: color-mix(in srgb, var(--ts-accent) 17%, var(--ts-bg-1));
                    color: var(--ts-text);
                    font-size: 10px;
                    font-weight: 500;
                    letter-spacing: 0.02em;
                    text-decoration: none;
                    transition: background 0.14s ease, transform 0.06s ease;
                }

                .ts-update-badge:hover {
                    background: color-mix(in srgb, var(--ts-accent) 26%, var(--ts-bg-1));
                    text-decoration: none;
                }

                .ts-update-badge:active {
                    transform: translateY(1px);
                }

                .ts-update-badge[hidden] {
                    display: none;
                }

                .ts-toolbar-main {
                    display: flex;
                    flex-direction: column;
                    gap: calc(6px * var(--ts-toolbar-scale, 1));
                    font-size: 12px;
                    min-width: 0;
                }

                .ts-toolbar-navigation,
                .ts-toolbar-view,
                .ts-toolbar-actions,
                .ts-toolbar-selection {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: center;
                    gap: calc(5px * var(--ts-toolbar-scale, 1));
                    min-width: 0;
                }

                .ts-shell[data-section="workflows"] .ts-toolbar-actions {
                    display: none;
                }
                .ts-toolbar-slot {
                    display: grid;
                    grid-template-columns: minmax(0, 1fr);
                    min-width: 0;
                }
                .ts-toolbar-slot > :is(.ts-toolbar-view, .ts-toolbar-selection) { grid-area: 1 / 1; }
                .ts-toolbar-slot:has(.ts-toolbar-selection:not([hidden]) button:not([hidden], [data-ts-toolbar-hidden])) .ts-toolbar-view {
                    visibility: hidden;
                }
                [data-ts-toolbar-hidden],
                [data-ts-toolbar-unavailable] {
                    display: none !important;
                }
                .ts-title:has(> [data-ts-toolbar-item]):not(:has(> [data-ts-toolbar-item]:not([hidden], [data-ts-toolbar-hidden], [data-ts-toolbar-unavailable]))),
                :is(.ts-toolbar-cluster, .ts-toolbar-navigation, .ts-toolbar-actions, .ts-toolbar-view):has([data-ts-toolbar-item]):not(:has([data-ts-toolbar-item]:not([hidden], [data-ts-toolbar-hidden], [data-ts-toolbar-unavailable]))) {
                    display: none;
                }
                .ts-toolbar-slot:not(:has(.ts-toolbar-view [data-ts-toolbar-item]:not([hidden], [data-ts-toolbar-hidden], [data-ts-toolbar-unavailable]), .ts-toolbar-selection:not([hidden]) button:not([hidden], [data-ts-toolbar-hidden]))) {
                    display: none;
                }
                .ts-toolbar-selection {
                    align-content: center;
                }
                .ts-toolbar-selection:has(.ts-selection-options[popover]) .ts-selection-status { flex-basis: 100%; }
                .ts-selection-toggle { min-width: 32px; }
                .ts-selection-count::after {
                    content: " ×";
                    font-weight: 700;
                }
                .ts-toolbar-selection .ts-selection-count:is(:hover, :focus-visible) {
                    border-color: var(--ts-accent);
                    background: color-mix(in srgb, var(--ts-accent) 20%, var(--ts-bg-2));
                }

                .ts-selection-status,
                .ts-operation-status {
                    font-size: 12px;
                    line-height: 1.5;
                    overflow-wrap: anywhere;
                    color: var(--ts-muted);
                }

                .ts-operation-status {
                    border-inline-start: 3px solid var(--ts-danger);
                    padding: 6px 8px;
                    color: var(--ts-text);
                }
                .ts-operation-retry:not([hidden]) { margin-inline-start: 8px; }

                .ts-toolbar-cluster {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    flex-wrap: wrap;
                    min-height: 30px;
                    min-width: 0;
                    max-width: 100%;
                    padding: calc(2px * var(--ts-toolbar-scale, 1));
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: color-mix(in srgb, var(--ts-bg-2) 78%, transparent);
                }

                .ts-toolbar-main-wrap {
                    overflow: auto;
                    max-height: min(46vh, 440px);
                    scrollbar-width: thin;
                    overscroll-behavior: contain;
                }

                .ts-toolbar-main-wrap > .ts-toolbar-main {
                    width: 100%;
                }

                .ts-toolbar-navigation > .ts-search-cluster {
                    flex: 1 1 210px;
                    min-width: min(210px, 100%);
                }

                .ts-toolbar-actions {
                    max-width: 100%;
                }

                .ts-toolbar-view > .ts-root-group {
                    flex: 1 1 150px;
                }

                .ts-toolbar-options:not([popover]) { display: contents; }
                .ts-toolbar-options[popover] {
                    position: fixed;
                    inset: auto;
                    box-sizing: border-box;
                    width: min(260px, calc(100vw - 16px));
                    margin: 0;
                    padding: 10px;
                    overflow: auto;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-popover);
                    color: var(--ts-text);
                    box-shadow: var(--ts-shadow);
                }
                .ts-toolbar-options:popover-open {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }
                .ts-view-options[popover] .ts-preview-size { width: 100%; margin-inline: 0; }
                .ts-view-options:not([popover]) .ts-preview-size { inline-size: 104px; max-inline-size: 100%; }
                .ts-selection-options[popover] button {
                    width: 100%;
                    text-align: start;
                    white-space: normal;
                    overflow-wrap: anywhere;
                }

                .ts-toolbar-main button,
                .ts-toolbar-main .ts-toolbar-cluster button,
                .ts-toolbar-main .ts-toolbar-cluster select,
                .ts-toolbar-main select {
                    min-height: 30px;
                    font-size: 12px;
                    max-width: 100%;
                }

                .ts-toolbar-main select,
                .ts-toolbar-main .ts-search {
                    min-width: 0;
                    width: 100%;
                }

                .ts-toolbar-main button {
                    padding: 3px 8px;
                }

                .ts-toolbar-main [hidden] {
                    display: none !important;
                }

                .ts-toolbar-resizer {
                    position: relative;
                    height: 6px;
                    margin-top: -2px;
                    cursor: row-resize;
                    background: transparent;
                    transition: background 0.14s ease;
                    touch-action: none;
                    user-select: none;
                }

                .ts-toolbar-resizer::after {
                    content: "";
                    position: absolute;
                    left: 50%;
                    top: 50%;
                    transform: translate(-50%, -50%);
                    width: 32px;
                    height: 2px;
                    border-radius: 999px;
                    background: var(--ts-border);
                    opacity: 0;
                    transition: opacity 0.14s ease, background 0.14s ease;
                }

                .ts-toolbar-resizer:hover::after,
                .ts-toolbar-resizer[data-dragging="true"]::after {
                    opacity: 1;
                    background: var(--ts-accent);
                }

                .ts-type-chips {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    flex-wrap: wrap;
                }

                .ts-section-button {
                    min-width: 70px;
                }

                .ts-root-select,
                .ts-sort-select {
                    appearance: none;
                    -webkit-appearance: none;
                    font: inherit;
                    cursor: pointer;
                    padding: 0 28px 0 10px;
                    border-radius: var(--ts-control-shape);
                    color: var(--ts-text);
                    background: transparent;
                    background-image:
                        linear-gradient(45deg, transparent 50%, var(--ts-muted) 50%),
                        linear-gradient(135deg, var(--ts-muted) 50%, transparent 50%);
                    background-position:
                        calc(100% - 14px) calc(50% - 2px),
                        calc(100% - 9px) calc(50% - 2px);
                    background-size: 5px 5px, 5px 5px;
                    background-repeat: no-repeat;
                }

                .ts-sort-select {
                    padding: 0 20px 0 10px;
                    background-position:
                        calc(100% - 11px) calc(50% - 2px),
                        calc(100% - 6px) calc(50% - 2px);
                }

                /* A button now: one click reverses the order. It keeps the
                   select's transparent look so the sort group reads as one. */
                .ts-sort-direction {
                    padding: 0 10px;
                    background: transparent;
                    color: var(--ts-text);
                    white-space: nowrap;
                }

                .ts-sort-group {
                    gap: 3px;
                }

                .ts-root-select option,
                .ts-sort-select option {
                    color: var(--ts-text);
                    background: var(--ts-bg-1);
                }

                .ts-root-select::-ms-expand,
                .ts-sort-select::-ms-expand {
                    display: none;
                }

                .ts-toolbar-cluster button,
                .ts-toolbar-cluster select,
                .ts-type-chips .ts-chip,
                .ts-sort-group button,
                .ts-sort-group select,
                .ts-mode-group .ts-mode-button {
                    min-height: 26px;
                    border-color: transparent;
                    background: transparent;
                    box-shadow: none;
                }

                .ts-toolbar-cluster button:hover,
                .ts-toolbar-cluster select:hover,
                .ts-type-chips .ts-chip:hover,
                .ts-sort-group button:hover,
                .ts-sort-group select:hover,
                .ts-mode-group .ts-mode-button:hover {
                    border-color: color-mix(in srgb, var(--ts-accent) 52%, transparent);
                    background: color-mix(in srgb, var(--ts-bg-3) 70%, transparent);
                }
                .ts-toggle-button {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    min-height: 32px;
                    padding: 0 12px;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-bg-2);
                    color: var(--ts-muted);
                    user-select: none;
                    font-size: 12px;
                }

                .ts-toggle-button::before {
                    content: "";
                    width: 10px;
                    height: 10px;
                    flex: 0 0 10px;
                    border-radius: 999px;
                    background: color-mix(in srgb, var(--ts-text) 24%, transparent);
                    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ts-text) 10%, transparent);
                    transition: background 0.14s ease;
                }

                .ts-toggle-button[data-active="true"] {
                    border-color: color-mix(in srgb, var(--ts-accent) 58%, transparent);
                    color: var(--ts-text);
                    background: color-mix(in srgb, var(--ts-accent) 22%, var(--ts-bg-2));
                }

                .ts-toggle-button[data-active="true"]::before {
                    background: var(--ts-accent);
                }

                .ts-rebuild-cache {
                    border-color: color-mix(in srgb, var(--ts-danger) 52%, var(--ts-border));
                    background: var(--ts-danger-surface);
                    color: var(--ts-text);
                }

                .ts-rebuild-cache:hover {
                    border-color: color-mix(in srgb, var(--ts-danger) 72%, transparent);
                    background: var(--ts-danger-surface-hover);
                }

                .ts-search {
                    min-width: 180px;
                    flex: 1 1 220px;
                }

                /* The search field and its inset control share the theme radius. */
                .ts-search-cluster {
                    position: relative;
                    flex: 1 1 220px;
                    min-width: 150px;
                    padding: 0;
                    border: 0;
                    background: transparent;
                    flex-wrap: nowrap;
                }

                .ts-search-cluster .ts-search {
                    flex: 1 1 auto;
                    width: 100%;
                    min-width: 0;
                    min-height: 30px;
                    padding: 4px 8px;
                    font: inherit;
                    border-radius: var(--ts-control-shape);
                    /* Reserve exactly the toggle's measured width (set from JS
                       so the reservation follows the translated label). */
                    padding-inline-end: calc(var(--ts-search-scope-inset, 0px) + 10px);
                }

                .ts-toolbar-cluster.ts-search-cluster .ts-search-scope {
                    position: absolute;
                    top: 50%;
                    inset-inline-end: 3px;
                    transform: translateY(-50%);
                    min-height: 26px;
                    height: 26px;
                    padding: 0 7px;
                    gap: 5px;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-bg-1);
                    font-size: 12px;
                    line-height: 1;
                    max-inline-size: 55%;
                }

                .ts-search-scope > span {
                    min-width: 0;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                .ts-toolbar-cluster.ts-search-cluster .ts-search-scope::before {
                    width: 7px;
                    height: 7px;
                    flex: 0 0 7px;
                }

                .ts-toolbar-cluster.ts-search-cluster .ts-search-scope:hover {
                    border-color: color-mix(in srgb, var(--ts-accent) 52%, transparent);
                }

                .ts-toolbar-cluster.ts-search-cluster .ts-search-scope[data-active="true"] {
                    border-color: color-mix(in srgb, var(--ts-accent) 58%, transparent);
                    background: color-mix(in srgb, var(--ts-accent) 24%, var(--ts-bg-2));
                    color: var(--ts-text);
                }

                .ts-search,
                select,
                input[type="search"] {
                    color: inherit;
                    background: var(--ts-bg-2);
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    padding: 7px 10px;
                    min-height: 32px;
                    outline: none;
                }

                /* The outline above is removed for the look; the focus itself
                   must still be visible, or a keyboard user cannot tell where
                   they are. */
                .ts-search:focus-visible,
                select:focus-visible,
                input:focus-visible {
                    border-color: var(--ts-accent);
                    box-shadow: 0 0 0 1px var(--ts-accent);
                }

                button:focus-visible,
                .ts-chip:focus-visible {
                    outline: 2px solid var(--ts-focus);
                    outline-offset: 1px;
                }


                /* A changed query in flight: the old cards dim after a short
                   delay, so a quick answer never flickers. */
                .ts-gallery-content {
                    transition: opacity 0.12s ease;
                }

                .ts-gallery-wrap[data-loading="true"] .ts-gallery-content {
                    opacity: 0.55;
                    transition: opacity 0.18s ease 0.18s;
                }

                input[type="range"] {
                    accent-color: var(--ts-accent);
                }

                input, select, textarea {
                    border-radius: var(--ts-control-shape);
                }

                button,
                .ts-chip {
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    min-height: 32px;
                    padding: 6px 10px;
                    color: inherit;
                    background: var(--ts-bg-2);
                    cursor: pointer;
                    transition: border-color 0.14s ease, background 0.14s ease, opacity 0.14s ease;
                }

                button:hover,
                .ts-chip:hover {
                    border-color: var(--ts-accent);
                }

                button[disabled] {
                    opacity: 0.72;
                    cursor: default;
                }

                .ts-type-chips .ts-chip[data-active="true"],
                .ts-section-button[data-active="true"],
                .ts-mode-button[data-active="true"] {
                    background: color-mix(in srgb, var(--ts-accent) 20%, var(--ts-bg-2));
                    border-color: var(--ts-accent);
                    color: var(--ts-text);
                }

                .ts-status,
                .ts-health,
                .ts-tree-count {
                    color: var(--ts-muted);
                    font-size: 12px;
                }

                /* Missing ffmpeg/ffprobe is not a passing note — it silently
                   disables every video/audio preview, so it reads as a warning
                   chip with an actionable tooltip. */
                .ts-health[data-state="warning"] {
                    display: inline-flex;
                    align-items: center;
                    margin-top: 4px;
                    padding: 3px 10px;
                    border: 1px solid color-mix(in srgb, var(--ts-danger) 45%, transparent);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-danger-surface);
                    color: var(--ts-text);
                    cursor: help;
                }

                .ts-health[hidden] {
                    display: none;
                }

                .ts-progress {
                    display: none;
                    gap: 6px;
                }

                .ts-progress[data-visible="true"] {
                    display: grid;
                }

                .ts-progress-track {
                    position: relative;
                    height: 6px;
                    border-radius: 999px;
                    background: var(--ts-progress-track);
                    overflow: hidden;
                }

                .ts-progress-fill {
                    position: absolute;
                    inset: 0 auto 0 0;
                    width: 0%;
                    border-radius: inherit;
                    background: linear-gradient(90deg, var(--ts-progress-glow), var(--ts-accent));
                    transition: width 0.16s ease;
                }

                .ts-progress[data-indeterminate="true"] .ts-progress-fill {
                    width: 34%;
                    animation: ts-progress-indeterminate 1.15s ease-in-out infinite;
                }

                .ts-progress-caption {
                    color: var(--ts-muted);
                    font-size: 11px;
                }

                @keyframes ts-progress-indeterminate {
                    0% { transform: translateX(-120%); }
                    100% { transform: translateX(340%); }
                }

                .ts-body {
                    min-height: 0;
                    display: grid;
                    grid-template-columns: var(--ts-tree-width, 220px) 4px 1fr;
                }

                .ts-body[data-mode="flat"] {
                    grid-template-columns: 1fr;
                }

                .ts-tree-panel {
                    border-inline-end: 1px solid var(--ts-border);
                    overflow: auto;
                    padding: 10px 8px;
                    background: var(--ts-bg-1);
                }

                .ts-body[data-mode="flat"] .ts-tree-panel {
                    display: none;
                }

                .ts-tree-resizer {
                    position: relative;
                    cursor: col-resize;
                    background: transparent;
                    user-select: none;
                    touch-action: none;
                    transition: background 0.14s ease;
                }

                .ts-tree-resizer::after {
                    content: "";
                    position: absolute;
                    top: 0;
                    bottom: 0;
                    left: -3px;
                    right: -3px;
                }

                .ts-tree-resizer:hover,
                .ts-tree-resizer[data-dragging="true"] {
                    background: color-mix(in srgb, var(--ts-accent) 60%, transparent);
                }

                .ts-body[data-mode="flat"] .ts-tree-resizer {
                    display: none;
                }

                .ts-tree-row {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    padding-inline-start: calc(var(--ts-depth, 0) * 12px);
                    margin-bottom: 2px;
                }

                .ts-tree-toggle {
                    width: 16px;
                    min-height: 16px;
                    padding: 0;
                    border: 0;
                    border-radius: var(--ts-control-shape);
                    background: transparent;
                    font-size: 11px;
                    color: var(--ts-muted);
                    opacity: 0.9;
                }

                .ts-tree-toggle:hover {
                    border: 0;
                    background: transparent;
                    color: inherit;
                }

                .ts-tree-toggle-spacer {
                    width: 16px;
                    flex: 0 0 16px;
                }

                .ts-tree-name {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }

                .ts-tree-name::before {
                    content: "";
                    width: 13px;
                    height: 13px;
                    flex: 0 0 13px;
                    opacity: 0.92;
                    background-color: var(--ts-folder-icon);
                    mask: no-repeat center / contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='black'%3E%3Cpath d='M3.75 7.5a2.25 2.25 0 0 1 2.25-2.25h4.09a2.25 2.25 0 0 1 1.59.66l1.06 1.06a2.25 2.25 0 0 0 1.59.66H18a2.25 2.25 0 0 1 2.25 2.25v6.75A2.25 2.25 0 0 1 18 19.5H6a2.25 2.25 0 0 1-2.25-2.25V7.5Z'/%3E%3C/svg%3E");
                    -webkit-mask: no-repeat center / contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='black'%3E%3Cpath d='M3.75 7.5a2.25 2.25 0 0 1 2.25-2.25h4.09a2.25 2.25 0 0 1 1.59.66l1.06 1.06a2.25 2.25 0 0 0 1.59.66H18a2.25 2.25 0 0 1 2.25 2.25v6.75A2.25 2.25 0 0 1 18 19.5H6a2.25 2.25 0 0 1-2.25-2.25V7.5Z'/%3E%3C/svg%3E");
                }

                .ts-tree-folder {
                    flex: 1 1 auto;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    min-height: 26px;
                    border-radius: var(--ts-control-shape);
                    border: 1px solid transparent;
                    background: transparent;
                    padding: 3px 6px;
                    text-align: start;
                }

                .ts-tree-folder[data-active="true"] {
                    background: var(--ts-bg-3);
                    border-color: var(--ts-accent);
                }

                .ts-gallery-wrap {
                    min-height: 0;
                    position: relative;
                    background: var(--ts-bg-0);
                }

                .ts-gallery-scroll {
                    position: absolute;
                    inset: 0;
                    overflow: auto;
                }

                .ts-gallery-spacer {
                    position: relative;
                    width: 100%;
                }

                .ts-page-error:not([hidden]) {
                    position: relative;
                    margin: 0 12px 12px;
                    padding: 8px 10px;
                    border: 1px solid var(--ts-border);
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-bg-1);
                    color: var(--ts-text);
                    font-size: 12px;
                    text-align: center;
                }
                .ts-page-error p { margin: 0 0 6px; }
                .ts-page-error button { min-height: 28px; padding-inline: 10px; }

                .ts-gallery-content {
                    position: absolute;
                    inset: 0 auto auto 0;
                    width: 100%;
                }

                /* One-shot entrance when a fresh list replaces skeletons. Only
                   opacity/transform animate (no layout thrash); the flag is
                   cleared after the animation so scrolling never re-triggers it. */
                @keyframes ts-grid-enter {
                    from { opacity: 0; transform: translateY(6px); }
                    to { opacity: 1; transform: none; }
                }

                .ts-gallery-content[data-entering="true"] {
                    animation: ts-grid-enter 0.22s ease both;
                }

                @keyframes ts-skeleton-shimmer {
                    0% { background-position: -160% 0; }
                    100% { background-position: 160% 0; }
                }

                .ts-card {
                    container-type: inline-size;
                    position: absolute;
                    border-radius: var(--ts-card-radius, var(--ts-card-radius-auto, 10px));
                    border: 1px solid var(--ts-border);
                    background: var(--ts-bg-1);
                    box-shadow: none;
                    overflow: hidden;
                    /* No transform transition: cards are recreated wholesale by
                       the virtualized renderer rather than moved, so it never
                       animated anything. */
                    transition: border-color 0.14s ease, box-shadow 0.14s ease;
                    user-select: none;
                    /* Skip painting cards scrolled out of view (perf on big libraries). */
                    content-visibility: auto;
                    contain-intrinsic-size: var(--ts-card-preview-height, 220px);
                }

                .ts-card-skeleton {
                    cursor: default;
                    pointer-events: none;
                }

                .ts-card-skeleton .ts-card-media {
                    cursor: default;
                    background-image: linear-gradient(
                        100deg,
                        var(--ts-bg-2) 30%,
                        color-mix(in srgb, var(--ts-text) 8%, var(--ts-bg-2)) 50%,
                        var(--ts-bg-2) 70%
                    );
                    background-size: 220% 100%;
                    animation: ts-skeleton-shimmer 1.15s ease-in-out infinite;
                }

                @media (prefers-reduced-motion: reduce) {
                    .ts-gallery-content[data-entering="true"] { animation: none; }
                    .ts-card-skeleton .ts-card-media { animation: none; }
                }

                /* No transform here: virtualized cards carry an inline
                   transform:translate(...) for positioning, and an inline
                   declaration always beats a selector-based one. A hover
                   transform silently never applied - and forcing it with
                   !important would throw the card out of its grid slot.
                   Border and shadow carry the hover affordance instead. */
                .ts-card:hover {
                    border-color: color-mix(in srgb, var(--ts-accent) 70%, var(--ts-border));
                    box-shadow: 0 8px 24px color-mix(in srgb, var(--ts-shadow-color) 34%, transparent);
                }

                .ts-card[data-selected="true"] {
                    border-color: var(--ts-accent);
                }

                .ts-card:focus-visible {
                    outline: 2px solid var(--ts-focus);
                    outline-offset: -2px;
                }

                .ts-card[data-dragging="true"] {
                    opacity: 0.55;
                }

                .ts-card-media {
                    position: relative;
                    background: var(--ts-bg-2);
                    overflow: hidden;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    height: var(--ts-card-preview-height, 220px);
                    cursor: pointer;
                }

                .ts-card-filename {
                    height: 20px;
                    line-height: 20px;
                    padding-inline: 6px;
                    overflow: hidden;
                    white-space: nowrap;
                    text-overflow: ellipsis;
                    font-size: 11px;
                    background: var(--ts-bg-1);
                    color: var(--ts-text);
                }

                .ts-card-media::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    background: linear-gradient(180deg, var(--ts-card-overlay-top) 0%, transparent 34%, var(--ts-card-overlay-bottom) 100%);
                    opacity: 0;
                    transition: opacity 0.14s ease;
                    pointer-events: none;
                }

                .ts-card:hover .ts-card-media::after,
                .ts-card[data-selected="true"] .ts-card-media::after {
                    opacity: 1;
                }

                :host([data-fit="cover"]) .ts-card-media :is(img,video):not(.ts-workflow-cover) { object-fit: cover; }
                :host([hide-opened]) [data-kind="workflow-opened"],
                :host([data-info="never"]) .ts-card-badges { display:none !important; }
                :host([data-info="hover"]) .ts-card:not(:hover,:focus-within) .ts-card-badges,
                :host([data-filename="hover"]) .ts-card:not(:hover,:focus-within) .ts-card-filename,
                :host([data-info="hover"][data-filename="toolbar"]) .ts-card:not(:hover,:focus-within) .ts-card-filename,
                :host([data-info="never"][data-filename="toolbar"]) .ts-card-filename,
                :host([data-actions="hover"]) .ts-card:not(:hover,:focus-within) :is(.ts-card-actions,.ts-card-favorite) {
                    opacity:0 !important; pointer-events:none !important;
                }
                :host([data-actions="always"]) :is(.ts-card-actions,.ts-card-favorite) {
                    opacity:1 !important; pointer-events:auto !important;
                }
                .ts-card-media img {
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    display: block;
                }

                .ts-card-media img.ts-workflow-preview {
                    object-fit: cover;
                }

                .ts-card-media img.ts-workflow-cover {
                    object-fit: fill;
                }

                .ts-card-media video {
                    width: 100%;
                    height: 100%;
                    object-fit: contain;
                    display: block;
                }

                .ts-card-media video.ts-workflow-preview {
                    object-fit: cover;
                }

                .ts-card-media video.ts-asset-hover-video {
                    position: absolute;
                    inset: 0;
                    visibility: hidden;
                    pointer-events: none;
                }

                .ts-card-media video.ts-asset-hover-video[data-playing="true"] {
                    visibility: visible;
                    background: var(--ts-bg-2);
                }

                .ts-card-placeholder {
                    display: grid;
                    place-items: center;
                    width: 100%;
                    height: 100%;
                    color: var(--ts-muted);
                    padding: 14px;
                    text-align: center;
                    font-size: 16px;
                    line-height: 1.25;
                    font-weight: 600;
                    letter-spacing: 0.01em;
                    word-break: break-word;
                    overflow-wrap: anywhere;
                }
                .ts-card-actions {
                    position: absolute;
                    top: var(--ts-card-inset, 8px);
                    right: var(--ts-card-inset, 8px);
                    display: grid;
                    direction: ltr;
                    grid-template-columns: repeat(2, 24px);
                    gap: 4px;
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 0.09s ease;
                    z-index: 2;
                }

                /* :focus-within too: a card button reached with Tab used to be
                   focused while fully transparent. */
                .ts-card[data-selected="true"] .ts-card-actions,
                .ts-card:focus-within .ts-card-actions {
                    opacity: 1;
                    pointer-events: auto;
                    transform: translateY(0);
                }
                .ts-card-actions button {
                    display: inline-grid;
                    place-items: center;
                    min-height: 24px;
                    width: 24px;
                    padding: 0;
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-surface-overlay-strong);
                    font-size: 11px;
                    font-weight: 700;
                }

                /* Trash sits apart from Download: at the default size the two
                   were 3px apart, one slip from sending a file to the trash. */
                .ts-card-actions button[data-action="delete"] {
                    color: var(--ts-danger);
                    /* Keep the last action at the preview edge on a partial row. */
                    grid-column: -2 / -1;
                }

                .ts-card-actions button[data-action="delete"]:not([disabled]):hover {
                    border-color: var(--ts-danger);
                    color: var(--ts-danger);
                }

                .ts-card-actions button:focus-visible,
                .ts-card-favorite:focus-visible {
                    outline: 2px solid var(--ts-focus);
                    outline-offset: 1px;
                    opacity: 1;
                }

                @container (min-width: 180px) {
                    .ts-card-actions { display: flex; }
                    .ts-card-actions button,
                    .ts-card-favorite { width: 26px; min-height: 26px; }
                    .ts-card-actions button[data-action="delete"] { margin-left: 6px; }
                }

                /* Top-left star, opposite the hover action cluster. Unlike those
                   actions it stays visible once set, so a starred asset reads
                   as starred at a glance while scrolling. */
                .ts-card-favorite {
                    position: absolute;
                    top: var(--ts-card-inset, 8px);
                    left: var(--ts-card-inset, 8px);
                    min-height: 24px;
                    width: 24px;
                    padding: 0;
                    border: 0;
                    border-radius: var(--ts-control-shape);
                    background: var(--ts-surface-overlay-strong);
                    color: color-mix(in srgb, var(--ts-text) 55%, transparent);
                    font-size: calc(var(--ts-card-action-font-size, 10px) + 2px);
                    line-height: 1;
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 0.14s ease, color 0.14s ease, transform 0.06s ease;
                    z-index: 2;
                }

                .ts-card[data-selected="true"] .ts-card-favorite,
                .ts-card-favorite:focus-visible,
                .ts-card-favorite[data-favorite="true"] {
                    opacity: 1;
                    pointer-events: auto;
                }

                @media (hover: hover) and (pointer: fine) {
                    .ts-card:hover .ts-card-actions,
                    .ts-card:hover .ts-card-favorite {
                        opacity: 1;
                        pointer-events: auto;
                    }
                }

                .ts-card-favorite[data-favorite="true"] {
                    color: var(--ts-warning);
                }

                .ts-card-favorite:hover {
                    color: var(--ts-warning);
                    border-color: transparent;
                }

                .ts-card-favorite:active {
                    transform: scale(0.92);
                }

                .ts-card-badges {
                    position: absolute;
                    left: var(--ts-card-inset, 8px);
                    bottom: var(--ts-card-inset, 8px);
                    display: flex;
                    align-items: center;
                    gap: var(--ts-card-action-gap, 4px);
                    flex-wrap: wrap;
                    z-index: 2;
                    pointer-events: none;
                }

                .ts-card-badge {
                    padding: var(--ts-card-badge-pad-y, 3px) var(--ts-card-badge-pad-x, 6px);
                    border-radius: var(--ts-card-badge-radius, 5px);
                    background: var(--ts-surface-overlay-strong);
                    font-size: var(--ts-card-badge-font-size, 10px);
                    line-height: 1.1;
                    white-space: nowrap;
                }

                @media (hover: hover) {
                    .ts-card:not(:hover):not(:focus-within):not([data-selected="true"]) .ts-card-badge[data-kind="meta"] {
                        opacity: .8;
                    }
                }
                .ts-card-badge[data-kind="meta"] {
                    background: var(--ts-surface-overlay-soft);
                }

                .ts-card-badge[data-kind="workflow-folder"] {
                    background: var(--ts-surface-overlay-soft);
                    max-width: calc(100% - (var(--ts-card-inset, 8px) * 2));
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .ts-card-media:has(> .ts-workflow-cover) .ts-card-badges {
                    bottom: 25%;
                }
                .ts-card-badge[data-kind="workflow-opened"] {
                    background: var(--ts-bg-2);
                    color: var(--ts-text);
                    border: 1px solid var(--ts-border);
                }
                .ts-card-badge[data-kind="workflow-opened"][data-current="true"] {
                    border-color: var(--ts-accent);
                }
                .ts-empty {
                    position: absolute;
                    inset: 0;
                    display: grid;
                    place-items: center;
                    /* The overlay itself must not swallow grid interaction; only
                       the action button inside it is clickable. */
                    pointer-events: none;
                    color: var(--ts-muted);
                    text-align: center;
                    padding: 24px;
                    font-size: 12px;
                }

                .ts-empty-card {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 6px;
                    max-width: 420px;
                }

                .ts-empty-title {
                    margin: 0;
                    color: var(--ts-text);
                    font-size: 13px;
                    font-weight: 600;
                }

                .ts-empty-line {
                    margin: 0;
                    line-height: 1.45;
                }

                .ts-empty-action {
                    margin-top: 8px;
                    pointer-events: auto;
                    max-width: 100%;
                    padding: 6px 14px;
                    border-radius: var(--ts-control-shape);
                    font-size: 12px;
                    line-height: 1.35;
                }

                /* Keyed to the PANEL's width, not the window's. The sidebar is
                   narrow in any window, so a 960px viewport query stacked a
                   wide sidebar in a small window and left a narrow one in a
                   wide window with ~100px of grid beside a 220px tree. */
                @container ts-shell (max-width: 460px) {
                    .ts-filter-panel { gap: 6px; padding: 6px 8px; }
                    .ts-filter-field {
                        display: grid;
                        width: 100%;
                        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
                        gap: 3px;
                    }
                    .ts-filter-panel .ts-filter-field input {
                        min-width: 0;
                        width: 100%;
                        box-sizing: border-box;
                        padding-inline: 3px;
                    }
                    .ts-filter-label {
                        grid-column: 1 / -1;
                        text-transform: none;
                        letter-spacing: normal;
                        color: var(--ts-text);
                    }
                    .ts-body {
                        grid-template-columns: 1fr;
                    }

                    .ts-tree-panel {
                        max-height: 200px;
                        border-inline-end: 0;
                        border-bottom: 1px solid var(--ts-border);
                    }

                    .ts-tree-resizer {
                        display: none;
                    }
                }
            </style>`;
