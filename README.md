# Artius Browser for ComfyUI

Artius Browser brings your images, videos, audio, 3D assets, and saved workflows into one native ComfyUI sidebar. Find a result in a large library, compare two generations frame by frame, and drop the one you want straight into your graph or app.

**Guides** · [English](guides/en.md) · [简体中文](guides/zh.md) · [繁體中文](guides/zh-TW.md) · [Русский](guides/ru.md) · [日本語](guides/ja.md) · [한국어](guides/ko.md) · [Français](guides/fr.md) · [Español](guides/es.md) · [العربية](guides/ar.md) · [Türkçe](guides/tr.md) · [Português (Brasil)](guides/pt.md) · [فارسی](guides/fa.md) · [עברית](guides/he.md) · [Italiano](guides/it.md) · [Deutsch](guides/de.md)

## What you can do

| | Highlights |
| --- | --- |
| <img src="img/features/native-comfyui.webp" width="230" alt="Matching light and dark asset sidebars beside a node graph"> | **A native ComfyUI sidebar**<br>• The panel follows ComfyUI's theme and language by default, including live switches.<br>• Colors and control shapes come from the active theme. A compact, configurable toolbar lets you keep the controls you use. |
| <img src="img/features/large-libraries.webp" width="230" alt="A thumbnail gallery connected to a fingerprint and a database"> | **Built for large asset libraries**<br>• A local indexed catalog uses content hashing (BLAKE3 by default) and cached thumbnails. The gallery renders only the rows near the viewport and loads results in pages.<br>• Autoscan picks up known output files after each generation while the rest of the queue keeps running. Search filenames, prompts, and model names. |
| <img src="img/features/video-hover.webp" width="230" alt="A pointer activates a muted video preview in the gallery"> | **Preview video without leaving the gallery**<br>• Hover to play a muted preview. For formats such as ProRes MOV, FFmpeg can generate a short, cached copy. The thumbnail stays in place until a frame is ready.<br>• Save the first or last frame from the thumbnail menu, or any frame from Lightbox, directly into your output library. |
| <img src="img/features/video-compare.webp" width="230" alt="Two grades of the same video shot separated by a wipe above a shared timeline"> | **Compare videos frame by frame**<br>• Play two clips **side by side** or drag the **wipe** to reveal one over the other. Compare three or four clips in a grid.<br>• Play, seek, and step through frames together. Zoom with the wheel and pan with the middle mouse button to inspect the same area in every clip.<br>• Compare images with a wipe or grid, and inspect them at actual pixel size. |
| <img src="img/features/reuse-results.webp" width="230" alt="An asset and its embedded metadata flow into a node input"> | **Reuse files, prompts, and workflows**<br>• Drag assets onto native loaders, onto the graph in Nodes 2.0, or into compatible App Mode inputs.<br>• Read embedded prompts and available generation parameters in Lightbox, including the primary seed and applied LoRAs when the executed graph identifies them. Copy the prompt or embedded workflow.<br>• Open saved workflows or switch to tabs already open in ComfyUI. Workflows without a preview get a cached procedural cover. |

[See supported formats, controls, and library actions](guides/reference.md) for audio waveforms, 3D previews, favorites, export, and trash.

## Screenshots

| Dark theme | Light theme |
| --- | --- |
| [![Asset gallery beside the ComfyUI graph in dark mode](img/screenshots/assets-dark.png)](img/screenshots/assets-dark.png) | [![Asset gallery beside the ComfyUI graph in light mode](img/screenshots/assets-light.png)](img/screenshots/assets-light.png) |

| Image comparison with a wipe | Side-by-side video comparison |
| --- | --- |
| [![Two images separated by a draggable divider in full-screen comparison](img/screenshots/image-wipe.png)](img/screenshots/image-wipe.png) | [![Two video previews with shared playback and frame controls](img/screenshots/video-side-by-side.png)](img/screenshots/video-side-by-side.png) |

## Install

Search for **Timesaver Artius Browser** in ComfyUI Manager. To install manually from the directory that contains ComfyUI, run the following commands.

```bash
git clone https://github.com/AlexYez/comfyui-artius-browser ComfyUI/custom_nodes/comfyui-artius-browser
python -m pip install -r ComfyUI/custom_nodes/comfyui-artius-browser/requirements.txt
```

Use the Python environment that runs ComfyUI. Restart ComfyUI, reload the page, then open **Browser** in the sidebar. For richer video and audio metadata, waveform previews, and media conversion, install FFmpeg and ffprobe on the ComfyUI host. See [formats and troubleshooting](guides/reference.md).

## Project links

- [Guides by language](guides/README.md) and [formats, controls, and troubleshooting](guides/reference.md)
- [Release history](CHANGELOG.md) and [integration API](INTEGRATION.md)
- [Python backend](tsab/), [frontend modules](js/), and [GitHub Actions](.github/workflows/). ComfyUI serves the JavaScript directly. CI checks the backend and browser on Linux and macOS.
- Maintainer checkout: start with local `AGENTS.md` for the development setup, tests, and release process. The full local check is `python scripts/check_release.py`.

## License

Artius Browser is available under the [PolyForm Noncommercial License 1.0.0](LICENSE.txt). It can be used, modified, and distributed for noncommercial projects under the license terms. Commercial use outside those terms requires a separate license from Timesaver.
