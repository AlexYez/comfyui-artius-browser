# Changelog

Release history for **Timesaver Artius Browser**. Entries follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

[Archive and version index](changelog/README.md) · [Project entry](README.md)

## [1.20.30] - 2026-12-19

### Fixed

- Full scans remove cards for disabled or removed folders while keeping files from temporarily unavailable drives and incomplete scans in the index.
- Indexing and on-demand processing check for concurrent changes before writing asset data.
- Closing the panel or rebuilding the cache clears pending 3D captures. Late results cannot attach to a different file after a rebuild.
- Workflow deletion keeps the card visible if the JSON file could not be moved to the trash and warns about any preview files left behind.
- Preview files are replaced atomically to prevent interrupted writes from leaving incomplete thumbnails.
- Invalid control characters in search requests no longer cause server errors.
- The interface retries a translation download after a temporary failure.

## [1.20.29] - 2026-12-18

### Added

- 64 new ComfyUI preferences in 14 languages cover appearance, gallery cards, playback, Lightbox, comparison, startup behavior and preloading.
- Lightbox can remember its details panel, and the gallery can restore your scroll position. Existing volume and loop preferences transfer to your ComfyUI profile when available.
- The browser keeps a backup of the previous configuration before writing a migrated file.

### Changed

- Moving files and workflows to the system trash skips confirmation by default. An explicitly saved choice still takes precedence.

## [1.20.28] - 2026-12-12

### Added

- ComfyUI settings now let you turn off confirmation before moving assets and workflows to the system trash. Confirmation is enabled by default.

### Changed

- The gallery reuses card markup during scrolling and prioritizes visible previews. Lightbox cancels obsolete metadata requests and keeps navigation responsive while the next page loads.
- Empty results offer to clear filters while keeping the search text. Narrow panels have a more compact filter layout, with clearer labels across all 14 languages.
- Image comparisons distinguish matching filenames by folder. Video range controls use icons for the start and end markers.

### Fixed

- Holding Delete in Lightbox no longer moves successive files to the trash. Deletion is blocked while the displayed file changes.
- Enter and the Compare button use the same selection order, including when more than four files are selected.

## [1.20.27] - 2026-12-12

### Added

- In Lightbox, mark a playback range with `[` and `]` for a single video or a comparison. The Clips menu can reorder or remove videos while keeping the playback position. Shared filenames are distinguished by their folders.
- Comparison selections can span multiple searches. Bulk file actions apply only to the visible selection.
- Filter video and audio by duration in seconds, including fractional values. Open an asset's folder directly in Artius Browser from its context menu.

### Fixed

- A short clip can finish while the rest of the comparison keeps playing. Clips with nonzero starting timestamps are synchronized relative to their first frame.
- Modification-time sorting preserves nanosecond precision across pages so files are no longer skipped.
- Gallery drops reach custom graph handlers in both the classic canvas and Nodes 2.0.
- 3D thumbnails and the Lightbox viewer support ComfyUI frontend 1.61.13. Compatibility with the older 1.49.2 frontend was verified.

## [1.20.26] - 2026-12-11

### Changed

- Starting with 1.20.26, Artius Browser uses the [PolyForm Noncommercial License 1.0.0](LICENSE.txt). Earlier releases retain their MIT license terms.

## [1.20.25] - 2026-12-11

### Fixed

- Video thumbnails now fall back to a short, muted, cached preview for files the browser cannot play directly, including ProRes MOVs. The thumbnail stays visible until a video frame is ready and remains visible if playback fails.
- Buttons and input fields across the sidebar, Lightbox, and confirmation dialogs use the same corner radius from the ComfyUI theme.

## [1.20.24] - 2026-12-11

### Added

- Lightbox can add the current file to Favorites. The gallery star reflects the same setting.
- The asset view can show filenames below thumbnails and sort by modification time. In the folder tree, turn off Include subfolders to show only files directly in the selected folder.
- Open Artius Browser is available in ComfyUI's keybinding settings. Assign a shortcut there to open the sidebar from the canvas.

### Changed

- The sidebar header uses less vertical space. Autoscan and Refresh file list share the search row when space allows. The search field and its scope button use the same theme radius.
- Control shapes follow the ComfyUI theme. Use `--ts-control-radius` and `--ts-card-radius` in `user.css` to override the defaults.
- Moving files to the system trash asks for confirmation, including single files and the Lightbox Delete shortcut. An incomplete scan lists unavailable folders and warns that some cards may be out of date.
- The README links directly to the refreshed Spanish guide. GitHub Actions checks Chromium and WebKit on macOS, and Chromium and Firefox on Ubuntu. Both platforms also run the library and FFmpeg checks.

### Fixed

- Copying prompts, workflows and file paths over plain HTTP tries a clipboard fallback when the browser's Clipboard API is unavailable or rejects the request.
- Video details also read generation data from structured container comments. When the saved output can be traced through the embedded graph, the viewer uses its prompt and primary sampler seed and skips unrelated node text.

## [1.20.23] - 2026-12-11

### Changed

- The empty library explains where files come from and offers a clearly labeled refresh action. The Workflows tab explains what a saved workflow is.
- When a filename search finds nothing, it can also look in prompts and model names while keeping the current folder and filters. The Opened view can show matches from all folders while keeping the search and Opened filter.
- On narrow sidebars, Compare and Download stay within reach, with the remaining selection actions under a single menu. A hint beside Compare explains which files to select, and the trash action shows how many files can be moved to the trash.
- Lightbox shows the destination folder after saving a video frame. Prompt download shows a retry action when the file details cannot be read.

### Fixed

- Video comparison keeps the same area in view when switching between side-by-side and wipe at higher zoom. Click the zoom percentage to fit the media to the window.

## [1.20.22] - 2026-12-09

### Added

- Video comparison zooms around the mouse pointer with the wheel and pans all clips together with a middle-button drag. Both side-by-side and wipe layouts support these gestures, and switching layouts preserves the zoom and playback position.

## [1.20.21] - 2026-12-09

### Fixed

- Dragging an image from the gallery onto an existing `LoadImage` fills that node in Nodes 2.0. Video, audio, 3D models, and mixed selections also work on the Nodes 2.0 graph.

## [1.20.20] - 2026-12-09

### Added

- Export an asset's positive prompt as a UTF-8 text file, or export the prompts from a selection in one ZIP archive.
- Copy file paths as spelled on the ComfyUI host from the gallery or Lightbox. A selection copies one path per line.

### Fixed

- Copying selected prompt text in Lightbox keeps ComfyUI's graph clipboard handler from replacing it.

## [1.20.19] - 2026-12-09

### Fixed

- Artius Browser stays available in the ComfyUI sidebar in App Mode. Dropping images, video, audio or 3D models fills the app's exposed compatible inputs. Mixed selections fill matching inputs, and incompatible drops leave the input unchanged.

## [1.20.18] - 2026-12-09

### Fixed

- Scan progress shows a file count during discovery and adds the total once it is known.
- Saving a video frame returns promptly when a full scan is running. The saved frame can be picked up by a later scan.
- Fresh display proxies survive concurrent cache cleanup, and placeholder PNGs become available only after encoding finishes.
- Autoscan and Favorites settings use consistent boolean parsing. Metadata extraction uses the same rules during scans and on-demand refreshes.
- Verbose diagnostics retain failure messages, asset IDs are validated consistently, and Lightbox translations are rendered as text.

### Changed

- The release workflow checks JavaScript in subdirectories, and pull request CI checks backend code with Pyflakes.

## [1.20.17] - 2026-12-04

### Added

- Workflows can be sorted by category, grouping folders with their subfolders and keeping root-level workflows last. The selected order is saved with the Workflows settings.

## [1.20.16] - 2026-12-03

### Fixed

- Procedural workflow covers fill their rounded cards without side gaps, a second border, or clipped titles. Existing cached covers use the same layout.

## [1.20.15] - 2026-12-03

### Added

- Workflows without a custom preview get a procedural SVG cover with a category palette. Covers are saved by filename in the browser and reused after a page reload.
- The Opened filter shows workflows currently open in ComfyUI tabs. Clicking a card opens its workflow or switches to its existing tab and preserves unsaved edits.

## [1.20.14] - 2026-12-01

### Added

- The Artius Browser section in ComfyUI settings offers light and dark appearance, a language override, six accent presets, and a custom color. The default follows ComfyUI.
- Choose which toolbar controls are visible. Appearance and toolbar preferences are saved in the ComfyUI user profile so they survive extension updates.
- Video thumbnails play silently on hover when the browser supports the original video. Playback stops on leave, and other cards keep their still previews.

### Fixed

- File-type filters stay highlighted under the pointer as soon as they are selected.
- A second single click clears a lone selection. Double-click still opens the lightbox.
- The image and video comparison wipe handles show a two-way arrow.

## [1.20.13] - 2026-11-30

### Changed

- Right-clicking a card outside the selection keeps the selection and opens actions for that file. Group deletion states how many files it will move to the trash.
- Image and video comparison abbreviate long filenames in the middle so their distinguishing suffixes stay visible. In video wipe mode, both labels remain visible as the divider moves.

### Fixed

- If the next page fails to load, the gallery keeps its loaded cards and offers a retry from the same position.
- Autoscan preserves the scroll position and selection in deep galleries. When the newly indexed files are in the first page of a newest-first gallery, the refresh can reuse the loaded cards below it.
- After deleting the focused file, keyboard focus moves to the next surviving card, or the previous one at the end of the gallery.

## [1.20.12] - 2026-11-30

### Changed

- The sidebar and lightbox follow the active ComfyUI palette, including custom palettes, and update in place across all 14 ComfyUI languages. The interface supports right-to-left layout for Arabic, Persian and Hebrew.
- On narrow panels, sorting, thumbnail size and the list/tree controls share a View menu.
- The image comparison identifies both files by name, and video frame saves show progress and the result beside the controls.

### Fixed

- The lightbox offers a retry when metadata fails to load. Positive and negative prompts remain at the top.
- Closing the lightbox returns keyboard focus to the last viewed card. Hidden card actions no longer intercept touch input.

## [1.20.11] - 2026-11-29

### Changed

- The lightbox lists models vertically, starting with the base model, followed by LoRAs in application order and the separate VAE at the end. Copying preserves the order and any recorded strengths, including repeated applications of the same LoRA.
- Sort controls name the active order. Filter reset buttons say which restrictions they clear. Inverted ranges show an inline explanation and keep the previous results visible while you edit.
- Clearing a selection is easier to spot. Image cards and menus hide the prompt copy action once metadata confirms the prompt is absent. Lightbox copy buttons identify their field in tooltips and screen readers.

## [1.20.10] - 2026-11-29

### Fixed

- Lightbox metadata for ComfyUI images follows the generation graph to identify the primary sampler's seed and the models and LoRAs used for the output. Bypassed branches are excluded when the graph identifies them. LoRA strengths appear alongside their names when available.

### Changed

- Positive and negative prompts stay at the top of the lightbox in compact, scrollable fields. On narrow screens, secondary file actions share a menu.
- Thumbnail actions use icons with tooltips. Copying a prompt or workflow shows confirmation on the button.
- The search switch names both scopes. The filter button shows how many conditions are active, counting each range once.

## [1.20.9] - 2026-11-26

### Changed

- Save a video frame as a PNG in the asset library under `output/Images/Extracted-Frames`. Use **Save** beside the frame controls in the lightbox, or save the first or last frame from the thumbnail menu. **Download video** downloads the original clip.
- Selecting assets shows actions in place of view settings and keeps the gallery at the same position. The context menu groups commands by the file or selection they affect and shows how many selected files can be deleted.
- Find the installed version, GitHub link and cache rebuild under **⋯** in the header. The update badge stays visible when an update is available.
- The lightbox shows loading and empty metadata as a single line. Workflow video previews start after the pointer rests on a card for 150 ms.

## [1.20.8] - 2026-11-26

### Added

- Download the selected video frame as a PNG from the lightbox, or download the first or last frame from the thumbnail's context menu. When FFmpeg is unavailable, the browser can extract frames from videos it can decode.

## [1.20.7] - 2026-11-19

### Fixed

- Keep the Delete button at the right edge of narrow asset previews when the action buttons wrap.

## [1.20.6] - 2026-11-19

### Fixed

- The update badge opens the project's GitHub repository.
- The lightbox keeps Close at the right edge when the action buttons wrap.
- Keep late media probes from restoring deleted assets and keep targeted indexing out of cache rebuilds.
- Keep completed outputs from different generations separate across tabs, and retry named files that are temporarily unavailable.
- Preserve the current lightbox selection when the next page finishes loading.
- Recover malformed configuration values and save settings without blocking ComfyUI's event loop.

## [1.20.5] - 2026-11-19

### Added

- Image metadata can be read from multiple sources, including ComfyUI, AUTOMATIC1111 infotext, structured generation records, and EXIF comments. The lightbox shows and copies generation settings separately from prompts and embedded workflows.

### Fixed

- The update badge reads the installed version from disk whenever the panel opens. It checks GitHub first, falls back to Comfy Registry when GitHub is unavailable, and links to the source that reported the update.
- PNG metadata after the image data is read without decoding pixels. Existing image metadata is refreshed on access without rebuilding the library.

## [1.20.4] - 2026-11-13

### Changed

- Group toolbar controls by navigation, view, selection and maintenance. The
  existing density adjustment changes spacing while preserving readable text
  and usable targets; narrow panels keep a scrollable toolbar and visible grid.
- Explain which selected files can be compared or deleted. Empty results show
  the active search, asset types, dates, dimensions and folder context.
- Enlarge card action targets, keep them apart on small previews and confirm
  successful copying on the clicked button.

### Fixed

- New search/filter queries start without waiting for obsolete requests.
  Cancellation and request ownership prevent stale results, errors and cleanup
  from replacing the current view.
- File and connection failures show localized recovery guidance. Panel action
  failures remain visible until the next action; metadata fetch errors are no
  longer described as missing prompts.
- Preserve readable text on tinted active controls in light and dark themes.

## [1.20.3] - 2026-11-02

### Fixed

- Language changes in ComfyUI update the sidebar, hidden/reopened panel, open
  viewer, help, menus and status labels. Switching language preserves media
  elements, playback, zoom and comparison state; stale locale responses cannot
  override a newer selection.
- Completed Chinese and Japanese dictionaries, refined Russian wording and
  added checks for missing translations, duplicate keys and placeholders.

### Changed

- Split user guides and older release notes into linked topic files, keeping
  the root README short and the public integration contract self-contained.

### Removed

- TS Image Studio-specific card buttons, badges and PNG producer-tag parsing after
  the project was retired. Existing images retain ordinary prompt/workflow
  inspection. Generic external actions, panel embedding and preferred loaders
  remain available to other packs.

## [1.20.2] - 2026-10-31

### Changed

- Video comparison uses the available screen area without fixed width or height
  caps. Two clips can switch between side-by-side and wipe comparison while
  keeping their playback position, synchronization and frame controls.
- Autoscan indexes the files from each completed generation while the rest of
  the queue continues. Requests run one at a time, rapid completions are batched,
  and full-directory fallback scans wait until the queue is idle.

### Fixed

- Newly indexed assets now appear in the panel without a manual rescan, with
  the current filters, sort order and selection preserved.
- Different generations finishing less than eight seconds apart no longer
  suppress each other's indexing. A busy indexer retries the named files.

## [1.20.1] - 2026-10-06

### Added

- **Download selected as a ZIP.** Select any mix of images, videos, audio and
  3D models and press the new "Download Selected (N)" button, or right-click
  inside the selection and choose "Download selected as ZIP". Several files
  are packed into one archive and the browser downloads it like any other
  file, with a progress bar; a single selected file downloads as itself.
  Files are stored, not recompressed, so packing runs at disk speed; files
  with the same name from different folders get " (2)", " (3)". Every file is
  checked against the configured roots exactly like a single download; a file
  that has gone missing is left out and reported. The archive is written next
  to the browser's cache, refused when it would leave the drive with less than
  512 MB free, and deleted as soon as the download finishes (or after an hour
  if it never does).

### Changed

- **Players are built for comparing, not just watching.** Videos no longer
  restart by themselves at the end: they stop on their last frame, and a new
  "Loop" toggle (one remembered setting for the video player, the comparison
  and audio) brings repeating back for whoever wants it. Home / End and new
  ⇤ ⇥ buttons jump to the first / last frame. Flipping through videos keeps
  your place: leave a clip paused (on a frame, or on its end) and the next one
  opens paused on the same moment - on its own last frame if you were at the
  end - so you can step through a batch comparing endings; a clip left playing
  lets the next one autoplay as before. In a comparison, End (or the end of
  playback with Loop off) parks every clip on its OWN last frame, even when
  their lengths differ, instead of one clip's timestamp.

## [1.20.0] - 2026-09-23

### Added

- **Show in folder.** Every asset and workflow can now be revealed in the
  system file manager with the file already selected: from the right-click
  menu in both tabs, and from a new button in the lightbox header. Windows
  Explorer, the macOS Finder and any Linux file manager that speaks the
  freedesktop `FileManager1` interface select the file; elsewhere on Linux the
  folder opens. The window opens on the machine that runs ComfyUI, which is the
  user's own in the usual local setup. The path is checked against the
  configured roots exactly like a file download is.
- **Formats the browser cannot show now play and display.** ProRes, DNxHD and
  HEVC clips, AVI and Matroska files, MOVs with PCM sound, OpenEXR renders and
  16-bit/float TIFFs used to open as an empty player or a broken image. The
  lightbox now shows them through a copy ffmpeg makes the first time one is
  opened (H.264 MP4 for video, capped at 1920 px; WebP for stills - a 4-second
  1080p ProRes clip converted in under half a second in testing), cached and
  trimmed to 4 GB.
  The file itself is never touched: download, "open in new tab" and
  drag-and-drop still use the original. If a file the codec list called
  playable still fails in the browser, the lightbox asks for the copy by
  itself. `.tif`, `.tiff`, `.exr`, `.mkv`, `.avi` and `.m4v` are now indexed;
  EXR and TIFF thumbnails go through ffmpeg too, with EXR's linear light mapped
  to sRGB (works with ffmpeg 8, which has the decoder option, and ffmpeg 9,
  which removed it).

### Changed

- **The grid no longer jumps back to the top.** After every generation, every
  time the sidebar was shown again and after a rescan, the grid reset: scroll
  position, selection and every page scrolled through were gone. A refresh of
  the same query now keeps the first visible card in place, the selection and
  the keyboard focus, and new renders simply appear. Switching Assets ⇄
  Workflows returns each tab to where it was; changing the preview size or the
  sidebar width keeps the same cards in view.
- **Faster everywhere the library is large.** The listing query read the
  prompt and workflow text of every matching asset before cutting the page
  (148 MB of workflow JSON on a real 7k-asset library): a page now takes ~1 ms
  instead of ~45 ms, plus composite indexes so sorting no longer builds a
  temporary B-tree. A rescan walks the output folder about 7x faster (one
  system call per file and pathlib overhead removed). Five indexes no query
  used were dropped, which speeds up every scan write and Rebuild Cache.
  Original files are cached by the browser and revalidated instead of being
  downloaded again every time the lightbox shows them.
- **Deleting is honest and safer.** Only the files the backend really moved to
  the trash leave the grid; a file open in another program stays and a warning
  says why. Deleting several files asks first and says how many; "Delete
  Selected (N)" shows the count; every delete confirms with a "Moved to trash"
  message. The X on a card sits apart from Download. A file deleted in the
  lightbox no longer comes back when the list re-syncs.
- **Lightbox.** Videos, audio, 3D models and comparisons are no longer rebuilt
  when the asset's details arrive (a video restarted from 0:00 and downloaded
  again; a 3D model loaded twice). Details are requested in parallel with the
  image decode and are no longer thrown away on every forward step. Space plays
  and pauses; ↑ ↓ step a frame in compare mode too; the mouse Back/Forward
  buttons step through assets; a held arrow over videos no longer starts a
  download per key repeat. Wheel and trackpad zoom scale with the gesture
  instead of jumping a full step per event, and a trackpad pinch zooms the
  comparison instead of the page. A zoom readout, the right cursor, no flicker
  on double-click, a minimap that keeps up with the pointer, and zoom that
  survives a window resize. Videos show their poster while loading, keep their
  shape, loop, and remember volume and mute. The header shows "3 / 120". The
  metadata panel says "Loading..." instead of "No prompt metadata found" while
  the details load, starts at the top for each asset, caps long prompts in
  their own scroll box, and images got a technical block (format, resolution,
  size). The lightbox fades in, closes on a click on the empty stage, and has
  tooltips on its buttons.
- **Keyboard and accessibility.** The lightbox is a proper dialog: focus moves
  in and returns to the card on close, Tab stays inside, and the keys it uses
  never reach ComfyUI underneath (Delete could delete selected graph nodes).
  In the grid, Enter on a toolbar button presses that button instead of
  opening the lightbox; Shift+arrows extend the selection; Esc and a click on
  empty space clear it; the grid scrolls to follow the keyboard and the
  lightbox; Shift-click ranges grow from the anchor, as in a file manager. The
  context menu opens with the Menu key or Shift+F10 and works with the arrow
  keys. Toggles announce their state, card buttons have spoken names, and
  focus rings are visible on the search box, selects and card buttons.
- **Smaller things.** A backend that cannot be reached shows "Could not load
  the library" with a Try again button instead of "Your library is empty"; a
  changed query dims the grid while it loads. "Reset filters" keeps the search
  text. The Filters button shows a dot while filters narrow the grid. The
  search box says what it searches when the Prompt scope is on. Typed filter
  values wait for the whole number before querying. Workflow names sort
  naturally ("shot 2" before "shot 10"). The tree layout follows the panel's
  width, not the window's. Dragging several cards shows how many.
- **Polish.** The lightbox has its own shortcut sheet (`?` or the new `?`
  button in its header), and the panel shows a `?` button for its sheet too.
  Esc in a zoomed picture first returns to the whole picture, the next Esc
  closes; the lightbox now fades out as well as in. A focused slider (the
  compare wipe, the seek bar, the audio waveform) keeps its arrow keys instead
  of stepping to the next asset, and the audio waveform can be scrubbed from
  the keyboard (←/→ 5 s, Shift 15 s, Home/End). Video comparisons got a
  Mute button that shares the remembered volume. Two-finger pinch zooms a
  picture on a touch screen. A 3D model that fails to load offers Try again.
  The sort-direction control is a single button that says what it does
  ("↓ Desc" / "↑ Asc") and flips on click.

### Fixed

- **Stepping through images in the lightbox is now a crossfade instead of a
  cut.** Two things still blinked after 1.19.1. The picture's details arrive a
  moment after every step, and their arrival rebuilt the stage, replacing the
  image a second time (and resetting any zoom); a re-render of the same picture
  now leaves the stage alone. And a hard swap between two pictures reads as a
  flash even when both are decoded: the outgoing picture now fades out over the
  new one, which sits fully opaque underneath, so the blend never dips to the
  background. The fade honours the system's "reduce motion" preference.
