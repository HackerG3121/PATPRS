# PATPRS Releases

All downloadable **Windows** and **Android** builds ordered by version (newest first).

| Version | Release Notes | Windows | Android |
| --- | --- | --- | --- |
| **`v3.3.0`** *(Latest)* | **Recurring check-in push notifications** (default **every 3h**, changeable 15m–12h + test button, tap opens Quick Log), **Android Home-Screen Widget** (`PATPRS Quick Log`: Today / Streak / Open Tasks / `+ Log Current Activity`) | [`PATPRS-v3.3.0-windows.zip`](v3.3.0/windows/PATPRS-v3.3.0-windows.zip) · [`PATPRS-Setup.exe`](v3.3.0/windows/PATPRS-Setup.exe) · [`PATPRS.exe`](v3.3.0/windows/PATPRS.exe) · [`PATPRS-Uninstall.exe`](v3.3.0/windows/PATPRS-Uninstall.exe) | [`PATPRS-v3.3.0-android.apk`](v3.3.0/android/PATPRS-v3.3.0-android.apk) |
| **`v3.2.1`** | Unified **Google Sign-In & Drive sync across ALL environments** (Web / GitHub Pages, Windows, Android) using the same `PATPRS` Google Cloud project | [`PATPRS-v3.2.1-windows.zip`](v3.2.1/windows/PATPRS-v3.2.1-windows.zip) · [`PATPRS-Setup.exe`](v3.2.1/windows/PATPRS-Setup.exe) · [`PATPRS.exe`](v3.2.1/windows/PATPRS.exe) · [`PATPRS-Uninstall.exe`](v3.2.1/windows/PATPRS-Uninstall.exe) | [`PATPRS-v3.2.1-android.apk`](v3.2.1/android/PATPRS-v3.2.1-android.apk) |
| **`v3.2.0`** | **Native Android Google Sign-In** (`play-services-auth`, native Gmail picker right over the app + background `GoogleAuthUtil` Drive sync), `privacy.html` & `terms.html`, PNG logo kit (`assets/`), GitHub Pages workflow | Use [`v3.1.1` Windows bundle](v3.1.1/windows/PATPRS-v3.1.1-windows.zip) | [`PATPRS-v3.2.0-android.apk`](v3.2.0/android/PATPRS-v3.2.0-android.apk) |
| **`v3.1.1`** | Full Android **landscape mode** (`fullSensor` rotation + responsive landscape CSS), Windows one-click **Installer & Uninstaller** (`PATPRS-Setup.exe`, `PATPRS-Uninstall.exe`, `PATPRS.exe`, and `.zip`), zero Apps Script dependency | [`PATPRS-v3.1.1-windows.zip`](v3.1.1/windows/PATPRS-v3.1.1-windows.zip) · [`PATPRS-Setup.exe`](v3.1.1/windows/PATPRS-Setup.exe) · [`PATPRS.exe`](v3.1.1/windows/PATPRS.exe) · [`PATPRS-Uninstall.exe`](v3.1.1/windows/PATPRS-Uninstall.exe) | [`PATPRS-v3.1.1-android.apk`](v3.1.1/android/PATPRS-v3.1.1-android.apk) |
| **`v3.1.0`** | Self-hosted, zero Google Apps Script dependency, persistent login (never auto-logs out), exact 2-option start screen (`Sign in with Google` & `Local Database`), Desktop Monitor Auto-Sync, Dark/Light theme, shield-pulse logo | [`PATPRS-v3.1.0-windows.zip`](v3.1.0/windows/PATPRS-v3.1.0-windows.zip) · [`PATPRS-Setup.exe`](v3.1.0/windows/PATPRS-Setup.exe) · [`PATPRS.exe`](v3.1.0/windows/PATPRS.exe) · [`PATPRS-Uninstall.exe`](v3.1.0/windows/PATPRS-Uninstall.exe) | [`PATPRS-v3.1.0-android.apk`](v3.1.0/android/PATPRS-v3.1.0-android.apk) |

## Folder Convention
```text
releases/
├── README.md
└── vX.Y.Z/
    ├── windows/
    │   ├── PATPRS-vX.Y.Z-windows.zip
    │   ├── PATPRS.exe
    │   ├── PATPRS-Setup.exe
    │   └── PATPRS-Uninstall.exe
    └── android/
        └── PATPRS-vX.Y.Z-android.apk
```

> **Windows Smart App Control note:** Unsigned `.exe` files may trigger a Windows warning on strict PCs. Both `.exe` files **and** the `.zip` package (with `Install-PATPRS.bat` / `Uninstall-PATPRS.bat`) are provided for compatibility.
