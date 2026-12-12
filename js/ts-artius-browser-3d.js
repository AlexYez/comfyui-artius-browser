import { tsFetch3DViewerSupport } from "./ts-artius-browser-api.js";

let ts3DViewerFactoryPromise = null;

function tsResolve3DViewerClass(tsModule) {
    return [tsModule?.Load3d, tsModule?.default?.Load3d, tsModule?.n]
        .find((tsExport) => typeof tsExport === "function" && tsExport.prototype) || null;
}

export function tsResolve3DViewerFileExtension(tsViewerURL) {
    try {
        const tsURL = new URL(tsViewerURL, window.location.origin);
        const tsFilename = tsURL.searchParams.get("filename") || "";
        const tsExtension = tsFilename.split(".").pop()?.trim().toLowerCase() || "";
        return tsExtension || null;
    } catch {
        return null;
    }
}

export function tsResolveLoadedObject3D(tsLoaded) {
    // What loadModelInternal resolves to is ComfyUI-version dependent:
    //   - older frontends return the Object3D directly,
    //   - current ones return a wrapper { object, capabilities, adapter },
    //   - some loaders return the raw GLTF result, whose scene is the Object3D.
    // setupModel() requires a real Object3D; handing it the wrapper throws
    // ("e.traverse is not a function") AND leaves currentModel pointing at the
    // wrapper, so the later captureThumbnail fails too and no 3D thumbnail is
    // ever produced. Unwrap defensively instead of assuming one shape.
    const tsPick = (tsValue) => (tsValue && typeof tsValue.traverse === "function" ? tsValue : null);
    return tsPick(tsLoaded) || tsPick(tsLoaded?.object) || tsPick(tsLoaded?.scene) || null;
}

async function tsWaitAnimationFrames(tsCount = 2) {
    for (let tsIndex = 0; tsIndex < tsCount; tsIndex += 1) {
        await new Promise((tsResolve) => window.requestAnimationFrame(() => tsResolve()));
    }
}

function tsResolveNative3DFactory(tsFactoryModule, tsHostModule) {
    // ComfyUI splits the viewport factory and host services into separate
    // chunks. The small public factory chunk has a named export; its bundled
    // implementation exports the factory as t in ComfyUI frontend 1.61.
    const tsFactory = tsFactoryModule.createLoad3d || tsFactoryModule.t;
    const tsHost = Object.values(tsHostModule).find((tsValue) => typeof tsValue?.fetchApi === "function"
        && typeof tsValue.getPLYEngine === "function" && typeof tsValue.resolveImageURL === "function");
    if (typeof tsFactory !== "function" || !tsHost) return null;
    return (tsContainer, tsOptions) => {
        const tsController = tsFactory(tsContainer, tsHost, tsOptions);
        return {
            tsController,
            tsLoadModel: async (tsURL) => await tsController.loadModel(tsURL) === "loaded",
        };
    };
}

async function tsLoadLegacy3DModel(tsController, tsURL, tsExtension) {
    tsController.cameraManager?.reset?.();
    tsController.controlsManager?.reset?.();
    tsController.modelManager?.clearModel?.();
    tsController.animationManager?.dispose?.();

    const tsLoaded = await tsController.loaderManager?.loadModelInternal?.(tsURL, tsExtension);
    let tsModel = tsResolveLoadedObject3D(tsLoaded);
    if (!tsModel) {
        await tsController.loaderManager?.whenLoadIdle?.();
        tsModel = tsController.modelManager?.currentModel;
    }
    if (!tsModel) return false;
    if (tsController.modelManager?.currentModel !== tsModel) {
        await tsController.modelManager?.setupModel?.(tsModel);
    }
    if (tsController.modelManager?.currentModel) {
        tsController.animationManager?.setupModelAnimations?.(
            tsController.modelManager.currentModel,
            tsController.modelManager.originalModel,
        );
    }
    return true;
}

export async function tsLoad3DViewerFactory() {
    if (ts3DViewerFactoryPromise) return ts3DViewerFactoryPromise;
    const tsImport = (tsURL) => import(new URL(tsURL, window.location.origin).href);
    ts3DViewerFactoryPromise = (async () => {
        const tsSupport = await tsFetch3DViewerSupport();
        if (!tsSupport?.available) return null;

        if (tsSupport.factory_module_url && tsSupport.host_module_url) {
            const [tsFactoryModule, tsHostModule] = await Promise.all([
                tsImport(tsSupport.factory_module_url),
                tsImport(tsSupport.host_module_url),
            ]);
            const tsFactory = tsResolveNative3DFactory(tsFactoryModule, tsHostModule);
            if (tsFactory) return tsFactory;
        }

        const tsModuleURLs = new Set([tsSupport.load3d_module_url, tsSupport.viewer_module_url, tsSupport.module_url]);
        for (const tsURL of tsModuleURLs) {
            if (!tsURL) continue;
            const tsClass = tsResolve3DViewerClass(await tsImport(tsURL));
            if (tsClass) {
                return (tsContainer, tsOptions) => {
                    const tsController = new tsClass(tsContainer, tsOptions);
                    return { tsController, tsLoadModel: (tsPath, tsExtension) => tsLoadLegacy3DModel(tsController, tsPath, tsExtension) };
                };
            }
        }
        return null;
    })().catch((tsError) => {
        ts3DViewerFactoryPromise = null;
        throw tsError;
    });
    return ts3DViewerFactoryPromise;
}

export async function tsCapture3DThumbnail(tsViewerURL, tsOptions = {}) {
    const tsCreateViewer = await tsLoad3DViewerFactory();
    const tsExtension = tsResolve3DViewerFileExtension(tsViewerURL || "");
    if (!tsCreateViewer || !tsViewerURL || !tsExtension) {
        return null;
    }
    const tsWidth = Math.max(128, Math.min(1024, Number(tsOptions.width) || 320));
    const tsHeight = Math.max(128, Math.min(1024, Number(tsOptions.height) || 320));
    const tsWarmFrames = Math.max(1, Math.min(8, Number(tsOptions.warmFrames) || 2));
    const tsHost = document.createElement("div");
    Object.assign(tsHost.style, {
        position: "fixed",
        left: "-10000px",
        top: "-10000px",
        width: `${tsWidth}px`,
        height: `${tsHeight}px`,
        opacity: "0",
        pointerEvents: "none",
        overflow: "hidden",
    });
    document.body.append(tsHost);
    let tsViewerController = null;
    try {
        const tsViewer = tsCreateViewer(tsHost, { width: tsWidth, height: tsHeight, isViewerMode: true });
        tsViewerController = tsViewer.tsController;
        if (!await tsViewer.tsLoadModel(tsViewerURL, tsExtension)) return null;
        tsViewerController.handleResize?.();
        await tsWaitAnimationFrames(tsWarmFrames);
        const tsThumbnail = await tsViewerController.captureThumbnail?.(tsWidth, tsHeight);
        if (typeof tsThumbnail === "string" && tsThumbnail) {
            return tsThumbnail;
        }
        if (tsThumbnail && typeof tsThumbnail.scene === "string" && tsThumbnail.scene) {
            return tsThumbnail.scene;
        }
        return null;
    } finally {
        try {
            tsViewerController?.remove?.();
        } catch {
            // no-op: fall through to the context-loss fallback below
        }
        try {
            // Safety net: if remove() is missing or threw mid-dispose, the
            // WebGL context would outlive this capture and accumulate across
            // sweeps until the renderer crashes. Force-lose any context left
            // on the host's canvases; loseContext on an already-lost context
            // is a no-op.
            for (const tsCanvas of tsHost.querySelectorAll("canvas")) {
                const tsContext = tsCanvas.getContext("webgl2") || tsCanvas.getContext("webgl");
                tsContext?.getExtension?.("WEBGL_lose_context")?.loseContext?.();
            }
        } catch {
            // no-op
        }
        tsHost.remove();
    }
}
