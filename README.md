# PATPRS v3 — Personal Activity Tracking & Progress Reporting System

Final restructured workspace organized into **three clean app folders**: `web-app/`, `windows-app/`, and `android-app/`.

## Folder Structure
```text
PATPRS/
├── web-app/
│   ├── web/                # Core HTML/CSS/JS frontend (19 modules, Dark/Light theme, Notion-style KB)
│   └── gas/                # Google Apps Script backend (executeAs: USER_ACCESSING, drive.file)
├── windows-app/
│   ├── launch-patprs.ps1   # Native Windows desktop launcher + System Tray
│   ├── create-shortcut.ps1 # Creates Desktop & Start Menu shortcuts
│   ├── generate-icon.ps1   # Generates multi-size shield-pulse patprs.ico
│   ├── patprs.ico
│   └── desktop-monitor/    # Privacy-first Windows active-window tracker (monitor.ps1, start-monitor.bat)
├── android-app/
│   ├── PATPRS-v3-final.apk # Ready-to-install final Android APK (com.hackerg.patprs.v3)
│   └── app/                # Kotlin/Gradle Android project synced from web-app/web/
├── dev/
│   ├── localServer.js      # Local server (http://localhost:3100 + /api/desktop-sessions)
│   ├── buildGas.js         # Bundles web-app/web/ -> web-app/gas/Index.html
│   ├── syncWebToAndroid.js # Syncs web-app/web/ -> android-app/app/src/main/assets/www/
│   └── verifyV3.js         # Automated QA suite (11 checks)
├── archive-v2/             # Safely archived previous v2 files (src/, android/, dev/, old READMEs)
├── ARCHITECTURE.md
└── PROJECT_PLAN.md
```

## Versions & Live Links
See **[VERSIONS.md](VERSIONS.md)** for the complete release history (`v2.0` → `v3.0.4`), live deployment URLs, Apps Script links, APK download reference, and security notes.

## Quick Start

### 1. Web App
- **Live (Per-User Google Account & Drive Sync):**
  `https://script.google.com/macros/s/AKfycbziwEX3iLQERtseQUDXdwWjzjK7huLpEwC9BnI8LzhCjP-LNsaKwYEIHZdoJI2775cScQ/exec`
- **Local Dev Server:**
  ```powershell
  node dev/localServer.js
  ```
  Open `http://localhost:3100`.

### 2. Windows App
- Double-click the **PATPRS** shortcut on your **Desktop** or **Start Menu**, or recreate shortcuts with:
  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File windows-app/create-shortcut.ps1
  ```
- Includes **Sign in with Google** (Chrome/Edge app window), **Open Offline Workspace**, and **Desktop Monitor** Start/Stop controls in the system tray.

### 3. Android App
- Install [android-app/PATPRS-v3-final.apk](android-app/PATPRS-v3-final.apk) on any Android phone (works normally **without** Developer Mode).
- Includes **Sign in with Google**, **Try Offline**, **Dark / Light** theme switcher, new shield-pulse logo, all 19 modules, and **Desktop Monitor** import.

## Build & Verify Commands
```powershell
node dev/buildGas.js
node dev/syncWebToAndroid.js
node dev/verifyV3.js
```
