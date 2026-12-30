# PATPRS — Windows Desktop Application (`v3.9.1`)

*Built by **HackerG***

A lightweight native Windows desktop launcher & system tray app with our custom shield-pulse icon (`patprs.ico`), one-click installer/uninstaller, and zero heavy frameworks.

## One-Click Install & Uninstall (No Admin Rights Required)
- **Install:** Double-click **`Install-PATPRS.bat`**
  - Copies PATPRS to `%LOCALAPPDATA%\PATPRS`
  - Optional **Desktop** & **Start Menu** shortcuts
  - Registers **PATPRS** in **Windows Settings → Apps**
- **Uninstall:** Double-click **`Uninstall-PATPRS.bat`** (or use **Windows Settings → Apps → PATPRS → Uninstall**)
  - Stops running PATPRS processes
  - Removes shortcuts & registry entry
  - Deletes `%LOCALAPPDATA%\PATPRS` cleanly

## Quick Features
- **Open Self-Hosted Web App** — dedicated Chrome/Edge app window (no browser tabs or URL bar) with Google Drive sync and Google Calendar events & meetings.
- **Open Offline Workspace** — full workspace with persistent local login.
- **System Tray** — closing the launcher minimizes cleanly to the Windows system tray; right-click **Exit PATPRS** to close completely.

## Note on Windows Application Control
Because unsigned freshly compiled `.exe` files may be blocked by Windows Smart App Control, the installer, uninstaller, and launcher run through Microsoft-signed `powershell.exe -STA`, keeping Windows security intact.
