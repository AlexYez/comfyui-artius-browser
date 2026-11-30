// Shipped ComfyUI locale IDs. Keep region variants distinct on case-sensitive hosts.
export const tsSupportedLocales = Object.freeze([
    "en", "zh", "zh-TW", "ru", "ja", "ko", "fr", "es", "ar", "tr", "pt-BR", "fa", "he", "it",
]);

const tsLocalesByTag = new Map(tsSupportedLocales.map((code) => [code.toLowerCase(), code]));

export function tsNormalizeLocale(tsValue) {
    const tsTag = typeof tsValue === "string" ? tsValue.trim().toLowerCase().replaceAll("_", "-") : "";
    if (tsLocalesByTag.has(tsTag)) return tsLocalesByTag.get(tsTag);
    const [tsLanguage, tsVariant, tsRegion] = tsTag.split("-");
    if (tsLanguage === "zh" && tsVariant !== "hans") {
        if (tsVariant === "hant" || ["tw", "hk", "mo"].includes(tsRegion || tsVariant)) return "zh-TW";
    }
    if (tsLanguage === "pt") return "pt-BR";
    return tsLocalesByTag.get(tsLanguage);
}

export function tsApplyLocaleAttributes(tsElement, tsCode) {
    tsElement.lang = tsCode || "en";
    tsElement.dir = ["ar", "fa", "he"].includes(tsCode) ? "rtl" : "ltr";
}

export function tsLocalizeRoot(tsId, tsLabel, tsT) {
    if (tsId === "input") return tsT("root.input", "Input");
    if (tsId === "output") return tsT("root.output", "Output");
    return tsLabel;
}
