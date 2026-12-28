# PATPRS — Windows Desktop Application

A lightweight native Windows desktop launcher & system tray app with our custom shield-pulse icon (`patprs.ico`), one-click installer/uninstaller, and zero heavy frameworks.

## One-Click Install & Uninstall (No Admin Rights Required)
- **Install:** Double-click **`Install-PATPRS.bat`**
  - Copies PATPRS to `%LOCALAPPDATA%\PATPRS`
  - Optional **Desktop** & **Start Menu** shortcuts
  - Registers **PATPRS** in **Windows Settings → Apps**
- **Uninstall:** Double-click **`Uninstall-PATPRS.bat`** (or use **Windows Settings → Apps → PATPRS → Uninstall**)
  - Stops running PATPRS/Desktop Monitor processes
  - Removes shortcuts & registry entry
  - Deletes `%LOCALAPPDATA%\PATPRS` cleanly (optional Desktop Monitor log backup)

## Quick Features
- **Open Self-Hosted Web App** — dedicated Chrome/Edge app window (no browser tabs or URL bar).
- **Open Offline Workspace** — full 19-module workspace with persistent login.
- **Built-in Desktop Monitor Control** — Start/Stop the privacy-first Windows active-window tracker right from the launcher or system tray.
- **System Tray** — closing the launcher minimizes cleanly to the Windows system tray; right-click **Exit PATPRS** to close completely.

## Note on Windows Application Control
Because unsigned freshly compiled `.exe` files may be blocked by Windows Smart App Control, the installer, uninstaller, and launcher run through Microsoft-signed `powershell.exe -STA`, keeping Windows security intact.
