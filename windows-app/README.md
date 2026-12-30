# PATPRS — Windows Desktop Application (`v3.10.1`)

*Built by **HackerG***

A lightweight native Windows desktop launcher & system tray app with our custom shield-pulse icon (`patprs.ico`) and zero heavy frameworks.

## Two Install Options
### 1. Standalone Smart Installer (`PATPRS-Setup.exe`)
Classic two-column Windows Setup wizard (`PATPRS / for Windows` brand sidebar + crisp white action rows):
- **First time:** Shows **`Install PATPRS 3.10.1`** with **`→ Install Now`** and **`→ Customize installation`** (Desktop/Start Menu shortcuts & launch option).
- **Next time you click it:** Detects the existing install and shows **`Modify Setup`** with **`→ Modify`**, **`→ Repair`**, and **`→ Uninstall`**.

### 2. Full ZIP Package (`PATPRS-v3.10.1-windows.zip`)
Includes all three maintenance tools (both `.bat` and `.exe`):
- **Setup:** `Install-PATPRS.bat` / `PATPRS-Setup.exe`
- **Repair:** `Repair-PATPRS.bat` / `PATPRS-Repair.exe` (restores files & shortcuts without losing data)
- **Uninstall:** `Uninstall-PATPRS.bat` / `PATPRS-Uninstall.exe` (also available in **Windows Settings → Apps → PATPRS**)

## Quick Features
- **Open Self-Hosted Web App** — dedicated Chrome/Edge app window (no browser tabs or URL bar) with Google Drive sync, two-way Google Calendar, and Daily/Weekly Email Reports.
- **Open Offline Workspace** — full workspace with persistent local login.
- **System Tray** — closing the launcher minimizes cleanly to the Windows system tray; right-click **Exit PATPRS** to close completely.

## Note on Windows Application Control
Because unsigned freshly compiled `.exe` files may trigger a warning on strict PCs, both the standalone `.exe` installer and the signed-host `powershell.exe -STA` `.bat` wrappers in the `.zip` are provided.
