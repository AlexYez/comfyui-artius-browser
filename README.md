# Artius Browser for ComfyUI

Browse images, videos, audio, 3D assets, and saved workflows in the ComfyUI sidebar. Compare generations, recover the settings behind a result, and drag files straight into your graph or app.

**Guides** · [English](guides/en.md) · [简体中文](guides/zh.md) · [繁體中文](guides/zh-TW.md) · [Русский](guides/ru.md) · [日本語](guides/ja.md) · [한국어](guides/ko.md) · [Français](guides/fr.md) · [Español](guides/es.md) · [العربية](guides/ar.md) · [Türkçe](guides/tr.md) · [Português (Brasil)](guides/pt.md) · [فارسی](guides/fa.md) · [עברית](guides/he.md) · [Italiano](guides/it.md) · [Deutsch](guides/de.md)

## What you can do

- **Find and organize files.** Browse Input, Output, or additional folders. Use flat or tree view, include or exclude subfolders, sort by modification date, and show filenames under thumbnails. Switch from **Filename** to **Name and text** to also search prompts and model names. Autoscan picks up known output files as each generation finishes, even while the queue is running.
- **Compare images and videos.** Inspect images at actual size, compare two with a wipe, or use a grid for three or four. Compare two videos side by side or with a wipe, and three or four in a grid. Video comparison shares playback and frame controls. Use the wheel to zoom and the middle button to pan together.
- **Preview media and save video frames.** Hover over a compatible video to preview it without sound. Save the first or last frame from its thumbnail menu or pick any frame in Lightbox. The PNG goes in `Images/Extracted-Frames` inside ComfyUI's output directory. Audio has waveform previews, and 3D models open in ComfyUI's native viewer.
- **Read generation metadata.** Lightbox puts the positive and negative prompts first. It reads ComfyUI metadata and compatible alternatives, including AUTOMATIC1111. When the saved output can be traced through the executed graph, it shows the primary sampler seed and the active models, starting with the base model, LoRAs in application order with recorded strengths, and any separate VAE. Copy the available prompts, parameters, or embedded workflow.
- **Work with files directly.** Favorite files from the gallery or Lightbox, download selections, export prompts as text or ZIP, and copy full paths on the ComfyUI host. Deletion asks for confirmation and moves eligible files to the system trash. Drag media to the graph, existing loaders in Nodes 2.0, or compatible inputs in App Mode.
- **Manage saved workflows.** Browse the current ComfyUI profile's workflows, sort them by folder category, or filter to **Opened** to find workflows already open in ComfyUI. Click one to open or activate its tab. Workflows without a preview get a cached procedural cover.
- **Make it fit your workspace.** The theme and language follow ComfyUI by default. Artius Browser settings let you override either, choose an accent color, and select which toolbar controls appear. Assign **Open Artius Browser** a shortcut in ComfyUI's keybinding settings.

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
