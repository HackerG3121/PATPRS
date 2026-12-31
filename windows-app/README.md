<!-- © 2026 HackerG · PATPRS v3.15.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS — Windows Desktop Application (`v3.15.0`)

*Built by **HackerG***

A single all-in-one Windows installer (**`PATPRS-Setup.exe`**) modeled after the classic Python Setup wizard — **Install, Modify, Repair, and Uninstall** are all built into **one single `.exe` file**.

## Single All-in-One Installer (`PATPRS-Setup.exe`)
- **First run (not installed):** Opens **`Install PATPRS 3.15.0`** with **`→ Install Now`** and **`→ Customize installation`** (Desktop & Start Menu shortcuts + launch option).
- **Next runs (already installed):** Opens **`Modify Setup`** with **`→ Modify`**, **`→ Repair`**, and **`→ Uninstall`**.
- **First-time-only mode choice:** Asks **Sign in with Google** or **Use Local Data** once (saved in `%LOCALAPPDATA%\PATPRS\config.json`). Every next open launches straight into your workspace.
- **Instant reopen:** Clicking the PATPRS icon while it's in the tray signals the running instance to open your workspace immediately.
- **Windows Settings → Apps → PATPRS:** Both **Modify** and **Uninstall** launch the exact same unified setup wizard directly and remove `%LOCALAPPDATA%\PATPRS` cleanly on close.
- **Optional CLI flags:** `/install`, `/modify`, `/repair`, `/uninstall`.

## Developer File Map
| File | Role |
| --- | --- |
| `build-all-exe.ps1` | **Active builder** — compiles standalone single-file `PATPRS-Setup.exe` |
| `install.ps1` | Unified two-column Setup / Modify / Repair / Uninstall wizard |
| `launch-patprs.ps1` | System tray launcher, first-run mode persistence & app-window opener |
| `repair.ps1` / `uninstall.ps1` | Thin delegates to `install.ps1 -Mode Repair / -Mode Uninstall` |
| `*-PATPRS.bat` | Signed-host `powershell.exe -STA` wrappers (fallback for strict Smart App Control) |
| `patprs.ico` / `patprs-logo.png` | Shield-pulse window & tray icons |
| `create-shortcut.ps1` / `generate-icon.ps1` | Helper utilities for shortcuts & regenerating `.ico` |
| `PatprsApp.cs` / `build-windows.ps1` | Legacy optional standalone C# launcher source (not bundled in `PATPRS-Setup.exe`) |
