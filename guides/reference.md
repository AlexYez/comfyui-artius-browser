# Formats, controls, and troubleshooting

[Guides by language](README.md) · [Project overview](../README.md) · [Release history](../CHANGELOG.md)

## Supported files

| Type | Extensions |
| --- | --- |
| Images | `.png`, `.jpg`, `.jpeg`, `.webp`, `.avif`, `.tif`, `.tiff`, `.exr` |
| Video | `.mp4`, `.mov`, `.webm`, `.prores`, `.mkv`, `.avi`, `.m4v` |
| Audio | `.mp3`, `.wav`, `.flac`, `.opus`, `.ogg` |
| 3D models | `.glb`, `.obj` |
| Saved workflows | `.json` from the active ComfyUI profile |

The installed browser and FFmpeg determine which media can be previewed or played. FFmpeg and ffprobe on the ComfyUI host enable richer media metadata, waveforms, and conversion for files the browser cannot display directly. For browser-decodable videos, frame capture can also work without FFmpeg. A saved frame is written to `Images/Extracted-Frames` inside the configured output directory. For example, the first frame of `clip.mp4` is saved as `clip_frame_000000.png`. Repeated saves get a counter.

On hover, the gallery can use a short muted copy when the original video cannot play in the browser. The copy is generated on demand and cached. The thumbnail stays visible until a frame is ready, including when a compatible preview is unavailable.

## Controls

| Where | Control | Action |
| --- | --- | --- |
| Asset grid | Arrow keys, Enter | Move through the grid, open the selected item |
| Lightbox | Esc, Left/Right | Close, go to the previous or next item |
| Single video | Up/Down, Home/End | Step one frame, jump to the first or last frame |
| Video comparison | Left/Right, Home/End | Step frames together, jump to the first or last frames |
| Video comparison | Mouse wheel, middle-button drag | Zoom and pan the clips together |
| Lightbox | Delete | Ask before moving an eligible item to the system trash |
| ComfyUI keybindings | **Open Artius Browser** | Assign a shortcut for opening the sidebar |

The gallery and Lightbox share the same Favorites. Copy actions appear when the underlying data is available. The file selection can be downloaded as a ZIP or used for a batch prompt export. The browser tries a clipboard fallback if the standard clipboard API is unavailable, including in HTTP setups.

Thumbnail actions use a text-page icon for copying prompts, connected nodes for copying workflows, a down arrow for downloading, and a trash can for moving files to the system trash. With a narrow sidebar, view options such as sort order and thumbnail size are under **View**.

The ComfyUI graph can accept files onto compatible native loaders or onto the canvas to create loaders. App Mode accepts files on compatible exposed inputs. The [integration contract](../INTEGRATION.md) describes how other extensions can provide loaders.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| A generated file is missing | Check Autoscan, the selected root, folder, and active filters. Use **Refresh file list**. If the browser reports unreadable folders, check access to those paths. |
| A workflow is missing | Check the active ComfyUI profile and the **Opened** filter. **Opened** depends on the ComfyUI version exposing its workflow tabs. |
| Video or audio details are missing | Check that both `ffmpeg` and `ffprobe` are on the PATH of the process that runs ComfyUI, then restart ComfyUI. |
| The prompt or seed is missing | Check whether the file contains readable generation metadata. The details panel labels values read from a saved workflow as workflow defaults. |
| The update badge differs from Manager | The browser checks the version on GitHub first and falls back to Comfy Registry. The badge links to the repository. |

<a id="reset"></a>

## Rebuild the index and preview cache

Choose **Rebuild Cache** from the panel menu. It regenerates the index and generated previews and preserves configuration and favorites. The storage folder is `.ts_artius_browser` inside the configured ComfyUI output directory. It contains `db.sqlite`, `config.json`, and the `cache/` directory. Deleting the entire storage folder also removes the configuration and favorites stored there. Back it up first if you need that data. [Storage paths](../tsab/ts_storage.py) · [Index reset](../tsab/ts_db_schema.py)

## Diagnostics

For a repeatable issue, collect the ComfyUI terminal log, steps to reproduce, and the version response from `GET /asset_browser/version` on your ComfyUI server. The response includes `diagnostics.client_errors`, `diagnostics.tools`, and `diagnostics.memory`. The current browser tab's recent errors are also available from `window.tsArtiusBrowser.getRecentErrors()` in the developer console. [Diagnostics implementation](../tsab/ts_runtime.py) · [Report an issue](https://github.com/AlexYez/comfyui-artius-browser/issues)
