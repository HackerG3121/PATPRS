# PATPRS Desktop Monitor (Windows)

A lightweight, **privacy-first**, opt-in active-window tracker for Windows.

## What It Does
- Checks the active foreground app name and window title every 5 seconds.
- **No** keystrokes, **no** screenshots, **no** background uploads.
- Automatically skips sensitive keywords (`password`, `bitwarden`, `1password`, `incognito`, `inprivate`, `bank`).
- Saves sessions locally to `sessions.json` inside this folder.

## How to Run
1. Double-click `start-monitor.bat` (or run `powershell -NoProfile -ExecutionPolicy Bypass -File windows-app/desktop-monitor/monitor.ps1`).
2. Leave it open while working; press `Ctrl+C` anytime to stop.
3. Open **PATPRS → Desktop Monitor**:
   - On `http://localhost:3100`, click **Sync from Laptop**.
   - On the hosted HTTPS Web App or Android phone, click **Import `sessions.json`**.
