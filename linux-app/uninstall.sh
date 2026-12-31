#!/usr/bin/env bash
# © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS
# Clean uninstaller for Ubuntu & Kali Linux (use --purge to also delete ~/.config/patprs)

set -euo pipefail

PURGE=0
if [[ "${1:-}" == "--purge" ]]; then
  PURGE=1
fi

if [[ -f "${XDG_CONFIG_HOME:-$HOME/.config}/patprs/server.pid" ]]; then
  kill "$(cat "${XDG_CONFIG_HOME:-$HOME/.config}/patprs/server.pid")" 2>/dev/null || true
  rm -f "${XDG_CONFIG_HOME:-$HOME/.config}/patprs/server.pid"
fi

if [[ "$(id -u)" -eq 0 ]]; then
  rm -rf /opt/patprs /usr/bin/patprs /usr/share/applications/patprs.desktop \
    /usr/share/icons/hicolor/*/apps/patprs.png
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
else
  rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/patprs" "$HOME/.local/bin/patprs" \
    "${XDG_DATA_HOME:-$HOME/.local/share}/applications/patprs.desktop" \
    "${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/"*/apps/patprs.png
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "${XDG_DATA_HOME:-$HOME/.local/share}/applications" >/dev/null 2>&1 || true
fi

if [[ "$PURGE" -eq 1 ]]; then
  rm -rf "${XDG_CONFIG_HOME:-$HOME/.config}/patprs"
  echo "PATPRS uninstalled and local config removed."
else
  echo "PATPRS uninstalled cleanly. (Run with --purge to also remove ~/.config/patprs.)"
fi
