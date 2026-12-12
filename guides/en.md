# Artius Browser — English

[Languages](README.md) · [Screenshots](../README.md#screenshots) · [Formats and controls](reference.md)

Artius Browser is a ComfyUI sidebar for browsing images, videos, audio, 3D assets, and saved workflows. Use it to compare results, see how a file was generated, and bring it back into your graph or app.

## What you can do

| | Highlights |
| --- | --- |
| <img src="../img/features/native-comfyui.webp" width="230" alt="Matching light and dark asset sidebars beside a node graph"> | **A native ComfyUI sidebar**<br>• The panel follows ComfyUI's theme and language by default, including live switches.<br>• Colors and control shapes come from the active theme. A compact, configurable toolbar lets you keep the controls you use. |
| <img src="../img/features/large-libraries.webp" width="230" alt="A thumbnail gallery connected to a fingerprint and a database"> | **Built for large asset libraries**<br>• A local indexed catalog uses content hashing (BLAKE3 by default) and cached thumbnails. The gallery renders only the rows near the viewport and loads results in pages.<br>• Autoscan picks up known output files after each generation while the rest of the queue keeps running. Search filenames, prompts, and model names. |
| <img src="../img/features/video-hover.webp" width="230" alt="A pointer activates a muted video preview in the gallery"> | **Preview video without leaving the gallery**<br>• Hover to play a muted preview. For formats such as ProRes MOV, FFmpeg can generate a short, cached copy. The thumbnail stays in place until a frame is ready.<br>• Save the first or last frame from the thumbnail menu, or any frame from Lightbox, directly into your output library. |
| <img src="../img/features/video-compare.webp" width="230" alt="Two grades of the same video shot separated by a wipe above a shared timeline"> | **Compare videos frame by frame**<br>• Play two clips **side by side** or drag the **wipe** to reveal one over the other. Compare three or four clips in a grid.<br>• Play, seek, and step through frames together. Zoom with the wheel and pan with the middle mouse button to inspect the same area in every clip.<br>• Compare images with a wipe or grid, and inspect them at actual pixel size. |
| <img src="../img/features/reuse-results.webp" width="230" alt="An asset and its embedded metadata flow into a node input"> | **Reuse files, prompts, and workflows**<br>• Drag assets onto native loaders, onto the graph in Nodes 2.0, or into compatible App Mode inputs.<br>• Read embedded prompts and available generation parameters in Lightbox, including the primary seed and applied LoRAs when the executed graph identifies them. Copy the prompt or embedded workflow.<br>• Open saved workflows or switch to tabs already open in ComfyUI. Workflows without a preview get a cached procedural cover. |

<details>
<summary>Feature details</summary>

- **Find files.** Browse Input, Output, or additional folders. Switch between flat and tree views, choose whether to include subfolders, sort by modification date, or show filenames under thumbnails. **Name and text** also searches prompts and model names. Autoscan picks up known output files after each generation while the rest of the queue continues.
- **Compare results.** Select two images for a wipe or three to four for a grid. Two videos can play side by side or with a wipe. Three or four videos use a grid. Playback and frame controls are shared. Use the wheel to zoom and drag with the middle button to pan together.
- **Preview media and save frames.** Hover over a compatible video to preview it without sound. Save the first or last frame from its thumbnail menu or choose a frame in Lightbox. The PNG is saved under `Images/Extracted-Frames` inside the ComfyUI output directory. Audio has waveform previews, and 3D files open in ComfyUI’s viewer.
- **Read generation metadata.** The positive and negative prompts appear first in Lightbox. The browser reads ComfyUI metadata and compatible alternatives such as AUTOMATIC1111. When it can identify the executed generation path, it shows the primary sampler seed and active models, including LoRAs in application order with recorded strengths. Copy the available prompts, parameters, or embedded workflow.
- **Reuse and organize files.** Drag files onto compatible loaders or the graph in Nodes 2.0, or onto compatible inputs in App Mode. Favorite files from the gallery or Lightbox, download a selection, export prompts as text or ZIP, and copy full paths. Confirm deletion to send eligible files to the system trash.
- **Open workflows.** Browse the current profile’s saved workflows and sort them by folder category. Select **Opened** to find workflows already open in ComfyUI. Click a card to open it or switch to its tab. A workflow without a preview gets a cached procedural cover.
- **Customize the sidebar.** The theme and language follow ComfyUI by default. Override them in Artius Browser settings, choose an accent color, and select which toolbar controls appear. Assign **Open Artius Browser** a shortcut in ComfyUI’s keybinding settings.

</details>

## Install and open

Search for **Timesaver Artius Browser** in ComfyUI Manager or use the manual installation commands in the [project README](../README.md#install). Restart ComfyUI, reload the page, and select **Browser** in the sidebar. FFmpeg and ffprobe add media metadata, waveforms, and conversion. Video frames can also be saved without FFmpeg when the browser can decode the file.

## If a file is missing

Check Autoscan, the selected folder and active filters, then choose **Refresh file list**. Look for an unreadable-folder warning if files are still missing. See [troubleshooting and diagnostics](reference.md#troubleshooting) if the problem persists.
