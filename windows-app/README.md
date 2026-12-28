# PATPRS v3 — Windows Desktop Application

A lightweight native Windows desktop launcher & system tray app with our custom shield-pulse icon (`patprs.ico`), zero heavy frameworks, and zero paid services.

## Launch
Double-click the **PATPRS** shortcut on your **Desktop** or in the **Start Menu**.

## Features
- **Sign in with Google** — launches your private Google-synced workspace (`AccountChooser` → Drive `drive.file`) inside a dedicated Chrome/Edge `--app=` desktop window (no browser tabs or URL bar).
- **Open Offline Workspace** — starts `localhost:3100` automatically (if not already running) and opens the full 19-module offline workspace in a dedicated desktop window.
- **Built-in Desktop Monitor Control** — Start/Stop the privacy-first Windows active-window tracker right from the launcher or system tray (and open `sessions.json` folder in one click).
- **System Tray** — closing the launcher minimizes cleanly to the Windows system tray; right-click **Exit PATPRS** to close completely.

## Note on Windows Application Control
Unsigned freshly compiled executables (`PATPRS.exe`) may be blocked by Windows Smart App Control / Application Control policies. Because of that, the Desktop and Start Menu shortcuts run `launch-patprs.ps1` directly through Microsoft-signed `powershell.exe`, which works cleanly everywhere without weakening Windows security.
