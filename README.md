# Nullspace

A dark-and-white code editor built with **Monaco Editor**, **TypeScript**, **Rust (Tauri v2)**, and **Tailwind CSS**, featuring an on-demand **Local AI Agent Harness** (Ollama & OpenAI-compatible local models).

<p align="center">
  <img src="assets/logo.png" alt="Nullspace Logo" width="96" />
</p>

## Quick Install

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/nullspace-ide/nullspace/main/install.ps1 | iex
```

### Linux (Debian / Ubuntu / Fedora / Arch / AppImage)
```bash
curl -fsSL https://raw.githubusercontent.com/nullspace-ide/nullspace/main/install.sh | sh
```

Native installers (`.exe` NSIS, `.msi`, `.deb`, `.rpm`, `.AppImage`) are also published under [GitHub Releases](https://github.com/nullspace-ide/nullspace/releases).

## Features

- **Monaco Editor Workbench**:
  - Bundled **JetBrains Mono** default font with ligatures and rich syntax + AST semantic highlighting
  - Cozy dark & white themes (**Nullspace Cozy**, **Nullspace Obsidian**, **Nullspace Void**, **Nullspace High Contrast**)
  - Multi-tab editor with drag-to-reorder, pinned tabs, split editor groups (`Ctrl+\`), breadcrumbs, Diff Editor, live Markdown Preview, and Image Viewer
- **Rust Native Backend (`src-tauri/`)**:
  - Native Explorer with real-time file watcher (`notify`)
  - Ripgrep-style workspace Search & Replace (`ignore` + `regex`)
  - Git Source Control (stage/unstage/discard, commit, diff viewer, branches, history)
  - Real integrated PTY terminal (`xterm.js` + `portable-pty`)
  - Non-blocking async command & script runner
- **On-Demand Local AI Agent Harness (`Agent` button / `Ctrl+I`)**:
  - Hidden by default—opens only when clicked
  - Connects natively to **Ollama** or any **OpenAI-compatible** local server
  - Full tool loop: `list_files`, `open_file`, `read_file`, `create_file`, `write_file`, `edit_file`, `delete_file`, `search_files`, `run_command`, `web_search`, and `fetch_url`

## Building from Source

```powershell
# Install frontend dependencies
pnpm install

# Launch native desktop app in dev mode
pnpm tauri:dev

# Build Windows / Linux installers (.exe, .msi, .deb, .rpm, .AppImage)
pnpm tauri:build
```
