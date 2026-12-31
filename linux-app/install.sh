#!/usr/bin/env bash
# © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS
# Portable Linux Installer for Ubuntu, Kali Linux & Debian derivatives
# Installs system-wide with sudo (/opt/patprs) OR per-user without sudo (~/.local/share/patprs).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ "$(id -u)" -eq 0 ]]; then
  APP_DIR="/opt/patprs"
  BIN_DIR="/usr/bin"
  APPS_DIR="/usr/share/applications"
  ICON_BASE="/usr/share/icons/hicolor"
else
  APP_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/patprs"
  BIN_DIR="$HOME/.local/bin"
  APPS_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  ICON_BASE="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor"
fi

echo "Installing PATPRS v3.15.0 to: $APP_DIR"
mkdir -p "$APP_DIR/web-app" "$APP_DIR/dev" "$APP_DIR/linux-app" "$BIN_DIR" "$APPS_DIR" \
  "$ICON_BASE/128x128/apps" "$ICON_BASE/256x256/apps" "$ICON_BASE/512x512/apps"

cp -r "$REPO_ROOT/web-app/web" "$APP_DIR/web-app/"
cp "$REPO_ROOT/dev/localServer.js" "$APP_DIR/dev/"
cp "$SCRIPT_DIR/patprs-launcher.sh" "$SCRIPT_DIR/uninstall.sh" "$SCRIPT_DIR/patprs.desktop" "$SCRIPT_DIR/README.md" "$APP_DIR/linux-app/"
chmod 0755 "$APP_DIR/linux-app/patprs-launcher.sh" "$APP_DIR/linux-app/uninstall.sh"

ln -sf "$APP_DIR/linux-app/patprs-launcher.sh" "$BIN_DIR/patprs"
cp "$SCRIPT_DIR/patprs.desktop" "$APPS_DIR/patprs.desktop"
if [[ "$(id -u)" -ne 0 ]]; then
  sed -i "s|^Exec=patprs|Exec=$BIN_DIR/patprs|g" "$APPS_DIR/patprs.desktop"
fi

for sz in 128 256 512; do
  src="$REPO_ROOT/assets/patprs-logo-${sz}x${sz}.png"
  [[ "$sz" == "128" && ! -f "$src" ]] && src="$REPO_ROOT/assets/patprs-logo-120x120.png"
  if [[ -f "$src" ]]; then
    cp "$src" "$ICON_BASE/${sz}x${sz}/apps/patprs.png"
  fi
done

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "$ICON_BASE" >/dev/null 2>&1 || true
fi

echo "Done! Launch PATPRS from your application menu or run: patprs"
