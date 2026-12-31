# PATPRS — Windows Desktop Application (`v3.11.0`)

*Built by **HackerG***

A single all-in-one Windows installer (**`PATPRS-Setup.exe`**) modeled after the classic Python Setup wizard — **Install, Modify, Repair, and Uninstall** are all built into **one single `.exe` file**.

## Single All-in-One Installer (`PATPRS-Setup.exe`)
- **First run (not installed):** Opens **`Install PATPRS 3.11.0`** with **`→ Install Now`** and **`→ Customize installation`** (Desktop & Start Menu shortcuts + launch option).
- **Next runs (already installed):** Opens **`Modify Setup`** with **`→ Modify`**, **`→ Repair`**, and **`→ Uninstall`**.
- **Windows Settings → Apps → PATPRS:** Both **Modify** and **Uninstall** launch the exact same unified setup wizard directly (`install.ps1 -Mode Modify` / `-Mode Uninstall`) and remove `%LOCALAPPDATA%\PATPRS` cleanly on close.
- **Optional CLI flags:** `/install`, `/modify`, `/repair`, `/uninstall`.

## Quick Features
- **Open Self-Hosted Web App** — dedicated Chrome/Edge app window (no browser tabs or URL bar) with Google Drive sync, two-way Google Calendar, and Daily/Weekly Email Reports.
- **Open Offline Workspace** — full workspace with persistent local login.
- **System Tray** — closing the launcher minimizes cleanly to the Windows system tray; right-click **Exit PATPRS** to close completely.

## Note on Windows Smart App Control
Because freshly compiled unsigned `.exe` files may be blocked by Windows Smart App Control on strict Windows 11 PCs, the repository also keeps the signed-host `powershell.exe -STA` `.bat` wrappers (`Install-PATPRS.bat`, `Repair-PATPRS.bat`, `Uninstall-PATPRS.bat`) inside `windows-app/`, and the full web app is always live at `https://hackerg3121.github.io/PATPRS/`.
