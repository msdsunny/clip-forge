# ClipForge — Universal Web Video Trimmer & Editor

**ClipForge** is an open-source, privacy-first, web-based video trimmer and exporter powered by **FFmpeg.wasm**. It lets you open, preview, trim, and export **any type of video** directly in your browser — with zero cloud uploads and zero external servers.

![ClipForge Screenshot](docs/screenshot.jpg)

---

## Purpose & What It Does

Most online video trimmers force you to upload large video files to a remote server, wait in a queue, and restrict you to a handful of formats like MP4. **ClipForge** solves this by bringing the full power of FFmpeg into your browser via WebAssembly:

- **100% Local & Private**: Your videos never leave your machine. All decoding, previewing, trimming, and encoding happen inside your browser's memory.
- **Universal Format Support**: Native browser `<video>` elements only play a few formats (like MP4/H.264 and WebM). If you drop an unsupported format (like `.mkv`, `.avi`, `.flv`, `.wmv`, `.ts`, `.3gp`, or HEVC), ClipForge automatically generates a fast local preview proxy using FFmpeg.wasm so you can still scrub, preview, and trim it visually — while keeping your original file for the final export.
- **Fast Lossless or Frame-Exact Export**: Choose **Fast Stream Copy** for near-instant lossless cuts, or **Accurate Re-encode** for frame-exact trimming, resolution scaling, format conversion, GIF creation, or audio extraction.

---

## Key Features

- **Drag & Drop / File Picker**: Open any video file (`MP4`, `MOV`, `MKV`, `AVI`, `WebM`, `FLV`, `WMV`, `TS`, `M4V`, `3GP`, `OGV`, and more).
- **Visual Filmstrip Timeline**:
  - Automatically extracts frame thumbnails across the video duration.
  - Draggable **In (Start)** and **Out (End)** handles with live timestamp tooltips.
  - Draggable selection window to pan your trim range without losing its duration.
  - Playhead scrubbing and dimmed out-of-range regions.
- **Precision Playback Controls**:
  - Play/Pause, Loop within Trim Selection, Step Forward/Back 1 frame, Jump to In/Out points, Playback Speed (`0.5x` – `2.0x`), and Preview Mute.
- **Flexible Export Options**:
  - **Formats**: `MP4 (H.264 + AAC)`, `WebM (VP9 + Opus)`, `MOV`, `GIF (Animated)`, and `MP3 (Audio Only)`.
  - **Trim Modes**: *Fast Stream Copy* (instant, lossless) or *Accurate Re-encode* (frame-exact).
  - **Quality & Scaling**: `High`, `Balanced`, `Compact` presets and `Original`, `1080p`, `720p`, `480p` resolution options.
  - **Audio Control**: Keep original audio or mute/strip the audio track.
- **Auto-Stop Local Server**: Closing the ClipForge browser window automatically shuts down the lightweight local static server cleanly.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `I` | Set Trim Start (In) at playhead |
| `O` | Set Trim End (Out) at playhead |
| `←` / `→` | Step Backward / Forward 1 frame |
| `Home` / `End` | Jump to Trim Start / End |
| `L` | Toggle Loop within Trim Selection |

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or newer recommended)

### Installation & Run
```bash
git clone https://github.com/msdsunny/clip-forge.git
cd clip-forge
npm install
npm start
```
Then open **http://127.0.0.1:4173** in your browser.

### Windows One-Click App Launcher (Optional)
On Windows, you can run `launch.vbs` (or create a desktop shortcut pointing to `wscript.exe "path\to\launch.vbs"`) to start the local server silently and open ClipForge in a standalone browser app window. Closing the window automatically stops the server.

---

## Tech Stack
- **Frontend**: Vanilla HTML5, CSS3, ES Modules
- **Media Engine**: `@ffmpeg/ffmpeg` (`0.12.10`), `@ffmpeg/core` (`0.12.6`), `@ffmpeg/util` (`0.12.1`)
- **Local Server**: Zero-dependency Node.js `http` server with `COOP`/`COEP` headers for WebAssembly support

---

## License

This project is open source and available under the [MIT License](LICENSE).
