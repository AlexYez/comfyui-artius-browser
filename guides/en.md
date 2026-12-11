# Artius Browser — English

[Languages](README.md) · [Screenshots](../README.md#screenshots) · [Formats and controls](reference.md)

Artius Browser is a ComfyUI sidebar for browsing images, videos, audio, 3D assets, and saved workflows. Use it to compare results, see how a file was generated, and bring it back into your graph or app.

## What you can do

- **Find files.** Browse Input, Output, or additional folders. Switch between flat and tree views, choose whether to include subfolders, sort by modification date, or show filenames under thumbnails. **Name and text** also searches prompts and model names. Autoscan picks up known output files after each generation while the rest of the queue continues.
- **Compare results.** Select two images for a wipe or three to four for a grid. Two videos can play side by side or with a wipe. Three or four videos use a grid. Playback and frame controls are shared. Use the wheel to zoom and drag with the middle button to pan together.
- **Preview media and save frames.** Hover over a compatible video to preview it without sound. Save the first or last frame from its thumbnail menu or choose a frame in Lightbox. The PNG is saved under `Images/Extracted-Frames` inside the ComfyUI output directory. Audio has waveform previews, and 3D files open in ComfyUI’s viewer.
- **Read generation metadata.** The positive and negative prompts appear first in Lightbox. The browser reads ComfyUI metadata and compatible alternatives such as AUTOMATIC1111. When it can identify the executed generation path, it shows the primary sampler seed and active models, including LoRAs in application order with recorded strengths. Copy the available prompts, parameters, or embedded workflow.
- **Reuse and organize files.** Drag files onto compatible loaders or the graph in Nodes 2.0, or onto compatible inputs in App Mode. Favorite files from the gallery or Lightbox, download a selection, export prompts as text or ZIP, and copy full paths. Confirm deletion to send eligible files to the system trash.
- **Open workflows.** Browse the current profile’s saved workflows and sort them by folder category. Select **Opened** to find workflows already open in ComfyUI. Click a card to open it or switch to its tab. A workflow without a preview gets a cached procedural cover.
- **Customize the sidebar.** The theme and language follow ComfyUI by default. Override them in Artius Browser settings, choose an accent color, and select which toolbar controls appear. Assign **Open Artius Browser** a shortcut in ComfyUI’s keybinding settings.

## Install and open

Search for **Timesaver Artius Browser** in ComfyUI Manager or use the manual installation commands in the [project README](../README.md#install). Restart ComfyUI, reload the page, and select **Browser** in the sidebar. FFmpeg and ffprobe add media metadata, waveforms, and conversion. Video frames can also be saved without FFmpeg when the browser can decode the file.

## If a file is missing

Check Autoscan, the selected folder and active filters, then choose **Refresh file list**. Look for an unreadable-folder warning if files are still missing. See [troubleshooting and diagnostics](reference.md#troubleshooting) if the problem persists.
