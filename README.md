<!-- © 2026 HackerG · PATPRS v4.1.0 · https://github.com/HackerG3121/PATPRS -->
# PATPRS

**Personal Activity Tracking & Progress Reporting System** — *Built by **HackerG***

[![Release](https://img.shields.io/github/v/release/HackerG3121/PATPRS?label=release&color=10b981&style=flat-square)](https://github.com/HackerG3121/PATPRS/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/HackerG3121/PATPRS/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/HackerG3121/PATPRS/actions)
[![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20Linux%20%7C%20Android-06b6d4?style=flat-square)](#download)
[![License](https://img.shields.io/badge/license-MIT-3b82f6?style=flat-square)](LICENSE)

---

## Download (`v4.1.0`)

| Platform | Package | Download |
| --- | --- | --- |
| **Android** | `PATPRS-v4.1.0-android.apk` (Android 7.0–15+, `versionCode = 29`, 5 MB file uploads + `FileProvider`, logo-only nav, all-in-one Google Sign-In, Home reminder setup, Delete Account, Auto Weekly Report, Focus Mode & Widget) | [**Download APK**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v4.1.0/android/PATPRS-v4.1.0-android.apk) |
| **Windows** | **Single all-in-one `PATPRS-Setup.exe`** (`v4.1.0`, Python Setup style — **Install, Modify, Repair & Uninstall** + first-time-only mode choice & instant reopen) | [**Download PATPRS-Setup.exe**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v4.1.0/windows/PATPRS-Setup.exe) |
| **Linux (Ubuntu & Kali)** | **Universal Debian `.deb`** (`Architecture: all`) + **portable `.tar.gz`** (`zenity`/Tkinter first-run mode choice, Chromium/Chrome `--app` window, Node/Python3 offline server) | [**Download .deb**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v4.1.0/linux/PATPRS-v4.1.0-linux-all.deb) · [**Download .tar.gz**](https://github.com/HackerG3121/PATPRS/raw/main/releases/v4.1.0/linux/PATPRS-v4.1.0-linux.tar.gz) |
| **Web App** | Self-hosted static app (`web-app/web/`) — live on GitHub Pages | [**Open Web App**](https://hackerg3121.github.io/PATPRS/) · [**Web Guide**](web-app/README.md) |

All versions ordered by release: [**`releases/`**](releases/README.md) · [**GitHub Releases →**](https://github.com/HackerG3121/PATPRS/releases)

---

## What Is PATPRS?

PATPRS is a personal productivity and digital activity workspace built to bring your daily focus, **file-attached logs & projects (up to 5 MB)**, tasks, goals, learning, skills, knowledge base, achievements, analytics, reports, and **Google Calendar** into one unified app — available across **Web**, **Windows**, **Linux**, and **Android**.

- **Web App (`web-app/`)** — Pure self-hosted static web app (zero Google Apps Script dependency). Host on any static server with optional **all-in-one Sign in with Google** (`drive.file` + `calendar.events` + `calendar.calendarlist.readonly` + `gmail.send`) and full **Local Database** offline mode.
- **Windows App (`windows-app/`)** — Single all-in-one **`PATPRS-Setup.exe`** (`Install / Modify / Repair / Uninstall`), first-time-only mode picker, system tray launcher, and custom shield-pulse icon.
- **Linux App (`linux-app/`)** — Universal Debian `.deb` (`Architecture: all`) and portable `.tar.gz` for **Ubuntu**, **Kali Linux**, and Debian derivatives (with Node.js / built-in Python 3 offline server and `.desktop` menu integration).
- **Android App (`android-app/`)** — Native Kotlin/Gradle WebView wrapper (`API 24–35`) with Android 15 edge-to-edge safe insets, all-in-one native Google Sign-In, multi-file upload + `FileProvider` open/share, recurring check-in notifications, home-screen widget, app shortcuts, and landscape Focus Mode.

---

## Why PATPRS?

- **You own the data:** Runs client-side with zero central database. Optional Google OAuth stores your data strictly inside **your own Google Drive** (`PATPRS Data/patprs_v3_database.json`); uploaded files stay local per-user in **IndexedDB** (`patprs_files_v1`).
- **Two-way Google Calendar:** Pulls events and meetings from all your Google Calendars (automatically excluding **Birthdays & Holidays**) and lets you save new events and meetings straight back to Google Calendar.
- **Adaptive GitHub Heatmap:** Shows **4 months** edge-to-edge in portrait and a full **1 year** edge-to-edge in landscape/desktop, starting from your first login year.
- **Clean Logo-Only Navigation:** Zero redundant hamburger `≡` icons — tap the **PATPRS logo** to collapse/expand the sidebar on desktop or open/close the drawer on mobile & Android.
- **Privacy first:** Zero HTML string injection, formula-safe exports, redacted logs, least-privilege scopes, and zero background telemetry.

---

## Core Modules

| Area | Modules |
| --- | --- |
| **Workspace** | Overview Dashboard (adaptive GitHub heatmap & streaks), Activity Manager (**5 MB file attachments**), Time Tracker (Reverse Countdown & Stopwatch + landscape Focus Mode), **Google Calendar** (`Upcoming` / `Today` / `Past 7 Days` + create events), Task Manager (List & Kanban) |
| **Growth** | Project Manager (**5 MB file attachments**), Goal Manager (check-in history), Learning Tracker, Skill Development Tracker |
| **Insights** | Notion-style Knowledge Base (slash menu, templates, interactive checklists, toggles, callouts, `[[wiki links]]`, backlinks), Achievement Timeline, Interactive Analytics, Daily & Weekly Reports (auto-send option) |
| **System** | Google Drive / Calendar / GitHub (key-free Connect) Integrations, Backup & Restore, CSV/JSON Import & Export, Custom Categories, Global Search (`Ctrl+K`), Settings (Dark/Light theme, reminders & Delete Account) |

---

## Project Layout

```text
PATPRS/
├── web-app/        # Self-hosted static web app (single source of truth)
├── windows-app/    # Windows single-EXE installer wizard & system tray launcher
├── linux-app/      # Ubuntu / Kali / Debian .deb & portable .tar.gz app
├── android-app/    # Kotlin/Gradle Android project (API 24–35) & final APK
├── releases/       # Version-ordered Windows, Linux & Android builds
├── assets/         # Brand PNG (120/256/512) & SVG shield-pulse logos
├── dev/            # Dev tools (localServer, syncWebToAndroid, verifyV3, bumpVersion)
├── docs/           # Docs index, ARCHITECTURE.md, VERSIONS.md, PROJECT_PLAN.md
└── archive-v2/     # Archived legacy v2 files (historical reference only)
```

---

## Developer Quick Commands
```bash
node dev/localServer.js                  # Run web app locally at http://localhost:3100
node dev/syncWebToAndroid.js             # Sync web-app/web/ -> android-app assets
node dev/verifyV3.js                     # Run all 18 automated QA & security checks
node dev/bumpVersion.js 4.1.0 29         # Bump version + headers across all platforms
python3 linux-app/build-deb.py 4.1.0     # Build Linux .deb & portable .tar.gz
```
```powershell
powershell -ExecutionPolicy Bypass -File windows-app\build-all-exe.ps1 -Version 4.1.0
```

---

## Documentation
- [**Documentation Index**](docs/README.md) · [**System Architecture**](docs/ARCHITECTURE.md) · [**Versions & Live Links**](docs/VERSIONS.md)
- [**Changelog**](CHANGELOG.md) · [**Contributing**](CONTRIBUTING.md) · [**Security**](SECURITY.md) · [**License (MIT)**](LICENSE)
- Platform guides: [**Web App**](web-app/README.md) · [**Windows App**](windows-app/README.md) · [**Linux App**](linux-app/README.md) · [**Android App**](android-app/README.md)
- Folder guides: [**Dev Tools**](dev/README.md) · [**Assets**](assets/README.md) · [**Releases**](releases/README.md) · [**Legacy Archive**](archive-v2/README.md)

---

<sub>© 2026 **HackerG** · PATPRS v4.1.0</sub>
