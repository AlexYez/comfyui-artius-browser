import {
    tsFormatBitrate,
    tsFormatTime,
} from "./ts-artius-browser-viewer-format.js";

export function tsResolveChannelLayoutLabel(tsChannelCount, tsLabels = {}) {
    const tsChannels = Number(tsChannelCount) || 0;
    if (tsChannels === 1) {
        return tsLabels.mono || "Mono";
    }
    if (tsChannels === 2) {
        return tsLabels.stereo || "Stereo";
    }
    if (tsChannels > 2) {
        return `${tsChannels}ch`;
    }
    return "";
}

function tsCopyButton(tsField, tsLabel, tsDescription, tsDeps) {
    const tsName = tsDeps.escapeAttribute(tsDescription);
    return `<button class="ts-meta-copy" type="button" data-copy-field="${tsDeps.escapeAttribute(tsField)}" title="${tsName}" aria-label="${tsName}">${tsDeps.escapeHTML(tsLabel)}</button>`;
}

export function tsBuildPromptMetaBlock(tsOptions = {}) {
    if (!tsOptions.text) {
        return tsOptions.emptyText ? `<p class="ts-meta-note">${tsOptions.escapeHTML(tsOptions.emptyText)}</p>` : "";
    }
    const tsPrompt = ["prompt", "negative_prompt"].includes(tsOptions.field);
    return `
        <div class="ts-meta-block">
            <div class="ts-meta-row">
                <h4>${tsOptions.escapeHTML(tsOptions.title)}</h4>
                ${tsCopyButton(tsOptions.field, tsOptions.copyLabel, tsOptions.copyDescription || tsOptions.title, tsOptions)}
            </div>
            <div class="ts-prompt${tsPrompt ? " ts-prompt-field" : ""}"${tsPrompt ? ` dir="auto" tabindex="0" role="region" aria-label="${tsOptions.escapeAttribute(tsOptions.title)}"` : ""}>${tsOptions.escapeHTML(tsOptions.text)}</div>
        </div>
    `;
}

// While the asset's detail is still on its way the list payload has no prompt
// or technical data, and "No prompt metadata found." flashed on every step
// before the real text replaced it. Until then the panel says it is loading.
// Takes the already translated "nothing found" text: the localization
// check finds keys only in literal t("...") calls.
function tsResolveEmptyText(tsDeps, tsEmptyText) {
    if (tsDeps.failed) return "";
    return tsDeps.pending ? tsDeps.t("meta.loading", "Loading...") : tsEmptyText;
}

function tsGenerationParameterLabel(tsLabel, tsT) {
    if (!tsT) return tsLabel;
    switch (tsLabel.toLowerCase()) {
        case "seed": return tsT("meta.seed", "Seed");
        case "steps": return tsT("meta.param.steps", "Steps");
        case "sampler": return tsT("meta.param.sampler", "Sampler");
        case "schedule type": return tsT("meta.param.scheduler", "Schedule type");
        case "cfg scale": return tsT("meta.param.cfg", "CFG scale");
        case "denoising strength": return tsT("meta.param.denoise", "Denoising strength");
        case "guidance scale": return tsT("meta.param.guidance", "Guidance scale");
        case "size": return tsT("meta.size", "Size");
        case "width": return tsT("filter.width", "Width");
        case "height": return tsT("filter.height", "Height");
        case "model": return tsT("meta.models", "Models");
        default: return tsLabel;
    }
}

export function tsFormatGenerationParameters(tsAsset, tsOmitShownSeed = false, tsT) {
    const tsParameters = tsAsset?.metadata?.generation_parameters;
    if (!tsParameters || typeof tsParameters !== "object" || Array.isArray(tsParameters)) {
        return "";
    }
    return Object.entries(tsParameters)
        .filter(([tsKey, tsValue]) => typeof tsValue === "string" && tsValue.trim()
            && !(tsOmitShownSeed && tsKey.toLowerCase() === "seed" && tsValue === tsAsset.seed))
        .map(([tsLabel, tsValue]) => `${tsGenerationParameterLabel(tsLabel, tsT)}: ${tsValue}`)
        .join("\n");
}

export function tsModelLabels(tsAsset, tsShort = false) {
    const tsModels = (Array.isArray(tsAsset?.models) ? tsAsset.models : []).filter(Boolean);
    const tsModelNames = new Set(tsModels);
    const tsName = (tsPath) => tsShort ? String(tsPath).split(/[\\/]/).pop() : tsPath;
    const tsLoras = [];
    const tsLoraNames = new Set();
    for (const tsRow of Array.isArray(tsAsset?.metadata?.lora_strengths) ? tsAsset.metadata.lora_strengths : []) {
        if (!tsRow || !tsModelNames.has(tsRow.name)) continue;
        const tsParts = [];
        if (Number.isFinite(tsRow.model)) tsParts.push(`MODEL × ${tsRow.model}`);
        if (Number.isFinite(tsRow.clip)) tsParts.push(`CLIP × ${tsRow.clip}`);
        const tsShared = tsRow.weight ?? (tsRow.model === tsRow.clip ? tsRow.model : undefined);
        if (!tsParts.length && !Number.isFinite(tsShared)) continue;
        const tsLabel = Number.isFinite(tsShared) ? `LoRA × ${tsShared}` : `LoRA · ${tsParts.join(" · ")}`;
        tsLoraNames.add(tsRow.name);
        tsLoras.push({ path: tsRow.name, label: `${tsName(tsRow.name)} (${tsLabel})` });
    }
    // Each activation keeps its position, including A → B → A at different strengths.
    const tsResult = [];
    for (const tsPath of tsModels) {
        if (!tsLoraNames.has(tsPath)) tsResult.push({ path: tsPath, label: tsName(tsPath) });
        else if (tsPath === tsLoras[0].path) tsResult.push(...tsLoras);
    }
    return tsResult;
}

export function tsBuildImageMetaMarkup(tsAsset, tsDeps) {
    const tsPromptText = tsAsset.prompt_text || "";
    const tsNegativePromptText = tsAsset.negative_prompt_text || "";
    const tsParameters = tsFormatGenerationParameters(tsAsset, true, tsDeps.t);
    const tsParametersMarkup = tsParameters ? tsBuildPromptMetaBlock({
        title: tsAsset.metadata.generation_parameters_are_defaults
            ? tsDeps.t("meta.workflowDefaults", "Workflow defaults")
            : tsDeps.t("meta.generationParameters", "Generation parameters"),
        field: "generation_parameters",
        copyDescription: tsDeps.t("copy.parameters", "Copy generation parameters"),
        text: tsParameters,
        copyLabel: tsDeps.t("button.copy", "Copy"),
        escapeHTML: tsDeps.escapeHTML,
        escapeAttribute: tsDeps.escapeAttribute,
    }) : "";
    const tsPositivePromptMarkup = tsBuildPromptMetaBlock({
        title: tsDeps.t("meta.positivePrompt", "Positive Prompt"),
        field: "prompt",
        copyDescription: tsDeps.t("copy.positive", "Copy positive prompt"),
        text: tsPromptText,
        emptyText: tsResolveEmptyText(tsDeps, tsDeps.t("meta.noPrompt", "No prompt metadata found.")),
        copyLabel: tsDeps.t("button.copy", "Copy"),
        escapeHTML: tsDeps.escapeHTML,
        escapeAttribute: tsDeps.escapeAttribute,
    });
    const tsNegativePromptMarkup = tsNegativePromptText
        ? tsBuildPromptMetaBlock({
            title: tsDeps.t("meta.negativePrompt", "Negative Prompt"),
            field: "negative_prompt",
            copyDescription: tsDeps.t("copy.negative", "Copy negative prompt"),
            text: tsNegativePromptText,
            emptyText: "",
            copyLabel: tsDeps.t("button.copy", "Copy"),
            escapeHTML: tsDeps.escapeHTML,
            escapeAttribute: tsDeps.escapeAttribute,
        })
        : "";
    const tsSeedText = tsAsset.seed || "";
    const tsSeedMarkup = tsSeedText
        ? `
            <div class="ts-meta-block">
                <div class="ts-meta-row ts-seed-row">
                    <h4>${tsDeps.t("meta.seed", "Seed")}</h4>
                    <div class="ts-seed" dir="ltr">${tsDeps.escapeHTML(tsSeedText)}</div>
                    ${tsCopyButton("seed", tsDeps.t("button.copy", "Copy"), tsDeps.t("copy.seed", "Copy seed"), tsDeps)}
                </div>
            </div>
        `
        : "";
    const tsModels = tsModelLabels(tsAsset, true);
    const tsModelsMarkup = tsModels.length > 0
        ? `
            <div class="ts-meta-block">
                <div class="ts-meta-row">
                    <h4>${tsDeps.t("meta.models", "Models")}</h4>
                    ${tsCopyButton("models", tsDeps.t("button.copy", "Copy"), tsDeps.t("copy.models", "Copy model list"), tsDeps)}
                </div>
                <div class="ts-model-list">
                    ${tsModels.map(({ path, label }) => `<span class="ts-model-chip" title="${tsDeps.escapeAttribute(path)}">${tsDeps.escapeHTML(label)}</span>`).join("")}
                </div>
            </div>
        `
        : "";
    const tsWorkflowButtonMarkup = tsAsset.workflow_text
        ? `
            <div class="ts-meta-block">
                <div class="ts-meta-row">
                    <h4>${tsDeps.t("meta.workflow", "Workflow")}</h4>
                    ${tsCopyButton("workflow", tsDeps.t("button.copyWorkflow", "Copy Workflow"), tsDeps.t("button.copyWorkflow", "Copy Workflow"), tsDeps)}
                </div>
            </div>
        `
        : "";
    return `
        ${tsDeps.visible?.("Positive") === false ? "" : tsPositivePromptMarkup}
        ${tsDeps.visible?.("Negative") === false ? "" : tsNegativePromptMarkup}
        ${tsDeps.visible?.("Seed") === false ? "" : tsSeedMarkup}
        ${tsDeps.visible?.("Models") === false ? "" : tsModelsMarkup}
        ${tsDeps.visible?.("Parameters") === false ? "" : tsParametersMarkup}
        ${tsDeps.visible?.("Workflow") === false ? "" : tsWorkflowButtonMarkup}
    `;
}

function tsBuildTechnicalRowsMarkup(tsRows, tsDeps) {
    return `
        <div class="ts-meta-block">
            <div class="ts-meta-row">
                <h4>${tsDeps.t("meta.technical", "Technical")}</h4>
            </div>
            <div class="ts-technical-grid">
                ${tsRows.map((tsRow) => `
                    <div class="ts-technical-item">
                        <div class="ts-technical-label">${tsDeps.escapeHTML(tsRow.tsLabel)}</div>
                        <div class="ts-technical-value"><bdi>${tsDeps.escapeHTML(tsRow.tsValue)}</bdi></div>
                    </div>
                `).join("")}
            </div>
        </div>
    `;
}

function tsBuildEmptyTechnicalMarkup(tsEmptyText, tsDeps) {
    const tsText = tsResolveEmptyText(tsDeps, tsEmptyText);
    return tsText ? `<p class="ts-meta-note">${tsDeps.escapeHTML(tsText)}</p>` : "";
}

export function tsBuild3DMetaMarkup(tsAsset, tsDeps) {
    const tsTechnical = tsAsset?.technical_info || {};
    const tsFormatName = tsTechnical.format_name || String(tsAsset?.extension || "").replace(/^\./, "").toUpperCase();
    const tsSizeText = tsDeps.formatBytes(tsAsset?.size_bytes);
    const tsRows = [];
    if (tsFormatName) {
        tsRows.push({ tsLabel: tsDeps.t("meta.fileFormat", "File Format"), tsValue: tsFormatName });
    }
    if (tsSizeText) {
        tsRows.push({ tsLabel: tsDeps.t("meta.size", "Size"), tsValue: tsSizeText });
    }
    if (tsRows.length === 0) {
        return tsBuildEmptyTechnicalMarkup(tsDeps.t("meta.noTechnical", "No model metadata found."), tsDeps);
    }
    return tsBuildTechnicalRowsMarkup(tsRows, tsDeps);
}

// Images had no technical block at all, although format, resolution and size
// are in the card payload; video, audio and 3D always had one.
export function tsBuildImageTechnicalMarkup(tsAsset, tsDeps) {
    const tsRows = [];
    const tsFormatName = String(tsAsset?.extension || "").replace(/^\./, "").toUpperCase();
    if (tsFormatName) {
        tsRows.push({ tsLabel: tsDeps.t("meta.fileFormat", "File Format"), tsValue: tsFormatName });
    }
    if (Number(tsAsset?.width) > 0 && Number(tsAsset?.height) > 0) {
        tsRows.push({ tsLabel: tsDeps.t("meta.resolution", "Resolution"), tsValue: `${tsAsset.width}x${tsAsset.height}` });
    }
    const tsSizeText = tsDeps.formatBytes(tsAsset?.size_bytes);
    if (tsSizeText) {
        tsRows.push({ tsLabel: tsDeps.t("meta.size", "Size"), tsValue: tsSizeText });
    }
    return tsRows.length ? tsBuildTechnicalRowsMarkup(tsRows, tsDeps) : "";
}

export function tsBuildPromptSeedMetaMarkup(tsAsset, tsDeps) {
    return tsBuildPromptMetaBlock({
        ...tsDeps,
        title: tsDeps.t("meta.prompt", "Prompt"),
        field: "prompt",
        copyDescription: tsDeps.t("button.copyPrompt", "Copy prompt"),
        text: tsAsset.prompt_text,
        emptyText: tsResolveEmptyText(tsDeps, tsDeps.t("meta.noPrompt", "No prompt metadata found.")),
        copyLabel: tsDeps.t("button.copy", "Copy"),
    });
}

export function tsBuildTechnicalMetaMarkup(tsAsset, tsDeps, tsShowEmpty = true) {
    const tsTechnical = tsAsset?.technical_info || {};
    const tsRows = [];
    if (tsTechnical.format_name) {
        tsRows.push({ tsLabel: tsDeps.t("meta.fileFormat", "File Format"), tsValue: tsTechnical.format_name });
    }
    if (tsAsset?.type === "video" && Number(tsTechnical.width) > 0 && Number(tsTechnical.height) > 0) {
        tsRows.push({ tsLabel: tsDeps.t("meta.resolution", "Resolution"), tsValue: `${tsTechnical.width}x${tsTechnical.height}` });
    }
    if (tsAsset?.type === "video" && tsTechnical.codec_name) {
        tsRows.push({ tsLabel: tsDeps.t("meta.codec", "Codec"), tsValue: String(tsTechnical.codec_name).toUpperCase() });
    }
    if (tsAsset?.type === "audio" && tsTechnical.codec_name) {
        tsRows.push({ tsLabel: tsDeps.t("meta.codec", "Codec"), tsValue: String(tsTechnical.codec_name).toUpperCase() });
    }
    if (tsAsset?.type === "video" && Number(tsTechnical.fps) > 0) {
        const tsRoundedFPS = Math.round(Number(tsTechnical.fps) * 100) / 100;
        tsRows.push({ tsLabel: tsDeps.t("meta.fps", "FPS"), tsValue: Number.isInteger(tsRoundedFPS) ? `${tsRoundedFPS}` : `${tsRoundedFPS}` });
    }
    if (tsAsset?.type === "video" && (tsTechnical.audio_codec_name || tsAsset.audio_codec_name || tsTechnical.audio_channels || tsAsset.audio_channel_layout)) {
        const tsAudioCodec = String(tsTechnical.audio_codec_name || tsAsset.audio_codec_name || "").toUpperCase();
        const tsAudioChannels = String(tsAsset.audio_channel_layout || tsDeps.resolveChannelLayoutLabel(tsTechnical.audio_channels) || "");
        const tsAudioParts = [tsAudioCodec, tsAudioChannels].filter(Boolean);
        if (tsAudioParts.length > 0) {
            tsRows.push({ tsLabel: tsDeps.t("meta.audioTrack", "Audio Track"), tsValue: tsAudioParts.join(" / ") });
        }
    }
    if (tsAsset?.type === "audio" && (tsTechnical.channels || tsAsset.channel_layout)) {
        const tsChannelLayout = String(tsAsset.channel_layout || tsDeps.resolveChannelLayoutLabel(tsTechnical.channels) || "");
        if (tsChannelLayout) {
            tsRows.push({ tsLabel: tsDeps.t("meta.channels", "Channels"), tsValue: tsChannelLayout });
        }
    }
    if (Number(tsTechnical.duration) > 0) {
        tsRows.push({ tsLabel: tsDeps.t("meta.duration", "Duration"), tsValue: tsFormatTime(tsTechnical.duration) });
    }
    const tsBitrateText = tsFormatBitrate(tsTechnical.bit_rate);
    if (tsBitrateText) {
        tsRows.push({ tsLabel: tsDeps.t("meta.bitrate", "Bitrate"), tsValue: tsBitrateText });
    }
    if (tsRows.length === 0) {
        return tsShowEmpty ? tsBuildEmptyTechnicalMarkup(tsDeps.t("meta.noTechnical", "No ffprobe metadata found."), tsDeps) : "";
    }
    return tsBuildTechnicalRowsMarkup(tsRows, tsDeps);
}
