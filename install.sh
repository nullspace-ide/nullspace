#!/usr/bin/env sh
# Nullspace IDE Installer for Linux
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/nullspace-ide/nullspace/main/install.sh | sh
#   curl -fsSL https://raw.githubusercontent.com/nullspace-ide/nullspace/main/install.sh | sh -s -- --from-source

set -eu

REPO="nullspace-ide/nullspace"
REPO_URL="https://github.com/${REPO}.git"
RELEASE_API="https://api.github.com/repos/${REPO}/releases/latest"
INSTALL_BIN_DIR="${HOME}/.local/bin"
APP_DIR="${HOME}/.local/share/applications"
ICON_DIR="${HOME}/.local/share/icons/hicolor/256x256/apps"
FROM_SOURCE=0

for arg in "$@"; do
  case "$arg" in
    --from-source) FROM_SOURCE=1 ;;
  esac
done

printf "\n  nullspace — Linux Installer\n"
printf "  https://github.com/%s\n\n" "$REPO"

ARCH="$(uname -m)"
case "$ARCH" in
  x86_64|amd64) ARCH_PATTERN="amd64|x86_64" ;;
  aarch64|arm64) ARCH_PATTERN="arm64|aarch64" ;;
  *)
    printf "  [!] Unsupported architecture: %s\n" "$ARCH" >&2
    exit 1
    ;;
esac

install_desktop_entry() {
  BIN_PATH="$1"
  ICON_SRC="$2"
  mkdir -p "$APP_DIR" "$ICON_DIR"

  if [ -n "$ICON_SRC" ] && [ -f "$ICON_SRC" ]; then
    cp "$ICON_SRC" "$ICON_DIR/nullspace.png"
  else
    curl -fsSL "https://raw.githubusercontent.com/${REPO}/main/assets/logo.png" -o "$ICON_DIR/nullspace.png" || true
  fi

  cat > "$APP_DIR/nullspace.desktop" <<EOF
[Desktop Entry]
Name=Nullspace
Comment=Nullspace Code Editor
Exec=${BIN_PATH} %F
Icon=nullspace
Terminal=false
Type=Application
Categories=Development;IDE;TextEditor;
StartupWMClass=nullspace
EOF

  if command -v update-desktop-database >/dev/null 2>&1; then
    update-desktop-database "$APP_DIR" >/dev/null 2>&1 || true
  fi
}

INSTALLED=0

if [ "$FROM_SOURCE" -eq 0 ] && command -v curl >/dev/null 2>&1; then
  printf "  [*] Checking latest GitHub Release...\n"
  RELEASE_JSON="$(curl -fsSL -H "User-Agent: Nullspace-Installer/1.0" "$RELEASE_API" 2>/dev/null || true)"

  if [ -n "$RELEASE_JSON" ]; then
    TMP_DIR="$(mktemp -d)"
    trap 'rm -rf "$TMP_DIR"' EXIT

    # Prefer native package manager (.deb or .rpm), otherwise fall back to AppImage
    if command -v dpkg >/dev/null 2>&1 && command -v apt-get >/dev/null 2>&1; then
      DEB_URL="$(printf "%s" "$RELEASE_JSON" | grep -oE '"browser_download_url": *"[^"]+\.deb"' | cut -d'"' -f4 | grep -iE "$ARCH_PATTERN" | head -n 1 || true)"
      if [ -n "$DEB_URL" ]; then
        printf "  [*] Downloading .deb package...\n"
        curl -fL "$DEB_URL" -o "$TMP_DIR/nullspace.deb"
        printf "  [*] Installing .deb package (may prompt for sudo)...\n"
        sudo apt-get install -y "$TMP_DIR/nullspace.deb" || sudo dpkg -i "$TMP_DIR/nullspace.deb"
        INSTALLED=1
      fi
    elif command -v rpm >/dev/null 2>&1; then
      RPM_URL="$(printf "%s" "$RELEASE_JSON" | grep -oE '"browser_download_url": *"[^"]+\.rpm"' | cut -d'"' -f4 | grep -iE "$ARCH_PATTERN" | head -n 1 || true)"
      if [ -n "$RPM_URL" ]; then
        printf "  [*] Downloading .rpm package...\n"
        curl -fL "$RPM_URL" -o "$TMP_DIR/nullspace.rpm"
        printf "  [*] Installing .rpm package (may prompt for sudo)...\n"
        if command -v dnf >/dev/null 2>&1; then
          sudo dnf install -y "$TMP_DIR/nullspace.rpm"
        else
          sudo rpm -Uvh "$TMP_DIR/nullspace.rpm"
        fi
        INSTALLED=1
      fi
    fi

    if [ "$INSTALLED" -eq 0 ]; then
      APPIMAGE_URL="$(printf "%s" "$RELEASE_JSON" | grep -oE '"browser_download_url": *"[^"]+\.AppImage"' | cut -d'"' -f4 | grep -iE "$ARCH_PATTERN" | head -n 1 || true)"
      if [ -n "$APPIMAGE_URL" ]; then
        mkdir -p "$INSTALL_BIN_DIR"
        printf "  [*] Downloading Nullspace AppImage...\n"
        curl -fL "$APPIMAGE_URL" -o "$INSTALL_BIN_DIR/nullspace"
        chmod +x "$INSTALL_BIN_DIR/nullspace"
        install_desktop_entry "$INSTALL_BIN_DIR/nullspace" ""
        INSTALLED=1
      fi
    fi
  fi
fi

if [ "$INSTALLED" -eq 0 ]; then
  printf "  [!] No prebuilt Linux release found yet. Building from source...\n"

  for cmd in git node cargo; do
    if ! command -v "$cmd" >/dev/null 2>&1; then
      printf "  [x] Missing required tool '%s'. Install Git, Node.js, pnpm, Rust, and WebKitGTK dev libraries.\n" "$cmd" >&2
      exit 1
    fi
  done

  if ! command -v pnpm >/dev/null 2>&1; then
    corepack enable || npm install -g pnpm
  fi

  BUILD_DIR="$(mktemp -d)"
  trap 'rm -rf "$BUILD_DIR"' EXIT

  printf "  [*] Cloning %s...\n" "$REPO_URL"
  git clone --depth 1 "$REPO_URL" "$BUILD_DIR"
  cd "$BUILD_DIR"

  printf "  [*] Installing frontend dependencies...\n"
  pnpm install

  printf "  [*] Building Nullspace for Linux...\n"
  pnpm tauri:build

  mkdir -p "$INSTALL_BIN_DIR"
  cp "src-tauri/target/release/nullspace" "$INSTALL_BIN_DIR/nullspace"
  chmod +x "$INSTALL_BIN_DIR/nullspace"
  install_desktop_entry "$INSTALL_BIN_DIR/nullspace" "$BUILD_DIR/assets/logo.png"
fi

case ":${PATH}:" in
  *":${INSTALL_BIN_DIR}:"*) ;;
  *)
    printf "\n  [i] Add %s to your PATH if 'nullspace' is not found:\n" "$INSTALL_BIN_DIR"
    printf "      export PATH=\"\$HOME/.local/bin:\$PATH\"\n"
    ;;
esac

printf "\n  [OK] Nullspace installed successfully! Run 'nullspace' or open it from your application launcher.\n\n"
